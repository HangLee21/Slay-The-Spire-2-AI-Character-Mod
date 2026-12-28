internal static partial class Program
{
    private static async Task ExchangePreview()
    {
        foreach (var card in new InkCard[]{new C17(),new U26()})
        {
            card.IsMutable=false;
            Is(!card.CanPlay(out _,out _),"图鉴原型不触碰未设置的持有者");
            card.IsMutable=true;
            Is(!card.CanPlay(out _,out _),"游离的新副本没有持有者");
            var d=new Desk();
            card.Owner=d.P;
            d.Me.Block=9;
            d.P.Card<B01>(PileType.Hand);
            Is(!card.CanPlay(out _,out _),"战斗外的牌不可用");
            CardPile.Put(card,d.S.Hand);
            Is(!card.CanPlay(out _,out _),"未开始的回合不可用");
            await d.Start();
            Is(card.CanPlay(out _,out _),"进入出牌阶段现查条件");
            await d.Finish();
            Is(!card.CanPlay(out _,out _),"回合末不可支付");
            d.P.PlayerCombatState=null;
            Is(!card.CanPlay(out _,out _),"战斗结束时不读取失效状态");
        }
    }

    private static async Task BreathExchange()
    {
        foreach (bool plus in new[]{false,true})
        {
            int price=plus?3:4;
            var d=new Desk();
            d.P.Give<L01>();
            d.T.Pending=Seal.Wing;
            await d.Start();
            var breath=d.P.Card<C17>(PileType.Hand,plus);
            var copy=(C17)breath.CreateClone();
            d.Me.Block=price-1;
            Is(!breath.CanPlay(out _,out _),"不能预支翼结格挡");
            await Ink.Guard(d.P,1);
            Is(breath.CanPlay(out _,out _)&&breath.CanPlay(out _,out _),"支付条件随格挡即时更新，多次预览不锁牌");
            Eq(d.S.Energy,3,"预览不返费");
            Eq(d.T.Exchanges.Count,0,"预览未登记次数");
            await d.Play(breath,repeats:3);
            Eq(d.Me.Block,4,"精确扣挡后才发翼结奖励");
            Eq(d.S.Energy,4,"换气本体只返一费");
            Eq(d.T.Skills,1,"重复执行不再次触发技能计数");
            Eq(d.T.Beats.Count,0,"结算完成清除记录");
            Eq(d.T.BlockGains,2,"扣挡不算获得格挡");
            Eq(d.DrawRequests.Count,0,"换气不再抽牌");
            Eq(breath.Pile,d.S.DiscardPile,"换气可循环");
            await CardPileCmd.Add(breath,PileType.Hand);
            await CardPileCmd.Add(copy,PileType.Hand);
            d.Me.Block=2*price;
            Is(!breath.CanPlay(out _,out _),"原牌拿回后即使格挡够也不能再打");
            Is(copy.CanPlay(out _,out _),"相同牌名的独立复制品可用");
            await d.Play(breath);
            Eq(d.S.Energy,4,"绕过可打检测仍不能再次返能");
            Eq(d.Me.Block,2*price,"已用牌不会再扣一次格挡");
            await d.Play(copy);
            Eq(d.S.Energy,5,"复制品独立返费");
            Eq(d.Me.Block,price,"复制品独立支付");
            await d.Finish();
            Eq(d.T.NextEnergy,0,"换气没有旧版预存");
            await d.Start();
            await CardPileCmd.Add(breath,PileType.Hand);
            Is(breath.CanPlay(out _,out _),"下一轮恢复同一实体");
            await d.Play(breath);
            Eq(d.S.Energy,6,"下一轮可再次换气");
        }
        {
            var d=new Desk();
            await d.Start();
            var card=d.P.Card<C17>(PileType.Hand);
            await d.Play<C16>();
            Eq(d.Me.Block,4,"贴地在未续写时提供四点格挡");
            Is(card.CanPlay(out _,out _),"贴地单张能启动普通换气");
            await d.Play(card);
            Eq(d.Me.Block,0,"贴地四挡恰好支付");
            Eq(d.S.Energy,4,"贴地接换气获得一费");
        }
        {
            var d=new Desk();
            await d.Start();
            var card=d.P.Card<C17>(PileType.Hand);
            await d.Play<T01>();
            Eq(d.Me.Block,3,"落鳞提供三点格挡");
            Is(!card.CanPlay(out _,out _),"落鳞单张不能启动普通换气");
            CardCmd.Upgrade(card);
            Is(card.CanPlay(out _,out _),"落鳞单张能启动升级换气");
            await d.Play(card);
            Eq(d.Me.Block,0,"落鳞三挡恰好支付");
            Eq(d.S.Energy,4,"落鳞接升级换气获得一费");
        }
        {
            var d=new Desk();
            await d.Start();
            var card=d.P.Card<C17>(PileType.Hand);
            d.Me.Block=4;
            Is(card.CanPlay(out _,out _),"恰好四点满足原版");
            var play=new CardPlay(card,null,new ResourceInfo(0,0));
            await d.H.BeforeCardPlayed(play);
            d.Me.Block=3;
            await card.TestPlay(d.Ctx,play);
            await d.H.AfterCardPlayed(d.Ctx,play);
            Eq(d.Me.Block,3,"出牌途中格挡减少，不支付部分代价");
            Eq(d.S.Energy,3,"出牌途中格挡不足不返费");
            d.Me.Block=8;
            Is(!card.CanPlay(out _,out _),"当次登记的实体不可重试");
        }
        {
            var d=new Desk(friends:1);
            await d.Start();
            d.Me.Block=5;
            var other=d.Players[1];
            other.Creature.Block=5;
            var a=d.P.Card<C17>(PileType.Hand);
            var b=other.Card<C17>(PileType.Hand);
            await d.Play(a);
            Is(b.CanPlay(out _,out _),"联机玩家互不占用次数");
            await d.Play(b);
            Eq(d.S.Energy,4,"己方换气只加己方费用");
            Eq(other.State.Energy,4,"队友换气只加队友费用");
            Eq(d.Me.Block,1,"普通换气保留超出的格挡");
            Eq(other.Creature.Block,1,"队友也只扣四点格挡");
        }
    }

    private static async Task ScaleExchange()
    {
        foreach (bool plus in new[]{false,true})
        foreach (int fuel in new[]{0,1,2})
        {
            var d=new Desk { ForceAsync=plus };
            await d.Start();
            var trade=d.P.Card<U26>(PileType.Hand,plus);
            Eq(trade.ShouldRetainThisTurn,plus,"仅升级版自带保留");
            Is(!trade.CanPlay(out _,out _),"不能消耗自身");
            var other=fuel==0?(CardModel)d.P.Card<B01>(PileType.Hand):d.P.Card<T01>(PileType.Hand,fuel==2);
            Is(trade.CanPlay(out _,out _),"有一张其他手牌即可");
            CardPile.Put(other,d.S.DiscardPile);
            Is(!trade.CanPlay(out _,out _),"材料离手立即失去可用性");
            CardPile.Put(other,d.S.Hand);
            var extra=d.P.Card<B02>(PileType.Hand);
            d.Pick(other);
            await d.Play(trade,repeats:2);
            Eq(d.Offers.Count,1,"重放不再次打开选牌");
            Eq(d.Offers[0].Prefs.Min,1,"必须消耗一张");
            Eq(d.Offers[0].Prefs.Max,1,"只能消耗一张");
            Is(!d.Offers[0].Candidates.Contains(trade),"选项不含回能牌自身");
            Eq(d.S.Energy,fuel==0?4:5,"落鳞与落鳞加都改为返两费");
            Eq(d.T.Exhausts,1,"只触发一次实际消耗");
            Eq(other.Pile,d.S.ExhaustPile,"支付的牌进入消耗堆");
            Eq(extra.Pile,d.S.Hand,"未选的手牌保持原位");
            Eq(d.S.Hand.Cards.Count,1,"不再补抽，也不生成新的落鳞");
            Eq(trade.Pile,d.S.DiscardPile,"换鳞本身进入弃牌堆");
            await CardPileCmd.Add(trade,PileType.Hand);
            Is(!trade.CanPlay(out _,out _),"回收同一张换鳞，手里有材料仍不能打");
            var second=d.P.Card<U26>(PileType.Hand,plus);
            Is(second.CanPlay(out _,out _),"同名不同牌可以使用");
            d.Pick(extra);
            await d.Play(second);
            Eq(d.S.Energy,fuel==0?5:6,"第二张有独立收益");
            await d.Finish();
            await d.Flush(d.P);
            Eq(trade.Pile,plus?d.S.Hand:d.S.DiscardPile,"升级保留只影响未离开手牌的实体");
            await d.Start();
            if(!plus)await CardPileCmd.Add(trade,PileType.Hand);
            d.P.Card<B01>(PileType.Hand);
            Is(trade.CanPlay(out _,out _),"下一轮恢复换鳞");
        }
        {
            var d=new Desk();
            await d.Start();
            var trade=d.P.Card<U26>(PileType.Hand);
            var failed=d.P.Card<T01>(PileType.Hand);
            d.FailedExhausts.Add(failed);
            await d.Play(trade);
            Eq(d.S.Energy,3,"材料消耗失败不返费");
            Eq(failed.Pile,d.S.Hand,"材料消耗失败保留原位");
            Eq(d.T.Exhausts,0,"失败不记录消耗");
            await CardPileCmd.Add(trade,PileType.Hand);
            Is(!trade.CanPlay(out _,out _),"已经主动打出过，支付失败也不允许重试");
        }
        {
            var d=new Desk();
            await d.Start();
            var trade=d.P.Card<U26>(PileType.Hand);
            var x=d.P.Card<T01>(PileType.Hand);
            var play=new CardPlay(trade,null,new ResourceInfo(0,0));
            await d.H.BeforeCardPlayed(play);
            CardPile.Put(x,d.S.DiscardPile);
            await trade.TestPlay(d.Ctx,play);
            await d.H.AfterCardPlayed(d.Ctx,play);
            Eq(d.S.Energy,3,"选牌前材料离手不返费");
            Eq(d.Offers.Count,0,"无材料时不弹空选项");
        }
        {
            var d=new Desk();
            await d.Start();
            d.P.Card<T01>(PileType.Hand);
            d.OnExhaust=_=>CombatManager.Instance.IsOverOrEnding=true;
            await d.Play<U26>();
            Eq(d.S.Energy,3,"消耗触发已结束战斗，不再返费");
            CombatManager.Instance.IsOverOrEnding=false;
        }
    }

    private static async Task ExchangeAutomation()
    {
        var d=new Desk { PickMax=true };
        d.P.Give<L02>();
        d.T.Pending=Seal.Claw;
        await d.Start();
        d.Me.Block=15;
        var cost=d.P.Card<T01>(PileType.Hand);
        var breath=d.P.Card<C17>(PileType.Draw);
        var trade=d.P.Card<U26>(PileType.Draw);
        foreach(var p in new InkCard[]{breath,trade})
        {
            Is(d.H.ShouldPlay(p,AutoPlayType.None),"主动打出由牌自身判断");
            Is(!d.H.ShouldPlay(p,AutoPlayType.Default),"拒绝自动打出");
            Is(!d.H.ShouldPlay(p,AutoPlayType.SlyDiscard),"拒绝弃牌自动打出");
            await d.Play(p,auto:true);
            Eq(d.S.Energy,3,"直接绕过自动过滤也没有奖励");
            Eq(d.Me.Block,15,"自动打出不代扣格挡");
            Eq(cost.Pile,d.S.Hand,"自动打出不代付手牌");
            Eq(d.T.Pending,Seal.Claw,"自动打出不解结");
            Eq(d.T.Exchanges.Count,0,"自动打出不占本人手动次数");
            CardPile.Put(p,d.S.DrawPile);
        }
        var strike=d.P.Card<B01>(PileType.Draw);
        Is(d.H.ShouldPlay(strike,AutoPlayType.Default),"其他牌自动打出不被干扰");
        await d.Play<R14>();
        Eq(d.Offers.Count,1,"倒悬只有一次选牌");
        Is(d.Offers.Single().Candidates.SequenceEqual(new CardModel[]{strike}),"倒悬过滤两张需要手动支付的牌");
        Eq(d.T.Exchanges.Count,0,"倒悬不消耗限次");
        Eq(d.S.Energy,4,"仅倒悬本身的双生转意给一费");
        Eq(d.Me.Block,15,"倒悬没有额外失挡");
        Eq(cost.Pile,d.S.Hand,"倒悬保留原手牌");
        Eq(d.T.Exhausts,1,"只有倒悬自身消耗");
    }
}
