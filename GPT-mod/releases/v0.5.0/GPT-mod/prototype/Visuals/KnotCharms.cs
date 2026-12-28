using Godot;

namespace Liubai;

// The two seals share a silk cord. Their silhouettes and attachment points
// are the original paintings on the six-petal clasp, silver streamers and wing.
internal sealed partial class KnotRibbon
{
    internal static readonly Vector2 MainCenter = new(77, 36), PreviewCenter = new(36, 65);
    private static readonly Color Ink = new("281B32"), Braid = new("A59ABA"),
        Silk = new("EFE3DB"), Brass = new("B58557"), Gilt = new("FCE1A2");
    private static readonly Color Warm = new("FFD59B"), Cool = new("B5E6DB");
    private readonly Texture2D _clasp = Art.Texture("items-small/L01");
    private readonly Vector2[] _strand = new Vector2[17];
    private readonly Vector2[] _wisp = new Vector2[9];
    private readonly Vector2[] _point = new Vector2[4];
    private float _time, _transfer, _release, _ignite, _kindle;
    private bool _flip;

    private static Color Light(Seal knot) =>
        knot == Seal.Claw ? Warm : knot == Seal.Wing ? Cool : Silk;
    private static Color At(Color color, float opacity) => new(color, opacity);
    private static Rect2 Square(Vector2 center, float radius) =>
        new(center - Vector2.One * radius, Vector2.One * (radius * 2));

    private void OnReadingChanged(KnotReading previous, KnotReading now, bool first)
    {
        if (!first && previous == now) return;
        if (now.Previous == Seal.Empty)
            _release = _transfer = _ignite = 0;
        else if (now.Ready && (first || !previous.Ready || previous.Previous != now.Previous))
        {
            _transfer = !first && previous.Next == now.Previous ? 1 : 0;
            _release = 0;
            _ignite = 1;
        }
        else if (previous.Ready && !now.Ready)
        {
            _release = now.Resolved != Answer.None ? 1 : 0;
            _transfer = _ignite = 0;
        }
        if (previous.Next != now.Next || previous.Reversed != now.Reversed || previous.Second!=now.Second)
            _kindle = now.Next != Seal.Empty ? 1 : 0;
    }

    // The icons are never mirrored. Only the side from which the charms
    // hang changes when a combat actor is turned to face the other way.
    internal void FaceLeft(bool flipped)
    {
        if (_flip == flipped) return;
        _flip = flipped;
        Root.QueueRedraw();
    }
    private Vector2 Side(Vector2 point) => _flip ? new(Root.Size.X - point.X, point.Y) : point;
    internal bool Contains(Vector2 local)
    {
        if (local.X < 0 || local.Y < 0 || local.X > Root.Size.X || local.Y > Root.Size.Y) return false;
        float radius = _state.Previous == Seal.Empty ? 20 : 29;
        if (local.DistanceSquaredTo(Side(MainCenter)) < radius * radius) return true;
        if (_state.Ended ? _state.NextSecond==Seal.Empty :
            _state.Second==Seal.Empty && (_state.Next==Seal.Empty || (_state.Ready && _state.Next==_state.Previous))) return false;
        if (local.DistanceSquaredTo(Side(PreviewCenter)) < 22 * 22) return true;
        // The only other live area follows the actual curved thread. An
        // absent small knot leaves no invisible hover target behind it.
        if (_strand[0] == _strand[^1]) return false;
        for (int i = 1; i < _strand.Length; i++)
            if (Geometry2D.GetClosestPointToSegment(local, _strand[i-1], _strand[i])
                .DistanceSquaredTo(local) < 7 * 7) return true;
        return false;
    }

    internal void Hover(bool open, bool right = true)
    {
        Tip.Visible = open;
        if (open) Tip.Position = new(right ? Root.Size.X + 10 : -Tip.Size.X - 10, 0);
    }

    internal void Animate(float dt)
    {
        if (!float.IsFinite(dt) || dt <= 0) return;
        _time = (_time + dt) % (Mathf.Tau * 40f);
        _transfer = Math.Max(0, _transfer - dt / .43f);
        _release = Math.Max(0, _release - dt / .46f);
        _ignite = Math.Max(0, _ignite - dt / .59f);
        _kindle = Math.Max(0, _kindle - dt / .36f);
        if (Root.Visible) Root.QueueRedraw();
    }

    // Natural sags keep the strand behind the painted objects. There is no
    // opaque plate. Only the thin shadow and a hairline of light edge the knot.
    private void Drop(Vector2 p, float length, Color color)
    {
        if (length < .22f) return;
        _point[0] = p + new Vector2(-length * .53f, 0);
        _point[1] = p + new Vector2(0, -length * .72f);
        _point[2] = p + new Vector2(length * .53f, 0);
        _point[3] = p + new Vector2(0, length);
        Root.DrawColoredPolygon(_point, color);
    }

    private static Vector2 Loop(Vector2 p, Seal knot, float size) =>
        p + size * (knot switch
        {
            Seal.Wing => new Vector2(-.345f,.347f),
            Seal.Claw => new Vector2(-.275f,-.303f),
            _ => new Vector2(.02f,-.03f)
        });

    private void Cord(Vector2 a, Vector2 b, Seal outgoing, bool loose)
    {
        // The eye of the wing is low, the pearl on the ribbons high. Lead out
        // past the silk, and return to the wing without crossing its foil.
        float wave = 1.35f * Mathf.Sin(_time * 1.6f - .65f);
        bool high = _state.Previous == Seal.Claw;
        bool low = outgoing == Seal.Wing;
        var c = a + new Vector2(low ? -15 : -4, (low ? -22 : -15) + wave);
        var d = b + new Vector2(high ? -22 : -17, (high ? 3 : -12) + wave);
        // A turned character swaps the two ends but keeps the art legible.
        if (_flip)
        {
            c = a + new Vector2(-16, low ? 5 + wave : -10 + wave);
            d = b + new Vector2(7, high ? -21 + wave : 16 + wave);
        }
        Vector2 OnCord(float t) => a.BezierInterpolate(c, d, b, t);
        float progress = Mathf.SmoothStep(0, 1, 1 - _transfer);
        bool retract = _transfer > 0 && _state.Next == Seal.Empty;
        float start = retract ? progress : 0;
        float fade = retract ? 1 - Mathf.SmoothStep(.50f, .99f, start) : 1;
        if (fade <= 0) return;
        for (int i = 0; i < _strand.Length; i++)
            _strand[i] = OnCord(Mathf.Lerp(start, 1, i / (float)(_strand.Length - 1)));
        float opacity = (loose ? .78f : .96f) * fade;
        Root.DrawPolyline(_strand, At(Ink, opacity), 3.65f, true);
        Root.DrawPolyline(_strand, At(Braid, opacity), 2.15f, true);
        for (int i = 0; i < _wisp.Length; i++)
            _wisp[i] = _strand[i + 4] - new Vector2(.22f, .5f);
        Root.DrawPolyline(_wisp, At(Silk, opacity * .85f), .99f, true);
        // A tiny brass crimp sits on the cord, with one hanging rice pearl
        // for reversed/automatic seals. Empty preview slots leave no trace.
        var at = OnCord(.48f);
        var along = (OnCord(.54f) - OnCord(.42f)).Normalized();
        var across = new Vector2(-along.Y, along.X);
        if (across.Y < 0) across = -across;
        void Band(float thickness, Color color) =>
            Root.DrawLine(at - across * 2, at + across * 2, color, thickness, true);
        float buckle = retract ? 1 - Mathf.SmoothStep(.04f, .47f, start) : 1;
        if (buckle > 0)
        {
            Band(5.5f, At(Ink, buckle));
            Band(3.8f, At(Brass, buckle));
            Band(1.75f, At(Gilt, buckle));
        }
        if (_state.Reversed || _state.Dragon.Automatic)
        {
            var charm = at + new Vector2(.8f * wave, 7.5f);
            Root.DrawLine(at + across * 2, charm, Brass, 1.6f, true);
            Drop(charm, 4.7f, Ink);
            Drop(charm, 3.1f, Gilt);
        }
        if (_transfer <= 0) return;
        var color = Light(_state.Previous);
        for (int i = 0; i < _wisp.Length; i++)
            _wisp[i] = OnCord(Mathf.Clamp(progress - (8 - i) * .027f, 0, 1));
        Root.DrawPolyline(_wisp, At(color, .75f * fade), 2.1f, true);
        var pin = OnCord(progress);
        Drop(pin, 5 * fade, color);
        Drop(pin, 2.5f * fade, Linen);
    }

    // A small silver brush tick leaves the spent silhouette readable.
    private void Finished(Vector2 p, float size)
    {
        var middle = p + new Vector2(size * .32f, size * .43f);
        var a = middle + new Vector2(-4.7f, -3.5f);
        var b = middle + new Vector2(7.9f, -9.2f);
        Root.DrawLine(a, middle, At(Ink, .94f), 4.8f, true);
        Root.DrawLine(middle, b, At(Ink, .94f), 4.8f, true);
        Root.DrawLine(a, middle, Silk, 2.2f, true);
        Root.DrawLine(middle, b, Silk, 2.2f, true);
    }

    private void Charm(Vector2 p, float size, Seal knot, bool available, bool main)
    {
        bool blank = knot == Seal.Empty;
        var icon = blank ? _clasp : knot == Seal.Claw ? _claw : _wing;
        if (!GodotObject.IsInstanceValid(icon))
        {
            if (!blank)
                Root.DrawString(_font!, p + new Vector2(-size * .5f, size * .22f),
                    knot == Seal.Claw ? (_zh ? "爪" : "C") : (_zh ? "翼" : "W"),
                    HorizontalAlignment.Center, size, (int)(size * .61f), Light(knot));
            return;
        }
        float radius = size * (blank ? .602f : knot == Seal.Claw ? .729f : .694f);
        Vector2 center = p + new Vector2(knot == Seal.Claw ? .092f * size : 0, 0);
        // The painted narrow contour is backed with plum ink for both the
        // bright atrium and the dark port. No separate circular background.
        float key = main ? 1f : .85f;
        float strength = available ? .66f : .56f;
        void Stamp(Vector2 shift, Color wash) =>
            Root.DrawTextureRect(icon, Square(center + shift, radius), false, wash);
        Stamp(new(0, key * 2), At(Ink, strength));
        Stamp(new(-key, key * .2f), At(Ink, strength));
        Stamp(new(key, key * .2f), At(Ink, strength));
        Stamp(new(0,-key * .83f), At(Ink, strength));
        Color wash = blank ? new("E9E4F0CD") :
            !available ? new("BBB0C7AF") :
            knot == Seal.Claw ? new(1.03f, 1f, .95f) : new(.96f, .97f, 1);
        if (Tip.Visible && available) wash = wash.Lightened(.13f);
        Stamp(Vector2.Zero, wash);
        if (main && _state.Resolved != Answer.None) Finished(p, size);
    }

    private void DrawCharms()
    {
        if (_font == null) return;
        var old = _state.Ended ? _state.Next : _state.Previous;
        var second = _state.Ended ? _state.NextSecond : _state.Second;
        var future = second!=Seal.Empty ? second :
            _state.Ended || (_state.Ready && _state.Next==old) ? Seal.Empty : _state.Next;
        bool ready = _state.Ready || (_state.Ended && old!=Seal.Empty);
        float ambient = _time * 1.6f;
        var primary = Side(MainCenter) + new Vector2(.64f * Mathf.Sin(ambient + .7f),
            1.12f * Mathf.Sin(ambient) - 2.5f * Mathf.Sin(_ignite * Mathf.Pi));
        var next = Side(PreviewCenter) + new Vector2(1.55f * Mathf.Sin(ambient - 1.26f),
            1.93f * Mathf.Sin(ambient - .88f) - 2f * Mathf.Sin(_kindle * Mathf.Pi));
        float large = (old == Seal.Empty ? 31 : 45.5f) + 2f * Mathf.Sin(_ignite * Mathf.Pi);
        float small = 32 + 2.2f * Mathf.Sin(_kindle * Mathf.Pi);
        var tie = Loop(primary, old, large);
        if (future != Seal.Empty || _transfer > 0)
        {
            var outgoing = _transfer > 0 && future == Seal.Empty ? old : future;
            var end = Loop(next, outgoing, small);
            Cord(end, tie, outgoing, !ready);
            if (future != Seal.Empty) Charm(next, small, future, true, false);
        }
        Charm(primary, large, old, ready, true);
        if (second!=Seal.Empty)
            Root.DrawString(_font,next+new Vector2(10,17),"2",fontSize:15,modulate:Gold);
        if (_release > 0)
        {
            float t = 1 - _release;
            for (int i = 0; i < 3; ++i)
            {
                var p = primary + new Vector2(11 + i * 6 + 5 * t, 3 - i * 8 - t * (11 + i * 3));
                Drop(p, (3.5f - i * .74f) * _release, At(Light(old),_release));
            }
        }
    }
}
