using Godot;
using MegaCrit.Sts2.Core.Helpers;
using MegaCrit.Sts2.Core.Nodes;
using MegaCrit.Sts2.Core.Nodes.Rooms;

internal sealed partial class CueSpec
{
    private async Task WingResponses()
    {
        await d.Start();
        var me=d.Me;
        var ally=d.Players[1].Creature;
        int entered=checks;
        void Observe(Creature target, int n=5)
        {
            var reply=d.H.BeforeBlockGained(target,n,ValueProp.Move,null);
            Check(reply.IsCompletedSuccessfully, "订阅过程不能阻塞格挡");
        }
        void ImpactOn(DamageResult damage, Creature? enemy)
        {
            var reply=d.H.AfterDamageReceived(d.Ctx,me,damage,ValueProp.Move,enemy,null);
            Check(reply.IsCompletedSuccessfully,"挡击不能产生额外等待");
        }

        foreach(var host in new[]{puppet,teammate})
        {
            host.Api["cue_ward"]=1;
            host.Api["cue_parry"]=1;
        }
        Observe(me,0);
        Check(me.Watchers==0,"零格挡请求不监听");
        NonInteractiveMode.IsActive=true;
        Observe(me);
        NonInteractiveMode.IsActive=false;
        NGame.MainThread=false;
        Observe(me);
        NGame.MainThread=true;
        DisplayServer.Name="headless";
        Observe(me);
        DisplayServer.Name="window";
        room.Mode=CombatRoomMode.VisualOnly;
        Observe(me);
        room.Mode=CombatRoomMode.ActiveCombat;
        Check(me.Watchers==0,"非战斗或模拟时不监听");
        Observe(d.E);
        Check(d.E.Watchers==0,"敌人没有护翼");
        Observe(me);
        Signal(puppet,0,"cue_ward",false);
        Observe(me);
        Check(me.Watchers==1 && puppet.Events.Count==1,"预报增益不等于加上格挡");
        me.Block=11;
        Signal(puppet,1,"cue_ward",true);
        me.Block=17;
        me.Block=7;
        Check(puppet.Events.Count==2,"格挡叠加和普通扣减不重播起手");

        var deflect=new DamageResult(me){BlockedDamage=10,WasFullyBlocked=true};
        ImpactOn(deflect,d.E);
        ImpactOn(deflect,d.E);
        Signal(puppet,2,"cue_parry",1);
        Check(puppet.Events.Count==3 && me.Block==7,"同一结果不重复，不修改数值");

        me.Block=0;
        Signal(puppet,3,"cue_ward",false);
        ImpactOn(new DamageResult(me){BlockedDamage=7,WasFullyBlocked=true,WasBlockBroken=true},d.E);
        Signal(puppet,4,"cue_parry",2);
        me.Block=4;
        me.Block=0;
        ImpactOn(new DamageResult(me){BlockedDamage=4,UnblockedDamage=3,WasBlockBroken=true},d.E);
        Signal(puppet,7,"cue_parry",3);
        me.Block=4;
        me.Block=0;
        Signal(puppet,9,"cue_ward",false);
        ImpactOn(new DamageResult(me){UnblockedDamage=5},d.E);
        ImpactOn(new DamageResult(me){WasFullyBlocked=true},d.E);
        ImpactOn(new DamageResult(me){BlockedDamage=1},me);
        ImpactOn(new DamageResult(me){BlockedDamage=1},null);
        ImpactOn(new DamageResult(me){BlockedDamage=2,WasTargetKilled=true},d.E);
        Check(puppet.Events.Count==10,"花费、清空、无伤、自损和致命击不假报破防");

        Observe(ally);
        ally.Block=8;
        ImpactOn(new DamageResult(ally){BlockedDamage=1},d.E);
        Signal(teammate,2,"cue_parry",1);
        Check(puppet.Events.Count==10 && ally.Watchers==1,"转移按实际承伤者，不能串角色");
        teammate.ExitTree();
        Check(ally.Watchers==0,"退出场景释放订阅");
        ally.Block=0;
        Check(teammate.Events.Count==3,"已释放的同伴不再播放");

        puppet.ThrowCall=true;
        me.Block=2;
        puppet.ThrowCall=false;
        Observe(me);
        Signal(puppet,10,"cue_ward",true);
        puppet.Api["cue_parry"]=3;
        ImpactOn(new DamageResult(me){BlockedDamage=4},d.E);
        Check(puppet.Events.Count==11,"错误的脚本签名不可调用");
        puppet.Api["cue_parry"]=1;
        puppet.Queued=true;
        me.Block=0;
        Check(puppet.Events.Count==11,"即将释放的节点不再播放");
        puppet.ExitTree();
        Check(me.Watchers==0,"退出战斗移除观察者");
        var replacement=room.Add(me,120,80).Visuals.Puppet!;
        Observe(me);
        Check(me.Watchers==0,"没有接口的皮肤保留原演出");
        replacement.Api["cue_ward"]=1;
        me.Block=6;
        Observe(me);
        Signal(replacement,0,"cue_ward",true);
        Check(me.Watchers==1,"恢复存档或替换节点可以读到已有格挡");
        replacement.ExitTree();
        Check(me.Watchers==0,"替换节点清理");
        Console.WriteLine($"WING_BRIDGE_OK {checks-entered} assertions");
    }
}
