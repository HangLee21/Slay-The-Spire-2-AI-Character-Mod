internal static partial class Program
{
    sealed class Other(string id) : CardModel { public string Token => id; }
    static CardModel MakeCard(string code)
    {
        CardModel c = code.TrimEnd('+') switch {
            "B01" => new B01(), "B02" => new B02(), "B03" => new B03(), "B04" => new B04(),
            _ => new Other(code)
        };
        c.IsUpgraded = code.EndsWith('+');
        return c;
    }
    static object State(Player p)
    {
        var t = p.GetRelic<L10>();
        return new {
            deck = p.Deck.Cards.Select(c => c is Other o ? o.Token : c.Code).ToArray(),
            hp = p.Creature.CurrentHp, maxHp = p.Creature.MaxHp,
            ticket = t == null ? "none" : t.IsUsedUp ? "back" : "front",
            active = t is { IsUsedUp:false }
        };
    }

    // 候选下标从实际打开的选择器取得，逐个回放。每个样本的初值互相隔离。
    static async Task Snapshots()
    {
        var sets = LocString.Data("decks").EnumerateArray()
            .ToDictionary(x => x.GetProperty("id").GetString()!, x => x.GetProperty("cards").Deserialize<string[]>()!);
        sets["plus"] = ["B01","B01+","B02","B02+","B03","B04+","C01","B01+"];
        sets["empty"] = [];
        foreach (var (name,deck) in sets)
        foreach (var (hp,maxHp) in new[] { (1,4), (5,5), (60,72), (70,72), (72,72) })
        foreach (int n in new[] { 1,2,3 })
        {
            Player Setup()
            {
                var p = Start(deck.Select(MakeCard).ToArray());
                p.Creature.CurrentHp = hp;
                p.Creature.MaxHp = maxHp;
                return p;
            }
            var initial = Setup();
            var action = Open(initial).Choices[n-1];
            var id = $"S0{n}";
            int[] offered = [];
            var results = new List<object>();
            if (!action.Locked)
            {
                if (n == 3)
                {
                    await action.Use();
                    var front = State(initial);
                    await initial.GetRelic<L10>()!.AfterRoomEntered(new RestSiteRoom());
                    results.Add(new { front, camp = State(initial) });
                }
                else
                {
                    Probe.Answer = () => Task.FromResult<CardModel[]>([]);
                    await action.Use();
                    offered = Probe.Offered.Select(c => initial.Deck.Cards.IndexOf(c)).ToArray();
                    foreach (var index in offered)
                    {
                        var p = Setup();
                        var e = Open(p);
                        Probe.Answer = () => Task.FromResult<CardModel[]>([p.Deck.Cards[index]]);
                        await e.Choices[n-1].Use();
                        End(e,n);
                        results.Add(State(p));
                    }
                }
            }
            Console.WriteLine(JsonSerializer.Serialize(new { name,deck,hp,maxHp,id,locked = action.Locked,offered,results }));
        }
    }
}
