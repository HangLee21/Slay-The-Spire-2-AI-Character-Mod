using MegaCrit.Sts2.Core.Entities.Creatures;
namespace ClaudeLady;

// A nested autoplay or the new Power installed by this card must not alter
// rewards that were already earned when the player committed to a move.
internal readonly record struct Auras(int U10, int U11, int U12, int U30, int U31, int U32, int U33, int U34, int U35, int R06, int R07, int R08, int R22, int R23, int R24, int R25, int R26, int A02)
{
    internal static Auras Capture(Creature c) => new(
        c.GetPowerAmount<AuraU10>(),
        c.GetPowerAmount<AuraU11>(),
        c.GetPowerAmount<AuraU12>(),
        c.GetPowerAmount<AuraU30>(),
        c.GetPowerAmount<AuraU31>(),
        c.GetPowerAmount<AuraU32>(),
        c.GetPowerAmount<AuraU33>(),
        c.GetPowerAmount<AuraU34>(),
        c.GetPowerAmount<AuraU35>(),
        c.GetPowerAmount<AuraR06>(),
        c.GetPowerAmount<AuraR07>(),
        c.GetPowerAmount<AuraR08>(),
        c.GetPowerAmount<AuraR22>(),
        c.GetPowerAmount<AuraR23>(),
        c.GetPowerAmount<AuraR24>(),
        c.GetPowerAmount<AuraR25>(),
        c.GetPowerAmount<AuraR26>(),
        c.GetPowerAmount<AuraA02>());
}

internal readonly record struct Receipt(bool Manual, int Appointment, Auras Before, int Start, int Prior)
{
    internal bool OnTime => Appointment > 0;
    internal bool Allows(Condition condition, bool guarded, bool weak, int seats, bool paid) => condition switch {
        Condition.Always => true,
        Condition.Date => OnTime, Condition.Early => !OnTime,
        Condition.Zero => Manual && Start == 0, Condition.One => Manual && Start == 1,
        Condition.NotOne => !Manual || Start != 1, Condition.Late => Prior > 0,
        Condition.Again => Appointment >= 2, Condition.Guarded => guarded,
        Condition.WeakTarget => weak, Condition.NotWeak => !weak,
        Condition.Has => seats > 0, Condition.Empty => seats == 0,
        Condition.Cash => paid, Condition.Wait => false,
        _ => throw new InvalidOperationException(condition.ToString())
    };
}

internal enum Condition { Always, Date, Early, One, NotWeak, WeakTarget, Wait, Late, Empty, Has, Cash, Zero, NotOne, Guarded, Again }
internal enum Move { Hit, Block, Tick, All, Seat, Weak, Vuln, NextTick, Draw, Lined, NextEnergy, NextDraw, Guard, Extend, SeatPlus, Rewind, RecallWait, Energy, Str, Rescue, Power, Whisper, Volley, NextBlock, WeakHigh, Sign, Dim, WeakAll, Dex, EchoSeat, Vigil, GuestVuln, Suspend, WeakOthers, AllyBlock, AllySeat, FriendsDraw, AllyNextBlock, AllyEnergy }
internal readonly record struct Effect(Move Action, string Key, int Normal, int Plus, Condition When = Condition.Always);

// Shared by the game and the isolated tests. Advancing the watch directly
// never cashes in an appointment.
internal sealed class Clock
{
    internal int Ticks { get; private set; }
    internal int Appointments { get; private set; }
    internal int NextDraw, NextEnergy, NextBlock, NextTick;
    internal int WaitTurns;
    internal bool Dim;
    internal int DrawBonus, EnergyBonus;
    internal bool Playing { get; private set; }
    internal bool FirstTurn { get; private set; } = true;

    internal void Begin(bool startsAhead, int openingTicks)
    {
        Playing = true;
        Appointments = 0;
        Dim = false;
        Ticks = 0;
        Advance((FirstTurn && startsAhead ? 1 : 0) + openingTicks + NextTick);
        NextTick = 0;
        FirstTurn = false;
        (DrawBonus, NextDraw) = (NextDraw, 0);
        (EnergyBonus, NextEnergy) = (NextEnergy, 0);
    }

    internal void End()
    {
        Playing = false;
        Ticks = 0;
        EnergyBonus = DrawBonus = 0;
    }

    internal void Advance(int amount)
    {
        if (Playing) Ticks = Math.Clamp(Ticks + amount, 0, 2);
    }

    internal Receipt Enter(bool auto, bool firstInSeries, Auras auras)
    {
        if (!Playing || auto || !firstInSeries) return default;
        int start = Ticks, prior = Appointments;
        if (++Ticks < 3) return new(true, 0, auras, start, prior);
        Ticks = 0;
        return new(true, ++Appointments, auras, start, prior);
    }
}
