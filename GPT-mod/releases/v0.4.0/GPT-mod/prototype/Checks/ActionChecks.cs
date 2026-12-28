internal static partial class Program
{
    private static async Task MaterialFailures()
    {
        var d=new Desk();
        await d.Start();
        d.Deck(10);
        var required=d.P.Card<U23>(PileType.Hand);
        Is(required.CanPlay(out _,out _),"细嚼慢咽先抽后烧，空手可以打出");
        var food=d.P.Card<T01>(PileType.Hand);
        Is(required.CanPlay(out _,out _),"有材料时允许");
        d.FailedExhausts.Add(food);
        await d.Play(required);
        Eq(d.DrawRequests.Single().Count,3,"先抽三张，材料移动失败不倒扣");
        Eq(d.T.Exhausts,0,"消耗失败不计数");
        Eq(food.Pile,d.S.Hand,"失败保留原位置");
        var good=d.P.Card<B02>(PileType.Hand);
        d.Pick(food,good);
        await d.Play<U14>(plus:true);
        Eq(d.Me.Block,6,"抖落只按成功材料给挡");
        Eq(d.T.Exhausts,2,"自耗不进入材料");
        var more=d.P.Card<C01>(PileType.Hand);
        d.Pick(food,more);
        await d.Play<R06>();
        Seq(d.Hits.Select(h=>h.Base),9m,6m);
        Eq(food.Pile,d.S.Hand,"连续失败不挪牌");
        d.FailedExhausts.Clear();
        await d.Play<U23>(plus:true);
        Seq(d.DrawRequests.Select(r=>r.Count),3,4);
        Eq(d.Me.Block,6,"材料是落鳞也不自动给挡");

        d=new Desk();
        await d.Start();
        d.Deck(9);
        d.P.ForbidDraw=true;
        d.P.Card<B01>(PileType.Hand);
        d.P.Card<B02>(PileType.Hand);
        var stale=d.P.Card<C16>(PileType.Hand);
        var failed=d.P.Card<C17>(PileType.Hand);
        d.FailedExhausts.Add(failed);
        T01? created=null;
        d.OnExhaust=_=>{
            if (created!=null) return;
            created=d.P.Card<T01>(PileType.Hand);
            CardPile.Put(stale,d.S.DiscardPile);
        };
        await d.Play<R09>(plus:true);
        Eq(d.T.Exhausts,3,"换骨两张成功加最后自身");
        Eq(d.Me.Block,8,"禁抽保留两次格挡");
        Seq(d.DrawRequests.Select(pair=>pair.Count),1,1);
        Is(d.S.Hand.Cards.SequenceEqual(new CardModel[]{failed,created!}),"新生成牌和消耗失败者未被卷入");
        Eq(stale.Pile,d.S.DiscardPile,"结算途中离手的材料跳过");
        Eq(d.S.DrawPile.Cards.Count,9,"禁抽不动抽堆");
    }

    private static async Task TopAndAuto()
    {
        var d=new Desk();
        await d.Start();
        d.P.ForbidDraw=true;
        var first=d.P.Card<B02>(PileType.Draw);
        var second=d.P.Card<C04>(PileType.Draw);
        var third=d.P.Card<T01>(PileType.Draw);
        d.Pick(second);
        await d.Play<U09>();
        Seq(d.S.DrawPile.Cards,first,third);
        Eq(second.Pile,d.S.Hand,"禁抽允许直接拿牌");
        Eq(d.DrawRequests.Count,0,"摘星不当作抽牌");
        d.Pick(third);
        await d.Play<U20>();
        Seq(d.S.DrawPile.Cards,first);
        Eq(third.Pile,d.S.DiscardPile,"照夜移走选中牌");
        d.Pick(first);
        await d.Play<R14>();
        Eq(d.Plays.Last().Card,first,"倒悬实际使用所选实例");
        Is(d.Plays.Last().IsAutoPlay,"倒悬的牌走自动路径");
        Eq(d.Me.Block,5,"自动技能本体生效");
        Eq(d.T.Last?.GetType(),typeof(R14),"自动牌不覆盖倒悬收笔");
        Eq(d.T.ManualSkills,2,"自动技能不计主动次数");
        Eq(d.T.Skills,3,"自动技能计实际次数");
        var oldOffers=d.Offers.Count;
        await d.Play<R14>();
        Eq(d.Offers.Count,oldOffers,"空抽堆倒悬不打开选牌");
        Eq(d.S.DrawPile.Cards.Count,0,"空抽堆不洗牌");

        d=new Desk();
        await d.Start();
        d.S.Energy=0;
        var x=d.P.Card<R03>(PileType.Draw);
        var power=d.P.Card<U28>(PileType.Draw);
        var hungry=d.P.Card<U23>(PileType.Draw);
        var blocked=d.P.Card<B02>(PileType.Draw);
        blocked.HookBlocksAuto=true;
        var expensive=d.P.Card<U10>(PileType.Draw);
        await d.Play<R14>();
        Eq(d.Offers.Single().Prefs.Min,0,"倒悬可以跳过");
        Seq(d.Offers.Single().Candidates,hungry);
        Eq(d.Plays.Count,1,"选择零张不触发自动打出");
        Seq(d.Previews.Single(),x,power,hungry,blocked);
        Seq(d.S.DrawPile.Cards,x,power,hungry,blocked,expensive);
        d.Pick(expensive);
        await d.Play<R14>(plus:true);
        Seq(d.Offers.Last().Candidates,hungry,expensive);
        Eq(d.Hits.Single().Base,24m,"剩余能量不足时仍可免费自动打出");
        Seq(d.S.DrawPile.Cards,x,power,hungry,blocked);
        Eq(d.T.Beats.Count,0,"嵌套出牌结束清理两个时点");
    }

    private static async Task RecoveryAndDamage()
    {
        var d=new Desk(enemies:3);
        await d.Start();
        d.P.ForbidDraw=true;
        var discounted=d.P.Card<B02>(PileType.Discard);
        discounted.EnergyCost.AddThisTurn(-1,true);
        var free=d.P.Card<C16>(PileType.Discard);
        d.Pick(free);
        await d.Play<U12>();
        Seq(d.Offers.Single().Candidates,free);
        Eq(free.Pile,d.S.Hand,"咬尾认原费为零");
        Eq(discounted.Pile,d.S.DiscardPile,"临时减费的防御不合格");
        var attack=d.P.Card<U10>(PileType.Draw);
        d.Pick(attack);
        await d.Play<U24>(plus:true);
        Eq(attack.EnergyCost.GetResolved(),1,"抄近路升级少二费");
        Eq(Ink.BaseCost(attack),3,"抄近路不改原费");
        await d.Play<C20>();
        Eq(attack.EnergyCost.GetResolved(),0,"侧身连续给挡折扣最低为零");
        Eq(d.Guards.Count,2,"侧身分两次格挡");
        await d.Play<U03>();
        Eq(d.Hits.Last().Base,15m,"借势读取本回合两次得挡");
        d.Me.Block=7;
        await d.Play<U03>();
        Eq(d.Hits.Last().Base,15m,"直接修改格挡存量不虚增得挡次数");
        d.Enemies[1].Artifacts=1;
        d.Enemies[2].CurrentHp=0;
        await d.Play<U19>();
        Eq(d.Guards.Last().Amount,4m,"逆风仅按存活且有虚弱的敌人数");
        await d.Play<U01>();
        Eq(d.E.GetPowerAmount<VulnerablePower>(),2,"裂冰检查目标实际虚弱");
        await d.Play<R07>();
        Eq(d.E.GetPowerAmount<StrengthPower>(),-2,"雪盲命中虚弱目标减力量");
        Eq(d.Enemies[1].GetPowerAmount<StrengthPower>(),0,"未虚弱不减力量");

        d=new Desk(enemies:2);
        await d.Start();
        d.Me.Block=4;
        int calls=0;
        d.OnHit=_=>{ if (++calls==2) d.Me.Block=11; };
        await d.Play<R04>();
        Seq(d.Hits.Select(h=>h.Base),9m,9m,11m,11m);
        await d.Play<T01>();
        await d.Play<U02>();
        Seq(d.Hits.TakeLast(4).Select(h=>h.Base),6m,6m,6m,6m);
    }

    private static async Task PotionsAndParty()
    {
        var d=new Desk(friends:1);
        await d.Start();
        var ally=d.Players[1];
        d.Deck(8);
        d.Deck(8,ally);
        var p1=new P01{Owner=d.P};
        var p2=new P02{Owner=d.P};
        var p3=new P03{Owner=d.P};
        var l=d.P.Give<L06>();
        d.P.Give<L01>();
        d.T.Pending=Seal.Wing;
        Eq(((HoverTip)p1.ExtraHoverTips.Last()).Text.Inputs["Slots"],10,"药水提示采用当前空位");
        Is(!p2.PassesCustomUsabilityCheck,"空弃堆不能倒流");
        await p1.TestUse(d.Ctx);
        Eq(d.S.Hand.Cards.Count,2,"鳞光露给两鳞");
        Is(d.S.Hand.Cards.All(c=>c is T01 && c.IsUpgraded && c.DynamicVars.Block.BaseValue==5),"均为升级版");
        Eq(d.T.Pending,Seal.Wing,"饮药不解结");
        Eq(d.T.PlayNumber,0,"饮药不计牌次");
        var costly=d.P.Card<U10>(PileType.Discard);
        Is(p2.PassesCustomUsabilityCheck,"有空间和弃牌时允许");
        await p2.TestUse(d.Ctx);
        Eq(costly.Pile,d.S.Hand,"药水直接回手");
        Eq(costly.EnergyCost.GetResolved(),2,"临时少一费");
        Eq(l.Flashes,1,"药水触发逆水梭");
        var x=d.P.Card<R03>(PileType.Discard);
        await p2.TestUse(d.Ctx);
        Eq(Ink.BaseCost(x),-1,"X 仍为 X");
        Eq(l.Flashes,1,"多次药水也只回费一次");
        await p3.TestUse(d.Ctx);
        Eq(d.T.ExtraRetain,3,"明日酿保留预约");
        Eq(d.T.NextEnergy,2,"明日酿能量预约");
        await d.Play<M01>(target:ally.Creature);
        Eq(ally.Creature.Block,6,"遮雨队友仅获本体部分");
        Eq(d.Me.Block,10,"遮雨本人还有翼结加挡");
        Eq(Ink.For(ally).Last,null,"收挡不替队友收笔");
        await d.Play<M02>(plus:true,target:ally.Creature);
        Eq(ally.State.Hand.Cards.Count,3,"抛绳升级立即给队友三张");
        Eq(d.S.Hand.Cards.OfType<T01>().Count(),3,"抛绳本人另得一鳞");
        await d.Play<M05>(target:ally.Creature);
        Eq(ally.State.Energy,3,"接力不提前给费");
        Eq(d.S.Hand.Cards.Count,7,"接力本人立即抽二");
        await d.Finish();
        await d.Start();
        ally.State.Energy=d.S.Energy=3; // 给出原生能量重置后的输入。
        await d.H.AfterEnergyReset(ally);
        await d.H.AfterEnergyReset(d.P);
        Eq(ally.State.Energy,4,"接力次轮加一费");
        Eq(d.H.ModifyHandDraw(ally,5),7m,"接力次轮多两抽");
        Eq(d.H.ModifyHandDraw(d.P,5),5m,"本人不混入队友抽牌增量");
        Eq(d.S.Energy,5,"本人重置后只有明日酿加二");

        d=new Desk();
        await d.Start();
        p2=new P02{Owner=d.P};
        for (int i=0;i<10;i++) d.P.Card<B01>(PileType.Hand);
        var stay=d.P.Card<B02>(PileType.Discard);
        Is(!p2.PassesCustomUsabilityCheck,"手满拒绝倒流");
        await p2.TestUse(d.Ctx);
        Eq(stay.Pile,d.S.DiscardPile,"手满时无移动");
        Eq(stay.EnergyCost.GetResolved(),1,"失败不减费");
        await Ink.Scale(d.P,2,true);
        Eq(d.S.Hand.Cards.Count,10,"生成不突破手牌上限");
        Is(!d.P.Card<M01>().CanPlay(out _,out _),"无队友不可指定目标");
    }
}
