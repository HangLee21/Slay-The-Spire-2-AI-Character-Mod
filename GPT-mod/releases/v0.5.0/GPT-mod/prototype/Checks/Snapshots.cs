using System.Text.Json;

internal static partial class Program
{
    // 与 compare.cjs 分别建局。此处只投影结算后可共同观察的量，不依赖 JS 给出期望值。
    private static async Task Snapshots()
    {
        var types=typeof(InkCard).Assembly.GetTypes().Where(t=>!t.IsAbstract && t.IsAssignableTo(typeof(InkCard)));
        foreach (var type in types.OrderBy(t=>t.Name))
        foreach (bool plus in new[]{false,true})
        foreach (bool max in new[]{false,true})
        foreach (var setting in new[]{"plain","claw","wing","silence","shed","heavy","third"})
        {
            var d=new Desk(friends:1){PickMax=max};
            var ally=d.Players[1];
            if (setting=="claw") d.P.Give<L01>();
            if (setting is "wing" or "silence" or "heavy") d.P.Give<L02>();
            if (setting=="shed")
            {
                d.P.Give<L05>(); d.P.Give<L06>();
                d.Aura<AuraU28>(0,1); d.Aura<AuraU29>(0,1); d.Aura<AuraU30>(0,1);
                d.Aura<AuraR25>(); d.Aura<AuraM04>();
            }
            if (setting=="heavy")
            {
                d.P.Give<L03>(); d.P.Give<L04>();
                d.Aura<AuraU33>(0,1); d.Aura<AuraR19>(0,1);
                d.Aura<AuraR20>(0,1); d.Aura<AuraR22>(0,1);
            }
            if (setting=="third")
            {
                d.P.Give<L07>();
                d.Aura<AuraU31>(); d.Aura<AuraR24>(0,1);
            }
            d.T.Pending=setting switch {
                "claw" or "silence" or "heavy"=>Seal.Claw, "wing"=>Seal.Wing, _=>Seal.Empty
            };
            await d.Start();
            if (type==typeof(C17)) d.Me.Block=plus?3:4;
            else if (setting!="plain") d.Me.Block=5;
            if (setting is "wing" or "silence")
                await PowerCmd.Apply<WeakPower>(d.Ctx,d.E,1,d.Me,null);
            d.P.ForbidDraw=setting=="silence";
            var card=(InkCard)Activator.CreateInstance(type)!;
            card.Owner=d.P;
            if (plus) CardCmd.Upgrade(card);
            CardPile.Put(card,d.S.Hand); // 前序格挡也必须能给被测的手中裂谷减费。
            d.P.Card<B02>(PileType.Hand);
            d.P.Card<B01>(PileType.Hand);
            d.P.Card<T01>(PileType.Hand);
            d.P.Card<U10>(PileType.Hand);
            d.P.Card<C16>(PileType.Discard);
            d.P.Card<B01>(PileType.Discard);
            d.P.Card<B02>(PileType.Discard);
            d.P.Card<B01>(PileType.Exhaust);
            d.P.Card<B02>(PileType.Exhaust);
            d.Deck(12);
            d.Deck(6,ally);
            if (setting=="third")
            {
                await d.Play<C03>(); await d.Play<C16>(); await d.Play<C03>(); await d.Play<C16>();
            }
            int spent=card.EnergyCost.CostsX?d.S.Energy:card.EnergyCost.GetResolved();
            await d.Play(card);
            static string Key(CardModel c) => c is InkCard ink ? ink.Code+(c.IsUpgraded?"+":"") : c.GetType().Name.ToUpperInvariant();
            string[] Zone(CardPile pile) => pile.Cards.Select(Key).ToArray();
            var key=Key(card);
            object summary;
            {
                var draw=Zone(d.S.DrawPile);
                if (card is R10) Array.Sort(draw,StringComparer.Ordinal);
                summary=new {
                    energy=d.S.Energy-spent, block=d.Me.Block, damage=d.Hits.Sum(hit=>hit.ExpectedOnDummy),
                    strength=d.Me.GetPowerAmount<StrengthPower>(), dexterity=d.Me.GetPowerAmount<DexterityPower>(),
                    enemy=new[]{d.E.GetPowerAmount<WeakPower>(),d.E.GetPowerAmount<VulnerablePower>(),
                        d.E.GetPowerAmount<StrengthPower>(),-d.E.GetPowerAmount<DarkShacklesPower>(),d.T.Marks.GetValueOrDefault(d.E)?.Sum()??0},
                    friend=new[]{ally.Creature.Block,ally.State.Hand.Cards.Count,Ink.For(ally).NextDraw,Ink.For(ally).NextEnergy},
                    next=new[]{d.T.NextEnergy-d.T.Debt,d.T.NextDraw,d.T.KeepBlock?1:0,d.T.ExtraRetain,d.T.Melt.Sum(),d.T.NextBlock,d.T.KnotsOpened,d.T.BlockGains},
                    counts=new[]{d.T.PlayNumber,d.T.Attacks,d.T.Skills,d.T.Exhausts},
                    hand=Zone(d.S.Hand), draw, discard=Zone(d.S.DiscardPile), exhaust=Zone(d.S.ExhaustPile),
                    powers=d.Me.Powers.Values.OfType<InkPower>().SelectMany(p=>Enumerable.Repeat(p.GetType().Name[4..],p.Amount)).Order(),
                    kept=d.S.Hand.Cards.Where(c=>c.SingleTurnRetain).Select(Key),
                    fees=d.S.Hand.Cards.Select(c=>c.EnergyCost.GetResolved()),
                    last=d.T.Last is null?null:Key(d.T.Last), book=d.T.Book is null?null:Key(d.T.Book)
                };
            }
            Console.WriteLine(JsonSerializer.Serialize(new {key,max,setting,summary}));
        }
    }
}
