using Godot;
using MegaCrit.Sts2.Core.Helpers;
using MegaCrit.Sts2.Core.Nodes;
using MegaCrit.Sts2.Core.Nodes.Rooms;

internal sealed partial class CueSpec
{
    private readonly Desk d = new(friends: 1, enemies: 3) { PickMax = false, ForceAsync = false };
    private readonly NCombatRoom room = new();
    private readonly NCreature actor;
    private readonly Node2D puppet, teammate;
    private readonly NCreature[] targets;
    private int checks;

    private CueSpec()
    {
        NCombatRoom.Instance = room;
        actor = room.Add(d.Me, 15, 30);
        puppet = actor.Visuals.Puppet!;
        teammate = room.Add(d.Players[1].Creature, 45, 50).Visuals.Puppet!;
        targets = d.Enemies.Select((e, i) => room.Add(e, 700 + 133 * i, 200 - 12 * i)).ToArray();

        // 桌面命令会在逐个目标扣血后通知 OnHit。这里的实打样本均无溢伤；
        // 转移、死亡、取整为零等边界在 Results 中单独提供明确的结果对象。
        var hp = d.Enemies.ToDictionary(c => c, c => c.CurrentHp);
        d.OnHit = hit =>
        {
            var lost = hp[hit.Victim] - hit.Victim.CurrentHp;
            hp[hit.Victim] = hit.Victim.CurrentHp;
            var result = new DamageResult(hit.Victim)
            {
                UnblockedDamage = lost, BlockedDamage = (int)hit.Base - lost,
                WasFullyBlocked = hit.Base > 0 && lost == 0, WasTargetKilled = !hit.Victim.IsAlive
            };
            var task = d.H.AfterDamageGiven(d.Ctx, hit.Card?.Owner.Creature ?? d.Me,
                result, hit.Prop, hit.Victim, hit.Card);
            if (!task.IsCompletedSuccessfully) throw new InvalidOperationException("视觉回调增加了等待");
        };
    }

    public static async Task Main()
    {
        var scene = new CueSpec();
        await scene.SceneResponses();
        var wings = new CueSpec { checks = scene.checks };
        await wings.WingResponses();
        var fresh = new CueSpec { checks = wings.checks };
        await fresh.d.Start();
        await fresh.Sweep(6);
        await fresh.Dragon();
        var test = new CueSpec { checks = fresh.checks };
        await test.TriggerCards();
        await test.MultipleTargets();
        test.Results();
        await test.FailurePaths();
        Console.WriteLine($"CUE_OK  {test.checks} 次断言。留白源码与场景替身，不启动游戏或加载模组。");
    }

    private void Check(bool ok, string why)
    {
        ++checks;
        if (!ok) throw new InvalidOperationException(why);
    }

    private void Signal(Node host, int index, string name, params object[] expected)
    {
        Check(host.Events.Count > index, $"缺少第 {index + 1} 次调用 {name}");
        var actual = host.Events[index];
        Check(actual.Name == name && actual.Args.SequenceEqual(expected),
            $"预期 {name}({string.Join(", ", expected)})，实际 {actual.Name}({string.Join(", ", actual.Args)})");
    }

    private void Impact(int index, string code, int where, bool blocked = false, bool fatal = false)
        => Signal(puppet, index, "cue_impact", code, room.CombatVfxContainer,
            targets[where].VfxSpawnPosition, blocked, fatal);

    private void Deliver(DamageResult result, Creature? dealer, CardModel? card)
    {
        var task = d.H.AfterDamageGiven(d.Ctx, dealer, result, ValueProp.Move, d.E, card);
        Check(task.IsCompletedSuccessfully, "命中回调必须同步完成");
    }

    private async Task TriggerCards()
    {
        await d.Start();
        Check(puppet.Events.Count == 0 && teammate.Events.Count == 0, "回合开始时不应凭空发出牌信号");
        d.P.Give<L01>();
        d.T.Pending = Seal.Claw;
        await d.Play<B01>(plus: true, repeats: 2);
        Signal(puppet, 0, "cue_card", "B01", 1, 1, true);
        Impact(1, "B01", 0);
        Signal(puppet, 2, "cue_card", "B01", 0, 0, true);
        Impact(3, "B01", 0);
        Check(puppet.Events.Count == 4 && d.Hits.Count == 3, "重放各命中一次，无牌来源的追击不重复触发");
        Check(d.T.Pending == Seal.Empty, "显示原结不能改变已消耗的结");
        puppet.Events.Clear();
        d.T.Pending = Seal.Claw;
        await d.Play<B02>();
        Signal(puppet, 0, "cue_card", "B02", 1, 2, false);
        d.T.Pending = Seal.Wing;
        await d.Play<B02>(auto: true);
        Signal(puppet, 1, "cue_card", "B02", 0, 0, false);
        Check(d.T.Pending == Seal.Wing, "自动出牌保留翼结");
        await d.Play<B02>();
        Signal(puppet, 2, "cue_card", "B02", 2, 1, false);
        d.T.Pending = Seal.Wing;
        await d.Play<B01>();
        Signal(puppet, 3, "cue_card", "B01", 2, 2, false);
        Impact(4, "B01", 0);
        puppet.Events.Clear();
    }

    private async Task Dragon()
    {
        puppet.Events.Clear();
        await d.Play<R26>(plus:true);
        Signal(puppet, 0, "cue_card", "R26", 0, 0, true);
        Check(puppet.Events.Count == 1, "三费变身只发一次起手，不凭空打击");
        puppet.Events.Clear();
    }

    private async Task Sweep(int damage)
    {
        d.E.Block = damage;
        d.Enemies[1].Block = damage + 11;
        d.Enemies[2].Block = 2;
        await d.Play<C02>();
        Signal(puppet, 0, "cue_card", "C02", 0, 0, false);
        Impact(1, "C02", 0, blocked: true);
        Impact(2, "C02", 1, blocked: true);
        Impact(3, "C02", 2);
        Check(puppet.Events.Count == 4 && d.E.Block == 0 && d.Enemies[1].Block == 11,
              "群攻的刚好全挡、余盾和部分格挡");
        Check(d.Enemies[2].Block == 0 && d.Hits.TakeLast(3).All(hit => hit.Base == damage),
              "三次命中均使用解结后的实际数值");
    }

    private async Task MultipleTargets()
    {
        Check(d.T.Turned, "刚才的打击已解开翼结");
        await Sweep(9);
        foreach (int index in new[] { 2, 0, 0 }) d.EnemyOrder.Enqueue(index);
        await d.Play<U13>();
        Impact(5, "U13", 2);
        Impact(6, "U13", 0);
        Impact(7, "U13", 0);
        Check(puppet.Events.Count == 8 && d.EnemyOrder.Count == 0, "随机目标可连续两次指向同一敌人");
        await d.Play<R03>(cost: 0);
        Check(puppet.Events.Count == 9 && puppet.Events[^1].Name == "cue_card", "零费 X 只发出牌信号");
        var other = d.Players[1];
        await d.Play<B01>(owner: other);
        Signal(teammate, 0, "cue_card", "B01", 0, 0, false);
        Signal(teammate, 1, "cue_impact", "B01", room.CombatVfxContainer, targets[0].VfxSpawnPosition, false, false);
        Check(puppet.Events.Count == 9, "两名留白各用自己的节点");
        other.Character = new object();
        await d.Play<B01>(owner: other);
        Check(teammate.Events.Count == 2 && puppet.Events.Count == 9, "其他角色拿留白牌时不触发");
        puppet.Events.Clear();
    }

    private void Results()
    {
        var card = d.P.Card<B01>();
        var redirected = new DamageResult(d.Enemies[2]) { UnblockedDamage = 5 };
        Deliver(redirected, d.Me, card);
        Deliver(redirected, d.Me, card);
        Impact(0, "B01", 2);
        Check(puppet.Events.Count == 1, "转移后按真实承受者出现，同一对象不重复");
        Deliver(redirected with { }, d.Me, card);
        Impact(1, "B01", 2);
        Check(puppet.Events.Count == 2, "相同数值的两个独立结果不能合并");
        Deliver(new DamageResult(d.E) { WasFullyBlocked = true }, d.Me, card);
        Impact(2, "B01", 0, blocked: true);
        Deliver(new DamageResult(d.E), d.Me, card);
        Deliver(new DamageResult(d.Me) { UnblockedDamage = 1 }, d.Me, card);
        Deliver(redirected with { }, null, card);
        Deliver(redirected with { }, d.Me, null);
        Deliver(redirected with { }, d.Me, d.P.Card<MegaCrit.Sts2.Core.Models.Cards.Dazed>());
        Deliver(redirected with { }, d.Me, d.Players[1].Card<B01>());
        Deliver(redirected with { }, new Creature(d) { Player = d.P }, card);
        Check(puppet.Events.Count == 3, "跳过无伤害、友军、缺失来源、外来牌及非本体");
        var dead = d.Enemies[2];
        dead.CurrentHp = 0;
        room.Dying.Add(dead, room.Active[dead]);
        room.Active.Remove(dead);
        Deliver(new DamageResult(dead) { UnblockedDamage = 4, WasTargetKilled = true }, d.Me, card);
        Impact(3, "B01", 2, fatal: true);
        room.Dying.Clear();
        Deliver(redirected with { }, d.Me, card);
        Check(puppet.Events.Count == 4, "已移出场景的死亡目标无着弹");
        puppet.Events.Clear();
    }

    private async Task FailurePaths()
    {
        var hit = new DamageResult(d.E) { UnblockedDamage = 6 };
        async Task Quiet(string reason)
        {
            var attempts = puppet.Attempts;
            var model = d.P.Card<B01>();
            await d.H.BeforeCardPlayed(new CardPlay(model, d.E, new(1, 1)));
            Deliver(hit with { }, d.Me, model);
            Check(puppet.Events.Count == 0 && puppet.Attempts == attempts, reason);
        }
        room.Mode = CombatRoomMode.VisualOnly;
        await Quiet("仅展示");
        room.Mode = CombatRoomMode.FinishedCombat;
        await Quiet("战斗已结束");
        room.Mode = CombatRoomMode.ActiveCombat;
        NCombatRoom.Instance = null;
        await Quiet("无房间");
        NCombatRoom.Instance = room;
        NonInteractiveMode.IsActive = true;
        await Quiet("非交互运行");
        NonInteractiveMode.IsActive = false;
        DisplayServer.Name = "headless";
        await Quiet("无头");
        DisplayServer.Name = "window";
        NGame.MainThread = false;
        await Quiet("非主线程");
        NGame.MainThread = true;
        actor.Visuals.Puppet = null;
        await Quiet("缺少骨骼");
        actor.Visuals.Puppet = puppet;
        puppet.Api.Clear();
        await Quiet("未挂载方法");
        puppet.Api["cue_card"] = 3;
        puppet.Api["cue_impact"] = 4;
        await Quiet("方法参数数量不符");
        puppet.Api["cue_card"] = 4;
        puppet.Api["cue_impact"] = 5;
        foreach (var n in new Node[] { room, actor, actor.Visuals, puppet })
        {
            n.Valid = false;
            await Quiet("已释放");
            n.Valid = true;
            n.Queued = true;
            await Quiet("等待释放");
            n.Queued = false;
            n.Ready = false;
            await Quiet("未就绪");
            n.Ready = true;
            n.InTree = false;
            await Quiet("已离开场景树");
            n.InTree = true;
        }
        var card = d.P.Card<B01>();
        var marker = targets[0].Visuals.VfxSpawnPosition;
        foreach (var node in new Node[] { targets[0], targets[0].Visuals, marker, room.CombatVfxContainer })
        {
            node.Valid = false;
            Deliver(hit with { }, d.Me, card);
            node.Valid = true;
            node.Queued = true;
            Deliver(hit with { }, d.Me, card);
            node.Queued = false;
        }
        marker.GlobalPosition = new Vector2(float.NaN, 0);
        Deliver(hit with { }, d.Me, card);
        marker.GlobalPosition = new Vector2(700, 200);
        Check(puppet.Events.Count == 0, "失效目标、容器与非法坐标");
        puppet.ThrowCall = true;
        int hp = d.E.CurrentHp, attempts = puppet.Attempts;
        await d.Play<B01>();
        Check(puppet.Events.Count == 0 && puppet.Attempts == attempts + 2 && d.E.CurrentHp < hp,
              "脚本异常不改变正常命中");
        puppet.ThrowCall = false;
        var play = new CardPlay(card, d.E, new(1, 1));
        await d.H.BeforeCardPlayed(play);
        await d.H.BeforeCardPlayed(play);
        Check(puppet.Events.Count == 1, "同一出牌通知只显示一次");
        await d.H.BeforeCardPlayed(play with { });
        Check(puppet.Events.Count == 2, "相同内容的新出牌独立触发");
        Deliver(hit with { }, d.Me, card);
        Impact(2, "B01", 0);
    }
}
