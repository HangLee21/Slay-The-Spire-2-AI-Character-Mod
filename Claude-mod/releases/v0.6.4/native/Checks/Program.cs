using System.Reflection;
using System.Text.Json;

// Run each printed card as well as selected interactions through the actual
// mod logic. The test assembly is separate from ClaudeLady.dll.
internal static class Program
{
    static readonly LadyHooks Hooks = new();
    static readonly PlayerChoiceContext Ctx = new();
    static readonly Type[] AllAuras = [
        typeof(AuraU10), typeof(AuraU11), typeof(AuraU12), typeof(AuraU30), typeof(AuraU31), typeof(AuraU32), typeof(AuraU33), typeof(AuraU34), typeof(AuraU35), typeof(AuraR06), typeof(AuraR07), typeof(AuraR08), typeof(AuraR22), typeof(AuraR23), typeof(AuraR24), typeof(AuraR25), typeof(AuraR26), typeof(AuraA02)];
    static readonly Type[] Auras =
        [typeof(AuraU10), typeof(AuraU11), typeof(AuraU12), typeof(AuraR06), typeof(AuraR07), typeof(AuraR08)];
    static int checks;

    static void Test(bool passes, string message)
    {
        if (!passes) throw new InvalidOperationException(message);
        ++checks;
    }

    static Player AddPlayer(ICombatState combat, params LadyRelic[] relics)
    {
        var player = new Player { Relics = [..relics] };
        player.Creature = new Creature { Player = player, CombatState = combat };
        combat.Players.Add(player);
        return player;
    }

    static ICombatState Battle(params int[] health)
    {
        var combat = new ICombatState();
        foreach (int hp in health) combat.Enemies.Add(new Creature { CurrentHp = hp, CombatState = combat });
        CombatManager.Instance.State = combat;
        return combat;
    }

    static Task Begin(params Player[] ps) => Hooks.BeforeSideTurnStart(Ctx, CombatSide.Player,
        ps.Select(p => p.Creature).ToArray(), ps[0].Creature.CombatState!);

    static async Task Play(Player p, LadyCard card, bool auto = false, bool first = true)
    {
        card.Owner = p;
        var state = p.Creature.CombatState!;
        var target = card.TargetType == TargetType.AnyAlly
            ? state.Players.FirstOrDefault(x => x != p)?.Creature : state.HittableEnemies.FirstOrDefault();
        var play = new CardPlay(card, target, auto, first);
        await Hooks.BeforeCardPlayed(play);
        await card.Play(Ctx, play);
        await Hooks.AfterCardPlayed(Ctx, play);
        Test(p.Display == (p.Character is LadyClaude ? Turn.For(p).Clock.Ticks : 0),
            "Only Wanyin should display the watch petals");
        var watch = p.Relics.OfType<LadyRelic>().FirstOrDefault(r => r.ShowCounter && !r.IsMelted);
        Test(watch == null || watch.DisplayAmount == p.Display, "Watch display");
    }

    static async Task Interactions(JsonElement[] rows)
    {
        var combat = Battle(90, 55);
        var watch = new L01();
        var a = AddPlayer(combat, watch, new L03(), new L04());
        var b = AddPlayer(combat, new L02());
        var ca = Turn.For(a).Clock;
        var cb = Turn.For(b).Clock;
        await Begin(a, b);
        Test(ca.Ticks == 1 && cb.Ticks == 0, "Two independent players, L03");
        await Play(a, new B01());
        Test(ca.Ticks == 2 && cb.Ticks == 0, "Approach third card");
        var fast = rows.First(x => x.GetProperty("effects").EnumerateArray().Any(e => e[0].GetString() == "tick"));
        LadyCard AdvanceCard() => Create(fast.GetProperty("id").GetString()!);
        var keeper = new B02 { Owner = a };
        var outer = new CardPlay(keeper, null);
        await Hooks.BeforeCardPlayed(outer);
        await Play(a, AdvanceCard(), auto:true);
        await Play(a, AdvanceCard(), first:false);
        Test(ca.Ticks == 0 && ca.Appointments == 1 && watch.Flashes == 0, "Replays and nested autoplay cannot advance");
        int before = a.Creature.Block;
        await keeper.Play(Ctx, outer);
        await Hooks.AfterCardPlayed(Ctx, outer);
        await Hooks.AfterCardPlayed(Ctx, outer);
        Test(watch.Flashes == 1 && a.Creature.Block == before + 10, "Nested plays preserve original receipt, redeem once");
        await new P01 { Owner = a }.Drink(Ctx);
        Test(ca.Ticks == 2 && a.Hand >= 1, "Advance potion");
        await Play(a, new B02());
        Test(ca.Appointments == 2 && a.Energy == 4, "Second appointment L04");
        Turn.For(a).Advance(5);
        await Play(a, new B02());
        Test(a.Energy == 4 && ca.Appointments == 3, "No third L04");
        await new P02 { Owner = b }.Drink(Ctx);
        Test(b.Creature.Block == 12 && cb.NextDraw == 2, "Carry draw potion");
        cb.NextEnergy = 2;
        b.Creature.Powers[typeof(AuraR08)] = 3;
        await Hooks.BeforeSideTurnEnd(Ctx, CombatSide.Player, [a.Creature, b.Creature]);
        await Begin(a, b);
        Test(ca.Ticks == 0 && cb.Ticks == 2 && ca.Appointments == 0, "First turn and R08");
        await Hooks.AfterEnergyReset(b);
        await Hooks.AfterEnergyReset(b);
        Test(b.Energy == 5 && Hooks.ModifyHandDraw(b, 5) == 7 && Hooks.ModifyHandDraw(b, 5) == 7, "Delayed bonuses");
        await Hooks.AfterPlayerTurnStart(Ctx, b);
        Test(Hooks.ModifyHandDraw(b, 5) == 5 && cb.NextEnergy == 0, "Expired bonuses");
        a.Creature.Powers[typeof(AuraU10)] = 2;
        watch.IsMelted = true;
        Turn.For(a).Advance(2);
        before = a.Creature.Block;
        await Play(a, new B02());
        Test(a.Creature.Block == before + 7, "Auras without starter relic");
        await Play(b, new B01());
        Test(cb.Appointments == 1 && b.Display == 0, "Second player still active");
        await Hooks.AfterCombatEnd(new(combat));
        Test(ca.Ticks == 0 && cb.Ticks == 0 && !ca.Playing && !cb.Playing, "Combat cleanup");
        a.PlayerCombatState = new();
        Test(!ReferenceEquals(ca, Turn.For(a).Clock) && Turn.For(a).Clock.FirstTurn, "New combat new clock");
    }

    static LadyCard Create(string id) =>
        (LadyCard)Activator.CreateInstance(Assembly.GetExecutingAssembly().GetType("ClaudeLady." + id, true)!)!;

    static LadyCard Make(Player p, string key)
    {
        var result=Create(key[..3]);result.Owner=p;
        if(key.EndsWith('+')) result.Upgrade();
        return result;
    }
    static string Key(CardModel card) => ((LadyCard)card).Code+(card.IsUpgraded?"+":"");

    static async Task<object> Sample(JsonElement row, bool plus, int scenario)
    {
        var id = row.GetProperty("id").GetString()!;
        var card = Create(id);
        var battle = scenario switch {
            4 => Battle(2), 5 => Battle(2, 80), _ => Battle(130, 90)
        };
        var p = scenario switch {
            2 or 5 or 7 or 8 or 10 => AddPlayer(battle, new L02(), new L04()),
            3 => AddPlayer(battle),
            _ => AddPlayer(battle, new L01())
        };
        var ally = AddPlayer(battle);
        await Begin(p,ally);
        var t = Turn.For(p);
        var c = t.Clock;
        if (scenario is 2 or 10)
        {
            c.Advance(2);
            var start = new B02 {Owner=p};
            await Hooks.BeforeCardPlayed(new CardPlay(start,null));
            // Mid-turn fixture. Exercise a later On Time without paying any previous bonus.
        }
        if (scenario is 6 or 11) c.Advance(1);
        else if (scenario is not (0 or 9)) c.Advance(2);
        if (scenario is 2 or 3 or 4 or 5)
        {
            p.Creature.Powers[typeof(StrengthPower)] = 2;
            p.Creature.Powers[typeof(DexterityPower)] = 3;
            foreach (var type in Auras) p.Creature.Powers[type] = 2;
            battle.Enemies[0].Powers[typeof(VulnerablePower)] = 1;
            battle.Enemies[^1].Block = scenario == 4 ? 0 : 3;
        }
        if (plus) card.Upgrade();
        card.Owner = p;
        int cost = row.GetProperty(plus ? "plusCost" : "cost").GetInt32();
        Test(card.EnergyCost.Value == cost, id + " cost");
        Test(card.CanonicalKeywords.Contains(CardKeyword.Retain)
            == (row.TryGetProperty("retain", out var r) && r.GetBoolean()), id + " retain");
        Test(card.Keywords.Contains(CardKeyword.Retain)==
            ((row.TryGetProperty("retain", out var baseRetain) && baseRetain.GetBoolean()) ||
             (plus && row.TryGetProperty("plusRetain", out var plusHeld) && plusHeld.GetBoolean())), id + " upgraded retain");
        Test(card.CanonicalKeywords.Contains(CardKeyword.Exhaust)
            == (row.TryGetProperty("exhaust", out var e) && e.GetBoolean()), id + " exhaust");
        Test(card.CustomPortraitPath == "cards/" + id, id + " portrait");
        p.Energy = 5 - cost;
        p.Hand = 4;
        var board=p.PlayerCombatState!;
        if (scenario>=6)
        {
            p.Hand = 0;
            p.Creature.Block=3;
            c.WaitTurns=6;
            p.Creature.Powers[typeof(StrengthPower)] = 2;
            p.Creature.Powers[typeof(DexterityPower)] = 3;
            if (scenario!=11) foreach (var aura in AllAuras)
                p.Creature.Powers[aura] = aura==typeof(AuraR26)?5:1;
            battle.Enemies[0].Powers[typeof(WeakPower)]=2;
            battle.Enemies[0].Powers[typeof(VulnerablePower)]=1;
            var held = scenario==8 ? new[]{"T01+","T01","C14","C17","U15","U25+","B01","B01","R12"} :
                scenario==11 ? new[]{"T01+","T01","R12","U25+"} :
                new[]{"T01+","T01","U15","C17"};
            foreach(var k in held) board.Hand.Add(Make(p,k));
            board.DiscardPile.Add(Make(p,"R18"));
            board.DiscardPile.Add(Make(p,"C14+"));
            board.DiscardPile.Add(Make(p,"B01"));
            board.ExhaustPile.Add(Make(p,"T01+"));
        }
        Test((card.MultiplayerConstraint == CardMultiplayerConstraint.MultiplayerOnly) == id.StartsWith('M'),id+" player count");
        await Play(p, card);
        return new {
            id, plus, scenario,
            energy = p.Energy, hand = p.Hand, block = p.Creature.Block,
            keys=board.Hand.Cards.Select(Key).ToArray(),
            ally=new[] {ally.Creature.Block,ally.Energy,ally.Hand,Turn.For(ally).Clock.NextBlock,Turn.For(ally).Clock.NextDraw},
            dim=c.Dim, nextBlock=c.NextBlock, nextTick=c.NextTick,
            tick = c.Ticks, dates = c.Appointments, nextDraw = c.NextDraw, nextEnergy = c.NextEnergy,
            str = p.Creature.GetPowerAmount<StrengthPower>(), dex = p.Creature.GetPowerAmount<DexterityPower>(),
            powers = AllAuras.Select(a => p.Creature.Powers.GetValueOrDefault(a)).ToArray(),
            enemies = battle.Enemies.Select(unit => new[] {
                unit.CurrentHp, unit.Block, unit.GetPowerAmount<WeakPower>(), unit.GetPowerAmount<VulnerablePower>(), unit.GetPowerAmount<AuraR13>()
            }).ToArray()
        };
    }

    static async Task AppointmentChecks()
    {
        // Stock starter deck smoke test, with and without a second enemy.
        foreach (var duel in new[] { true, false })
        {
            var fight = duel ? Battle(80) : Battle(80, 30);
            var watch = new L01();
            var guest = AddPlayer(fight, watch);
            await Begin(guest);
            await Play(guest, new B04());
            Test(guest.Creature.Block == 6 && watch.DisplayAmount == 2 && watch.Flashes == 0,
                 "Borrow a tick from zero");
            await Play(guest, new B03());
            Test(watch.DisplayAmount == 0 && watch.Flashes == 1 &&
                 fight.Enemies.First().CurrentHp == (duel ? 59 : 63) &&
                 (duel || fight.Enemies.Last().CurrentHp == 26),
                 "The watch hits the lowest HP enemy after both invitation hits");
        }
        Test(new B04().GetTranscendenceTransformedCard() is A01 &&
            new A02().TomeCharacter is LadyClaude, "Both ancient offers");
        Test(!new T01().CanBeGeneratedInCombat && !new T01().CanBeGeneratedByModifiers, "Token pool only");
        var room=Battle(120,120);
        var hero=AddPlayer(room,new L01());
        var turn=Turn.For(hero);
        var board=hero.PlayerCombatState!;
        await Begin(hero);
        await Play(hero,new R26());
        await turn.Close(Ctx);
        Test(room.Enemies.All(e=>e.CurrentHp==120),"No retroactive song");
        await Begin(hero);
        foreach(var id in new[]{"U15","C17","U25+"}) board.Hand.Add(Make(hero,id));
        await Play(hero,new B04());
        await Play(hero,new R05());
        Test(hero.Creature.Block==20 && turn.Clock.Ticks==2,"The last energy");
        Test(room.Enemies.All(e=>e.CurrentHp==110) && turn.Clock.NextDraw==2 && turn.Clock.NextEnergy==0,
            "Only the first two Waiting cards sing");
        Test(hero.Hand==3 && turn.Clock.WaitTurns==0,"Singing does not play the cards or end the turn");
        await turn.Close(Ctx);
        Test(room.Enemies.All(e=>e.CurrentHp==105) && turn.Clock.NextDraw==4 && turn.Clock.NextEnergy==2
            && turn.Clock.WaitTurns==1,"True close includes all held cards");
        await Begin(hero);
        await Hooks.AfterEnergyReset(hero);
        Test(Hooks.ModifyHandDraw(hero,5)==9 && hero.Energy==5,"Delay draw and energy");
        await Hooks.AfterPlayerTurnStart(Ctx,hero);
        Test(Hooks.ModifyHandDraw(hero,5)==5,"No repeated delayed draws");
        await turn.Close(Ctx);

        room=Battle(100);
        hero=AddPlayer(room,new L02(),new L04());
        turn=Turn.For(hero);
        board=hero.PlayerCombatState!;
        await Begin(hero);
        hero.Creature.Powers[typeof(AuraR26)]=5;
        hero.Creature.Powers[typeof(AuraR24)]=1;
        var first=Make(hero,"C14");
        var other=Make(hero,"C14");
        board.DiscardPile.Add(other);
        await Play(hero,first);
        board.DiscardPile.Add(first);
        await Play(hero,new B02());
        await Play(hero,new B01());
        Test(hero.Hand==1 && ReferenceEquals(board.Hand.Cards[0],first) && other.Pile==board.DiscardPile,
            "Ancient watch returns only the first instance");
        Test(hero.Creature.Block==9 && room.Enemies[0].CurrentHp==77,"Return precedes the song");
        turn.Advance(2);
        await Play(hero,new B02());
        Test(hero.Creature.Block==14 && hero.Energy==4 && room.Enemies[0].CurrentHp==73,
            "Late Ovation repeats first Attack after Skill, no repeated song or extra basic reward");
        turn.Advance(2);
        await Play(hero,new B01());
        Test(room.Enemies[0].CurrentHp==67 && hero.Energy==4,"No third reward");
        await turn.Close(Ctx);
        await Begin(hero);
        hero.Hand=0;
        var removed=Make(hero,"C14");
        await Play(hero,removed);
        board.DiscardPile.Add(removed);
        await CardPileCmd.Add(removed,PileType.Draw);
        await CardPileCmd.Add(removed,PileType.Discard);
        await Play(hero,new B02());
        await Play(hero,new B02());
        Test(hero.Hand==0,"Discard provenance is invalidated by a shuffle");

        room=Battle(100);
        hero=AddPlayer(room,new L01());
        turn=Turn.For(hero);
        board=hero.PlayerCombatState!;
        await Begin(hero);
        board.Hand.Add(Make(hero,"U15"));
        turn.Advance(2);
        await Play(hero,new R26());
        Test(room.Enemies[0].CurrentHp==100 && hero.Hand==2,"A Form arriving On Time does not sing itself");
        await turn.Close(Ctx);
        await Begin(hero);
        turn.Advance(2);
        await Play(hero,new R26());
        Test(room.Enemies[0].CurrentHp==90,"Only the old layer fires on the upgrade turn");
        await turn.Close(Ctx);
        await Begin(hero);
        turn.Advance(2);
        await Play(hero,new B02());
        Test(room.Enemies[0].CurrentHp==75,"Two Forms deal ten but sing the rain only once");
        await turn.Close(Ctx);
        await Begin(hero);
        hero.Hand=0;
        hero.Creature.Powers.Clear();
        hero.Creature.Powers[typeof(AuraU30)]=1;
        hero.Creature.Powers[typeof(AuraR23)]=1;
        hero.Creature.Powers[typeof(AuraU33)]=4;
        board.Hand.Add(Make(hero,"C17"));
        board.Hand.Add(Make(hero,"R18"));
        int shield=hero.Creature.Block;
        turn.Advance(2);
        await Play(hero,new U28());
        await Play(hero,new C01());
        Test(turn.Clock.Dim && turn.Clock.Ticks==1,"Leave a lamp on");
        await turn.Close(Ctx);
        Test(turn.Clock.NextDraw==2 && turn.Clock.NextBlock==12 && turn.Clock.NextEnergy==0 &&
            turn.Clock.WaitTurns==0 && hero.Creature.Block==shield+11,"Dim light does not trigger two-tick powers");
        await Begin(hero);
        await Hooks.AfterPlayerTurnStart(Ctx,hero);
        Test(hero.Creature.Block==shield+23 && !turn.Clock.Dim,"Held block arrives once");
        turn.Advance(2);
        await turn.Close(Ctx);
        Test(turn.Clock.NextDraw==3 && turn.Clock.NextEnergy==1 && hero.Creature.Block==shield+27,"Real wait powers");

    }

    static async Task ReturnChecks()
    {
        var room=Battle(100,100);
        var hero=AddPlayer(room,new L01());
        var guest=AddPlayer(room,new L01());
        var you=hero.Creature;
        var other=guest.Creature;
        var foe=room.Enemies[0];
        var second=room.Enemies[1];
        await Begin(hero,guest);
        var seal=new R13();
        Test(seal.EnergyCost.Value==3 && !seal.Keywords.Contains(CardKeyword.Retain),"Three energy");
        seal.Upgrade();
        Test(seal.EnergyCost.Value==3 && seal.Keywords.Contains(CardKeyword.Retain) &&
            seal.Keywords.Contains(CardKeyword.Exhaust),"Upgrade retains, no cost reduction");
        await Play(hero,seal);
        await Play(hero,new R13());
        var status=foe.GetPower<AuraR13>()!;
        Test(foe.RedMarks.Count==1 && status.Applier==you && second.RedMarks.Count==0,"One stamp per pair");
        Test(AuraR13.Protects(foe,you)&&!AuraR13.Protects(foe,other)&&!AuraR13.Protects(foe,foe)
            && !AuraR13.Protects(null,you) && !AuraR13.Protects(you,you),"Sender and addressee");

        LadyCue.Recalls.Clear();
        DamageTargetData[] queue=[new(you){hitVfx="impact",playVfxOnCreatureCenter=true},new(other)];
        IEnumerable<DamageTargetData>? hits=queue;
        ReturnDamage.Prefix(ref hits,second);
        Test(ReferenceEquals(hits,queue),"Other opponents attack normally");
        ReturnDamage.Prefix(ref hits,null);
        Test(ReferenceEquals(hits,queue),"No dealer, no return");
        ReturnDamage.Prefix(ref hits,foe);
        var batch=hits!.ToArray();
        Test(batch.Length==2 && batch[0].target==foe && batch[1].target==other && queue[0].target==you
             && batch[0].hitVfx=="impact" && batch[0].playVfxOnCreatureCenter,"Redirect one recipient and keep VFX");
        foe.Block=8;
        you.Block=7;
        for(int i=0;i<3;i++)batch[0].target.Take(6);
        Test(foe.CurrentHp==90 && foe.Block==0 && you.Block==7 && you.CurrentHp==70,"Enemy shield, no splash");
        ReturnDamage.Prefix(ref hits,foe);
        Test(hits!.First().target==foe,"No double bounce");
        await PowerCmd.Apply(Ctx,new WeakPower(),you,2,foe,null);
        await PowerCmd.Apply(Ctx,new WeakPower(),other,3,foe,null);
        Test(foe.GetPowerAmount<WeakPower>()==2 && you.GetPowerAmount<WeakPower>()==0 &&
            other.GetPowerAmount<WeakPower>()==3,"New Weak redirects only from this foe to the owner");
        await PowerCmd.Apply(Ctx,new StrengthPower(),you,2,foe,null);
        await PowerCmd.Apply(Ctx,new DexterityPower(),you,-1,foe,null);
        Test(you.GetPowerAmount<StrengthPower>()==2 && foe.GetPowerAmount<DexterityPower>()==-1,
            "Keep buffs and return negative Dexterity");
        await PowerCmd.Apply(Ctx,new WeakPower(),you,4,second,null);
        var old=you.GetPower<WeakPower>()!;
        var result=Task.FromResult(-1);
        Test(!ReturnDebuffStacks.Prefix(Ctx,old,3,foe,null,false,ref result),"Old Weak uses replacement command");
        Test(await result==4 && old.Amount==4 && foe.GetPowerAmount<WeakPower>()==5,
            "Return the delta only, merging into the enemy's own stack");
        Test(ReturnDebuffStacks.Prefix(Ctx,old,-2,foe,null,false,ref result)
            &&ReturnDebuffStacks.Prefix(Ctx,old,0,foe,null,false,ref result)
            &&ReturnDebuffStacks.Prefix(Ctx,old,3,second,null,false,ref result)
            &&ReturnDebuffStacks.Prefix(Ctx,old,3,null,null,false,ref result),
            "Cleanses, zero delta, unrelated and anonymous effects pass through");
        var strength=you.GetPower<StrengthPower>()!;
        Test(!ReturnDebuffStacks.Prefix(Ctx,strength,-1,foe,null,false,ref result)
            &&await result==2 && strength.Amount==2 && foe.GetPowerAmount<StrengthPower>()==-1,
            "Strength loss goes back even with positive Strength");
        // 1 damage, new Weak, Dexterity loss, Weak stacks and Strength loss.
        Test(LadyCue.Recalls.Count==5 && LadyCue.Recalls.All(x=>x.foe==foe && x.hero==you)
            && !LadyCue.Recalls[0].debuff && LadyCue.Recalls.Skip(1).All(x=>x.debuff), "only actual redirects have return ribbons");
        await status.AfterSideTurnEnd(Ctx,CombatSide.Player,[you,other]);
        Test(AuraR13.Protects(foe,you),"Stamp persists through player end");
        await Play(guest,new R13());
        Test(foe.RedMarks.Count==2 && AuraR13.Protects(foe,other),"A second player can mark the same foe");
        await status.AfterSideTurnEnd(Ctx,CombatSide.Enemy,room.Enemies);
        Test(!AuraR13.Protects(foe,you) && AuraR13.Protects(foe,other),"Independent expiry");
        await foe.RedMarks.Single().AfterSideTurnEnd(Ctx,CombatSide.Enemy,room.Enemies);
        Test(foe.GetPowerAmount<AuraR13>()==0 && !AuraR13.Protects(foe,other),"Expired after enemy turn");
    }

    // Record only the requests emitted by the card logic. No renderer is loaded.
    static async Task AnimationRequests()
    {
        (LadyCard Card, string Clip, float Seconds)[] tests = [
            (new B01(), "Attack", .19f), (new C01(), "Attack", .19f),
            (new B02(), "Guard", .18f), (new R04(), "Cast", .18f),
            (new U11(), "PowerUp", .18f), (new R13(), "Seal", .18f),
            (new R26(), "Nightingale", .18f)
        ];
        foreach (var (card, action, seconds) in tests)
        {
            var combat = Battle(200, 200);
            var player = AddPlayer(combat);
            await Begin(player);
            var sent = new List<(Creature Who, string Action, float Timing)>();
            CreatureCmd.OnCue = (c, key, timing) => sent.Add((c, key, timing));
            try { await Play(player, card); }
            finally { CreatureCmd.OnCue = null; }
            Test(sent.Count == 1 && sent[0] == (player.Creature, action, seconds),
                $"Expected one {action} at {seconds} for {card.Code}");
        }
    }

    static async Task DuetChecks()
    {
        static Player Dragon(ICombatState room)
        {
            var p = AddPlayer(room);
            p.Character = new Liubai.LiuBai();
            return p;
        }
        static async Task Chime(Player p)
        {
            Turn.For(p).Advance(2);
            await Play(p, new B02());
        }
        static D01[] Invitations(Player p) => Turn.Hand(p).OfType<D01>().ToArray();
        static async Task Use(D01 card, Creature target)
        {
            card.Owner.PlayerCombatState!.PlayPile.Add(card);
            var play = new CardPlay(card, target);
            await Hooks.BeforeCardPlayed(play);
            await card.Play(Ctx, play);
            await Hooks.AfterCardPlayed(Ctx, play);
            card.Owner.PlayerCombatState.ExhaustPile.Add(card);
        }

        var model = new D01 { IsMutable = false };
        Test(!model.PlayableForTest && !model.CanBeGeneratedInCombat && !model.CanBeGeneratedByModifiers &&
            !model.IsAllowedInBlitz && model.Rarity == CardRarity.Token && model.EnergyCost.Value == 0 &&
            model.MultiplayerConstraint == CardMultiplayerConstraint.MultiplayerOnly &&
            model.CanonicalKeywords.SequenceEqual(new[] {CardKeyword.Retain, CardKeyword.Exhaust}), "Invitation pool exclusions");
        WindowTarget.Register();
        Test(!WindowTarget.Ready,"Cannot register a missing custom target");
        WindowTarget.WanyinInviteLiubai = (TargetType)701;
        WindowTarget.Register();
        WindowTarget.Register();
        var can = BaseLib.Patches.Features.CustomTargetType.Filters[model.TargetType];
        foreach (var kind in new[] {"solo","two-ladies","stranger","dead","removed"})
        {
            var room = Battle(100);
            var me = AddPlayer(room);
            if (kind == "two-ladies") AddPlayer(room);
            if (kind == "stranger") AddPlayer(room).Character = new CharacterModel();
            if (kind == "dead") Dragon(room).Creature.CurrentHp = 0;
            if (kind == "removed") Dragon(room).PlayerCombatState = null;
            await Begin(me);
            await Chime(me);
            Test(!new D01{Owner=me}.PlayableForTest && room.Players.All(p=>p.PlayerCombatState==null || p.Hand==0),
                "Unexpected card in "+kind);
        }
        foreach (bool plus in new[]{false,true})
        {
            var room=Battle(200);
            var d1=Dragon(room);
            var w1=AddPlayer(room);
            var w2=AddPlayer(room);
            var d2=Dragon(room);
            await Begin(w1,w2,d1,d2);
            await Chime(d1);
            await Chime(w2);
            await Chime(w1);
            Test(d1.Hand==0 && d2.Hand==0 && w1.Hand==1 && w2.Hand==1,"Each Wanyin owns her only copy");
            var first=Invitations(w1).Single();
            var second=Invitations(w2).Single();
            Test(first.Owner==w1 && first.PlayableForTest && can(d1.Creature,w1) && can(d2.Creature,w1)
                && can(d2.Creature,w2) && !can(w1.Creature,w1) && !can(w2.Creature,w1)
                && !can(d2.Creature,d1) && !can(room.Enemies[0],w1) && !can(new Creature{Player=d1,CombatState=room},w1)
                && !can(Dragon(new ICombatState()).Creature,w1),"Filter must identify the exact living teammate");
            if (plus) { first.Upgrade();second.Upgrade(); }
            await first.Play(Ctx,new CardPlay(first,w2.Creature));
            Test(w2.Creature.Block==5,"Forged non-dragon target rejected at resolution");
            await Use(first,d2.Creature);
            Test(d2.Creature.Block==(plus?12:9) && Turn.For(d2).Clock.NextBlock==0,
                "Immediate protection without an appointment");
            Turn.For(w2).Advance(2);
            await Use(second,d2.Creature);
            Test(d2.Creature.Block==(plus?24:18) && d1.Creature.Block==5 && d1.Hand==0 && d2.Hand==0,
                "Two Wanyins may independently choose the same dragon");
            Test(Turn.For(d1).Clock.NextBlock==0 && Turn.For(d2).Clock.NextBlock==4,
                "Delayed block only follows an on-time target");
            await Begin(d1,d2,w1,w2);
            await Hooks.AfterPlayerTurnStart(Ctx,d2);
            Test(d2.Creature.Block==(plus?28:22),"Next turn block delivered");
            await Chime(w1);
            await Chime(w2);
            Test(w1.Hand==0 && w2.Hand==0,"No resend");
        }
        var group=Battle(200);
        var only=Dragon(group);
        var senderA=AddPlayer(group);
        var senderB=AddPlayer(group);
        await Begin(senderA,senderB,only);
        foreach(var p in new[]{senderA,senderB})
        {
            await Chime(p);
            Turn.For(p).Advance(2);
            await Use(Invitations(p).Single(),only.Creature);
        }
        Test(only.Creature.Block==18 && Turn.For(only).Clock.NextBlock==8,"Stack two unupgraded on-time invitations");
        only.Creature.Block=0;
        await Begin(only,senderA,senderB);
        await Hooks.AfterPlayerTurnStart(Ctx,only);
        Test(only.Creature.Block==8 && Turn.For(only).Clock.NextBlock==0,"Both delayed payments once");
        var battle=Battle(200);
        var lady=AddPlayer(battle);
        var a=Dragon(battle);
        var b=Dragon(battle);
        await Begin(lady,a,b);
        lady.Hand=CardPile.MaxCardsInHand;
        await Chime(lady);
        Test(Invitations(lady).Length==0 && a.Hand==0 && b.Hand==0,"Full hand");
        lady.Hand=9;
        await Play(lady,new B01());
        var held=Invitations(lady).Single();
        a.Creature.CurrentHp=0;
        await Hooks.AfterDeath(Ctx,a.Creature,null,false,0);
        Test(held.PlayableForTest && !can(a.Creature,lady) && can(b.Creature,lady) && held.Pile?.Type==PileType.Hand,
            "Keep choice if one dragon remains");
        await held.Play(Ctx,new CardPlay(held,a.Creature));
        Test(a.Creature.Block==0 && b.Creature.Block==0,"No fallback to another dragon");
        var state=lady.PlayerCombatState!;
        foreach(var pile in new[]{state.DrawPile,state.DiscardPile,state.ExhaustPile}) pile.Add(new D01{Owner=lady});
        b.Creature.CurrentHp=0;
        await Hooks.AfterDeath(Ctx,b.Creature,null,false,0);
        Test(!held.PlayableForTest && held.Pile==null && lady.Hand==9 && new[]{state.DrawPile,state.DiscardPile,state.ExhaustPile}
            .All(p=>!p.Cards.OfType<D01>().Any()),"Last dragon leaves, no further draws or retrieves");
        state.DrawPile.Add(new D01{Owner=lady});
        await Hooks.BeforeHandDraw(lady,Ctx,battle);
        Test(state.DrawPile.Cards.Count==0,"Pre-draw cleanup");
        var queue=Battle(200);
        var w=AddPlayer(queue);
        var d=Dragon(queue);
        await Begin(w,d);
        w.Hand=10;
        await Chime(w);
        d.Creature.CurrentHp=0;
        await Hooks.AfterDeath(Ctx,d.Creature,null,false,0);
        w.Hand=0;
        await Hooks.AfterPlayerTurnStart(Ctx,w);
        Test(w.Hand==0 && d.Hand==0,"No late invitation without a dragon");
        Console.Error.WriteLine("DUET_OK solo absent down full 2x2 same-target draw upgrade");
    }

    static async Task CueCoverage(JsonElement[] rows)
    {
        var reports = new List<object>();
        foreach (var id in rows.Select(x=>x.GetProperty("id").GetString()!).Append("D01"))
        foreach (bool gold in new[]{false,true})
        {
            var room=Battle(1000,1000);
            var p=AddPlayer(room);
            var other=AddPlayer(room);
            other.Character=new Liubai.LiuBai();
            await Begin(p,other);
            if (gold) Turn.For(p).Advance(2);
            LadyCard card=id=="D01"?new D01():Create(id);
            card.Owner=p;
            if(gold)card.Upgrade();
            var calls=new List<string>();
            LadyCue.Trace=(source,anim,due)=>{
                Test(source==card && due==gold && source.IsUpgraded==gold, "wrong source "+id);
                calls.Add(anim);
            };
            CreatureCmd.OnCue=(body,key,time)=>{
                Test(body==p.Creature && calls.Count==1 && calls[0]==key, "wrong phase "+id);
                Test(time==(key=="Attack"?.19f:.18f),"delay changed "+id);
                calls.Add(key);
            };
            try
            {
                var target=id=="D01" || card.TargetType==TargetType.AnyAlly ? other.Creature : room.HittableEnemies.First();
                var play=new CardPlay(card,target);
                await Hooks.BeforeCardPlayed(play);
                await card.Play(Ctx,play);
                await Hooks.AfterCardPlayed(Ctx,play);
            }
            finally { LadyCue.Trace=null; CreatureCmd.OnCue=null; }
            Test(calls.Count==2,"missing or duplicate cue "+id);
            reports.Add(new {code=id,plus=gold,clip=calls[0]});
        }
        var battle=Battle(1000);
        var hero=AddPlayer(battle);
        await Begin(hero);
        LadyCue.Songs=0;
        Turn.For(hero).Advance(2);
        await Play(hero,new R26());
        Test(LadyCue.Songs==0,"no song on first installation");
        await Begin(hero);
        Turn.For(hero).Advance(2);
        await Play(hero,new B02());
        Test(LadyCue.Songs==1,"first appointment sings");
        Turn.For(hero).Advance(2);
        await Play(hero,new B02());
        Test(LadyCue.Songs==1,"no encore on second appointment");
        var box=Battle(5000,5000);
        var lady=AddPlayer(box);
        await Begin(lady);
        await Play(lady,new U11());
        await Play(lady,new R22());
        await Play(lady,new R24());
        await Begin(lady);
        LadyCue.Pulses.Clear();
        Turn.For(lady).Advance(2);
        await Play(lady,new B02());
        Test(LadyCue.Pulses.Count(t=>t.who==lady && t.code=="U11")==1,"porcelain, first appointment");
        Test(LadyCue.Pulses.Any(t=>t.code=="R22" && t.kind==2),"waltz, skill");
        Test(!LadyCue.Pulses.Any(t=>t.code=="R24"),"applause too early");
        Turn.For(lady).Advance(2);
        await Play(lady,new B02());
        Test(LadyCue.Pulses.Count(t=>t.code=="R24")==1,"applause, second appointment");
        Test(LadyCue.Pulses.Count(t=>t.code=="U11")==2 && LadyCue.Pulses.Count(t=>t.code=="R22")==1,"response count");
        var stage=Battle(20000,20000);
        var owner=AddPlayer(stage);
        var bystander=AddPlayer(stage);
        foreach(var power in AllAuras)owner.Creature.Powers[power]=1;
        var show=Turn.For(owner);
        LadyCue.Pulses.Clear();
        LadyCue.Songs=0;
        await Begin(owner,bystander);
        await show.AfterDraw();
        await Play(owner,new B01());
        await Play(owner,new C19());
        await Play(owner,new T01());
        await Play(owner,new U15());
        show.Advance(2);
        await Play(owner,new B02());
        owner.PlayerCombatState!.Hand.Add(Make(owner,"C17"));
        show.Advance(2);
        await show.Close(Ctx);
        var cues=LadyCue.Pulses.Select(t=>t.code).Distinct().Order().ToArray();
        var expected=AllAuras.Where(a=>a!=typeof(AuraR26)).Select(a=>a.Name.Substring(4)).Order().ToArray();
        Test(cues.SequenceEqual(expected),"power response coverage "+string.Join(",",expected.Except(cues)));
        Test(LadyCue.Pulses.All(t=>t.who==owner),"another player's stage changed");
        Test(LadyCue.Songs==1,"only the first arrival sings in a crowded room");
        Test(LadyCue.Pulses.Any(t=>t.code=="A02" && t.kind==2) && LadyCue.Pulses.Any(t=>t.code=="A02" && t.kind==1),"two directions in the register");
        Test(LadyCue.Pulses.Count(t=>t.code=="R24")==1 && LadyCue.Pulses.Count(t=>t.code=="R25")==1,"once per turn");
        foreach (int variant in new[]{1,2,3})
        {
            LadyCue.Pulses.Clear();
            var two=Battle(400,400);
            var dancer=AddPlayer(two);
            dancer.Creature.Powers[typeof(AuraR22)]=1;
            dancer.Creature.Powers[typeof(AuraR23)]=1;
            await Begin(dancer);
            var dance=Turn.For(dancer);
            dance.Advance(2);
            LadyCard lead=variant==1?new B01():variant==2?new B02():new U10();
            await Play(dancer,lead);
            Test(LadyCue.Pulses.Count(t=>t.who==dancer && t.code=="R22" && t.kind==variant)==1,
                "dance mutation "+variant);
            dance.Advance(2);
            await dance.Close(Ctx);
            Test(!LadyCue.Pulses.Any(t=>t.code=="R23"),"empty hand at two ticks");
        }
        Console.WriteLine("SCENE_RESPONSES_OK "+string.Join(" ",cues)+" R26");
        File.WriteAllText(Environment.GetEnvironmentVariable("FAN_CHECKS")!, JsonSerializer.Serialize(reports));
    }

    static async Task Main(string[] args)
    {
        try { await RunTests(args); }
        catch (Exception e) { Console.Error.WriteLine(e); Environment.ExitCode=1; }
    }
    static async Task RunTests(string[] args)
    {
        using var deck = Assembly.GetExecutingAssembly().GetManifestResourceStream("cards.json")!;
        var rows = JsonSerializer.Deserialize<JsonElement[]>(deck)!;
        await Interactions(rows);
        await AppointmentChecks();
        await DuetChecks();
        await AnimationRequests();
        await CueCoverage(rows);
        await ReturnChecks();
        var samples = new List<object>();
        foreach (var row in rows)
            foreach (var plus in new[] {false, true})
                for (int scenario = 0; scenario < 12; ++scenario)
                    samples.Add(await Sample(row, plus, scenario));
        if (args.Contains("--json")) Console.WriteLine(JsonSerializer.Serialize(samples));
        else Console.WriteLine($"NATIVE_RULES_OK checks={checks} cards={rows.Length} snapshots={samples.Count}");
    }
}
