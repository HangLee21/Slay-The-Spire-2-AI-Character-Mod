internal static partial class Program
{
    const string Id = "LIUBAI-AFTER_THE_SPIRE";
    static int Checks;
    static readonly JsonElement Story = LocString.Data("story");
    static void Check(bool pass, string why)
    {
        if (!pass) throw new Exception(why);
        Checks++;
    }
    static void Calls(params string[] expected) =>
        Check(Probe.Calls.SequenceEqual(expected), $"命令顺序应为 [{string.Join(", ", expected)}]，实际 [{string.Join(", ", Probe.Calls)}]");
    static Player Start(params CardModel[] cards)
    {
        Probe.Reset();
        var p = new Player();
        p.RunState.Players.Add(p);
        foreach (var c in cards) p.Deck.Add(c);
        LocalContext.Local = p;
        RunManager.Instance.IsAbandoned = false;
        NEventRoom.Instance = new();
        return p;
    }
    static AfterTheSpire Open(Player? owner)
    {
        var e = new AfterTheSpire { Owner = owner };
        e.Open();
        return e;
    }

    static void Entry()
    {
        var e = Open(null);
        Check(e.Acts is [Overgrowth, Underdocks], "事件池");
        Check(e.CustomInitialPortraitPath == "res://Liubai/art/story/E00.png", "初始插图");
        Check(e.Choices.Count == 3 && e.Choices.All(x => !x.Locked), "图鉴无拥有者");
        foreach (var act in new ActModel[] { new Overgrowth(), new Underdocks(), new ActModel() })
        foreach (int floor in new[] { 6, 7, 8 })
        foreach (int index in new[] { 0, 1 })
        foreach (int count in new[] { 0, 1, 2 })
        foreach (bool own in new[] { false, true })
        foreach (bool allowed in new[] { false, true })
        {
            var run = new RunState { Act = act, ActFloor = floor, CurrentActIndex = index, NativeAllowed = allowed };
            for (int i = 0; i < count; i++) run.Players.Add(new Player { Character = own ? new LiuBai() : new object() });
            bool expected = count == 1 && own && index == 0 && floor >= 7 && act.GetType() != typeof(ActModel) && allowed;
            Check(e.IsAllowed(run) == expected, $"准入 {act.GetType().Name} {floor}/{index} {count}人 留白={own} 可用={allowed}");
        }
    }

    static void Menu()
    {
        var ticket = LocString.Data("items").EnumerateArray().Single(x => x.GetProperty("id").GetString() == "L10");
        var entries = LocString.Data("events.source").EnumerateObject();
        var back = LocString.Data("extra.source").GetProperty("relics").EnumerateObject();
        foreach (var entry in entries.Concat(back))
        {
            string table = entry.Name.StartsWith(Id, StringComparison.Ordinal) ? "events" : "relics";
            Check(new LocString(table,entry.Name).GetFormattedText() == entry.Value.GetString(), "生成后文案 " + entry.Name);
        }
        var e = Open(Start(new B01()));
        Check(e.Choices[0] is { Automatic:false, Cost:4, Hints:[] }, "S01 费用和历史");
        Check(!e.Choices[1].Automatic && e.Choices[1].Hints.SequenceEqual([typeof(B03),typeof(B04)]), "S02 提示与历史");
        Check(e.Choices[2].Automatic && e.Choices[2].Hints.SequenceEqual([typeof(L10)]), "S03 提示与自动历史");
        Check(Open(Start(new B01 { IsRemovable = false })).Choices is [{ Locked:true }, { Locked:false }, _], "可变但不可移除");
        Check(Open(Start(new C01())).Choices is [{ Locked:false }, { Locked:true }, _], "可移除但不可变");
        foreach (var locale in new[] { "zhs", "eng" })
        {
            LocString.Locale = locale;
            string Text(string table, string key) => new LocString(table, key).GetFormattedText();
            void Match(string value, JsonElement src, string field)
                => Check(!string.IsNullOrWhiteSpace(value) && (locale != "zhs" || value == src.GetProperty(field).GetString()), $"{locale} 文案 {field}");
            Match(Text("events", Id + ".title"), Story, "title");
            Match(e.Page!.GetFormattedText(), Story, "text");
            Match(Text("relics", "LIUBAI-L10.back"), Story, "back");
            Match(Text("relics", "LIUBAI-L10.title"), ticket, "name");
            Match(Text("relics", "LIUBAI-L10.description"), ticket, "effect");
            Match(Text("relics", "LIUBAI-L10.flavor"), ticket, "flavor");
            Check(!string.IsNullOrWhiteSpace(Text("relics","LIUBAI-L10.close")), "船票收起按钮");
            foreach (bool empty in new[] { false, true })
            {
                var menu = empty ? Open(Start()) : e;
                for (int i = 0; i < 3; i++)
                {
                    var opt = menu.Choices[i];
                    var choice = Story.GetProperty("choices")[i];
                    bool locked = empty && i < 2;
                    var key = $"{Id}.pages.{(locked ? "LOCKED" : "INITIAL")}.options.S0{i+1}";
                    Check(opt.Key == key && opt.Locked == locked && opt.Model == menu, key);
                    Match(Text("events", opt.Key + ".title"), choice, "branch");
                    Match(Text("events", opt.Key + ".description"), choice, locked ? "condition" : "effect");
                    Match(Text("events", $"{Id}.pages.S0{i+1}.description"), choice, "end");
                }
            }
        }
        LocString.Locale = "zhs";
    }

    static void End(AfterTheSpire e, int n)
    {
        var p = e.Owner!;
        var key = $"S0{n}";
        Check(e.Finished && e.Page!.Key == $"{Id}.pages.{key}.description", key + " 结局页");
        Check(e.Page!.GetFormattedText() == Story.GetProperty("choices")[n-1].GetProperty("end").GetString(), key + " 正文");
        if (NEventRoom.Instance is { } room) Check(room.Portrait == $"story/E0{n}", key + " 插图");
        if (p.RunState.CurrentMapPointHistoryEntry is not { } history) return;
        if (n == 3) Check(history.EventChoices.Count == 0, "S03 应交给原生历史");
        else {
            var title = history.EventChoices.Single().Title;
            Check(history.NetId == p.NetId && title.Key == $"{Id}.pages.INITIAL.options.{key}.title", "历史应写入正确玩家");
            Check(title.GetFormattedText() == Story.GetProperty("choices")[n-1].GetProperty("branch").GetString(), "历史标题");
        }
    }

    static async Task Cancel()
    {
        foreach (var (n, reason) in new[] { (1,"cancel"),(1,"pile"),(1,"max"),(1,"protected"),
                                             (2,"cancel"),(2,"pile"),(2,"enchant"),(2,"eternal"),(2,"fixed") })
        {
            var c = new B02 { IsUpgraded = true };
            var p = Start(c);
            var e = Open(p);
            var old = e.Choices[n-1];
            var pending = new TaskCompletionSource<CardModel[]>(TaskCreationOptions.RunContinuationsAsynchronously);
            Probe.Answer = () => pending.Task;
            var wait = old.Use();
            Check(!wait.IsCompleted && !e.Finished && old.WasChosen, "选牌尚未确认");
            Check(Probe.Asked == p && Probe.Offered is [B02] &&
                  Probe.Prefs is { Count:1, Cancelable:true, RequireManualConfirmation:true } prefs &&
                  prefs.Prompt == (n == 1 ? "remove" : "transform"), "手动选择一张");
            Calls();
            switch (reason)
            {
                case "pile": p.Deck.Cards.Remove(c); c.Pile = new Deck(); break;
                case "max": p.Creature.MaxHp = p.Creature.CurrentHp = 4; break;
                case "protected": c.IsRemovable = false; break;
                case "enchant": c.Enchantment = new(); break;
                case "eternal": c.Keywords.Add(CardKeyword.Eternal); break;
                case "fixed": c.IsTransformable = false; break;
            }
            pending.SetResult(reason == "cancel" ? [] : [c]);
            await wait;
            Calls();
            Check(!e.Finished && e.Page!.Key == $"{Id}.pages.INITIAL.description" && NEventRoom.Instance!.Portrait is null, "退回原信 " + reason);
            Check(p.RunState.CurrentMapPointHistoryEntry!.EventChoices.Count == 0 && p.Relics.Count == 0, "取消无历史 " + reason);
            var retry = e.Choices[n-1];
            Check(retry != old && !retry.WasChosen && retry.Locked == (reason != "cancel"), "重算按钮 " + reason);
            if (reason == "cancel")
            {
                Probe.Answer = () => Task.FromResult<CardModel[]>([c]);
                await retry.Use();
                End(e, n);
            }
        }
    }

    static async Task Picks()
    {
        foreach (int hp in new[] { 1, 4, 5 })
        {
            var p = Start(new B01 { IsRemovable = false }, new C01());
            p.Creature.MaxHp = 5;
            p.Creature.CurrentHp = hp;
            var e = Open(p);
            Probe.Answer = () => Task.FromResult(Probe.Offered);
            await e.Choices[0].Use();
            End(e,1);
            Calls("remove C01","lose 4 source=null");
            Check(p.Deck.Cards is [B01] && p.Creature is { CurrentHp:1, MaxHp:1 }, "最大生命 5 允许移除");
        }
        foreach (int max in new[] { 1, 3, 4 })
        {
            var p = Start(new B01());
            p.Creature.MaxHp = p.Creature.CurrentHp = max;
            Check(Open(p).Choices is [{ Locked:true }, { Locked:false }, { Locked:false }], "最大生命下限");
        }
        foreach (var code in new[] { "B01", "B02" })
        foreach (var plus in new[] { false, true })
        {
            CardModel c = code == "B01" ? new B01() : new B02();
            c.IsUpgraded = plus;
            var other = new B02();
            var p = Start(new B01 { Enchantment = new() }, new B02 { Keywords = [CardKeyword.Eternal] },
                new B01 { IsTransformable = false }, new B03(), new B04(), new C01(), other, c);
            var original = p.Deck.Cards.ToArray();
            var e = Open(p);
            Probe.Answer = () => Task.FromResult<CardModel[]>([c]);
            await e.Choices[1].Use();
            End(e,2);
            Check(Probe.Offered.SequenceEqual([other,c]), "只展示未附魔且可变化的打击或防御");
            Check(p.Deck.Cards.Take(7).SequenceEqual(original.Take(7)) && c.Pile is null, "只变所选实例");
            string before = code, after = code == "B01" ? "B03" : "B04";
            if (plus) Calls($"upgrade {after} None", $"transform {before}+ {after}+");
            else Calls($"transform {before} {after}");
            Check(p.Deck.Cards.Last().Code == after + (plus ? "+" : ""), "新牌继承升级");
        }
        var bare = Start(new C01());
        bare.RunState.CurrentMapPointHistoryEntry = null;
        NEventRoom.Instance = null;
        Probe.Answer = () => Task.FromResult(Probe.Offered);
        var letter = Open(bare);
        await letter.Choices[0].Use();
        End(letter,1);
    }

    static async Task Main(string[] args)
    {
        if (args.Contains("--snapshots")) { await Snapshots(); return; }
        Entry();
        Menu();
        await Cancel();
        await Picks();
        await Camp();
        await Saved();
        await Victory();
        Console.WriteLine($"通过 {Checks} 项断言。含准入、文案、取消、换牌、营火、翻票保存、胜利回顾。");
    }
}
