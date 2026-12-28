using Godot;
using System.Reflection;

internal static partial class Program
{
    static T Hook<T>(Type patch, Type host) where T : Delegate
    {
        var attr = patch.GetCustomAttribute<HarmonyLib.HarmonyPatch>();
        Check(attr?.Target == host && attr.Name == "Create", patch.Name + " 宿主");
        return patch.GetMethod("Postfix", BindingFlags.NonPublic | BindingFlags.Static)!.CreateDelegate<T>();
    }
    static readonly Action<RestSiteRoom,IRunState,NRestSiteRoom?> Rest =
        Hook<Action<RestSiteRoom,IRunState,NRestSiteRoom?>>(typeof(TicketAtRestSite),typeof(NRestSiteRoom));
    static readonly Action<RunState,NGameOverScreen?> Over =
        Hook<Action<RunState,NGameOverScreen?>>(typeof(TicketAtVictory),typeof(NGameOverScreen));
    static async Task<L10> Take(Player p)
    {
        var e = Open(p);
        await e.Choices[2].Use();
        End(e,3);
        return (L10)p.Relics.Single();
    }
    static void Panel(Control host, bool close)
    {
        var panel = (PanelContainer)host.Children.Single();
        var row = (HBoxContainer)panel.Children.Single();
        var button = row.Children.OfType<Button>().Single();
        Check(panel.Name == "LiubaiTicketLetter" && row.Children.OfType<TextureRect>().Single().Texture == "story/E04", "背面与插图");
        Check(row.Children.OfType<Label>().Single().Text == Story.GetProperty("back").GetString() &&
              button.Text == new LocString("relics","LIUBAI-L10.close").GetFormattedText(), "信面正文和按钮");
        Check(panel.MouseFilter == Control.MouseFilterEnum.Ignore && row.MouseFilter == Control.MouseFilterEnum.Ignore &&
              row.Children.Except([button]).All(x=>x.MouseFilter == Control.MouseFilterEnum.Ignore) &&
              button.FocusMode == Control.FocusModeEnum.None, "保留营火交互");
        Check(!panel.Disposed && panel.Timer is { Seconds:20, Timeout:not null }, "关闭计时");
        if (close) button.Click(); else panel.Timer!.Timeout!();
        Check(panel.Disposed, "收信");
    }
    static async Task Camp()
    {
        foreach (int hp in new[] { 1, 61, 64, 70, 72 })
        {
            var p = Start();
            p.Creature.CurrentHp = hp;
            var t = await Take(p);
            Check(t.Rarity == RelicRarity.Event && !t.IsAllowedInShops && !t.IsAllowedAtNeow(p) &&
                  !t.IsUsedUp && t.Status == RelicStatus.Normal, "事件专属船票");
            Check(await Take(p) == t, "不重复发放");
            Calls("obtain L10");
            await t.AfterRoomEntered(new AbstractRoom());
            Check(!t.TicketTurned && t.Flashes == 0, "普通房间");
            var fire = new RestSiteRoom();
            var host = new NRestSiteRoom();
            Probe.DuringHeal = async () => {
                Probe.DuringHeal = null;
                Check(t.IsUsedUp && t.Status == RelicStatus.Disabled, "先翻票再治疗");
                await Task.Yield();
                await t.AfterRoomEntered(fire);
                Rest(fire,p.RunState,host);
                Check(host.Children.Count == 0, "治疗中不提前读信");
            };
            await t.AfterRoomEntered(fire);
            Check(t.TicketTurned && t.IsUsedUp && t.Status == RelicStatus.Disabled && t.Flashes == 1, "翻面并失效");
            Check(p.Creature.CurrentHp == Math.Min(hp + 8,72), "治疗不溢出");
            Rest(fire,p.RunState,null);
            Rest(new RestSiteRoom(),p.RunState,host);
            LocalContext.Local = null;
            Rest(fire,p.RunState,host);
            LocalContext.Local = p;
            Rest(fire,new RunState(),host);
            Check(host.Children.Count == 0, "其他营火或其他玩家不消耗信件");
            Rest(fire,p.RunState,host);
            Rest(fire,p.RunState,host);
            Panel(host,hp < 72);
            await t.AfterRoomEntered(fire);
            await t.AfterRoomEntered(new RestSiteRoom());
            var win = new NGameOverScreen();
            p.RunState.CurrentRoom = new AbstractRoom { IsVictoryRoom = true };
            Over(p.RunState,win);
            Check(win.Children.Count == 0 && t.Flashes == 1, "翻过的票不再读信");
            if (hp == 72) Calls("obtain L10");
            else Calls("obtain L10","heal 8 anim=False");
        }
        var remote = Start();
        var ticket = await Take(remote);
        remote.Creature.CurrentHp = 0;
        var room = new RestSiteRoom();
        await ticket.AfterRoomEntered(room);
        Check(!ticket.TicketTurned && remote.Creature.CurrentHp == 0, "死亡不消耗");
        remote.Creature.CurrentHp = 30;
        LocalContext.Local = new Player();
        await ticket.AfterRoomEntered(room);
        Check(remote.Creature.CurrentHp == 38 && ticket.IsUsedUp && !ticket.TakeLetter(room), "远端结算不投递本地信件");
        Calls("obtain L10","heal 8 anim=False");
    }

    static async Task Saved()
    {
        // 按标注选择属性，模拟持久化数据的读写边界，不序列化运行时对象图。
        var field = typeof(L10).GetProperties().Single(p => p.IsDefined(typeof(SavedPropertyAttribute)));
        Check(field.Name == "TicketTurned" && field.PropertyType == typeof(bool) &&
              field.GetMethod!.IsPublic && field.SetMethod!.IsPublic, "船票公开存档标识");
        L10 Reload(L10 old)
        {
            var data = JsonSerializer.Serialize(new Dictionary<string,object?> { [field.Name] = field.GetValue(old) });
            var copy = new L10 { Owner = old.Owner, TicketTurned = !old.TicketTurned };
            field.SetValue(copy,JsonSerializer.Deserialize<Dictionary<string,bool>>(data)![field.Name]);
            old.Owner.Relics.Clear();
            old.Owner.Relics.Add(copy);
            return copy;
        }
        var p = Start();
        var active = Reload(await Take(p));
        Check(!active.IsUsedUp && active.Status == RelicStatus.Normal, "正面读档恢复可用");
        var room = new RestSiteRoom();
        await active.AfterRoomEntered(room);
        var spent = Reload(active);
        Check(spent.IsUsedUp && spent.Status == RelicStatus.Disabled, "背面读档仍为失效");
        var host = new NRestSiteRoom();
        Rest(room,p.RunState,host);
        await spent.AfterRoomEntered(room);
        Rest(room,p.RunState,host);
        Check(host.Children.Count == 0 && spent.Flashes == 0 && active.TakeLetter(room), "读取旧进度不复用待展示房间");
        Check(await Take(p) == spent && spent.IsUsedUp, "重复获得不激活旧票");
        Calls("obtain L10","heal 8 anim=False");
    }

    static async Task Victory()
    {
        foreach (string scene in new[] { "missing", "defeat", "abandoned", "party", "remote", "noUI", "noTicket", "win", "win0" })
        {
            var p = Start();
            var t = scene == "noTicket" ? null : await Take(p);
            int hp = p.Creature.CurrentHp = scene is "win0" or "defeat" ? 0 : 21;
            var run = p.RunState;
            run.CurrentRoom = scene == "missing" ? null : new AbstractRoom { IsVictoryRoom = scene != "defeat" };
            if (scene == "party") run.Players.Add(new Player());
            if (scene == "remote") LocalContext.Local = null;
            if (scene == "abandoned") RunManager.Instance.IsAbandoned = true;
            var host = new NGameOverScreen();
            for (int i=0;i<2;i++) Over(run,scene == "noUI" ? null : host);
            if (scene is "win" or "win0") {
                Check(t is { IsUsedUp:true, Status:RelicStatus.Disabled }, "通关翻票");
                Panel(host,false);
            }
            else Check(host.Children.Count == 0 && t?.TicketTurned != true, "不触发回顾 " + scene);
            Check(p.Creature.CurrentHp == hp && Probe.Calls.All(x => x == "obtain L10"), "终局绝不治疗");
        }
    }
}
