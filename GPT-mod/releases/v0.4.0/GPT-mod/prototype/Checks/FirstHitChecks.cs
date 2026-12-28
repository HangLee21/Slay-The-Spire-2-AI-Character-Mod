internal static partial class Program
{
    // 原始段数、真正接到命中命令时的易伤、抵消层数与标记归属分别核对。
    private static async Task HitMatrix()
    {
        foreach (var asyncApply in new[]{false,true})
        for (int melt=0;melt<=2;melt++)
        for (int marks=0;marks<=2;marks++)
        for (int artifacts=0;artifacts<=4;artifacts++)
        foreach (int pre in new[]{0,1})
        {
            _case=$"化雪×{melt} 指路×{marks} 人工制品×{artifacts} 既有易伤×{pre} 异步={asyncApply}";
            var d=new Desk(friends:2){ ForceAsync=asyncApply };
            await d.Start();
            for (int i=0;i<melt;i++) await d.Play<U25>();
            if (pre>0) await PowerCmd.Apply<VulnerablePower>(d.Ctx,d.E,pre,d.Me,null);
            d.E.Artifacts=artifacts;
            // 同队者各自留下，自己的标记永远不由自己消费。
            for (int i=1;i<=marks;i++) Ink.Mark(d.Players[i],d.E,1);
            Ink.Mark(d.P,d.E,1);
            await d.Play<R02>();
            var amount=pre+Math.Max(0,melt+marks-artifacts);
            Eq(d.Hits.Count,3+Math.Min(amount,4),"白虹命中段数");
            Is(d.Hits.All(h=>h.Vulnerable==amount),"首段前生效，多段不重复");
            Eq(d.E.Artifacts,Math.Max(0,artifacts-melt-marks),"逐层抵消");
            Eq(d.T.Melt.Sum(),0,"化雪消耗完毕");
            Eq(d.T.Marks[d.E].Sum(),1,"自己标记留给同伴");
            Is(d.Players.Skip(1).All(p=>!Ink.For(p).Marks.ContainsKey(d.E)),"队友标记仅消费一次");
            Eq(d.T.Beats.Count,0,"前置段数逻辑已结束");
        }
    }

    private static async Task VariableHitTargets()
    {
        var d=new Desk(friends:1,enemies:3){ForceAsync=true};
        var ally=d.Players[1];
        await d.Start();
        await d.Play<U25>();
        await d.Play<M03>(owner:ally,target:d.Enemies[2]);
        Eq(d.T.Melt.Sum(),1,"队友打出不消耗自己的化雪");
        await d.Play<R03>(cost:0);
        Eq(d.T.Melt.Sum(),0,"X0 仍消耗下一张攻击条件");
        Eq(d.Hits.Count,1,"X0 无攻击段");
        Is(d.Enemies.All(c=>!c.HasPower<VulnerablePower>()),"X0 无目标挂层");
        Eq(Ink.For(ally).Marks.Count,1,"未命中不动队友指路");
        await d.Play<U25>();
        d.EnemyOrder.Enqueue(1);
        d.EnemyOrder.Enqueue(1);
        d.EnemyOrder.Enqueue(0);
        await d.Play<U13>();
        Seq(d.Hits.Skip(1).Select(h=>h.Victim),d.Enemies[1],d.Enemies[1],d.E);
        Seq(d.Hits.Skip(1).Select(h=>h.Vulnerable),1,1,1);
        Eq(d.Guards.Last().Amount,4m,"回雪三击分中两名，合并给四挡");
        Eq(d.Enemies[2].GetPowerAmount<VulnerablePower>(),0,"随机未命中者不挂层");
        Eq(Ink.For(ally).Marks.Count,1,"随机未命中不移除标记");
        await d.Play<U25>();
        await d.Play<R04>();
        Seq(d.Hits.TakeLast(9).Select(h=>h.Vulnerable),2,2,2,2,2,2,2,2,2);
        Seq(d.Hits.TakeLast(9).Select(h=>h.Base),9m,9m,9m,19m,19m,19m,9m,9m,9m);
        Eq(Ink.For(ally).Marks.Count,0,"群体命中消费指定敌人标记");
        await d.Play<U25>();
        await d.Play<C05>(repeats:2);
        Seq(d.Hits.TakeLast(4).Select(h=>h.Vulnerable),3,3,3,3);
        await d.Play<U25>();
        await d.Play<C05>(auto:true);
        Eq(d.T.Melt.Sum(),0,"自动打出的攻击也领取化雪");
        Eq(d.E.GetPowerAmount<VulnerablePower>(),4,"自动多段只触发一次");
        await d.Play<U25>();
        Ink.Mark(ally,d.E,2);
        await d.Finish();
        await d.Start();
        await d.Play<B01>();
        Eq(d.Hits.Last().Vulnerable,4,"未用的化雪和指路均不跨回合");

        d=new Desk(friends:1,enemies:2);
        await d.Start();
        var friend=d.Players[1];
        await d.Play<M03>(target:d.E);
        await d.Play<M03>(target:d.E);
        Eq(d.T.Marks[d.E].Sum(),2,"同一人重复指路可累积");
        await d.Play<C05>();
        Eq(d.E.GetPowerAmount<VulnerablePower>(),0,"本人的下一张攻击不触发指路");
        d.E.Artifacts=1;
        await d.Play<C05>(owner:friend);
        Seq(d.Hits.TakeLast(2).Select(h=>h.Vulnerable),1,1);
        Eq(d.T.Marks.Count,0,"同队多段已消费标记");
        d.Enemies[1].CurrentHp=1;
        await d.Play<M03>(target:d.Enemies[1]);
        Is(!d.T.Marks.ContainsKey(d.Enemies[1]),"致死指路不贴标记");
    }

    private static async Task PrefixBoundary()
    {
        var d=new Desk(friends:1,enemies:2){ForceAsync=true};
        await d.Start();
        var outsider=d.Players[1];
        outsider.Character=new object();
        var external=new CardModel(1,CardType.Attack,CardRarity.Common,TargetType.AnyEnemy) { Owner=outsider };
        var play=new CardPlay(external,d.E,new(1,1));
        Ink.Mark(d.P,d.E,1);
        await d.H.BeforeCardPlayed(play);
        var rows=new[]{new DamageTargetData(d.E)};
        await CreatureCmd.Damage(d.Ctx,rows,2,ValueProp.Move,outsider.Creature,d.P.Card<C01>(),play,default);
        Eq(d.E.GetPowerAmount<VulnerablePower>(),0,"来源不符不抢标记");
        await Ink.Ping(d.Ctx,outsider,1,d.E);
        Eq(d.T.Marks.Count,1,"固定伤害不抢标记");
        int iterations=0;
        IEnumerable<DamageTargetData> Once()
        {
            if (++iterations>1) throw new InvalidOperationException("首次命中重复枚举目标");
            yield return new(d.E);
            yield return new(d.E);
            yield return new(d.Me);
        }
        await CreatureCmd.Damage(d.Ctx,Once(),2,ValueProp.Move,outsider.Creature,external,play,default);
        Eq(iterations,1,"惰性目标只枚举一次");
        Eq(d.T.Marks.Count,0,"跨色队友成功消费标记");
        Eq(d.E.GetPowerAmount<VulnerablePower>(),1,"同一批重复目标只挂一次");
        Eq(d.Me.GetPowerAmount<VulnerablePower>(),0,"不向玩家挂层");
        await d.H.AfterCardPlayed(d.Ctx,play);
        Ink.Mark(d.P,d.E,1);
        await CreatureCmd.Damage(d.Ctx,rows,2,ValueProp.Move,outsider.Creature,external,play,default);
        Eq(d.T.Marks.Count,1,"已关闭出牌的迟到伤害不抢标记");
        Eq(Ink.For(outsider).Beats.Count,0,"跨色出牌已关闭");
    }
}
