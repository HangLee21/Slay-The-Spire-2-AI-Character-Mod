internal static partial class Program
{
    private static async Task DragonMemory()
    {
        foreach (var plus in new[]{false,true})
        {
            var d=new Desk(enemies:2){ForceAsync=plus};
            await d.Start();
            int hit=plus?4:3, block=plus?3:2;
            Eq(d.T.DragonForecast(),(0,0),"未上场没有预告");
            d.Me.CanReceivePowers=false;
            await d.Play<R26>(!plus);
            Eq(d.T.DragonForecast(),(0,0),"施加失败不记层");
            Is(!d.T.HasKnot,"白龙形态被阻止时不会系结");
            d.Me.CanReceivePowers=true;
            var power=await d.Play<R26>(plus);
            Eq(Ink.BaseCost(power),3,"白龙形态两版均需三费");
            Eq(d.T.DragonForecast(),(hit,block),"第一层从一开始");
            Eq(d.Hits.Count+d.Guards.Count,0,"上场无即时收益");
            Eq(d.T.Last,null,"形态不算攻技收笔");
            Eq(d.T.NextSeal,Seal.Claw,"无遗物也能主动留爪");
            await d.Finish(); await d.Start();
            await d.Play<B02>(auto:true);
            Eq(d.T.KnotsOpened,0,"自动牌不能替形态开结");
            Eq(d.T.DragonForecast(),(hit,block),"自动不走进度");
            await d.Finish(); await d.Start(); await d.ResetBlock(d.P);
            Eq(d.T.Pending,Seal.Claw,"没有主动收笔的回合继续留爪");
            await d.Finish(); await d.Start();
            Eq(d.T.DragonForecast(),(hit,block),"空过不走进度");
            await d.Play<B01>(repeats:2);
            Eq(d.T.Continuations,1,"多段重放本轮只记一次");
            Eq(d.T.Pivots,0,"纯续写不转意");
            Eq(d.T.DragonForecast(),(2*hit,2*block),"重放不会重复增长");
            Seq(d.Hits.Select(h=>h.Base),6m,4m,hit,hit,6m);
            Eq(d.Me.Block,0,"续写只给伤害");
            await d.Finish(); await d.Start(); await d.ResetBlock(d.P);
            d.P.ForbidDraw=true;
            await d.Play<B02>();
            Eq(d.T.Pivots,1,"禁抽仍然转意");
            Eq(d.T.KnotsOpened,2,"跨轮累计两次");
            Eq(d.Me.Block,5+2*block,"转意沿用续写的进度");
            Eq(d.Hits.Count,5,"转意不重复过去的群伤");
            Eq(d.Guards.Last().Prop,ValueProp.Unpowered,"形态格挡不吃敏捷");
            Eq(d.T.DragonForecast(),(3*hit,3*block),"两种应答推进同一个序号");
            await d.Finish(); await d.Start(); await d.ResetBlock(d.P);
            await d.Play<B02>();
            Eq(d.T.Continuations,2,"翼结续写也算群伤");
            Eq(d.Me.Block,5+4,"续写仅保留牌本体和翼结原有格挡");
            Seq(d.Hits.Skip(5).Select(h=>h.Base),3m*hit,3m*hit);
            Is(d.Hits.Skip(5).All(h=>h.Prop==ValueProp.Unpowered),"形态群伤不吃力量或易伤");
            Seq(d.Hits.Skip(5).Select(h=>h.Victim),d.Enemies[0],d.Enemies[1]);
            Eq(d.T.BlockGains,2,"本轮正值格挡按来源累加");
            Eq(d.Hits.Count,7,"没有把历史当作额外的出牌");
        }
        var mix=new Desk();
        mix.P.Give<L01>();
        await mix.Start();
        await mix.Play<B04>();
        await mix.Finish(); await mix.Start();
        await mix.Play<B01>();
        await mix.Finish(); await mix.Start();
        await mix.Play<B02>();
        await mix.Play<R26>();
        Eq(mix.T.DragonForecast(),(3,2),"上场前一续一转均不计入形态");
        Eq(mix.T.NextSeal,Seal.Wing,"变身不覆盖有效收笔");
        Eq(mix.Hits.Count,2,"变身不会补发已结算的回合");
        await mix.Finish(); await mix.Start(); await mix.ResetBlock(mix.P);
        await mix.Play<B01>();
        Eq(mix.T.Continuations,1,"全战续写统计保留");
        Eq(mix.T.Pivots,2,"全战转意统计保留");
        Seq(mix.Hits.Skip(2).Select(h=>h.Base),6m);
        Eq(mix.Me.Block,2,"第一层首次转意只给两点");
        await mix.Play<R26>(true);
        Eq(mix.T.DragonForecast(),(10,7),"先入场普通层第二次，晚入场升级层第一次");
        await mix.Finish(); await mix.Start(); await mix.ResetBlock(mix.P);
        await mix.Play<B01>();
        Seq(mix.Hits.Skip(3).Select(h=>h.Base),6m,4m,10m);
        Eq(mix.T.DragonForecast(),(17,12),"先后入场保留一轮进度差");
        await mix.Finish(); await mix.Start(); await mix.ResetBlock(mix.P);
        await mix.Play<B02>();
        Seq(mix.Guards.TakeLast(2).Select(g=>g.Amount),5m,12m);
        Eq(mix.T.BlockGains,2,"普通第三次与升级第二次合成一段形态格挡");
        Eq(mix.Hits.Count,6,"转意不附带群伤");
        mix.Me.Powers.Remove(typeof(AuraR26));
        Eq(mix.T.DragonForecast(),(0,0),"移除后立即失去预告");
        await mix.Finish(); await mix.Start();
        await mix.Play<B01>();
        Seq(mix.Hits.Skip(6).Select(h=>h.Base),6m);
        await mix.Play<R26>(true);
        Eq(mix.T.DragonForecast(),(4,3),"移除后新形态从头计数");
        await mix.Finish(); await mix.Start();
        await mix.Play<B01>();
        Seq(mix.Hits.Skip(7).Select(h=>h.Base),6m,4m,4m);
        Eq(mix.T.KnotsOpened,7,"移除重上不重置全战解结数");

        // 由原版命令直接施加，跳过 InkCard.ResolvePower 和 Turn.AddAura。
        var raw=new Desk(friends:1);
        raw.P.Give<L01>();
        await raw.Start();
        await raw.Play<B01>();
        await raw.Finish(); await raw.Start();
        await raw.Play<B01>();
        await PowerCmd.Apply<AuraR26>(raw.Ctx,raw.Me,1,raw.Me,null);
        Eq(raw.T.DragonForecast(),(3,2),"外部直加不享受上场前历史");
        await raw.Play<R26>(true,owner:raw.Players[1]);
        await raw.Finish(); await raw.Start();
        await raw.Play<B01>();
        Eq(raw.T.DragonForecast(),(6,4),"直加层可以正常成长");
        Eq(Ink.For(raw.Players[1]).DragonForecast(),(4,3),"队友进度互不影响");
        await PowerCmd.Apply<AuraR26>(raw.Ctx,raw.Me,1,raw.Me,null);
        Eq(raw.T.DragonForecast(),(9,6),"外部新层保留原有进度并独立起步");
        await raw.Finish(); await raw.Start();
        await raw.Play<B02>();
        Eq(raw.Guards.Last().Amount,6m,"两层合并转意");
        raw.Me.GetPower<AuraR26>()!.Amount=1;
        Eq(raw.T.DragonForecast(),(9,6),"外部减层时先入场层保留进度");
        raw.Me.Powers.Remove(typeof(AuraR26));
        await PowerCmd.Apply<AuraR26>(raw.Ctx,raw.Me,1,raw.Me,null);
        Eq(raw.T.DragonForecast(),(3,2),"相同层数但新能力实例不继承进度");

        // 前置钩子已解结，后置钩子尚未给奖励。中间成功上场的升级层不能追领这一段。
        var nested=new Desk{ ForceAsync=true };
        await nested.Start();
        await nested.Play<R26>();
        await nested.Finish(); await nested.Start();
        var action=new CardPlay(nested.P.Card<B01>(),nested.E,new ResourceInfo(1,1),false,true);
        await nested.H.BeforeCardPlayed(action);
        Eq(nested.T.DragonForecast(),(6,4),"本次解结已锁定，下次预告先行更新");
        await nested.Play<R26>(true,auto:true);
        Eq(nested.T.DragonForecast(),(10,7),"嵌套中加入的新层只参与下次");
        await action.Card.TestPlay(nested.Ctx,action);
        await nested.H.AfterCardPlayed(nested.Ctx,action);
        await nested.H.AfterCardPlayed(nested.Ctx,action);
        Seq(nested.Hits.Select(h=>h.Base),6m,4m,3m);
        Eq(nested.T.KnotsOpened,1,"重复后置通知不重复结算");
        nested.Me.GetPower<AuraR26>()!.Amount=0;
        await nested.Play<R26>(true);
        Eq(nested.T.DragonForecast(),(4,3),"归零后沿用同一个对象也重新起步");

        var fresh=new Desk();
        await fresh.Start();
        Eq(fresh.T.KnotsOpened+fresh.T.Continuations+fresh.T.Pivots,0,"新战斗清空白龙历史");
        Is(!fresh.T.HasKnot,"外角色不凭空获得结");
    }

    private static async Task TerminalRules()
    {
        foreach (bool plus in new[]{false,true})
        {
            var d=new Desk();
            d.P.Give<L01>();
            for (int n=0;n<=8;n++)
            {
                await d.Start();
                d.Hits.Clear();
                await d.Play<R03>(plus,cost:2,repeats:2);
                var per=(plus?6:5)+Math.Min(5,n)*(plus?2:1);
                Eq(d.T.KnotsOpened,n,"倾盆计入自身解开的结，重放不重复解");
                Seq(d.Hits.Where(h=>h.Prop==ValueProp.Move).Select(h=>h.Base),per,per,per,per);
                await d.Finish();
            }
            for (int count=0;count<=13;count++)
            {
                d=new Desk();
                await d.Start();
                for(int i=0;i<count;i++) d.P.Card<T01>(PileType.Exhaust);
                await d.Play<R08>(plus);
                Eq(d.Hits.Count,1+Math.Min(4,count/2),"旧誓每两张多一击，最多五击");
                Is(d.Hits.All(h=>h.Base==(plus?8m:6m)),"旧誓逐段基础伤害");
            }
            d=new Desk();
            d.P.Give<L01>();
            await d.Start();
            await d.Play<B02>();
            await d.Finish(); await d.Start(); await d.ResetBlock(d.P);
            await d.Play<C16>(plus);
            Seq(d.Guards.TakeLast(2).Select(g=>g.Amount),plus?10m:7m,4m);
            Eq(d.T.BlockGains,2,"续写贴地自身只给一段");
            await d.Play<U03>(plus);
            Eq(d.Hits.Single().Base,plus?21m:15m,"借势按段数");
            await d.Play<R04>(plus);
            Eq(d.Hits.Count,3,"两段格挡不足以触发溃堤半盾");
            await d.Play<R11>(plus);
            int saved=(plus?14:11)+(plus?19:14);
            Eq(d.T.NextBlock,saved,"龙眠锁定此刻格挡");
            await d.Play<R04>(plus);
            Seq(d.Hits.TakeLast(3).Select(h=>h.Base),plus?13m:9m,saved,saved/2);
            await Ink.Guard(d.P,12);
            d.Me.Block=0;
            await d.Finish(); await d.Start(); await d.ResetBlock(d.P);
            Eq(d.Me.Block,saved,"后来加挡或击穿均不改龙眠存量");
            Eq(d.T.BlockGains,1,"隔轮返还只算一次");
        }
    }

    private static async Task TimingAndSelection()
    {
        foreach (bool plus in new[]{false,true})
        {
            var d=new Desk();
            await d.Start();
            var first=d.P.Card<C06>(PileType.Draw);
            var second=d.P.Card<B01>(PileType.Draw);
            d.Pick(second,first);
            await d.Play<R14>(plus);
            Seq(d.Plays.Select(p=>p.Card.GetType()),typeof(R14),typeof(C06));
            Eq(second.Pile,d.S.Hand,"先抽走的第二张不重复打出");
            var a=d.P.Card<B04>(PileType.Draw);
            var b=d.P.Card<B03>(PileType.Draw);
            d.Pick(b,a);
            await d.Play<R14>(plus);
            Seq(d.Plays.TakeLast(2).Select(p=>p.Card),a,b);
            Is(d.Plays.TakeLast(2).All(p=>p.IsAutoPlay),"逆序勾选仍按牌顶顺序自动打出");
            d=new Desk();
            await d.Start();
            d.P.Give<L01>();
            var top=d.P.Card<C01>(PileType.Draw);
            d.Pick(top);
            await d.Play<C13>(plus);
            Eq(d.T.NextSeal,Seal.Claw,"半句话置顶攻击可反写");
            Eq(d.S.DrawPile.Cards.First(),top,"锁定实际移动的攻击");
            d.Pick();
            await d.Play<C13>(plus);
            Eq(d.T.NextSeal,Seal.Wing,"主动跳过时不继承上次的反写");
            d.Pick(top);
            await d.Play<C13>(plus,auto:true);
            Eq(d.T.NextSeal,Seal.Wing,"自动置顶不改主动收笔");
            d=new Desk();
            await d.Start();
            var c=d.P.Card<C04>(PileType.Hand);
            d.Deck(4);
            d.Pick(c);
            await d.Play<U18>(plus);
            Is(c.ShouldRetainThisTurn,"留一手保留选中的攻击牌");
            Eq(d.Me.Block,7,"选中攻击牌才提供防守");
            await d.Play<C09>(plus);
            Eq(d.T.NextDraw,0,"弃堆没有技能时不预支抽牌");
            var choice=d.P.Card<B02>(PileType.Discard);
            d.Pick(choice);
            await d.Play<C09>(plus);
            Eq(d.T.NextDraw,1,"实际置顶时才预支抽牌");
            Eq(d.S.DrawPile.Cards.First(),choice,"同一张弃牌回顶");
            await d.Play<R13>(plus);
            Eq(d.T.NextDraw,3,"留白与回钩的预抽叠加");
            Eq(d.T.NextEnergy,1,"留白预存一费");
        }
        for(int artifacts=0;artifacts<=2;++artifacts)
        {
            var d=new Desk(friends:1);
            await d.Start();
            d.E.Artifacts=artifacts;
            await d.Play<M03>(true,owner:d.Players[1]);
            await d.Play<U25>(true);
            await d.Play<R02>(true);
            Eq(d.E.GetPowerAmount<VulnerablePower>(),4-2*artifacts,"升级指路与化雪各一次挂两层");
        }
    }
}
