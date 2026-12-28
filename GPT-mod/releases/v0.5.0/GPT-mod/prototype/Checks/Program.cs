using System.Text.Json;
using System.Text.RegularExpressions;

internal static partial class Program
{
    private static int _checks;
    private static string _case="";
    private static readonly List<string> Failures=[];

    private static void Is(bool ok,string what)
    {
        ++_checks;
        if (!ok) throw new InvalidOperationException($"{_case}  {what}");
    }
    private static void Eq<T>(T actual,T expected,string what)
        => Is(EqualityComparer<T>.Default.Equals(actual,expected),$"{what} 预期 {expected}，得到 {actual}");
    private static void Seq<T>(IEnumerable<T> actual, params T[] expected)
    {
        var got=actual.ToArray();
        Is(got.SequenceEqual(expected),$"顺序预期 [{string.Join(", ",expected)}]，得到 [{string.Join(", ",got)}]");
    }

    private static async Task Run(string name,Func<Task> action)
    {
        var n=_checks;
        _case=name;
        try
        {
            await action();
            Console.WriteLine($"通过  {name}  ({_checks-n})");
        }
        catch (Exception error)
        {
            Console.Error.WriteLine($"失败  {name}  {error}");
            Failures.Add(name);
        }
    }

    public static async Task<int> Main(string[] args)
    {
        if (args is ["--snapshots"]) { await Snapshots(); return 0; }
        if (args is ["--lines"]) { await RoundSamples(); return 0; }
        if (args.Length!=0) throw new ArgumentException("可选参数为 --lines 或 --snapshots。");
        DawnTarget.LiubaiInviteWanyin=(TargetType)1234;
        DawnTarget.Register();
        await Run("双结顺序与多人回信",WeaveAndLetter);
        await Run("94 种牌的基础与升级版，各走最少和最多选项",Catalogue);
        await Run("能力提示的层数、实际合计和连续叠加",EffectHints);
        await Run("跨色动作、零次命中与多目标",AnimationCues);
        await Groups();
        Console.WriteLine($"合计 {_checks} 次断言，{Failures.Count} 组失败。只验证本地契约与留白源码。");
        return Failures.Count==0?0:1;
    }

    private static partial Task Groups();

    private static async Task AnimationCues()
    {
        foreach (bool other in new[]{false,true})
        {
            var desk=new Desk(friends:1,enemies:3);
            if (other) desk.P.Character=new object();
            await desk.Start();
            await desk.Play<R03>(cost:0);
            Eq(desk.Animations.Count,0,"倾盆未命中不演出");
            foreach (InkCard card in new InkCard[]{new C02(),new C07(),new C09(),new U12(),new U13(),new M03(),new R04()})
            {
                card.Owner=desk.P;
                desk.Animations.Clear();
                var before=desk.Hits.Count;
                await desk.Play(card);
                Is(desk.Hits.Count>before,"伤害命令 "+card.Code);
                if (other) Eq(desk.Animations.Count,0,"跨色省去留白动作 "+card.Code);
                else Seq(desk.Animations,("Tail",213));
            }
        }
    }

    private static async Task Catalogue()
    {
        var asm=typeof(InkCard).Assembly;
        using var stream=asm.GetManifestResourceStream("cards.json")!;
        using var data=JsonDocument.Parse(stream);
        var cards=data.RootElement.EnumerateArray().ToDictionary(row=>row.GetProperty("id").GetString()!);
        var classes=asm.GetTypes().Where(t=>!t.IsAbstract && t.IsAssignableTo(typeof(InkCard))).ToDictionary(t=>t.Name);
        Eq(cards.Count,94,"牌表数量");
        Seq(classes.Keys.Order(),cards.Keys.Order().ToArray());
        Is(new B04().GetTranscendenceTransformedCard() is A01,"翼下藏锋升华为一翼遮天");
        Is(new A02().TomeCharacter is LiuBai,"未完之书角色归属");
        foreach (var (id,row) in cards)
        foreach (bool upgraded in new[]{false,true})
        foreach (bool max in new[]{false,true})
        {
            _case=$"{id}{(upgraded?"+":"")} 选{(max?"上限":"下限")}";
            var d=new Desk(friends:1,enemies:3) { PickMax=max,ForceAsync=max };
            await d.Start();
            var c=(InkCard)Activator.CreateInstance(classes[id])!;
            c.Owner=d.P;
            if (upgraded) CardCmd.Upgrade(c);
            Eq(c.Code,id,"牌号");
            var cost=row.GetProperty(upgraded?"costPlus":"cost");
            Eq(Ink.BaseCost(c),cost.ValueKind==JsonValueKind.String?-1:cost.GetInt32(),"牌面费用");
            Eq(c.Type,row.GetProperty("type").GetString() switch {
                "攻击"=>CardType.Attack,"技能"=>CardType.Skill,"能力"=>CardType.Power,_=>throw new InvalidDataException(id)
            },"分类");
            Eq(c.Rarity,row.GetProperty("rarity").GetString() switch {
                "普通"=>CardRarity.Common,"基础"=>CardRarity.Basic,"罕见"=>CardRarity.Uncommon,
                "稀有"=>CardRarity.Rare,"先古"=>CardRarity.Ancient,"衍生"=>CardRarity.Token,
                _=>throw new InvalidDataException(id)
            },"稀有度");
            Eq(c.GainsBlock,row.GetProperty("gainsBlock").GetBoolean(),"直接格挡筛选");
            Eq(c.MultiplayerConstraint==CardMultiplayerConstraint.MultiplayerOnly,id=="D01" || row.GetProperty("pool").GetString()=="联机","多人池");
            Is(c.Tags.SetEquals(row.GetProperty("tags").EnumerateArray().Select(k=>Enum.Parse<CardTag>(k.GetString()!))),"标签");
            var expectedKeywords=row.GetProperty("keywords").EnumerateArray().Select(k=>k.GetString() switch {
                "虚无"=>CardKeyword.Ethereal,"消耗"=>CardKeyword.Exhaust,"保留"=>CardKeyword.Retain,
                _=>throw new InvalidDataException(id)
            }).ToHashSet();
            if (upgraded && row.TryGetProperty("retainedPlus",out var retain) && retain.GetBoolean())
                expectedKeywords.Add(CardKeyword.Retain);
            if (upgraded && id=="R26") expectedKeywords.Remove(CardKeyword.Ethereal);
            Is(c.Keywords.SetEquals(expectedKeywords),"关键词");
            var words=row.GetProperty(upgraded?"plus":"text").GetString()!;
            int Number(string key) => int.Parse(Regex.Match(words,@"\d+(?=点"+key+")").Value);
            if (c.Type==CardType.Attack) Eq(c.DynamicVars.Damage.BaseValue,(decimal)Number("伤害"),"首段伤害");
            if (c.GainsBlock) Eq(c.DynamicVars.Block.BaseValue,(decimal)Number("格挡"),"首段格挡");

            d.P.Card<B02>(PileType.Hand);
            d.P.Card<B01>(PileType.Hand);
            d.P.Card<T01>(PileType.Hand);
            d.P.Card<C16>(PileType.Discard);
            d.P.Card<B01>(PileType.Discard);
            d.P.Card<B02>(PileType.Discard);
            d.Deck(12);
            d.Deck(4,d.Players[1]);
            if (c is D01) d.Players[1].Character=new ClaudeLady.LadyClaude();
            if (c is C17 or U26 or D01) CardPile.Put(c,d.S.Hand);
            if (c is C17) d.Me.Block=upgraded?3:4;
            Is(c.CanPlay(out _,out _),"可用样本被拒绝");
            await d.Play(c,c is D01?d.Players[1].Creature:null);
            // 这里故意用手工列出的动作名和毫秒数，独立复核正式轨道常量。
            var cue = c.Type switch {
                CardType.Attack when id is "C02" or "C07" or "C09" or "U12" or "U13" or "M03" or "R04" => ("Tail",213),
                CardType.Attack => ("Attack",188),
                CardType.Power => ("PowerUp",172),
                _ when c.GainsBlock => ("Guard",87),
                _ => ("Cast",172)
            };
            Eq(d.Animations.First(),cue,"起手动作及命中时间");
            Eq(d.Animations.Count,d.Plays.Count,"每次出牌只有一个起手动作");
            Eq(d.T.Beats.Count,0,"出牌状态清理");
            Eq(d.T.PlayNumber,id=="R14" && max ? 3 : 1,"自动打出计数");
            if (c.Type==CardType.Power)
                Is(d.Me.Powers.Keys.Any(k=>k.Name=="Aura"+id),"能力未登记");
            if (c.Type==CardType.Attack)
                Eq(d.Hits.First().Base,c.DynamicVars.Damage.BaseValue,"首段伤害命令");
            if (c.Keywords.Contains(CardKeyword.Exhaust)) Eq(c.Pile,d.S.ExhaustPile,"自身消耗");
            if (c.TargetType==TargetType.AnyAlly) Eq(d.Plays[0].Target,d.Players[1].Creature,"队友目标");
            var piles=d.S.Piles.SelectMany(p=>p.Cards).ToArray();
            Eq(piles.Length,piles.Distinct().Count(),"重复实例");
            Is(d.S.Piles.All(p=>p.Cards.All(card=>card.Owner==d.P && card.Pile==p)),"换堆归属");
            Is(d.Offers.All(o=>o.Prefs.Min<=o.Prefs.Max && o.Prefs.Max<=o.Candidates.Length),"选取上下限");
        }
    }
}
