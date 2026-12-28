internal static partial class Program
{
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
            Eq(d.T.NextSeal,Seal.Claw,"未解的新爪保留，跳过置顶不再加结");
            d.Pick(top);
            await d.Play<C13>(plus,auto:true);
            Eq(d.T.NextSeal,Seal.Claw,"自动置顶不解结也不改主动收笔");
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
