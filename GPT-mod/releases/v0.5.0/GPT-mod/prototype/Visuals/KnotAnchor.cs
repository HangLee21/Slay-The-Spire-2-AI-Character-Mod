using Godot;

namespace Liubai;

// All rectangles are in CombatUi coordinates. The room and the HUD can have
// different transforms, particularly when several players are on screen.
internal sealed class KnotAnchor
{
    private readonly List<Rect2> _busy = new(18);
    private Rect2 _safe;
    private float _unit;

    internal void Begin(Rect2 view, float inventoryBottom, float unit)
    {
        _busy.Clear();
        _unit = unit;
        float margin = 10 * unit;
        float top = Math.Max(view.Position.Y + margin, inventoryBottom + margin);
        // Leave the lowest quarter to the hand, energy counter and stars.
        float bottom = view.Position.Y + .75f * view.Size.Y;
        _safe = new(view.Position.X + margin, top, view.Size.X - 2 * margin, bottom - top);
    }

    internal void Avoid(Rect2 rect)
    {
        if (rect.IsFinite() && rect.HasArea() && rect.Intersects(_safe)) _busy.Add(rect);
    }

    private bool Fits(Rect2 box)
    {
        if (!_safe.Encloses(box)) return false;
        foreach (var other in _busy) if (box.Intersects(other)) return false;
        return true;
    }

    internal bool Place(KnotRibbon ribbon, Rect2 body, bool facesLeft, bool ownRig = false, Rect2 hitbox = default)
    {
        if (!_safe.IsFinite() || !_safe.HasArea() || !body.IsFinite() || !body.HasArea()) return false;
        float actorScale = body.Size.Y / 290;
        float size = Math.Clamp(actorScale, .81f * _unit, 1.12f * _unit);
        bool Try(bool right, float dx, float dy, float scale, bool shoulder = false)
        {
            var main = new Vector2(right ? body.End.X : body.Position.X, body.Position.Y)
                + new Vector2(right ? -dx : dx, dy) * scale;
            var offset = KnotRibbon.PreviewCenter - KnotRibbon.MainCenter;
            if (right) offset.X *= -1;
            var next = main + offset * scale;
            bool Free(Vector2 center, float r)
            {
                var margin = Vector2.One * (r * scale);
                var box = new Rect2(center - margin, margin * 2);
                return Fits(box) && (shoulder || (!body.Intersects(box) && !hitbox.Intersects(box)));
            }
            if (!Free(main, 31) || !Free(next, 23)) return false;
            var root = ribbon.Root;
            var origin = KnotRibbon.MainCenter;
            if (right) origin.X = root.Size.X - origin.X;
            root.Scale = Vector2.One * scale;
            root.Position = (main - origin * scale).Round();
            ribbon.FaceLeft(right);
            // The detail card always respects the full hitbox, including
            // the transparent corner used by the ornament on our own rig.
            int saved = _busy.Count;
            Avoid(body);
            if (hitbox != body) Avoid(hitbox);
            try { PlaceTip(ribbon, scale, right); }
            finally { _busy.RemoveRange(saved, _busy.Count - saved); }
            return true;
        }
        // Only the authored rig has a tested pocket behind its horns.
        // Keep it fixed through attacks. Unknown skins use exterior slots.
        if (ownRig && Math.Abs(body.Size.X / body.Size.Y - 222f / 290f) < .02f)
        {
            float padding = Math.Max(0, (size / actorScale - 1) * 32);
            if (Try(facesLeft, (26 - padding) * actorScale / size,
                (-17 - padding) * actorScale / size, size, shoulder: true)) return true;
        }
        bool Side(bool right, float scale) =>
            Try(right, 11, -41, scale) || Try(right, -40, 4, scale) ||
            Try(right, -40, 71, scale) || Try(right, -81, -26, scale) ||
            Try(right, -40, 132, scale) || Try(right, -56, -96, scale);
        if (Side(facesLeft, size) || Side(!facesLeft, size)) return true;
        if (Side(facesLeft, size * .81f) || Side(!facesLeft, size * .81f)) return true;
        // One last vertical search near the actor for dense multiplayer rooms.
        for (int step = -4; step <= 5; ++step)
        {
            if (Try(facesLeft, -110, 39 * step, size * .81f) ||
                Try(!facesLeft, -110, 39 * step, size * .81f)) return true;
        }
        return false;
    }

    private void PlaceTip(KnotRibbon ribbon, float scale, bool right)
    {
        var root = ribbon.Root;
        var size = ribbon.Tip.Size;
        // The hover card keeps full UI-size text on smaller multiplayer actors.
        float factor = Math.Min(_unit, Math.Min(_safe.Size.X / size.X, _safe.Size.Y / size.Y));
        size *= factor;
        var bounds = new Rect2(root.Position, root.Size * scale);
        var gap = 9 * scale;
        var upper = new Vector2(bounds.GetCenter().X - size.X * .5f, bounds.Position.Y - size.Y - gap);
        var left = new Vector2(bounds.Position.X - size.X - gap, bounds.Position.Y);
        var other = new Vector2(bounds.End.X + gap, bounds.Position.Y);
        Vector2 Fit(Vector2 corner) => corner.Clamp(_safe.Position, _safe.End - size);
        bool Good(Vector2 corner)
        {
            var box = new Rect2(corner, size);
            return !box.Intersects(bounds) && Fits(box.Grow(-.02f));
        }
        var first = Fit(right ? other : left);
        var above = Fit(upper);
        var second = Fit(right ? left : other);
        var below = Fit(new(upper.X, bounds.End.Y + gap));
        // If the roster occupies the space above the charms, put the bottom
        // of the detail card level with the pin, clear of both face and hand.
        var across = Fit(new(second.X, bounds.Position.Y + 66 * scale - size.Y));
        var at = first;
        if (!Good(first))
        {
            if (Good(above)) at = above;
            else if (Good(across)) at = across;
            else if (Good(second)) at = second;
            else if (Good(below)) at = below;
            else
            {
                // In dense parties a whole row may be occupied. Look along
                // the edges of visible obstacles, only while placing details.
                float best = float.PositiveInfinity;
                void Offer(Vector2 point)
                {
                    var candidate = Fit(point);
                    var score = candidate.DistanceSquaredTo(above);
                    if (score >= best || !Good(candidate)) return;
                    best = score;
                    at = candidate;
                }
                foreach (var obstacle in _busy)
                {
                    var area = obstacle.Grow(gap);
                    Offer(new(area.End.X, above.Y));
                    Offer(new(area.Position.X - size.X, above.Y));
                    Offer(new(second.X, area.Position.Y - size.Y));
                    Offer(new(second.X, area.End.Y));
                    Offer(new(area.End.X, second.Y));
                    Offer(new(area.Position.X - size.X, second.Y));
                }
                if (float.IsPositiveInfinity(best)) at =
                    !new Rect2(across, size).Intersects(bounds) ? across : first;
            }
        }
        ribbon.Tip.Scale = Vector2.One * (factor / scale);
        ribbon.Tip.Position = ((at - root.Position) / scale).Round();
    }
}
