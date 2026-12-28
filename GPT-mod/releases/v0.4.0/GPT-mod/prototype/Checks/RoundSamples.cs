using System.Text.Json;

// Only agree on the initial five cards, the chosen plays and a non-attacking practice target.
// The two implementations generate their own draws, turn changes and rewards.
internal static partial class Program
{
    private sealed record RoundSample(string Kind,string[] Start,string[] Line,string Lead);
    private static async Task RoundSamples()
    {
        var choices=JsonSerializer.Deserialize<RoundSample[]>(Console.In.ReadToEnd())!;
        var types=typeof(InkCard).Assembly.GetTypes()
            .Where(t=>!t.IsAbstract&&t.IsAssignableTo(typeof(InkCard)))
            .ToDictionary(t=>t.Name,StringComparer.Ordinal);
        foreach (var row in choices)
        {
            var d=new Desk();
            if (row.Kind is "knot" or "book") d.P.Give<L01>();
            if (row.Kind=="both")
            {
                d.P.Give<L02>(); d.P.Give<L03>(); d.P.Give<L04>(); d.P.Give<L05>(); d.P.Give<L07>();
                d.Aura<AuraU29>(0,1); d.Aura<AuraU35>(0,1); d.Aura<AuraU32>(); d.Aura<AuraR23>();
            }
            if (row.Kind=="dragon") d.Aura<AuraR26>();
            if (row.Kind=="dragonPair")
            {
                d.P.Give<L01>();
                d.Aura<AuraR26>(1,1);
            }
            if (row.Kind=="book")
            {
                d.P.Give<L05>(); d.Aura<AuraA02>(); d.Aura<AuraU34>();
                d.Aura<AuraR18>(); d.Aura<AuraR25>(); d.Aura<AuraU28>(); d.Aura<AuraU29>();
                d.Aura<AuraU32>(0,1); d.Aura<AuraR23>();
            }
            foreach (string key in row.Start.Concat(Enumerable.Range(0,22).Select(i=>i%2==0?"C01":"C20")))
            {
                var card=(InkCard)Activator.CreateInstance(types[key.TrimEnd('+')])!;
                card.Owner=d.P;
                if (key.EndsWith('+')) CardCmd.Upgrade(card);
                CardPile.Put(card,d.S.DrawPile);
            }
            async Task Begin()
            {
                await d.Start();
                await d.ResetBlock(d.P);
                d.S.Energy=3;
                await d.H.AfterEnergyReset(d.P);
                await d.H.BeforeHandDraw(d.P,d.Ctx,d);
                await CardPileCmd.Draw(d.Ctx,(int)d.H.ModifyHandDraw(d.P,5),d.P);
                await d.H.AfterPlayerTurnStart(d.Ctx,d.P);
            }
            async Task End()
            {
                await d.Finish();
                await d.Flush(d.P);
                await Begin();
            }
            async Task Use(string id)
            {
                var c=d.S.Hand.Cards.OfType<InkCard>().First(c=>c.Code==id.TrimEnd('+')&&!BookCopies.IsCopy(c));
                Is(c.CanPlay(out _,out _),"跨轮样本必须确实可打 "+id);
                var paid=c.EnergyCost.GetResolved();
                d.S.Energy-=paid;
                if (d.S.Energy<0) throw new InvalidOperationException("Out of energy for "+id);
                await d.Play(c,cost:paid);
            }
            static string Key(CardModel c)=>((InkCard)c).Code+(c.IsUpgraded?"+":"")+(BookCopies.IsCopy(c)?"*":"");
            static string[] Zone(CardPile pile) => pile.Cards.Select(Key).ToArray();
            static string? SealId(Seal value)=>value switch { Seal.Claw=>"爪",Seal.Wing=>"翼",_=>null };
            object Frame()
            {
                // 这两套练习的形态从开战就在场。每帧独立验证预告，不改变对照脚本的输出协议。
                if (row.Kind is "dragon" or "dragonPair" && !row.Line.Any(id=>id.StartsWith("R26",StringComparison.Ordinal)))
                {
                    int n=d.T.KnotsOpened+1;
                    Eq(d.T.DragonForecast(),row.Kind=="dragon"?(3*n,2*n):(7*n,5*n),"预铺形态的下一次解结");
                }
                return new {
                    energy=d.S.Energy,block=d.Me.Block,damage=d.Hits.Sum(h=>h.Base),
                    knot=SealId(d.T.Pending),finish=d.T.HasKnot?SealId(d.T.NextSeal):null,
                    last=d.T.Last is null?null:Key(d.T.Last),opened=d.T.KnotsOpened,continues=d.T.Continuations,pivots=d.T.Pivots,guards=d.T.BlockGains,
                    plays=d.T.PlayNumber,attacks=d.T.Attacks,skills=d.T.Skills,exhausts=d.T.Exhausts,
                    hand=Zone(d.S.Hand),draw=Zone(d.S.DrawPile),
                    discard=Zone(d.S.DiscardPile),exhaust=Zone(d.S.ExhaustPile)
                };
            }
            await Begin();
            // 换气组以所需的最低格挡起手，让所有位置都能支付。单测覆盖不足情形。
            if (row.Start.Contains("C17")) d.Me.Block=4;
            else if (row.Start.Contains("C17+")) d.Me.Block=3;
            foreach(var id in row.Line) await Use(id);
            var close=Frame();
            await End();
            var open=Frame();
            if(d.S.Hand.Cards.OfType<U07>().Any(c=>!BookCopies.IsCopy(c)))await Use("U07");
            await Use(row.Lead);
            var follow=Frame();
            await End();
            var next=Frame();
            Console.WriteLine(JsonSerializer.Serialize(new[]{close,open,follow,next}));
        }
    }
}
