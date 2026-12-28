namespace DeepSeekFish;

internal readonly record struct Effect(string Op,int N,string When);
internal readonly record struct Number(string Key,int Normal,int Plus);

// One per player, owned by their combat state. No run/save data.
internal class Bowl
{
    internal int Round, Shares, Quota, Played, Fished, Sunk, NextDraw, DrawBonus, NextEnergy, NextFish, NextPatch;
    internal bool Free, Full, Forbidden, Quiet, Carry, Called, Rope, Crust;
    internal bool Helped, Patched, Exhausted, Low, Empty, Bell;
    internal int Spikes, Debt, Due, Rate, Relief, TidyDraw, GoldSpare;
    internal bool CanShare => !Forbidden && Shares < Quota;
    internal void Begin(bool second, int bonus)
    {
        Quota = second ? 2 : 1;
        Round++;
        Shares = Played = Fished = Sunk = Spikes = 0;
        Free = Full = Forbidden = Quiet = Helped = Patched = Exhausted = Low = Empty = Bell = false;
        DrawBonus = NextDraw + bonus;
        NextDraw = 0;
        Due = Debt;
        Relief = Rate;
        Debt = Rate = 0;
    }

    internal (bool first,bool both,bool free,bool match) Pair(bool scale, bool a, bool b,bool settings)
    {
        bool first = Shares++ == 0;
        var result = (first, Full, Free || first && settings, first && scale && a != b);
        Full = Free = false;
        return result;
    }

    internal void Moon() { Quota++; Full = Free = true; }
    internal void Pay() => Due = Math.Max(0, Due - Relief);
    internal static bool Balanced(int attacks,int skills) => attacks > 0 && attacks == skills;
    internal static bool Applies(string when,int hand,bool first,bool shared,bool wet,bool helper,
        bool intent,bool broken,bool kill,int kills) => when switch {
        "" => true, "first" => first, "shared" => shared, "wet" => wet,
        "help" => helper, "low" => hand <= 1, "bare" => hand == 0, "intent" => intent,
        "breach" => broken, "kill" => kill, "kills" => kills > 0,
        _ => throw new InvalidOperationException(when)
    };
}
