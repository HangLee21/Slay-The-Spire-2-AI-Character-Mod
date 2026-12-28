internal static partial class Program
{
    private static async Task EffectHints()
    {
        var d=new Desk();
        await d.Start();
        void Try<T>(int basic,int upgraded,int second=0,int secondPlus=0) where T:InkPower,new()
        {
            foreach (var mix in new[] {(1,0),(0,1),(1,1),(2,3)}) {
                d.Aura<T>(mix.Item1,mix.Item2);
                var a=d.Me.GetPower<T>()!;
                Eq(a.Amount,mix.Item1+mix.Item2,typeof(T).Name+"图标层数");
                Eq(a.DynamicVars.Count,second>0 ? 2 : basic>0 ? 1 : 0,typeof(T).Name+"提示参数数目");
                if(basic>0) Eq(a.DynamicVars["InkValue"].BaseValue,(decimal)(mix.Item1*basic+mix.Item2*upgraded),typeof(T).Name+"显示收益");
                if(second>0) Eq(a.DynamicVars["InkOther"].BaseValue,(decimal)(mix.Item1*second+mix.Item2*secondPlus),typeof(T).Name+"第二项收益");
            }
        }
        Try<AuraU28>(5,7); Try<AuraU29>(4,5); Try<AuraU30>(2,3); Try<AuraU31>(1,2);
        Try<AuraU32>(5,8); Try<AuraU33>(1,2); Try<AuraU34>(1,2); Try<AuraU35>(5,7,4,6);
        Try<AuraR18>(0,0); Try<AuraR19>(2,3); Try<AuraR20>(2,3,6,9); Try<AuraR21>(2,2);
        Try<AuraR22>(1,2); Try<AuraR23>(0,0); Try<AuraR24>(9,13); Try<AuraR25>(4,4,2,2);
        Try<AuraA02>(0,0); Try<AuraM04>(7,7);

        d=new Desk();
        await d.Start();
        await d.Play<R26>();
        var form=d.Me.GetPower<AuraR26>()!;
        void Forecast(int hit,int block)
        {
            Eq(d.T.DragonForecast(),(hit,block),"白龙预告不消耗进度");
            Eq(form.DynamicVars["InkValue"].BaseValue,(decimal)hit,"白龙下次续写伤害");
            Eq(form.DynamicVars["InkOther"].BaseValue,(decimal)block,"白龙下次转意格挡");
        }
        Forecast(0,0);
        await d.Finish(); await d.Start();
        await d.Play<B01>();
        Forecast(10,0);
        await d.Play<R26>(true);
        Forecast(10,0);
        await d.Finish(); await d.Start();
        await d.Play<B02>();
        Forecast(10,10);

        d=new Desk();
        await d.Start();
        await d.Play<U29>();
        var held=d.Me.GetPower<AuraU29>()!;
        Eq(held.DynamicVars["InkValue"].BaseValue,4m,"旧伤成甲起始提示");
        await d.Play<U29>(plus:true);
        Eq(held.Amount,2,"两层仅保留一个能力图标");
        Eq(held.DynamicVars["InkValue"].BaseValue,9m,"混合层每次共获得九点格挡");
        await d.Play<U29>();
        Eq(held.DynamicVars["InkValue"].BaseValue,13m,"再次加普通层刷新提示");
        await d.Play<T01>();
        Eq(d.Me.Block,16,"落鳞三点加上实际十三点");
        Seq(d.Guards.Select(g=>g.Amount),3m,13m);

        // 每种能力单独上场。给足可抽、可弃和可检索的素材，避免空牌堆掩盖即时效果。
        var powers=typeof(InkCard).Assembly.GetTypes()
            .Where(t=>!t.IsAbstract && t.IsAssignableTo(typeof(InkPower))).OrderBy(t=>t.Name).ToArray();
        Eq(powers.Length,19,"逐一核对十九种能力");
        foreach (var aura in powers)
        foreach (bool plus in new[]{false,true})
        {
            _case=$"{aura.Name}{(plus?"+":"")} 上场";
            var type=aura.Assembly.GetType("Liubai."+aura.Name["Aura".Length..],true)!;
            var card=(InkCard)Activator.CreateInstance(type)!;
            var desk=new Desk(friends:1,enemies:2){ForceAsync=plus};
            await desk.Start();
            desk.Deck(4);
            var hand=desk.P.Card<B01>(PileType.Hand);
            var discarded=desk.P.Card<B02>(PileType.Discard);
            var spent=desk.P.Card<T01>(PileType.Exhaust);
            card.Owner=desk.P;
            if (plus) CardCmd.Upgrade(card);
            await desk.Play(card);
            Eq(desk.Me.Powers.Single().Key,aura,"只登记自己的持续效果");
            Eq(desk.Me.Powers[aura].Amount,1,"升级仍为一层");
            Eq(desk.S.Energy,3,"不即时回费");
            Eq(desk.DrawRequests.Count+desk.Guards.Count+desk.Hits.Count+desk.Offers.Count,0,"不即时抽牌、加盾、造成伤害或选牌");
            Seq(desk.S.Hand.Cards,hand);
            Seq(desk.S.DiscardPile.Cards,discarded);
            Seq(desk.S.ExhaustPile.Cards,spent);
            Eq(desk.S.DrawPile.Cards.Count,4,"上场不移动抽堆");
            Is(desk.Enemies.All(e=>e.Powers.Count==0) && desk.Players[1].Creature.Powers.Count==0,
                "上场不向其他角色发放状态");
        }
    }
}
