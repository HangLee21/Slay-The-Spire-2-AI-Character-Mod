internal static partial class Program
{
    private static async Task ClosingCards()
    {
        foreach (var (type,expected) in new (Type,Seal)[] {
            (typeof(B01),Seal.Claw),(typeof(B02),Seal.Wing),(typeof(B03),Seal.Wing),(typeof(B04),Seal.Claw),
            (typeof(C10),Seal.Wing),(typeof(U13),Seal.Wing),(typeof(U21),Seal.Claw),(typeof(A01),Seal.Claw),
            (typeof(T01),Seal.Wing)
        })
        {
            _case="留结 "+type.Name;
            var d=new Desk();
            var knot=d.P.Give<L01>();
            await d.Start();
            var card=(CardModel)Activator.CreateInstance(type)!;
            card.Owner=d.P;
            await d.Play(card);
            await d.Play<U32>();
            await d.Play<C16>(auto:true);
            Eq(d.T.Last,card,"后续能力和自动牌不改收笔");
            await d.H.BeforeSideTurnEnd(d.Ctx,CombatSide.Enemy,d.Everyone);
            Is(d.T.DuringTurn && !d.T.Ended,"敌方回合末无效");
            await d.Finish();
            Eq(d.T.Pending,expected,"实际结");
            Eq(knot.Display,expected,"图标状态");
            Is(!d.T.DuringTurn && d.T.Ended,"己方回合结束");
            await d.H.AfterCombatEnd(new(d));
            Eq(knot.Display,Seal.Empty,"离开战斗清理显示");
            await d.Start();
            Eq(d.T.PlayNumber,0,"本轮计数清空");
            Eq(d.T.Pending,expected,"下一轮收到旧结");
            await d.Play<U31>();
            await d.Finish();
            Eq(d.T.Pending,Seal.Empty,"仅打能力使旧结到期");
        }

        _case="跨色收笔";
        var foreign=new Desk();
        foreign.P.Character=new object();
        await foreign.Start();
        foreign.Me.Block=4;
        await foreign.Play<C17>();
        await foreign.Finish();
        Eq(foreign.S.Energy,4,"跨色玩家也能当场换气");
        Eq(foreign.T.NextEnergy,0,"换气收笔不再给次轮能量");
        Eq(foreign.T.Pending,Seal.Empty,"无遗物不写结");
        await foreign.Start();
        foreign.Me.Block=4;
        await foreign.Play<C17>();
        await foreign.Play<C19>();
        await foreign.Play<U35>();
        await foreign.Finish();
        Eq(foreign.T.NextEnergy,0,"换气被覆盖后仍无次轮能量");
        Eq(foreign.T.NextDraw,1,"伏山收笔仍生效");
        Eq(foreign.Me.Block,18,"伏山十四点加偏锋技能收笔四点");
        Seq(foreign.Guards.Select(g=>g.Amount),14m,4m);
        await foreign.Start();
        await foreign.Play<U16>();
        await foreign.Play<B01>();
        await foreign.Finish();
        Eq(foreign.T.NextBlock,0,"越冬被覆盖后失去奖励");
        Eq(foreign.Hits.Last().Base,5m,"攻击收笔额外偏锋伤害");
        Eq(foreign.Hits.Last().Prop,ValueProp.Unpowered,"偏锋非攻击");
        Eq(foreign.Animations.Count,0,"跨色不请求留白专属动画");
        var old=foreign.T;
        foreign.P.PlayerCombatState=new();
        Is(!ReferenceEquals(old,foreign.T) && foreign.T.FirstRound,"换场状态按战斗实例隔离");

        foreach (bool plus in new[]{false,true})
        {
            _case=$"收笔抽牌 升级={plus}";
            var d=new Desk();
            d.Deck(12);
            await d.Start();
            await d.Play<C15>(plus);
            Eq(d.S.Hand.Cards.Count,plus?2:1,"先完成抽牌与强制弃一");
            await d.Play<C19>(plus,auto:true);
            await d.Finish();
            Eq(d.T.NextDraw,1,"自动伏山不覆盖前一张的收笔抽一");
            await d.Start();
            Eq(d.H.ModifyHandDraw(d.P,5),6m,"上一轮奖励仅并入起手");
            await d.H.AfterPlayerTurnStart(d.Ctx,d.P);
            await d.Play<C15>(plus);
            await d.Play<C19>(plus,repeats:2);
            await d.Finish();
            Eq(d.T.NextDraw,plus?2:1,"伏山覆盖前一张，重放不重复写入");
            await d.Start();
            Eq(d.H.ModifyHandDraw(d.P,5),plus?7m:6m,"伏山按升级状态兑现");
        }
    }

    private static async Task DebtAndDraw()
    {
        for (int repeats=1;repeats<=4;repeats++)
        foreach (bool auto in new[]{false,true})
        foreach (bool overwrite in new[]{false,true})
        {
            _case=$"借明天 ×{repeats} 自动={auto} 覆盖={overwrite}";
            var d=new Desk();
            await d.Start();
            await d.Play<R05>(auto:auto,repeats:repeats);
            if (overwrite)
            {
                d.Me.Block=4;
                await d.Play<C17>();
                Eq(d.S.Energy,4,"换气本轮兑现");
            }
            await d.Play<U31>();
            Eq(d.T.Debt,repeats,"每段各记一笔");
            await d.Finish();
            await d.Finish();
            int pending=(!overwrite && !auto?1:0)-repeats;
            Eq(d.T.NextEnergy,pending,"换气不免去借明天的债务");
            await d.Start();
            d.S.Energy=3; // 本轮即时能量不会滚入下一轮。
            await d.H.AfterEnergyReset(d.P);
            await d.H.AfterEnergyReset(d.P);
            Eq(d.S.Energy,Math.Max(0,3+pending),"重置后仅兑现一次且不负费");
            Eq(d.T.Debt,0,"下一轮无旧债");
        }
        var mix=new Desk();
        await mix.Start();
        await mix.Play<R05>();
        await mix.Play<R05>(repeats:2);
        await mix.Play<A01>(auto:true,repeats:2);
        await mix.Finish();
        Eq(mix.T.NextEnergy,0,"同名多次仅免末笔，一翼遮天每次本体都给费");
        await mix.Start();
        await mix.Play<A01>();
        await mix.Play<C19>();
        await mix.Play<R05>(auto:true);
        await mix.Finish();
        Eq(mix.T.NextEnergy,0,"自动借明天仍留债，非收笔一翼遮天仍加费");
        Eq(mix.T.NextDraw,1,"自动牌不覆盖伏山");
        await mix.Start();
        Eq(mix.H.ModifyHandDraw(mix.P,5),6m,"伏山下回合多抽");
        Eq(mix.H.ModifyHandDraw(mix.P,5),6m,"多次预览不消耗增量");
        await mix.H.AfterPlayerTurnStart(mix.Ctx,mix.P);
        Eq(mix.H.ModifyHandDraw(mix.P,5),5m,"起手后不干扰额外抽牌");
        await mix.Play<U22>(repeats:7);
        await mix.Finish();
        await mix.Start();
        Eq(mix.H.ModifyHandDraw(mix.P,5),0m,"抽牌最低为零");
        await mix.Finish();
        await mix.Start();
        Eq(mix.H.ModifyHandDraw(mix.P,5),5m,"下一轮清空抽牌差额");
    }

    private static async Task RoundBlock()
    {
        foreach (bool preserve in new[]{false,true})
        foreach (bool plus in new[]{false,true})
        {
            _case=$"越冬 留盾={preserve} 升级={plus}";
            var d=new Desk();
            d.Aura<AuraR18>(1,1);
            d.Aura<AuraU32>(0,1);
            d.Aura<AuraU28>();
            await d.Start();
            for (int i=0;i<15;i++) d.P.Card<T01>(PileType.Exhaust);
            d.P.Card<U07>(PileType.Hand);
            if (preserve) await d.Play<R17>();
            await d.Play<U16>(plus);
            int winter=plus?11:8;
            Eq(d.Me.Block,(preserve?10:0)+winter,"越冬本回合的格挡");
            await d.Finish();
            await d.Flush(d.P);
            Eq(d.T.NextBlock,winter+8,"越冬与枕书合计");
            Eq(d.T.KeepBlock,preserve,"下轮留盾预约");
            var before=d.Me.Block;
            await d.Start();
            Eq(d.H.ShouldClearBlock(d.Me),!preserve,"保留格挡决策");
            Is(d.H.ShouldClearBlock(d.E),"不替敌人保留");
            await d.ResetBlock(d.P);
            await d.H.AfterBlockCleared(d.Me);
            await d.H.BeforeHandDraw(d.P,d.Ctx,d);
            Eq(d.Me.Block,(preserve?before:0)+winter+8+24,"龙骨每层最多十二，正常清盾后再加");
            Seq(d.Guards.TakeLast(2).Select(g=>g.Amount),winter+8m,24m);
            Eq(d.T.BlockGains,2,"越冬与枕书合为一段，龙骨另一段");
            Eq(d.Hits.Count,2,"多次起始格挡仅触发一次逆鳞");
            Seq(d.Hits.Select(h=>h.Base),5m,5m);
            await d.Finish();
            await d.Start();
            Is(d.H.ShouldClearBlock(d.Me),"避风港只阻止一轮");
        }
        _case="偏锋与清盾备用通知";
        var f=new Desk();
        await f.Start();
        f.Aura<AuraU35>(0,1);
        f.Aura<AuraU28>();
        f.Me.Block=4;
        await f.Play<C17>();
        await f.Finish();
        Eq(f.Me.Block,6,"回合末偏锋格挡");
        Eq(f.Hits.Single().Base,5m,"结束阶段新格挡可启动逆鳞");

        f=new Desk();
        f.Aura<AuraR18>();
        await f.Start();
        await f.Play<R17>();
        await f.Play<U16>();
        await f.Finish();
        await f.Start();
        await f.ResetBlock(f.P,notifyOnPreserve:false);
        Eq(f.Me.Block,18,"模拟跳过清盾通知的保留路径");
        await f.H.AfterEnergyReset(f.P);
        Eq(f.Me.Block,18+8+1,"备用路径兑现越冬和龙骨");
        await f.H.AfterBlockCleared(f.Me);
        Eq(f.Me.Block,27,"晚到的通知不重复加盾");
    }

    private static async Task RetainWindow()
    {
        var d=new Desk();
        var stone=d.P.Give<L09>();
        await d.Start();
        d.Aura<AuraU32>();
        d.Aura<AuraR23>(1,1);
        var growing=d.P.Card<U07>(PileType.Hand,true);
        var fades=d.P.Card<T01>(PileType.Hand);
        var a=d.P.Card<B01>(PileType.Hand);
        var b=d.P.Card<C01>(PileType.Hand);
        var c=d.P.Card<C03>(PileType.Hand);
        var e=d.P.Card<C04>(PileType.Hand);
        var f=d.P.Card<C05>(PileType.Hand);
        var g=d.P.Card<C06>(PileType.Hand);
        await d.Play<R13>();
        await new P03{Owner=d.P}.TestUse(d.Ctx);
        Eq(d.T.ExtraRetain,6,"留白和明日酿保留次数相加");
        Eq(d.T.NextEnergy,3,"两者下轮费用相加");
        d.Pick(a,b,c); d.Pick(e); d.Pick(f);
        await d.Finish();
        await d.Flush(d.P);
        Seq(d.Offers.Select(o=>o.Prefs.Max),3,3,2);
        Is(d.Offers.All(o=>o.Prefs.Min==0 && o.Prefs.Cancelable && o.Prefs.RequireManualConfirmation),"三次都可过");
        Is(d.Offers.All(o=>!o.Candidates.Contains(growing) && !o.Candidates.Contains(fades)),"天然保留和虚无都不耗名额");
        Is(!d.Offers[1].Candidates.Contains(a) && !d.Offers[2].Candidates.Contains(e),"下一批不重选");
        Eq(stone.Flashes,1,"首回合压信石");
        Eq(d.T.NextBlock,5,"枕书只触发一次");
        Eq(d.T.Retained.Count,6,"仅登记留在手中的明确保留实体");
        Is(g.Pile==d.S.DiscardPile && fades.Pile==d.S.ExhaustPile,"未选和虚无离手");
        Eq(growing.DynamicVars.Damage.BaseValue,18m,"升级藏锋不露第一轮成长七点");
        await d.Start();
        Eq(d.H.ModifyCardPlayCount(b,d.E,1),1,"只看预览不重放");
        await d.Play(a,auto:true);
        Eq(d.T.Attacks,1,"自动攻击不触发重读");
        Is(!d.T.RoundOnce.Contains("R23"),"自动不抢重读");
        await d.Play<B01>();
        Eq(d.T.Attacks,2,"同名新实体不触发");
        await d.Play(b);
        Eq(d.T.Attacks,5,"两层重读加两次");
        await d.Play(c);
        Eq(d.T.Attacks,6,"后续保留攻击不再重读");
        Eq(d.T.ManualAttacks,3,"主动数排除自动和重放");
        await d.Finish();
        await d.Flush(d.P);
        Eq(stone.Flashes,1,"压信石次轮不再询问");
        Eq(d.Offers.Count,3,"额外保留不跨轮");
        Eq(growing.DynamicVars.Damage.BaseValue,25m,"每次实际保留再加七");
        Is(d.T.Retained.SetEquals([growing]),"留存历史只保存上一轮");

        var alt=new Desk();
        alt.P.Give<L09>();
        await alt.Start();
        var missed=alt.P.Card<B01>(PileType.Hand);
        var stale=alt.P.Card<U07>(PileType.Discard);
        var kept=alt.P.Card<U07>(PileType.Hand);
        alt.Pick();
        await alt.H.BeforeFlush(alt.Ctx,alt.P);
        await alt.H.BeforeFlush(alt.Ctx,alt.P);
        Eq(alt.Offers.Count,1,"跳过也用掉首轮机会");
        await alt.H.AfterFlush(alt.Ctx,alt.P,[],[missed,stale,kept,kept]);
        await alt.H.AfterFlush(alt.Ctx,alt.P,[],[kept]);
        Is(alt.T.Retained.SetEquals([kept]),"跳过清手或已离手都不冒充保留");
        Eq(kept.DynamicVars.Damage.BaseValue,13m,"重复报告同一张牌只成长五点");
        Eq(stale.DynamicVars.Damage.BaseValue,8m,"离手者不成长");

        await PivotRetain();
    }

    private static async Task PivotRetain()
    {
        foreach (int layers in new[]{1,2})
        foreach (bool skip in new[]{false,true})
        {
            _case=$"重读转意保留 层数={layers} 跳过={skip}";
            var d=new Desk();
            d.P.Give<L01>();
            await d.Start();
            await d.Play<B01>();
            await d.Finish();
            await d.Flush(d.P);
            await d.Start();
            if (layers==1) await d.Play<R23>();
            await d.Play<B02>();
            Is(d.T.Turned,"爪结接技能触发转意");
            if (layers==2) await d.Play<R23>(plus:true,repeats:2);
            var a=d.P.Card<B01>(PileType.Hand);
            var b=d.P.Card<C03>(PileType.Hand);
            var spare=d.P.Card<C05>(PileType.Hand);
            var skill=d.P.Card<B02>(PileType.Hand);
            var natural=d.P.Card<U07>(PileType.Hand);
            var temporary=d.P.Card<C01>(PileType.Hand);
            CardCmd.ApplySingleTurnRetain(temporary);
            var ghost=d.P.Card<C04>(PileType.Hand);
            ghost.AddKeyword(CardKeyword.Ethereal);
            if (skip) d.Pick();
            else if (layers==1) d.Pick(a);
            else d.Pick(a,b);
            await d.Finish();
            await d.Flush(d.P);
            var choice=d.Offers.Single();
            Eq(choice.Prefs.Message.Key,"LIUBAI-R23.selection","专门的保留攻击文案");
            Eq(choice.Prefs.Max,layers,"每层可多留一张");
            Is(choice.Prefs.Min==0 && choice.Prefs.Cancelable && choice.Prefs.RequireManualConfirmation,
                "可以一张也不选");
            Seq<CardModel>(choice.Candidates,a,b,spare);
            Is(spare.Pile==d.S.DiscardPile && skill.Pile==d.S.DiscardPile && ghost.Pile==d.S.ExhaustPile,
                "未选的攻击和技能照常弃掉，虚无照常消耗");
            Is(d.T.Retained.Contains(natural) && d.T.Retained.Contains(temporary),"已保留的牌不占名额");
            Eq(d.T.Retained.Count,2+(skip?0:layers),"只登记确实留下的牌");
            Eq(d.T.Retained.Contains(a),!skip,"第一张候选按选择保留");
            Eq(d.T.Retained.Contains(b),!skip && layers==2,"第二张候选按层数和选择保留");

            await d.Start();
            await d.Play<B02>();
            Is(d.T.Continued && !d.T.Turned,"新回合续写不会沿用转意");
            if (skip) await d.Play<B01>();
            else await d.Play(a);
            Eq(d.T.Attacks,1+(skip?0:layers),"仅实际保留的实例受重读加演");
            Eq(d.T.ManualAttacks,1,"加演不增加主动次数");
            d.P.Card<B01>(PileType.Hand);
            await d.Finish();
            await d.Flush(d.P);
            Eq(d.Offers.Count,1,"仅续写时即使有候选也不再询问");
        }
    }

    private static async Task BookLineage()
    {
        var d=new Desk();
        d.P.Give<L01>();
        await d.Start();
        await d.Play<A02>();
        await d.Play<A02>(plus:true);
        var source=await d.Play<C04>(plus:true);
        await d.Play<R03>(cost:0);
        await d.Play<B02>(auto:true);
        await d.Play<U34>(plus:true);
        Eq(d.T.Book,source,"跳过 X、自动与能力");
        Eq(d.S.Hand.Cards.Count,0,"升级掉书袋上场不即时给牌");
        await d.Finish();
        Eq(d.T.Bookmark,source,"记录上一轮原实体");
        await d.Flush(d.P);
        await d.Start();
        await d.H.BeforeHandDraw(d.P,d.Ctx,d);
        await d.H.BeforeHandDraw(d.P,d.Ctx,d);
        Eq(d.S.Hand.Cards.Count,4,"两层书页和升级掉书袋两鳞，仅发一次");
        Seq(d.S.Hand.Cards.Select(c=>c.GetType()),typeof(C04),typeof(C04),typeof(T01),typeof(T01));
        var pages=d.S.Hand.Cards.OfType<C04>().ToArray();
        Eq(pages.Length,2,"双书副本数量");
        Is(pages.All(c=>c.IsUpgraded && c.DynamicVars.Damage.BaseValue==16 && c.EnergyCost.GetResolved()==0),"副本升级和费用");
        Is(pages.All(c=>BookCopies.IsCopy(c) && c.Keywords.Contains(CardKeyword.Exhaust) && c.Keywords.Contains(CardKeyword.Ethereal)),"书页来源与双关键词");
        Is(!BookCopies.IsCopy(source) && !BookCopies.IsCopy(source.CreateClone()),"原牌与旁系无标记");
        Is(!source.Keywords.Contains(CardKeyword.Exhaust) && source.EnergyCost.GetResolved()==2,"未污染原牌");
        var descendant=pages[0].CreateClone().CreateClone();
        Is(ReferenceEquals(descendant.CloneOf,source) && BookCopies.IsCopy(descendant),"折回原始 CloneOf 后仍识别书页后代");
        await d.Play(pages[0]);
        Eq(d.T.Pending,Seal.Empty,"亲手打出书页可解结");
        Eq(d.T.Last,pages[0],"书页可以收笔");
        Is(d.T.Book==null,"书页不能自录");
        var real=await d.Play<B02>();
        await d.Play(descendant);
        Eq(d.T.Book,real,"书页后代不覆盖上一张合规来源");
        await d.Finish();
        await d.Start();
        await d.H.BeforeHandDraw(d.P,d.Ctx,d);
        Eq(d.S.Hand.Cards.OfType<B02>().Count(BookCopies.IsCopy),2,"新一轮给合规来源");
        Eq(d.T.Bookmark,null,"领取后清空旧记录");

        var other=new Desk(friends:1);
        other.Aura<AuraA02>();
        other.T.Bookmark=other.Players[1].Card<B01>();
        await other.Start();
        await other.H.BeforeHandDraw(other.P,other.Ctx,other);
        Eq(other.S.Hand.Cards.Count,0,"不从其他持有者复制牌");
        await other.Finish();
        await other.Start();
        await other.H.BeforeHandDraw(other.P,other.Ctx,other);
        Eq(other.S.Hand.Cards.Count,0,"无记录空过");

        var scales=new Desk();
        await scales.Start();
        await scales.H.BeforeHandDraw(scales.P,scales.Ctx,scales);
        await scales.Play<U34>();
        await scales.H.BeforeHandDraw(scales.P,scales.Ctx,scales);
        Eq(scales.S.Hand.Cards.Count,0,"普通掉书袋不追溯已结束的起手阶段");
        for (int round=1;round<=3;++round)
        {
            await scales.Finish();
            await scales.Flush(scales.P);
            await scales.Start();
            if (round==3)
                for (int i=0;i<9;++i) scales.P.Card<B02>(PileType.Hand);
            await scales.H.BeforeHandDraw(scales.P,scales.Ctx,scales);
            await scales.H.BeforeHandDraw(scales.P,scales.Ctx,scales);
            Eq(scales.S.Hand.Cards.OfType<T01>().Count(),round==2?3:1,"普通每轮一鳞，升级再添两鳞，受手牌上限约束");
            Eq(scales.S.DiscardPile.Cards.OfType<T01>().Count(),round==3?2:0,"满手时多出的落鳞进入弃牌堆");
            Is(scales.S.Piles.SelectMany(p=>p.Cards).OfType<T01>().All(c=>!c.IsUpgraded),"升级改变数量，不升级衍生牌");
            if (round==1)
            {
                await scales.Play<U34>(plus:true);
                Eq(scales.S.Hand.Cards.Count,1,"中途叠加不提前给鳞");
            }
        }
    }
}
