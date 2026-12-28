using Godot;
using MegaCrit.Sts2.Core.Context;
using MegaCrit.Sts2.Core.Helpers;
using MegaCrit.Sts2.Core.Localization.Fonts;
using MegaCrit.Sts2.Core.Nodes;
using MegaCrit.Sts2.Core.Nodes.Multiplayer;
using MegaCrit.Sts2.Core.Nodes.Rooms;

public partial class Probe : Node
{
    private int _assertions;
    private readonly SubViewport _field = new()
    {
        Size = new(1920, 1080), Disable3D = true, TransparentBg = true,
        RenderTargetUpdateMode = SubViewport.UpdateMode.Always
    };
    private readonly NCombatRoom _room = new();
    private static Overlay Global => NRun.Instance.GlobalUi;
    private Control? Ribbon => _room.Ui.GetNodeOrNull<Control>("LiubaiKnot");
    private void Check(bool condition, string message)
    {
        if (!condition) throw new InvalidOperationException(message);
        ++_assertions;
    }
    private void Lines(params string[] expected)
    {
        var text = Ribbon?.AccessibilityDescription ?? "(missing)";
        Check(Ribbon is { Visible: true }, "No visible marker");
        foreach (var part in expected)
            Check(text.Contains(part), $"Expected [{part}] in [{text}]");
    }
    private async Task DrawFrame() =>
        await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
    private async Task Refresh()
    {
        await ToSignal(GetTree().CreateTimer(.16), SceneTreeTimer.SignalName.Timeout);
        await DrawFrame();
    }

    public override async void _Ready()
    {
        try
        {
            AddChild(_field);
            _field.AddChild(_room);
            _room.AddChild(_room.Ui);
            _field.AddChild(Global);
            Global.AddChild(Global.RelicInventory);
            Global.AddChild(Global.MultiplayerPlayerContainer);
            await DrawFrame();
            await Play();
            await Dragon();
            Locations();
            await Samples();
            GD.Print($"KNOT_OK {_assertions} checks / GL or Vulkan SubViewport + contract desk");
            GetTree().Quit();
        }
        catch (Exception e)
        {
            GD.PushError(e.ToString());
            GetTree().Quit(1);
        }
    }

    private async Task Play()
    {
        var d = new Desk(friends: 1) { ForceAsync = true, PickMax = false };
        LocalContext.Me = d.P;
        var remote = d.Players[1];
        remote.Give<L02>();
        NCombatRoom.Instance = _room;
        await d.Start();
        Check(Ribbon == null, "Other player's relic created local UI");
        d.P.Give<L01>();
        NonInteractiveMode.IsActive = true;
        await d.Start();
        Check(Ribbon == null, "Noninteractive UI");
        NonInteractiveMode.IsActive = false;
        NGame.MainThread = false;
        await d.Start();
        Check(Ribbon == null, "Off-main-thread UI");
        NGame.MainThread = true;
        _room.Mode = CombatRoomMode.VisualOnly;
        await d.Start();
        Check(Ribbon == null, "Inactive combat");
        _room.Mode = CombatRoomMode.ActiveCombat;
        await d.H.AfterPlayerTurnStart(d.Ctx, d.P);
        Lines("上回合 无结", "本场解结 0", "现在收笔 无结");
        var tag = Ribbon!;
        float width = tag.Size.X;
        Check(tag.MouseFilter == Control.MouseFilterEnum.Ignore && tag.FocusMode == Control.FocusModeEnum.None,
            "The marker captured input");
        Check(_room.Ui.GetChildCount() == 0 && _room.Ui.GetChildCount(true) == 1, "Added a public child");
        var tip = tag.GetNode<Control>("KnotDetail");
        float shortHeight = tip.Size.Y;
        Check(tag.Size == new Vector2(116,100) && !tip.Visible, "Unexpected idle UI");
        await d.Play<B03>();
        Lines("现在收笔 翼结 反写");
        await d.Finish();
        Lines("下回合 翼结");
        await d.Start();
        Lines("上回合 翼结 待解", "技能续写 +4 格挡", "攻击转意 抽 1 张", "现在收笔 无结");
        Check(tip.Size.Y > shortHeight, "Pending state has no benefit rows");
        var waiting = tag.AccessibilityDescription;
        await d.Play<B01>(auto: true, repeats: 2);
        await d.Play<U28>();
        await d.Play<B03>(owner: remote);
        Check(tag.AccessibilityDescription == waiting && d.T.Pending == Seal.Wing, "Autoplay, power or remote play used the knot");
        await d.Play<B04>(repeats: 2);
        Lines("上回合 翼结 已续写", "现在收笔 爪结 反写", "本场解结 1");
        Check(tag.Size.X == width, "The ribbon changed width after Continue");
        Check(tip.Size.Y == shortHeight && d.T.KnotsOpened == 1, "A replay resolved twice");
        await d.Finish();
        await d.Start();
        Lines("爪结 待解", "攻击续写 追加 4 伤害", "技能转意 抽 1 张");
        await d.Play<B02>();
        Lines("爪结 已转意", "本场解结 2", "现在收笔 翼结");
        await d.Play<U13>();
        Lines("爪结 已转意", "现在收笔 翼结 反写");
        await d.Play<U21>();
        Lines("爪结 已转意", "现在收笔 爪结 反写");
        await d.Play<A01>();
        Lines("爪结 已转意", "现在收笔 爪结 反写");
        await d.Finish();
        await d.Start();
        await d.Finish();
        Lines("上回合 爪结 已消散", "下回合 无结");
        d.P.Give<L02>();
        d.P.Give<L03>();
        d.P.Give<L04>();
        await d.Start();
        Lines("上回合 无结", "本场解结 2");
        await d.Play<B01>();
        await d.Finish();
        await d.Start();
        Lines("攻击续写 全体 4 伤害 +1 落鳞", "技能转意 抽 1 张 +2 能量");
        await d.Play<B01>();
        await d.Finish();
        await d.Start();
        Lines("攻击续写 追加 4 伤害 +1 落鳞", "本场解结 3");
        await d.Play<B02>();
        await d.Finish();
        await d.Start();
        Lines("技能续写 +4 格挡 +1 落鳞", "攻击转意 抽 1 张 +1 能量", "本场解结 4");
        var still = d.T.Pending;
        LocManager.Instance.Language = "eng";
        await Refresh();
        Lines("Wing Knot Ready", "Skill · Continue +4 Block +1 Shed Scale", "Attack · Pivot Draw 1 +1 Energy", "4 untied");
        Check(still == d.T.Pending && d.T.KnotsOpened == 4, "UI refresh mutated combat");
        await Layout(d, tag);
        await d.H.AfterCombatEnd(new CombatRoom(d));
        await DrawFrame();
        Check(Ribbon == null, "Combat end did not clear view");
        var fresh = new Desk();
        LocalContext.Me = fresh.P;
        var knot = fresh.P.Give<L01>();
        await fresh.Start();
        Lines("Last turn None", "0 untied", "End now None");
        await fresh.Play<C10>();
        Lines("End now Wing Knot Reversed");
        await fresh.Finish();
        await fresh.Start();
        Lines("Wing Knot Ready", "Skill · Continue +4 Block");
        await fresh.Play<C16>();
        Lines("Wing Knot Continued", "1 untied", "End now Wing Knot");
        Check(fresh.T.BlockGains == 2 && fresh.Guards.TakeLast(2).Select(g => g.Amount).SequenceEqual([7m, 4m]),
            "C16 on Continue gives one combined 7, then the usual 4 from Wing");
        await fresh.Play<C05>();
        Lines("Wing Knot Continued", "1 untied", "End now Claw Knot");
        Check(fresh.Hits.Count(h => h.Card is C05) == 3, "C05 after a Skill must hit three times");
        fresh.Deck(8);
        var attack = fresh.P.Card<B01>(PileType.Hand);
        var skill = fresh.P.Card<B02>(PileType.Hand);
        fresh.Pick(attack);
        await fresh.Play<C13>();
        Lines("Wing Knot Continued", "1 untied", "End now Claw Knot Reversed");
        Check(fresh.S.DrawPile.Cards[0] == attack, "C13 did not place the selected attack on top");
        fresh.Pick();
        await fresh.Play<C13>(auto: true);
        Lines("End now Claw Knot Reversed");
        fresh.Pick(skill);
        await fresh.Play<C13>(plus: true);
        Lines("End now Wing Knot");
        Check(!Ribbon!.AccessibilityDescription.Contains("Reversed"), "A Skill on top should not reverse C13");
        fresh.Pick(attack);
        fresh.Pick(skill);
        await fresh.Play<C13>(repeats: 2);
        Lines("End now Claw Knot Reversed");
        fresh.Pick();
        await fresh.Play<C13>();
        Lines("End now Wing Knot");
        Check(!Ribbon!.AccessibilityDescription.Contains("Reversed"), "Skipping C13 left a stale reversal");
        knot.IsMelted = true;
        await Refresh();
        Check(Ribbon == null, "Melted knot still visible");
        knot.IsMelted = false;
        await fresh.Start();
        fresh.P.PlayerCombatState = null;
        await Refresh();
        Check(Ribbon == null, "Stale combat state still visible");
    }

    private async Task Dragon()
    {
        var bar = Global.RelicInventory;
        _room.Ui.Position = Vector2.Zero;
        bar.Scale = Vector2.One;
        bar.Position = new(20, 98);
        LocManager.Instance.Language = "zhs";
        var d = new Desk(friends: 1, enemies: 2) { ForceAsync = true };
        LocalContext.Me = d.P;
        await d.Start();
        await d.Play<R26>(owner: d.Players[1]);
        Check(Ribbon == null, "Unexpected ribbon before playing Form");
        await d.Play<R26>();
        Lines("白龙下次 续写 群伤3 转意 格挡2", "现在收笔 爪结 自动留结");
        var tag = Ribbon!;
        var width = tag.Size.X;
        Check(d.Hits.Count == 0 && d.Guards.Count == 0 && d.T.Knot == null, "Form paid out on play");
        await d.Finish();
        Lines("下回合 爪结 自动留结");
        await d.Start();
        Lines("爪结 待解", "白龙 续写 群伤3 转意 格挡2", "现在收笔 爪结 自动留结");
        var pending = tag.AccessibilityDescription;
        await d.Play<B01>(auto: true);
        Check(tag.AccessibilityDescription == pending && d.T.KnotsOpened == 0, "Autoplay changed Form preview");
        await d.Play<B01>(repeats: 2);
        Lines("白龙下次 续写 群伤6 转意 格挡4", "本场解结 1", "爪结 已续写");
        Check(!tag.AccessibilityDescription.Contains("自动留结"), "Manual Last Stroke marked automatic");
        Check(d.Hits.Count(h => h.Base == 3 && h.Prop == ValueProp.Unpowered) == 2 && d.Guards.Count == 0,
            "Expected a single 3-damage effect per enemy, even with a replay");
        await d.Finish();
        await d.Start();
        Lines("白龙 续写 群伤6 转意 格挡4");
        var beforePivot = d.Hits.Count;
        await d.Play<B02>();
        Lines("爪结 已转意", "白龙下次 续写 群伤9 转意 格挡6", "现在收笔 翼结");
        Check(d.Hits.Count == beforePivot &&
            d.Guards.Select(g => g.Amount).SequenceEqual([5m, 4m]),
            "Pivot should grant only the second knot’s Block");
        await d.Play<R26>(plus: true);
        Check(tag.Size.X == width && d.T.KnotsOpened == 2, "Stacking Form consumed a knot or changed width");
        await d.Finish();
        await d.Start();
        Lines("翼结 待解", "白龙 续写 群伤13 转意 格挡9");
        d.P.Give<L02>();
        await d.Play<R18>();
        Lines("技能续写 +4 格挡 +1 落鳞", "攻击转意 抽 1 张 +1 能量", "白龙 续写 群伤13 转意 格挡9");
        LocManager.Instance.Language = "eng";
        await Refresh();
        Lines("Wing Knot Ready", "Form Continue 13 to all Pivot 9 Block", "End now Claw Knot Automatic");
        var full = tag.Size;
        bar.Rows = 3;
        await Refresh();
        Lines("Wing Knot Ready", "Skill · Continue +4 Block +1 Shed Scale", "End now Claw Knot Automatic");
        Check(tag.Size == full && tag.AccessibilityDescription.Contains("Form"),
            "Extra relic rows must not erase the Form breakdown");
        bar.Rows = 1;
        await Refresh();
        _field.Size = new(1280, 720);
        _room.Hero.Scale = _room.Ui.Scale = Global.Scale = Vector2.One * (2f / 3f);
        _room.Hero.Position *= 2f / 3f;
        await Refresh();
        Lines("Form Continue 13 to all Pivot 9 Block");
        var small = Bounds(tag);
        Check(small.End.Y < 720 * .75f && small.End.X < 1280, "Form overflow on a small viewport");
        _field.Size = new(1920, 1080);
        _room.Hero.Position = new(462, 740);
        _room.Hero.Scale = _room.Ui.Scale = Global.Scale = Vector2.One;
        var hits = d.Hits.Count;
        await d.Play<B02>();
        Lines("Form · Next Continue 20 to all Pivot 14 Block", "3 untied");
        Check(d.Hits.Count == hits + 2 && d.Hits.Skip(hits).All(h => h.Base == 13 && h.Prop == ValueProp.Unpowered),
            "Two Form levels should produce one hit per target");
        Check(d.Guards.Skip(2).Select(g => g.Amount).SequenceEqual([5m, 4m]),
            "Continue must not pay the Pivot reward as well");
        await d.H.AfterCombatEnd(new CombatRoom(d));
        await DrawFrame();
        Check(Ribbon == null, "Form state survived combat");

        var late = new Desk();
        LocalContext.Me = late.P;
        late.P.Give<L01>();
        await late.Start();
        await late.Play<B01>();
        await late.Finish();
        await late.Start();
        await late.Play<B02>();
        await late.Finish();
        await late.Start();
        Lines("Wing Knot Ready", "1 untied");
        var basic = Ribbon!.Size;
        await late.Play<R26>(plus: true);
        Lines("Form Continue 4 to all Pivot 3 Block", "End now Claw Knot Automatic");
        Check(Ribbon!.Size.X == basic.X && late.Guards.Count == 1, "Late Form changed width or paid retroactively");
        await late.Play<B03>();
        Lines("Form · Next Continue 8 to all Pivot 6 Block", "End now Wing Knot Reversed");
        Check(late.Guards.Last().Amount == 3, "Upgraded Form must ignore the Pivot before activation");
        late.Me.Powers.Remove(typeof(AuraR26));
        await late.Finish();
        Check(!Ribbon!.AccessibilityDescription.Contains("Form"), "Stale Form row");
        await late.H.AfterCombatEnd(new CombatRoom(late));
        await DrawFrame();
    }

    private static Rect2 Bounds(Control node) =>
        node.GetGlobalTransformWithCanvas() * new Rect2(Vector2.Zero, node.Size);
    private static Vector2 Globe(Control node) => node.GetGlobalTransformWithCanvas() * KnotRibbon.MainCenter;

    private async Task PointTo(Vector2 location)
    {
        // Only the isolated Godot SubViewport receives this test event.
        _field.PushInput(new InputEventMouseMotion { Position = location, GlobalPosition = location }, true);
        await Refresh();
        await Refresh();
    }

    private async Task Layout(Desk d, Control tag)
    {
        var detail = tag.GetNode<Control>("KnotDetail");
        var hero = _room.Hero;
        var ui = _room.Ui;
        var bar = Global.RelicInventory;
        var origin = Globe(tag);
        Check(!detail.Visible && detail.MouseFilter == Control.MouseFilterEnum.Ignore &&
            detail.FocusMode == Control.FocusModeEnum.None, "A tooltip is present or captures input before hover");
        Check(origin.DistanceTo(new(366, 435)) < 3, $"Unexpected origin {origin}");
        await PointTo(origin);
        Check(detail.Visible, $"SubViewport hover at {tag.GetLocalMousePosition()} did not open details");
        Check(_field.GetVisibleRect().Encloses(Bounds(detail)) && !Bounds(detail).Intersects(Bounds(hero.Hitbox)),
            $"Details overlap actor or leave the viewport: {Bounds(detail)}");
        ui.Hand.InCardPlay = true;
        await Refresh();
        Check(tag.Visible && !detail.Visible, "Playing a card should only suppress details");
        ui.Hand.InCardPlay = false;
        Global.IsInSelection = true;
        await Refresh();
        Check(!detail.Visible, "Target choice obscured");
        Global.IsInSelection = false;
        await PointTo(tag.GetGlobalTransformWithCanvas() * KnotRibbon.PreviewCenter);
        Check(!detail.Visible, "An absent preview triggered a tooltip");
        await d.Play<B02>();
        await PointTo(tag.GetGlobalTransformWithCanvas() * KnotRibbon.PreviewCenter);
        Check(detail.Visible, "The visible second charm did not show the tooltip");
        await PointTo(new(1250, 470));
        Check(!detail.Visible, "Stuck hover");
        hero.Position += new Vector2(100, -10);
        await Refresh();
        Check((Globe(tag) - origin).DistanceTo(new(100, -10)) < 2, "Anchor did not follow actor");
        hero.Visuals.Scale = new(-1, 1);
        await Refresh();
        Check(Globe(tag).X > hero.Position.X + 94, "Flipped actor kept the clasp on the forward side");
        hero.Visuals.Scale = Vector2.One;
        hero.Position -= new Vector2(100, -10);
        _room.Loading = true;
        await Refresh();
        Check(!tag.Visible, "Showed an orphaned charm while actor missing");
        _room.Loading = false;
        await Refresh();
        Check(tag.Visible && ReferenceEquals(Ribbon, tag), "Actor re-entry did not restore the same charm");

        var orb = new MegaCrit.Sts2.Core.Nodes.Orbs.NOrb { Position = origin - hero.Position - new Vector2(25,25),
            Size = new(50, 50) };
        hero.OrbManager.GetNode<Control>("Orbs").AddChild(orb);
        await Refresh();
        Check(tag.Visible && Globe(tag).DistanceTo(origin) > 60, "Native orb overlapped");
        orb.QueueFree();
        var intent = new Control { Position = origin - hero.Position - new Vector2(21,21), Size = new(42,42) };
        hero.IntentContainer.AddChild(intent);
        await Refresh();
        Check(tag.Visible && Globe(tag).DistanceTo(origin) > 57, "Intent overlapped");
        intent.QueueFree();
        var ally = new Actor { Position = origin + new Vector2(0, 145) };
        _room.AddChild(ally);
        _room.CreatureNodes.Add(ally);
        await Refresh();
        Check(tag.Visible && !Bounds(ally.Hitbox).Grow(32).HasPoint(Globe(tag)), "Party member overlapped");
        _room.CreatureNodes.Remove(ally);
        ally.QueueFree();

        ui.Position = new(61, 30);
        ui.Scale = new(.9f, .9f);
        bar.Rows = 2;
        bar.Position = new(36, 97);
        bar.Scale = new(1.08f, 1.08f);
        await Refresh();
        Check(Globe(tag).DistanceTo(origin) < 2, "Canvas separation changed anchor");
        var badge = new NMultiplayerPlayerState { Position = origin - new Vector2(54, 29), Size = new(117, 92) };
        Global.MultiplayerPlayerContainer.AddChild(badge);
        await Refresh();
        var rect = Bounds(tag);
        var bottom = bar.GetGlobalTransformWithCanvas() * (bar.GetBottomOfInventory() - bar.GetDefaultPosition());
        Check(tag.Visible && !Bounds(badge).Grow(26).HasPoint(Globe(tag)) && rect.Position.Y > bottom.Y,
            "Overlaps relics or roster");
        using (var frame = _field.GetTexture().GetImage())
            Check(frame.GetPixel((int)Globe(tag).X, (int)Globe(tag).Y).A > .6,
                "Control did not draw in the predicted position");
        badge.QueueFree();
        bar.Rows = 16;
        await Refresh();
        Check(!tag.Visible, "No safe playfield remains");
        bar.Rows = 1;
        _field.Size = new(1280, 720);
        hero.Scale = ui.Scale = Global.Scale = Vector2.One * (2f / 3f);
        hero.Position *= 2f / 3f;
        await Refresh();
        var small = Bounds(tag);
        Check(tag.Visible && _field.GetVisibleRect().Encloses(small) && small.End.Y < 720 * .75f,
            "Narrow viewport did not fit the marker");
        await PointTo(Globe(tag));
        Check(detail.Visible && _field.GetVisibleRect().Encloses(Bounds(detail)), "Small tooltip clipped");
        await PointTo(new(960, 580));
        _field.Size = new(1920, 1080);
        hero.Position = new(462, 740);
        hero.Scale = ui.Scale = Global.Scale = Vector2.One;
        ui.IsInCardSelection = true;
        await Refresh();
        Check(!tag.Visible, "Hand selection obstructed");
        ui.IsInCardSelection = false;
        Global.IsOpen = true;
        await Refresh();
        Check(!tag.Visible, "Map obstructed");
        Global.IsOpen = false;
        Global.ScreenCount = 1;
        await Refresh();
        Check(!tag.Visible, "Overlay obstructed");
        Global.ScreenCount = 0;
        Global.InUse = true;
        await Refresh();
        Check(!tag.Visible, "Full-screen choice obstructed");
        Global.InUse = false;
        d.Me.CurrentHp = 0;
        await Refresh();
        Check(!tag.Visible, "Dead player has a marker");
        d.Me.CurrentHp = 30;
        await Refresh();
        Check(tag.Visible && ReferenceEquals(Ribbon, tag), "Revival created a duplicate");
    }

    private void Locations()
    {
        var ribbon = new KnotRibbon();
        _field.AddChild(ribbon.Root);
        ribbon.Root.Show();
        var anchor = new KnotAnchor();
        var state = new KnotReading(Seal.Wing, Answer.None, Seal.Claw, false,
            false, true, true, true, 4, new(15, 10, true));
        foreach (bool zh in new[] { true, false })
        {
            ribbon.Present(state, zh, zh ? FontManager.GetSubstituteFont("zhs", FontType.Regular) : ThemeDB.FallbackFont);
            foreach (var viewport in new Vector2[] { new(1280, 720), new(1440, 1080), new(1920, 1080),
                new(1920, 1200), new(2560, 1440), new(3440, 1440), new(3840, 1080) })
            foreach (float party in new[] { 1f, .72f })
            foreach (bool custom in new[] { false, true })
            foreach (bool mirror in new[] { false, true })
            {
                float unit = viewport.Y / 1080;
                var field = new Rect2(Vector2.Zero, viewport);
                var body = new Rect2(new Vector2(viewport.X * (mirror ? .77f : .23f), viewport.Y * .68f) -
                    new Vector2(122,288) * (unit * party), new Vector2(222,290) * (unit * party));
                var item = new Rect2(22 * unit, 158 * unit, 126 * unit, 82 * unit);
                anchor.Begin(field, 143 * unit, unit);
                anchor.Avoid(item);
                Check(anchor.Place(ribbon, body, mirror, custom, body), "Layout failed " + viewport);
                var marker = Bounds(ribbon.Root);
                var detail = Bounds(ribbon.Tip);
                Check(field.Encloses(marker) && marker.End.Y < viewport.Y * .75f &&
                    !item.Intersects(marker), "Pearl overflow or obstruction " + viewport);
                Check(field.Encloses(detail) && !detail.Intersects(marker) &&
                    !detail.Intersects(body) && detail.End.Y < viewport.Y * .75f,
                    $"Details on actor or hand {viewport} {party} {mirror} {detail} {body}");
            }
        }
        ribbon.Root.Free();
    }

    private async Task Samples()
    {
        var chinese = FontManager.GetSubstituteFont("zhs", FontType.Regular);
        Check(chinese.HasChar('结'), "Install a CJK font for the Chinese preview");
        KnotReading[] states = [
            new(Seal.Claw, Answer.None, Seal.Empty, false, false, false, false, false, 1),
            new(Seal.Wing, Answer.None, Seal.Empty, false, false, true, false, false, 2),
            new(Seal.Claw, Answer.Change, Seal.Claw, false, true, true, false, false, 3),
            new(Seal.Wing, Answer.Continue, Seal.Wing, true, false, false, false, false, 4),
            new(Seal.Empty, Answer.None, Seal.Empty, false, false, false, false, false, 0),
            new(Seal.Claw, Answer.None, Seal.Claw, false, false, false, false, false, 1, new(6, 4, true)),
            new(Seal.Wing, Answer.None, Seal.Claw, false, false, true, false, true, 2, new(13, 9, true)),
            new(Seal.Wing, Answer.Change, Seal.Wing, false, true, true, false, false, 3, new(20, 14, false))
        ];
        var ribs = new List<KnotRibbon>();
        var heights = new int[states.Length];
        int width = 0;
        foreach (bool zh in new[] { true, false })
        {
            var font = zh ? chinese : ThemeDB.FallbackFont;
            int column = 0;
            for (var i = 0; i < states.Length; i++)
            {
                var ribbon = new KnotRibbon();
                ribs.Add(ribbon);
                _field.AddChild(ribbon.Root);
                ribbon.Present(states[i], zh, font);
                ribbon.Root.Position = new(width + 12, 0);
                ribbon.Root.Show();
                Check(ribbon.Root.Size == new Vector2(116, 100), "The bead anchor changed size");
                Check(ribbon.Contains(KnotRibbon.MainCenter) && ribbon.Contains(KnotRibbon.PreviewCenter) == (states[i].Next != Seal.Empty)
                    && !ribbon.Contains(new(112,91)), "Bad hover extent");
                Check(!ribbon.Tip.Visible, "A detail card was present without hover");
                if (i == 0)
                {
                    var huge = states[0] with { Opened = 30000, Dragon = new(210007, 150005, true), Next = Seal.Claw };
                    ribbon.Present(huge, zh, font);
                    var text = ribbon.Root.AccessibilityDescription;
                    Check(text.Contains("210007") &&
                          text.Contains("150005"), "Long forecasts must retain both amounts");
                    ribbon.Present(states[i], zh, font);
                }
                ribbon.Animate(1);
                ribbon.Hover(true);
                column = Math.Max(column, (int)ribbon.Tip.GetRect().End.X);
                heights[i] = Math.Max(heights[i], (int)Math.Max(100, ribbon.Tip.Size.Y));
            }
            width += column + 24;
        }
        int height = 12;
        for (int i = 0; i < states.Length; ++i)
        {
            foreach (var ribbon in new[] { ribs[i], ribs[i + states.Length] })
            {
                ribbon.Root.Position = new(ribbon.Root.Position.X, height + (heights[i]-100)*.5f);
                ribbon.Tip.Position = new(ribbon.Tip.Position.X, (100-ribbon.Tip.Size.Y)*.5f);
            }
            height += 17 + heights[i];
        }
        _field.Size = new(width + 12, height + 2);
        await DrawFrame();
        using var image = _field.GetTexture().GetImage();
        foreach (var row in ribs)
        {
            foreach (var control in new[] { row.Root, row.Tip })
            {
                var bounds = control.GetGlobalRect();
                int bright = 0;
                for (int y = (int)bounds.Position.Y; y < bounds.End.Y; ++y)
                    for (int x = (int)bounds.Position.X; x < bounds.End.X; ++x)
                        if (image.GetPixel(x, y).R > .55f) ++bright;
                Check(bright > 60, $"Missing art or text for {control.Name}");
            }
        }
        Check(image.SavePng("res://knots.png") == Error.Ok, "Could not save preview");
    }
}
