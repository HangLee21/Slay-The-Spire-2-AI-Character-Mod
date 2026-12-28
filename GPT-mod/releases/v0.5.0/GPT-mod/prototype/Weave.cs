using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.Entities.Players;

namespace Liubai;

internal sealed partial class Turn
{
    internal Seal Second;
    // Fresh knots always follow any old ones. Only that suffix survives closing.
    private int fresh;
    internal Seal NextSeal => fresh==0 ? FallbackSeal :
        fresh==2 || Second==Seal.Empty ? Pending : Second;
    internal Seal NextSecond => fresh==2 ? Second : Seal.Empty;

    internal void CloseKnots()
    {
        (Pending,Second)=HasKnot ? (NextSeal,NextSecond) : (Seal.Empty,Seal.Empty);
        fresh=0;
    }

    internal void Tie(CardModel card,Beat beat)
    {
        if (!beat.Manual || !HasKnot || Second!=Seal.Empty) return;
        var (first,last)=card switch
        {
            B03 or C10 => (Seal.Wing,Seal.Empty),
            B04 or U21 => (Seal.Claw,Seal.Empty),
            C13 when TopAttack => (Seal.Claw,Seal.Empty),
            U13 => (Seal.Wing,Seal.Claw),
            A01 => (Seal.Claw,Seal.Wing),
            _ => (Seal.Empty,Seal.Empty)
        };
        if (first==Seal.Empty || !RoundOnce.Add("tie:"+card.GetType().Name)) return;
        if (Pending==Seal.Empty) { Pending=first; Second=last; fresh=last==Seal.Empty?1:2; }
        else { Second=first; ++fresh; }
    }

    internal bool Untie(Beat beat,Seal kind)
    {
        if (Pending==Seal.Empty || !HasKnot) return false;
        ++KnotsOpened;
        beat.Open=Pending;
        beat.Answer=kind==Pending ? Answer.Continue : Answer.Change;
        if (beat.Answer==Answer.Continue) { Continued=true; ++Continuations; }
        else Turned=true;
        Pending=Second;
        Second=Seal.Empty;
        fresh=Math.Min(fresh,Pending==Seal.Empty?0:1);
        return true;
    }

    private sealed class Memory
    {
        internal bool Ready;
        internal int Hit, Block;
    }
    private AuraR26? _dragon;
    private readonly List<Memory> memories=[];
    private void ObserveDragon(AuraR26? aura)
    {
        if (!ReferenceEquals(aura,_dragon)) { memories.Clear(); _dragon=aura; }
        int n=Math.Max(0,aura?.Amount ?? 0);
        if (memories.Count>n) memories.RemoveRange(n,memories.Count-n);
        while (memories.Count<n) memories.Add(new());
    }

    internal (int Hit,int Block) DragonForecast()
    {
        if (_dragon==null || !ReferenceEquals(_dragon,Player.Creature.GetPower<AuraR26>())) return default;
        int hit=0,block=0;
        for (int i=0;i<Math.Min(_dragon.Amount,memories.Count);++i)
        { hit+=memories[i].Hit; block+=memories[i].Block; }
        return (hit,block);
    }

    internal void Remember(Beat beat)
    {
        if (!beat.Manual || memories.Count==0) return;
        ObserveDragon(Player.Creature.GetPower<AuraR26>());
        int damage=beat.ByEnemy?.Values.DefaultIfEmpty().Max() ?? 0;
        foreach (var memory in memories)
        {
            if (!memory.Ready) continue;
            memory.Hit=Math.Max(memory.Hit,damage);
            memory.Block=Math.Max(memory.Block,beat.SkillBlock);
        }
        _dragon?.RefreshInkValues(this);
    }

    // Match the in-flight play by object identity, not card ID or turn-wide totals.
    internal Beat? Recording(CardModel? card, CardType type)
    {
        if (card==null || card.Type!=type || !DuringTurn || Ended || memories.Count==0) return null;
        Beat? match=null;
        foreach (var (play,f) in Beats)
            if (ReferenceEquals(play.Card,card) && (match==null || f.Number>match.Number)) match=f;
        return match is {Manual:true} ? match : null;
    }

    internal static void CreditHit(Creature? dealer,CardModel? card,Creature receiver,int total)
    {
        if (total>0 && receiver.IsEnemy && dealer?.Player is {PlayerCombatState:not null} p &&
            p.Creature==dealer && card!=null)
            Ink.For(p).Recording(card,CardType.Attack)?.AddHit(receiver,total);
    }
}
