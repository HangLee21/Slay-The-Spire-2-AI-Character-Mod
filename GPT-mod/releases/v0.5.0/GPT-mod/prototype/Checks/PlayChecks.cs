internal static partial class Program
{
    private static async Task ClawResponse()
    {
        var d=new Desk(enemies:2);
        var knot=d.P.Give<L01>();
        await d.Start();
        await d.Play<B04>();
        await d.Finish();
        await d.Start();
        await d.Play<U31>();
        await d.Play<B02>(auto:true);
        Eq(d.T.Pending,Seal.Claw,"能力和自动技能均不消耗旧结");
        await d.Play<C01>(repeats:2);
        Seq(d.Hits.Select(h=>h.Base),7m,5m,4m,7m);
        Seq(d.Hits.Select(h=>h.Prop),ValueProp.Move,ValueProp.Move,ValueProp.Unpowered,ValueProp.Move);
        Eq(knot.Flashes,1,"重放不再解结");
        Eq(d.T.ManualAttacks,1,"系列首段主动一次");
        Eq(d.T.Attacks,2,"重放算实际出牌");
        Eq(d.Animations.Count(a=>a==("Tail",213)),1,"一次尾击动画");
        Eq(d.T.Pending,Seal.Empty,"旧结已消费");
        await d.Play<C01>();
        Eq(d.Hits.Count,5,"本轮下一张追问无追击");
        Eq(d.Me.GetPowerAmount<StrengthPower>(),1,"晨练第二攻只加一次");

        d=new Desk(enemies:3);
        d.P.Give<L01>();
        d.E.CurrentHp=1;
        await d.Start();
        d.T.Pending=Seal.Claw;
        await d.Play<B01>();
        Eq(d.Hits.Count,1,"单体目标倒下不转火");
        Seq(d.Animations,("Attack",188));
        var tip=d.P.Give<L03>();
        d.Enemies[1].CurrentHp=1;
        await d.Finish();
        await d.Start();
        await d.Play<B01>(target:d.Enemies[1]);
        Eq(tip.Flashes,1,"每战首次尾尖替换");
        Seq(d.Animations,("Attack",188),("Attack",188),("Tail",213));
        Eq(d.Hits.Last().Victim,d.Enemies[2],"尾尖仍命中活着的敌人");
        Eq(d.Hits.Last().Base,4m,"尾尖固定值");
        await d.Finish();
        await d.Start();
        await d.Play<B01>(target:d.Enemies[2]);
        Eq(tip.Flashes,1,"后续不再闪烁尾尖");
        Eq(d.Hits.Count,5,"尾尖只替换，不叠加");

        d=new Desk(enemies:3);
        d.P.Give<L01>();
        await d.Start();
        d.T.Pending=Seal.Claw;
        d.Enemies[1].CurrentHp=d.Enemies[2].CurrentHp=120;
        await d.Play<C02>();
        Eq(d.Hits.Count,4,"全体攻击仅一次普通尾击");
        Seq(d.Animations,("Tail",213),("Tail",213));
        Eq(d.Hits.Last().Victim,d.Enemies[1],"无指定目标时同血按位置");
        d.T.Pending=Seal.Claw;
        d.OnHit=_=>CombatManager.Instance.IsOverOrEnding=true;
        await d.Play<B01>();
        Eq(d.Hits.Count,5,"战斗结束停止尾击");
        Eq(d.T.Beats.Count,0,"战斗结束不留出牌条目");
    }

    private static async Task TwinResponse()
    {
        var d=new Desk();
        var small=d.P.Give<L01>();
        var twin=d.P.Give<L02>();
        var bookmark=d.P.Give<L04>();
        d.Aura<AuraR20>(1,1);
        d.Deck(20);
        await d.Start();
        d.T.Pending=Seal.Claw;
        d.P.ForbidDraw=true;
        await d.Play<U17>();
        Is(d.T.Turned,"技能本体前锁定转意");
        Seq(d.DrawRequests.Select(r=>r.Count),1,1,1);
        Eq(d.S.Hand.Cards.Count,0,"禁抽挡住霜镜及转意抽牌");
        Eq(d.S.Energy,5,"双生与书签都独立回费");
        Eq(d.Me.Block,5+6+9,"霜镜本体与长夜混合层数");
        Eq(twin.Flashes,1,"双生替代原结");
        Eq(small.Flashes,0,"意外同时持有也不重复结算");
        Eq(bookmark.Flashes,1,"书签一次");
        d.P.ForbidDraw=false;
        await d.Finish();
        await d.Start();
        await d.Play<C03>();
        Eq(d.E.GetPowerAmount<VulnerablePower>(),1,"抢白本体能读取转意");
        Eq(d.S.Energy,6,"第二次转意只得双生费用");
        Eq(bookmark.Flashes,1,"书签本战不重置");
        Eq(d.S.Hand.Cards.Count,1,"第二次转意抽一张");
        await d.Play<R01>();
        Eq(d.Guards.Last().Amount,8m,"当轮后续万籁俱寂可读转意");
        Seq(d.Hits.TakeLast(2).Select(h=>h.Base),14m,14m);
        await d.Finish();
        await d.Start();
        await d.Play<C01>();
        Eq(d.Me.GetPowerAmount<StrengthPower>(),4,"两轮转意已各收笔一次，续写当下不先加力量");
        Eq(d.S.Hand.Cards.OfType<T01>().Count(),1,"双生只发一鳞");
        Eq(d.T.Last?.GetType(),typeof(C01),"获得落鳞不改收笔");
        await d.Play(d.S.Hand.Cards.OfType<T01>().Single());
        Is(d.T.Last is T01,"手打落鳞可收笔");
        await d.Finish();
        await d.Start();
        await d.Play<B02>();
        Seq(d.Guards.TakeLast(2).Select(g=>g.Amount),5m,4m);
        Eq(d.Guards.Last().Prop,ValueProp.Unpowered,"翼结额外格挡不吃敏捷");
        Eq(d.S.Hand.Cards.OfType<T01>().Count(),1,"翼续写也给落鳞");
        Eq(d.Me.GetPowerAmount<StrengthPower>(),9,"上轮续写按普通两点和升级三点叠加");
        await d.Finish();
        Eq(d.Me.GetPowerAmount<StrengthPower>(),14,"翼续写同样在收笔时兑现");
        await d.Start(); await d.Finish();
        Eq(d.Me.GetPowerAmount<StrengthPower>(),14,"空过无收笔不增长");
    }

    private static async Task CostAndTempo()
    {
        var d=new Desk();
        d.Deck(30);
        await d.Start();
        await d.Play<R19>(plus:true);
        Eq(d.Me.GetPowerAmount<StrengthPower>(),0,"千钧不触发自身");
        await d.Play<U33>(plus:true);
        await d.Play<R22>(plus:true);
        await d.Play<R03>(cost:0);
        Eq(d.S.Hand.Cards.Count,0,"X 投入零既非零费也不满足高原费");
        Is(!d.T.HadZero,"X 牌没有给余响铺路");
        await d.Play<R18>(plus:true);
        Is(!d.T.RoundOnce.Contains("R19"),"龙骨升级后原费是一");
        var canyon=d.P.Card<U10>(PileType.Hand);
        for (int i=0;i<3;i++) await Ink.Guard(d.P,1);
        await d.Play(canyon);
        Eq(d.S.Hand.Cards.Count,4,"临时降至零同时触发腹稿和风眼");
        Eq(d.Me.GetPowerAmount<StrengthPower>(),3,"千钧按三费触发");
        Is(d.T.HadZero,"本次触发按实际零费");
        await d.Play<U08>();
        Eq(d.S.Hand.Cards.Count,6,"余响看此前零费");
        await d.Play<C04>();
        Eq(d.S.Hand.Cards.Count,6,"同轮高费不重复抽牌");
        Eq(d.Me.GetPowerAmount<StrengthPower>(),3,"千钧同轮不再叠");
        await d.Finish();
        await d.Start();
        await d.Play<U10>(auto:true);
        Is(!d.T.HadZero,"自动实付零且费用值三不触发风眼");
        Eq(d.S.Hand.Cards.Count,8,"自动高费可以触发腹稿");
        await d.Play<U08>(cost:0);
        Eq(d.DrawRequests.Last().Count,2,"余响自身的零费只触发风眼");
        Eq(d.DrawRequests.Count,5,"无另一张零费时余响不额外抽牌");

        d=new Desk();
        d.Deck(8);
        await d.Start();
        await d.Play<U04>();
        Eq(d.S.Hand.Cards.Count,2,"第一张破晓抽二");
        await d.Finish();
        await d.Start();
        await d.Play<U31>();
        await d.Play<U04>();
        Eq(d.S.Hand.Cards.Count,4,"能力不抢首张攻击");
        await d.Finish();
        await d.Start();
        await d.Play<C16>(auto:true);
        await d.Play<U04>();
        Eq(d.S.Hand.Cards.Count,6,"自动技能不抢首张攻击");
        await d.Finish(); await d.Start();
        await d.Play<C03>(auto:true); await d.Play<U04>();
        Eq(d.S.Hand.Cards.Count,6,"自动攻击占用首张攻击");
    }

    private static async Task Thresholds()
    {
        var d=new Desk(enemies:2);
        var both=d.P.Give<L07>();
        d.Deck(15);
        await d.Start();
        d.Aura<AuraU31>(1,1);
        d.Aura<AuraR24>(1,1);
        await d.Play<C05>(repeats:2);
        Eq(d.T.Attacks,2,"多段攻击计系列次数");
        Eq(d.Me.GetPowerAmount<StrengthPower>(),3,"第二攻触发两层晨练");
        await d.Play<B01>(auto:true);
        Eq(d.Me.GetPowerAmount<StrengthPower>(),3,"自动第三攻不重复晨练");
        await d.Play<C16>(repeats:2);
        await d.Play<B02>(auto:true);
        Eq(d.S.Energy,5,"第三技能每层回费");
        Seq(d.Hits.TakeLast(2).Select(h=>h.Base),22m,22m);
        Eq(both.Flashes,0,"三攻三技中自动和重放不算主动");
        await d.Play<B01>();
        await d.Play<B02>();
        Eq(both.Flashes,1,"凑齐两次主动攻技时触发");
        Eq(d.S.Hand.Cards.Count,2,"两面印抽二");
        await d.Play<B01>();
        await d.Play<B02>();
        Eq(d.S.Energy,5,"第三技能不循环");
        Eq(d.Me.GetPowerAmount<StrengthPower>(),3,"第二攻击不循环");
        Eq(both.Flashes,1,"两面印每轮一次");

        d=new Desk();
        await d.Start();
        await d.Play<B01>(repeats:3);
        await d.Play<B02>(repeats:3);
        await d.Play<U31>();
        await d.Play<R24>();
        await d.Play<B01>();
        await d.Play<B02>();
        Eq(d.Me.GetPowerAmount<StrengthPower>(),0,"错过第二攻击不补");
        Eq(d.S.Energy,3,"错过第三技能不补");
    }

    private static async Task WaxAndRemoval()
    {
        foreach (bool melted in new[]{true,false})
        {
            var d=new Desk(enemies:2);
            T Disabled<T>() where T:InkRelic,new()
            {
                var r=d.P.Give<T>();
                r.IsMelted=melted;
                r.HasBeenRemovedFromState=!melted;
                return r;
            }
            InkRelic[] dormant=[Disabled<L01>(),Disabled<L02>(),Disabled<L03>(),Disabled<L04>(),
                Disabled<L05>(),Disabled<L06>(),Disabled<L07>(),Disabled<L08>(),Disabled<L09>()];
            Is(d.T.Knot==null,"失效绳结不能解结");
            var knot=d.P.Give<L01>();
            var tip=d.P.Give<L03>();
            var tag=d.P.Give<L04>();
            var scale=d.P.Give<L05>();
            var shuttle=d.P.Give<L06>();
            var seal=d.P.Give<L07>();
            var horn=d.P.Give<L08>();
            var stone=d.P.Give<L09>();
            d.Deck(10);
            await d.Start();
            Eq(d.T.Knot,knot,"失效双生不遮蔽可用六瓣结");
            d.T.Pending=Seal.Claw;
            await d.Play<B01>();
            await d.Play<B01>();
            await d.Play<C16>();
            await d.Play<C16>();
            await CardPileCmd.Add(d.P.Card<B01>(PileType.Discard),PileType.Hand);
            await d.Play<T01>(repeats:2);
            await d.Play<T01>();
            await d.Play<T01>();
            await d.Finish();
            await d.Flush(d.P);
            Eq(knot.Flashes,1,"可用绳结");
            Eq(tip.Flashes,1,"可用尾尖");
            Eq(scale.Flashes,1,"可用银秤");
            Eq(shuttle.Flashes,1,"可用逆水梭");
            Eq(seal.Flashes,1,"可用两面印");
            Eq(horn.Flashes,1,"可用龙角");
            Eq(stone.Flashes,1,"可用压信石");
            var twin=d.P.Give<L02>();
            await d.Start();
            await d.Play<B01>();
            Eq(tag.Flashes,1,"可用书签");
            Eq(twin.Flashes,1,"可用双生优先");
            Is(dormant.All(r=>r.Flashes==0),"熔蜡和移除对象均不参与");
        }
    }
}
