internal static partial class Program
{
    private static async Task DragonMemory()
    {
        foreach(bool plus in new[]{false,true})
        {
            var d=new Desk(enemies:2);
            await d.Start();
            d.Me.CanReceivePowers=false;
            await d.Play<R26>();
            Is(!d.T.HasKnot,"被挡住的能力不生效");
            d.Me.CanReceivePowers=true;
            var form=await d.Play<R26>(plus);
            Eq(Ink.BaseCost(form),3,"形态三费");
            Is(form.Keywords.Contains(CardKeyword.Ethereal)!=plus,"升级去虚无");
            await d.Play<C19>(true);
            Eq(d.T.DragonForecast(),(0,0),"不追溯变身回合");
            await d.Finish();await d.Start();
            await d.Play<U10>(true,auto:true);
            Eq(d.T.DragonForecast(),(0,0),"自动不记");
            await d.Play<C19>(true);
            Eq(d.T.DragonForecast(),(0,22),"伏山加翼");
            await d.Play<B01>(repeats:2);
            Eq(d.T.DragonForecast(),(6,22),"重放不叠加");
            int n=d.Hits.Count;
            await d.Finish();await d.Finish();
            Eq(d.Hits.Count,n+2,"每个敌人一次且不重复");
            Eq(d.Guards.Last().Amount,22m,"回合末护身");
            Eq(d.Guards.Last().Prop,ValueProp.Unpowered,"重现为固定格挡");
            await d.Start();await d.Finish();
            Eq(d.Hits.Count,n+4,"空过仍发动");
            await d.Start();
            await PowerCmd.Apply<VulnerablePower>(d.Ctx,d.E,2,d.Me,null);
            await d.Play<R02>();
            Eq(d.T.DragonForecast(),(29,22),"白虹五段与爪尾击");
            await d.Play<R26>(!plus);
            await d.Play<B02>();
            Eq(d.T.DragonForecast(),(29,22),"第二层不补旧记录");
            await d.Finish();await d.Start();
            await d.Play<U17>();
            Eq(d.T.DragonForecast(),(29,35),"第二层霜镜含两次翼，第一层不降");
            d.Me.GetPower<AuraR26>()!.Amount=1;
            Eq(d.T.DragonForecast(),(29,22),"减层保留第一层");
            d.Me.Powers.Remove(typeof(AuraR26));
            Eq(d.T.DragonForecast(),(0,0),"移除清空");
            await d.Play<R26>();
            Eq(d.T.DragonForecast(),(0,0),"重新施加从零起步");
        }
        var seq=new Desk();
        seq.Aura<AuraR26>();await seq.Start();
        seq.T.Pending=Seal.Wing;await seq.Play<C19>(true);await seq.Play<U10>(true);
        Eq(seq.T.DragonForecast(),(31,22),"试牌桌伏山裂谷");
        await seq.Finish();await seq.Start();await seq.Finish();
        Eq(seq.Hits.Last().Base,31m,"空过仍有31伤");
        Eq(seq.Guards.Last().Amount,22m,"空过仍有22挡");
        var multi=new Desk(friends:1,enemies:3);
        multi.Aura<AuraR26>();
        await multi.Start();
        multi.E.CurrentHp=2;multi.E.Block=1;
        await multi.Play<B01>();
        Eq(multi.T.DragonForecast(),(3,0),"实际损失含挡不含溢出");
        await multi.Play<C02>();
        Eq(multi.T.DragonForecast().Hit,(int)multi.Hits.Last().Base,"群攻不相加");
        Eq(Ink.For(multi.Players[1]).DragonForecast(),(0,0),"玩家独立");
    }

    private static async Task WeaveAndLetter()
    {
        var d=new Desk();d.P.Give<L01>();await d.Start();
        d.T.Pending=Seal.Claw;
        await d.Play<C10>();
        Eq((d.T.Pending,d.T.Second),(Seal.Claw,Seal.Wing),"只系不解");
        await d.Play<B01>();
        Eq(d.T.Pending,Seal.Wing,"先入先出");
        await d.Play<B04>();
        Eq((d.T.Pending,d.T.Second),(Seal.Claw,Seal.Empty),"解翼系爪");
        await d.Play<B04>(true);
        Eq(d.T.Pending,Seal.Empty,"同名第二张只解");
        Is(d.T.Turned && d.T.Continued,"本轮续写转意同时保留");
        await d.Play<U13>();
        Eq((d.T.Pending,d.T.Second),(Seal.Wing,Seal.Claw),"双系");
        await d.Play<C10>(true,auto:true);
        await d.Finish();await d.Start();
        Eq((d.T.Pending,d.T.Second),(Seal.Wing,Seal.Claw),"跨回合双结");
        var pay=d.P.Card<B02>(PileType.Hand);d.Pick(pay);
        int before=d.T.KnotsOpened;
        await d.Play<U05>();
        Eq(d.T.KnotsOpened,before+2,"弃技能双解计两枚");
        Is(d.T.Turned && d.T.Continued && d.T.Pending==Seal.Empty,"双解后清空");
        await d.Play<A01>();
        Eq((d.T.Pending,d.T.Second),(Seal.Claw,Seal.Wing),"先古双系");
        Eq(d.T.NextEnergy,1,"先古只加一次费");
        await d.Finish();await d.Start();
        await d.Play<B01>();await d.Play<C10>();
        await d.Finish();
        Eq((d.T.Pending,d.T.Second),(Seal.Wing,Seal.Empty),"旧翼过期，新翼带走");
        Is(!d.S.Hand.Cards.OfType<D01>().Any(),"单人无信");
        var copy=new Desk();copy.P.Give<L01>();await copy.Start();
        await copy.Play<B03>(auto:true);Eq(copy.T.Pending,Seal.Empty,"自动不系");
        await copy.Play<B03>(repeats:2);
        Eq((copy.T.Pending,copy.T.Second),(Seal.Wing,Seal.Empty),"重放不解不系");
        await copy.Play<C10>();await copy.Play<U21>();
        Eq((copy.T.Pending,copy.T.Second),(Seal.Wing,Seal.Wing),"满时不挤掉原结");
        await copy.Play<B02>();await copy.Play<U21>();
        Eq((copy.T.Pending,copy.T.Second),(Seal.Wing,Seal.Claw),"满位未系不占次数");
        d=new Desk(friends:3);
        var x=d.Players[1];var y=d.Players[2];var b=d.Players[3];
        x.Character=new ClaudeLady.LadyClaude();y.Character=new ClaudeLady.LadyClaude();
        d.P.Give<L01>();await d.Start();
        await d.Play<B01>();await d.Play<B01>(owner:b);
        await d.Finish();await d.Start();
        for(int i=0;i<10;i++) d.P.Card<B01>(PileType.Hand);
        await d.H.AfterPlayerTurnStart(d.Ctx,d.P);
        await d.H.AfterPlayerTurnStart(d.Ctx,b);
        Eq(d.S.Hand.Cards.Count,10,"满手不挤掉抽牌");
        await d.Play(d.S.Hand.Cards[0]);
        var letter=d.S.Hand.Cards.OfType<D01>().Single();
        Is(DawnTarget.Accepts(x.Creature,d.P) && DawnTarget.Accepts(y.Creature,d.P) &&
            !DawnTarget.Accepts(b.Creature,d.P),"选两位晚音且排除留白");
        Is(!d.H.ShouldPlay(letter,(AutoPlayType)100),"禁止自动打回信");
        await d.Play(letter,x.Creature);
        Eq((x.Creature.Block,Ink.For(x).NextEnergy),(6,1),"未解结仍给挡和一费");
        var second=b.State.Hand.Cards.OfType<D01>().Single();
        b.Give<L01>();Ink.For(b).Pending=Seal.Wing;
        CardCmd.Upgrade(second);
        await d.Play(second,x.Creature);
        Eq((x.Creature.Block,Ink.For(x).NextEnergy),(15,3),"双留白同目标及升级回信");
        Eq((y.Creature.Block,Ink.For(y).NextEnergy),(0,0),"另一名队友不受影响");
        await d.Finish();await d.Start();
        await d.H.AfterEnergyReset(x);
        Eq(x.State.Energy,6,"能量实际到账");
        await d.H.AfterPlayerTurnStart(d.Ctx,d.P);
        Eq(d.S.Hand.Cards.OfType<D01>().Count(),0,"每战一次");
        foreach(var pile in new[]{PileType.Hand,PileType.Draw,PileType.Discard}) d.P.Card<D01>(pile);
        x.Creature.CurrentHp=0;await d.H.AfterDeath(d.Ctx,x.Creature,null,false,0);
        Is(d.S.Hand.Cards.OfType<D01>().Any(),"仍有晚音保留回信");
        y.Creature.CurrentHp=0;await d.H.AfterDeath(d.Ctx,y.Creature,null,false,0);
        Is(!d.S.Piles.SelectMany(p=>p.Cards).OfType<D01>().Any(),"最后一位倒下清理所有牌堆");
    }
}
