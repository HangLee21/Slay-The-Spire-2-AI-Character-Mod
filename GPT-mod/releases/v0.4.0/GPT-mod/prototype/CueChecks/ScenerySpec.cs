using Godot;
using MegaCrit.Sts2.Core.Combat;
using MegaCrit.Sts2.Core.Helpers;
using MegaCrit.Sts2.Core.Nodes;
using MegaCrit.Sts2.Core.Nodes.Rooms;
using MegaCrit.Sts2.Core.Rooms;

namespace Godot
{
    public sealed class Timer : Node
    {
        public string Name = "";
        public double WaitTime;
        public bool Autostart, OneShot;
        public event Action? Timeout;
        public void Tick() => Timeout?.Invoke();
    }
}

internal sealed partial class CueSpec
{
    private async Task SceneResponses()
    {
        await d.Start();
        for (int i = 0; i <= 6; i++)
        {
            d.E.Powers[typeof(VulnerablePower)] = new VulnerablePower { Owner = d.E, Amount = i };
            d.E.CurrentHp = 500;
            d.E.Block = 0;
            int total = d.Hits.Count;
            puppet.Events.Clear();
            await d.Play<R02>(plus:i % 2 == 1);
            int actual = 3 + Math.Min(4,i);
            Check(d.Hits.Count-total == actual, "白虹贯日结算数");
            Check(puppet.Events.Count(e => e.Name == "cue_impact" && (string)e.Args[0] == "R02") == actual,
                "白虹贯日受击数缺段");
            Check(puppet.Events.Count(e => e.Name == "cue_card") == 1, "一个起手");
        }
        d.E.Powers.Clear();
        d.E.Block = 100;
        puppet.Events.Clear();
        await d.Play<R02>();
        Check(puppet.Events.Count(e => e.Name == "cue_impact" && (bool)e.Args[3]) == 3, "格挡保留原有盾击");
        puppet.Events.Clear();
        Console.WriteLine("SUN_CUES_OK  易伤 0 至 6，完整挡住三段。");

        puppet.Api["cue_scenery"] = 1;
        teammate.Api["cue_scenery"] = 1;
        InkHooks.AttachScenery(actor.Visuals);
        Godot.Timer watcher = actor.Visuals.Pulse!;
        Check(watcher is { Autostart: true, OneShot: false, WaitTime: .10 }, "场景时钟");
        void Expect(Node2D host, int bits)
        {
            int before = host.Events.Count;
            watcher.Tick();
            Signal(host, before, "cue_scenery", bits);
            for (int i = 0; i < 14; i++) watcher.Tick();
            Check(host.Events.Count == before + 1, "重复发送同一场景");
        }
        void Quiet()
        {
            var before = puppet.Events.Count;
            watcher.Tick();
            Check(puppet.Events.Count == before, "发送了错误场景");
        }
        const int dragon = 1 << 16;
        d.Aura<AuraA02>(owner: d.Players[1]);
        Expect(puppet, 0);
        d.Me.CanReceivePowers = false;
        await d.Play<R26>();
        Quiet();
        d.Me.CanReceivePowers = true;
        await d.Play<R26>(plus:true);
        Expect(puppet, dragon);
        d.Me.Powers[typeof(AuraR26)].Amount = 2;
        Quiet();
        d.Me.Powers[typeof(AuraR26)].Amount = 0;
        Expect(puppet, 0);
        var bits = 0;
        void Add<T>(int n) where T : InkPower, new()
        {
            d.Aura<T>();
            bits |= 1 << n;
            Expect(puppet, bits);
        }
        Add<AuraU28>(0);
        Add<AuraU29>(1);
        Add<AuraU30>(2);
        Add<AuraU31>(3);
        Add<AuraU32>(4);
        Add<AuraU33>(5);
        Add<AuraU34>(6);
        Add<AuraU35>(7);
        Add<AuraR18>(8);
        Add<AuraR19>(9);
        Add<AuraR20>(10);
        Add<AuraR21>(11);
        Add<AuraR22>(12);
        Add<AuraR23>(13);
        Add<AuraR24>(14);
        Add<AuraR25>(15);
        Add<AuraR26>(16);
        Add<AuraA02>(17);
        Add<AuraM04>(18);
        Check(teammate.Events.Count == 0 && bits == 524287, "混入队友的场景");
        d.Me.Powers.Remove(typeof(AuraR20));
        bits &= ~(1 << 10);
        Expect(puppet, bits);
        d.Me.CurrentHp = 0; Expect(puppet, 0);
        d.Me.CurrentHp = 50; Expect(puppet, bits);
        room.Mode = CombatRoomMode.FinishedCombat; Expect(puppet, 0);
        room.Mode = CombatRoomMode.VisualOnly; Quiet();
        room.Mode = CombatRoomMode.ActiveCombat; Expect(puppet, bits);
        NCombatRoom.Instance = null; Expect(puppet, 0);
        NCombatRoom.Instance = room;
        NGame.MainThread = false; Quiet();
        NGame.MainThread = true;
        DisplayServer.Name = "headless"; Quiet();
        DisplayServer.Name = "window";
        NonInteractiveMode.IsActive = true; Quiet();
        NonInteractiveMode.IsActive = false;
        CombatManager.Instance.IsOverOrEnding = true; Quiet();
        CombatManager.Instance.IsOverOrEnding = false;
        puppet.Api["cue_scenery"] = 2; Quiet();
        puppet.Api["cue_scenery"] = 1;
        puppet.ThrowCall = true; Quiet(); puppet.ThrowCall = false;
        Expect(puppet, bits);
        var next = actor.Visuals.Puppet = new Node2D();
        next.Api["cue_scenery"] = 1;
        Expect(next, bits);
        actor.Visuals.Queued = true;
        d.Me.Powers.Clear();
        watcher.Tick();
        Check(next.Events.Count == 1, "向离场角色发出事件");
        Console.WriteLine("SCENERY_OK  19 种能力，阻止施加、叠层、移除、死亡、重入、队友与退出。");
    }
}
