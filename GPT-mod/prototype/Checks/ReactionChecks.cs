internal static partial class Program
{
    private static async Task CombatEndsInsideReaction()
    {
        static Desk LastEnemy(int hp)
        {
            var scene=new Desk();
            scene.E.CurrentHp=hp;
            scene.OnHit=hit=>CombatManager.Instance.IsOverOrEnding=!hit.Victim.IsAlive;
            return scene;
        }
        var d=LastEnemy(5);
        d.P.Give<L05>();
        d.Aura<AuraU28>();
        d.Aura<AuraU30>();
        d.Deck(3);
        await d.Start();
        await CardCmd.Discard(d.Ctx,d.P.Card<C01>(PileType.Hand));
        Is(!d.E.IsAlive,"银秤触发逆鳞击杀");
        Eq(d.Hits.Single().Base,5m,"普通逆鳞五点恰好击杀");
        Eq(d.DrawRequests.Count,0,"逆鳞结束战斗后不再要求风读抽牌");
        d=LastEnemy(4);
        var horn=d.P.Give<L08>();
        d.Aura<AuraR25>();
        await d.Start();
        d.T.ExhaustTotal=2;
        await CardCmd.Exhaust(d.Ctx,d.P.Card<T01>(PileType.Hand));
        Is(!d.E.IsAlive,"第三次耗牌触发过隙击杀");
        Eq(horn.Flashes,0,"过隙结束战斗后不再闪烁龙角");
        Eq(d.Me.GetPowerAmount<StrengthPower>(),0,"结算结束后不再增加力量");
        d=LastEnemy(5);
        d.P.Give<L05>();
        d.Aura<AuraU28>();
        d.Aura<AuraU29>();
        await d.Start();
        await CardCmd.Exhaust(d.Ctx,d.P.Card<T01>(PileType.Hand));
        Eq(d.Guards.Count,1,"银秤反击致胜后不再发旧伤格挡");
    }

    private static async Task BlockReactions()
    {
        var d=new Desk(friends:3,enemies:2);
        var b=d.Players[1];
        var c=d.Players[2];
        var fallen=d.Players[3];
        fallen.Creature.CurrentHp=0;
        b.Character=new object(); // 跨色者
        var canyon=d.P.Card<U10>(PileType.Hand);
        var other=b.Card<U10>(PileType.Hand);
        var outside=d.P.Card<U10>(PileType.Discard);
        d.Aura<AuraM04>();
        d.Aura<AuraM04>(owner:b);
        d.Aura<AuraU28>(1,1);
        d.Aura<AuraU28>(0,1,b);
        await d.Start();
        await d.H.AfterBlockGained(d.Me,0,ValueProp.Move,null);
        await d.H.AfterBlockGained(d.Me,-3,ValueProp.Move,null);
        Eq(canyon.EnergyCost.GetResolved(),3,"无效格挡不减费");
        Eq(d.Hits.Count,0,"零格挡不反伤");
        Eq(d.T.BlockGains,0,"无效格挡不计入溃堤");
        await Ink.Guard(d.P,5);
        Eq(d.Me.Block,12,"同舟转回一次");
        Eq(b.Creature.Block,7,"存活队友收挡");
        Eq(c.Creature.Block,14,"第三人各收一次");
        Eq(fallen.Creature.Block,0,"阵亡队友排除");
        Eq(canyon.EnergyCost.GetResolved(),1,"两次独立格挡减费");
        Eq(other.EnergyCost.GetResolved(),2,"跨色手牌减费");
        Eq(outside.EnergyCost.GetResolved(),3,"弃堆牌不减费");
        Eq(Ink.BaseCost(canyon),3,"临时减费不改原费");
        Seq(d.Hits.Select(h=>h.Base),7m,7m,12m,12m);
        Seq(d.Players.Select(p=>Ink.For(p).BlockGains),2,1,2,0);
        Is(d.Hits.All(h=>h.Prop==ValueProp.Unpowered),"反伤固定值");
        await Ink.Guard(d.P,5);
        Eq(canyon.EnergyCost.GetResolved(),0,"第三次格挡减至零");
        Eq(d.T.BlockGains,3,"逆鳞本轮已用，格挡段数仍累加");
        Eq(d.Hits.Count,4,"同回合不重复反伤");
        Eq(b.Creature.Block,7,"同回合不重复分挡");
        await d.Finish();
        await d.H.AfterBlockGained(b.Creature,1,ValueProp.Move,null);
        Eq(other.EnergyCost.GetResolved(),2,"回合外忽略");
        await d.Start();
        Is(d.Players.All(p=>Ink.For(p).BlockGains==0),"各自的格挡段数逐轮重置");
        d.CurrentSide=CombatSide.Enemy;
        await d.H.AfterBlockGained(b.Creature,1,ValueProp.Move,null);
        Eq(other.EnergyCost.GetResolved(),2,"敌方时点忽略");
        Eq(Ink.For(b).BlockGains,0,"敌方回合不记格挡段数");
        d.CurrentSide=CombatSide.Player;
        await d.H.AfterBlockGained(b.Creature,1,ValueProp.Move,null);
        Eq(other.EnergyCost.GetResolved(),0,"新回合重新触发同舟");
        Eq(d.Hits.Count,8,"新回合重新触发逆鳞");
        Seq(d.Hits.Skip(4).Select(h=>h.Base),12m,12m,7m,7m);
    }

    private static async Task ExhaustReactions()
    {
        var d=new Desk(enemies:2);
        d.Enemies[1].CurrentHp=7;
        var scale=d.P.Give<L05>();
        var horn=d.P.Give<L08>();
        await d.Start();
        d.S.Phase=PlayerTurnPhase.AutoPrePlay;
        var source=d.P.Card<T01>();
        await d.H.AfterCardExhausted(d.Ctx,source,true);
        Eq(d.T.Exhausts,0,"虚无不计消耗");
        await d.H.AfterCardExhausted(d.Ctx,source,false);
        Eq(d.T.Exhausts,1,"己方自动消耗计入绕梁");
        Eq(d.T.ExhaustTotal,0,"出牌阶段外不计龙角");
        Eq(scale.Flashes,0,"出牌阶段外不计银秤");
        d.S.Phase=PlayerTurnPhase.Play;
        await d.H.AfterCardDiscarded(d.Ctx,source);
        Eq(d.Me.Block,4,"银秤首次主动弃牌");
        await d.H.AfterCardExhausted(d.Ctx,source,false);
        Eq(d.Me.Block,4,"弃耗共用一次");
        Eq(d.T.ArmorCount,0,"未搭旧伤不提前计数");
        Eq(d.T.FlashCount,0,"未搭过隙不提前计数");
        d.Aura<AuraU29>(1,1);
        d.Aura<AuraR25>(1,1);
        await d.H.AfterCardExhausted(d.Ctx,source,false);
        Eq(d.Me.Block,13,"银秤四点加旧伤混合层数九点");
        Eq(d.Hits.Single().Base,8m,"能力上场前耗牌不提高第一击");
        Eq(d.Hits.Single().Victim,d.Enemies[1],"过隙攻击低血目标");
        Eq(horn.Flashes,0,"前两次未发动");
        await d.Finish();
        await d.H.AfterCardExhausted(d.Ctx,source,false);
        Eq(d.T.ExhaustTotal,2,"结束后不追溯消耗");
        await d.Start();
        await d.Play<U14>(); // 无材料，只消耗自己
        Eq(horn.Flashes,1,"跨回合累计第三次");
        Eq(d.Me.GetPowerAmount<StrengthPower>(),2,"龙角力量");
        Eq(d.Me.GetPowerAmount<DexterityPower>(),1,"龙角敏捷");
        Eq(d.Hits.Last().Victim,d.E,"最低血量死亡后重选");
        for (int i=0;i<7;i++) await d.H.AfterCardExhausted(d.Ctx,d.P.Card<B02>(),false);
        Eq(d.T.Exhausts,8,"所有成功消耗计数");
        Eq(d.T.ArmorCount,3,"旧伤最多三次");
        Eq(d.T.FlashCount,4,"过隙最多四次");
        Eq(d.Me.Block,13+4+3*9,"每层收益与触发次数独立");
        Seq(d.Guards.Select(g=>g.Amount),4m,9m,4m,9m,9m,9m);
        Eq(d.Hits.Count,1+4,"过隙次数跨轮重置");
        Seq(d.Hits.Select(h=>h.Base),8m,8m,12m,16m,20m);
        Is(d.Hits.All(h=>h.Prop==ValueProp.Unpowered),"过隙各段均为固定伤害");
        Eq(scale.Flashes,2,"银秤每轮重置");
        Eq(horn.Flashes,1,"龙角每战一次");
        await d.Finish();
        await d.Start();
        scale.IsMelted=true;
        await d.H.AfterCardDiscarded(d.Ctx,source);
        Eq(scale.Flashes,2,"熔蜡银秤无效");
        scale.IsMelted=false;
        await d.H.AfterCardDiscarded(d.Ctx,source);
        Eq(scale.Flashes,3,"熔蜡期间不占用首次");

        // 实际消耗不同实体，旧伤中途上场，两种能力各自使用自己的触发上限。
        foreach (bool plus in new[]{false,true})
        {
            var f=new Desk();
            await f.Start();
            await f.Play<R25>(plus);
            for (int i=0;i<6;i++)
            {
                if (i==2) await f.Play<U29>(plus);
                await CardCmd.Exhaust(f.Ctx,f.P.Card<T01>(PileType.Hand));
                Eq(f.T.FlashCount,Math.Min(i+1,4),"过隙只认前四次");
                Eq(f.T.ArmorCount,Math.Clamp(i-1,0,3),"旧伤从上场后的消耗开始计数");
            }
            Seq(f.Hits.Select(h=>h.Base),4m,6m,8m,10m);
            Eq(f.Me.Block,plus?15:12,"旧伤每回合最多发三次格挡");
            await f.Finish();
            await f.Start();
            await CardCmd.Exhaust(f.Ctx,f.P.Card<T01>(PileType.Hand));
            Eq(f.Hits.Last().Base,4m,"过隙新回合从四点重新起算");
            Eq(f.T.ArmorCount,1,"旧伤新回合重新计数");
        }
    }

    private static async Task DiscardAndWeak()
    {
        var d=new Desk(friends:1,enemies:3);
        d.Deck(16);
        await d.Start();
        var discard=d.P.Card<B01>(PileType.Hand);
        await d.Play<U30>(plus:true);
        Seq(d.S.Hand.Cards,discard);
        Is(!d.T.RoundOnce.Contains("U30"),"第一张风读不自触发");
        await CardCmd.Discard(d.Ctx,discard);
        Eq(d.S.Hand.Cards.Count,3,"升级风读在首次主动弃牌时抽三张");
        await d.Play<U30>();
        Eq(d.S.Hand.Cards.Count,3,"再打出普通风读无即时抽弃");
        Eq(d.T.Value<AuraU30>(2,3),5,"普通与升级叠加");
        await CardCmd.Discard(d.Ctx,d.S.Hand.Cards[0]);
        Eq(d.S.Hand.Cards.Count,2,"本回合第二次主动弃牌不再触发");
        Seq(d.DrawRequests.Select(r=>r.Count),3);
        await d.Finish();
        await d.Start();
        var scale=d.P.Give<L05>();
        d.Pick(d.S.DrawPile.Cards[0],d.S.DrawPile.Cards[2]);
        await d.Play<U20>();
        Eq(d.S.Hand.Cards.Count,2,"照夜不触发主动弃牌");
        Eq(scale.Flashes,0,"照夜不触发银秤");
        await CardCmd.Discard(d.Ctx,d.S.Hand.Cards[0]);
        Eq(d.S.Hand.Cards.Count,6,"次轮风读叠层");
        Seq(d.DrawRequests.Select(r=>r.Count),3,5);
        Eq(scale.Flashes,1,"主动弃触发银秤");

        await d.Play<R21>();
        Eq(d.Me.GetPowerAmount<DexterityPower>(),0,"薄冰上场不发敏捷");
        var weak=new WeakPower { Owner=d.E,Amount=1 };
        await d.H.AfterPowerAmountChanged(d.Ctx,weak,-1,d.Me,null);
        await d.H.AfterPowerAmountChanged(d.Ctx,weak,0,d.Me,null);
        await d.H.AfterPowerAmountChanged(d.Ctx,weak,1,d.Players[1].Creature,d.P.Card<C10>());
        await d.H.AfterPowerAmountChanged(d.Ctx,new WeakPower{Owner=d.Me,Amount=1},1,d.Me,null);
        await d.H.AfterPowerAmountChanged(d.Ctx,new WeakPower{Owner=d.E,Amount=0},1,d.Me,null);
        Eq(d.Me.GetPowerAmount<DexterityPower>(),0,"负值、无效、错误归属与错误阵营忽略");
        d.E.Artifacts=1;
        await d.Play<C10>();
        Eq(d.Me.GetPowerAmount<DexterityPower>(),0,"人工制品阻止后不计");
        await d.Play<U06>();
        Eq(d.Me.GetPowerAmount<DexterityPower>(),2,"群体虚弱只计一次");
        await d.Finish();
        await d.Start();
        await d.Play<R21>(plus:true);
        Eq(d.Me.GetPowerAmount<DexterityPower>(),2,"第二层薄冰也不即时发放");
        await d.H.AfterPowerAmountChanged(d.Ctx,weak,1,null,d.P.Card<C12>());
        Eq(d.Me.GetPowerAmount<DexterityPower>(),6,"来源卡归属兜底，两层各发两点");
        await d.Finish();
        await d.Start();
        await d.H.AfterPowerAmountChanged(d.Ctx,weak,1,new Creature(d){PetOwner=d.P},null);
        Eq(d.Me.GetPowerAmount<DexterityPower>(),10,"召唤物归属");
        d.Me.Powers.Remove(typeof(AuraU30));
        d.Aura<AuraU30>();
        Eq(d.T.Value<AuraU30>(2,3),2,"被移除的升级能力不污染新实例");
    }

    private static async Task Shuttle()
    {
        var d=new Desk(friends:1);
        var l=d.P.Give<L06>();
        var b=d.Players[1];
        var other=b.Give<L06>();
        await d.Start();
        var a=d.P.Card<C16>(PileType.Discard);
        var a2=d.P.Card<B02>(PileType.Discard);
        var x=d.P.Card<B01>(PileType.Discard);
        d.H.ModifyShuffleOrder(d.P,[a],true);
        Eq(d.T.ShuffleFrames.Count,0,"初始洗牌无额外帧");
        d.H.ModifyShuffleOrder(d.P,[a,a2],false);
        d.H.ModifyShuffleOrder(d.P,[x],false);
        await CardPileCmd.Add(x,PileType.Draw,CardPilePosition.Top);
        await d.H.AfterShuffle(d.Ctx,d.P);
        await CardPileCmd.Add(a,PileType.Draw,CardPilePosition.Top);
        await CardPileCmd.Add(a2,PileType.Draw,CardPilePosition.Top);
        await d.H.AfterShuffle(d.Ctx,d.P);
        Eq(d.T.ShuffleFrames.Count,0,"嵌套洗牌出栈");
        Eq(l.Flashes,0,"空堆首张和后续洗回都不触发");
        await CardPileCmd.Draw(d.Ctx,1,d.P);
        Eq(l.Flashes,0,"正常抽取不触发");
        await CardPileCmd.Add(d.P.Card<B02>(PileType.Discard),PileType.Draw,CardPilePosition.Bottom);
        Eq(l.Flashes,0,"非顶部插入不触发");
        await d.H.AfterCardChangedPiles(a2,PileType.Discard,l);
        Eq(l.Flashes,0,"有复制源不触发");
        a2.HasBeenRemovedFromState=true;
        await d.H.AfterCardChangedPiles(a2,PileType.Discard,null);
        Eq(l.Flashes,0,"移除实体不触发");
        a2.HasBeenRemovedFromState=false;
        await CardPileCmd.Add(a2,PileType.Discard);
        d.Pick(a2);
        await d.Play<C09>();
        Eq(d.S.DrawPile.Cards[0],a2,"回钩置顶原实体");
        Eq(l.Flashes,1,"有效置顶触发一次");
        Eq(d.S.Energy,4,"有效置顶回费");
        await CardPileCmd.Add(d.P.Card<B01>(PileType.Discard),PileType.Hand);
        Eq(l.Flashes,1,"再回手不叠");
        await CardPileCmd.Add(b.Card<B01>(PileType.Discard),PileType.Hand);
        Eq(other.Flashes,1,"另一玩家按自己计数");
        await d.Finish();
        await d.Start();
        var one=d.P.Card<B01>(PileType.Discard);
        var two=d.P.Card<B01>(PileType.Discard);
        d.Pick(one,two);
        await d.Play<R12>();
        Eq(l.Flashes,2,"多张回手再次只触发一次");
        Eq(d.S.Energy,5,"次回合重新回费");
        Is(one.Pile==d.S.Hand && two.Pile==d.S.Hand,"多张都成功入手");
    }
}
