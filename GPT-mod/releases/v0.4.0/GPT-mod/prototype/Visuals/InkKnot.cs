using System.Runtime.CompilerServices;
using Godot;
using MegaCrit.Sts2.Core.Combat;
using MegaCrit.Sts2.Core.Context;
using MegaCrit.Sts2.Core.Entities.Players;
using MegaCrit.Sts2.Core.Helpers;
using MegaCrit.Sts2.Core.Localization;
using MegaCrit.Sts2.Core.Localization.Fonts;
using MegaCrit.Sts2.Core.Nodes;
using MegaCrit.Sts2.Core.Nodes.Multiplayer;
using MegaCrit.Sts2.Core.Nodes.Rooms;
using MegaCrit.Sts2.Core.Nodes.Orbs;

namespace Liubai;

public sealed partial class InkHooks
{
    // No game events, input handlers or gameplay counters are added here.
    // A turn belongs to a single PlayerCombatState, never the run or account.
    private static readonly ConditionalWeakTable<Turn, KnotDisplay> Knots = new();

    static partial void ShowKnot(Turn turn, Beat? played, bool clear)
    {
        try
        {
            if (NonInteractiveMode.IsActive || !NGame.IsMainThread()) return;
            Knots.TryGetValue(turn, out var view);
            if (clear || !LocalContext.IsMe(turn.Player) || !turn.HasKnot ||
                turn.Player.PlayerCombatState is not { } scope)
            {
                view?.Close();
                return;
            }
            if (CueRoom() is not { } room || !CueReady(room.Ui)) return;
            if (view == null || !view.BelongsTo(room, scope))
            {
                view?.Close();
                view = new KnotDisplay(turn, room, scope);
                Knots.Add(turn, view);
            }
            view.Show(played);
        }
        catch (Exception) { /* Pure UI. Missing assets must not interrupt a play. */ }
    }

    private sealed class KnotDisplay
    {
        private readonly Turn _turn;
        private readonly PlayerCombatState _scope;
        private readonly NCombatRoom _room;
        private readonly KnotRibbon _ribbon = new();
        private readonly Godot.Timer _check = new() { WaitTime = .1, OneShot = false };
        private KnotReading _reading;
        private string? _language;
        private Font? _font;
        private bool _closed;
        private readonly KnotAnchor _anchor = new();
        private bool _canHover;
        private float _dwell;

        internal KnotDisplay(Turn turn, NCombatRoom room, PlayerCombatState scope)
        {
            (_turn, _room, _scope) = (turn, room, scope);
            // Internal front children precede the hand, buttons and previews
            // in draw order and don't enter the game's normal child lists.
            room.Ui.AddChild(_ribbon.Root, false, Node.InternalMode.Front);
            _ribbon.Root.AddChild(_check);
            _check.Timeout += Refresh;
            _check.Start();
            // Bound to the room child, never to the global scene tree.
            // The tween supplies frame cadence only. Closing the node frees it.
            _ribbon.Root.CreateTween().SetLoops()
                .TweenMethod(Callable.From<float>(Tick), 0f, 1f, 60.0);
        }

        internal bool BelongsTo(NCombatRoom room, PlayerCombatState scope) =>
            !_closed && ReferenceEquals(_room, room) && ReferenceEquals(_scope, scope) &&
            CueReady(_ribbon.Root) && _ribbon.Root.GetParent() == room.Ui;

        internal void Show(Beat? played)
        {
            _reading = KnotReading.Read(_reading, _turn, played);
            Refresh();
        }

        internal void Close()
        {
            if (_closed) return;
            _closed = true;
            Knots.Remove(_turn);
            if (GodotObject.IsInstanceValid(_check))
            {
                _check.Stop();
                _check.Timeout -= Refresh;
            }
            if (GodotObject.IsInstanceValid(_ribbon.Root))
            {
                _ribbon.Root.Hide();
                _ribbon.Root.QueueFree();
            }
        }

        private void Hide()
        {
            _canHover = false;
            _dwell = 0;
            _ribbon.Hover(false);
            _ribbon.Root.Hide();
        }

        private void Tick(float _)
        {
            if (_closed || !_ribbon.Root.Visible) return;
            try
            {
                var root = _ribbon.Root;
                float dt = Math.Min(.08f, (float)root.GetProcessDeltaTime());
                // Sample the pointer without registering a Control hover area,
                // consuming input or adding a controller focus stop.
                bool near = _canHover && _ribbon.Contains(root.GetLocalMousePosition());
                _dwell = near ? _dwell + dt : 0;
                bool open = _dwell >= .15f;
                if (open != _ribbon.Tip.Visible)
                    _ribbon.Tip.Visible = open;
                _ribbon.Animate(dt);
            }
            catch (Exception)
            {
                if (GodotObject.IsInstanceValid(_ribbon.Root)) Hide();
            }
        }

        // Only layout, visibility and the current locale are polled. Card
        // effects and the resolved answer are sampled synchronously in Show.
        private void Refresh()
        {
            try
            {
                if (_closed) return;
                var player = _turn.Player;
                if (!ReferenceEquals(player.PlayerCombatState, _scope) || !LocalContext.IsMe(player) ||
                    !ReferenceEquals(CueRoom(), _room) || !BelongsTo(_room, _scope) ||
                    !_turn.HasKnot || CombatManager.Instance.IsOverOrEnding)
                {
                    Close();
                    return;
                }
                var root = _ribbon.Root;
                var ui = _room.Ui;
                var global = NRun.Instance?.GlobalUi;
                if (!player.Creature.IsAlive || !ui.IsVisibleInTree() || !CueReady(global) ||
                    global.Overlays.ScreenCount > 0 || global.MapScreen.IsOpen ||
                    global.CapstoneContainer.InUse || ui.Hand.IsInCardSelection ||
                    !CueReady(global.RelicInventory) || !global.RelicInventory.IsVisibleInTree())
                {
                    Hide();
                    return;
                }
                var lang = LocManager.Instance.Language;
                bool zh = lang is "zhs" or "zht";
                if (_language != lang || _font == null)
                {
                    _font = (zh ? FontManager.GetSubstituteFont(lang, FontType.Regular) : null)
                        ?? root.GetThemeFont("font", "Label");
                    _language = lang;
                }
                var actor = _room.GetCreatureNode(player.Creature);
                var canvas = ui.GetGlobalTransformWithCanvas();
                if (!CueReady(actor) || !CueReady(actor.Visuals) || !CueReady(actor.Visuals.Bounds) ||
                    !actor.Visuals.IsVisibleInTree() || Math.Abs(canvas.Determinant()) < .00001f)
                {
                    // Models are briefly absent during entry and revival.
                    Hide();
                    return;
                }
                var local = canvas.AffineInverse();
                var view = local * ui.GetViewportRect();
                Rect2 Frame(Control node) =>
                    local * node.GetGlobalTransformWithCanvas() * new Rect2(Vector2.Zero, node.Size);
                var actorBox = Frame(actor.Visuals.Bounds);
                if (!actorBox.HasArea() || !actorBox.IsFinite() || !view.Intersects(actorBox))
                {
                    Hide();
                    return;
                }
                var bar = global.RelicInventory;
                var toBar = local * bar.GetGlobalTransformWithCanvas();
                var bottom = toBar * (bar.GetBottomOfInventory() - bar.GetDefaultPosition());
                float unit = Math.Clamp(toBar.Y.Length(), .5f, 1.8f);
                _ribbon.Present(_reading, zh, _font);
                _anchor.Begin(view, bottom.Y, unit);
                void Avoid(Control? node)
                {
                    if (!CueReady(node) || !node.IsVisibleInTree()) return;
                    _anchor.Avoid(Frame(node));
                }
                void Children(Node? container, bool orbs)
                {
                    if (!CueReady(container)) return;
                    for (int i = 0, n = container.GetChildCount(); i < n; ++i)
                    {
                        var child = container.GetChild(i);
                        if (orbs && child is NOrb orb)
                            Avoid(orb.GetNodeOrNull<Control>("Bounds") ?? orb);
                        else if (!orbs) Avoid(child as Control);
                    }
                }
                var roster = global.MultiplayerPlayerContainer;
                if (CueReady(roster) && roster.IsVisibleInTree())
                    for (int i = 0, n = roster.GetChildCount(); i < n; ++i)
                        if (roster.GetChild(i) is NMultiplayerPlayerState state) Avoid(state.Hitbox);
                foreach (var other in _room.CreatureNodes)
                {
                    if (!CueReady(other) || !other.IsVisibleInTree()) continue;
                    if (!ReferenceEquals(actor, other)) Avoid(other.Hitbox);
                    Children(other.IntentContainer, false);
                    var manager = other.OrbManager;
                    if (CueReady(manager)) Children(manager.GetNodeOrNull<Node>("%Orbs") ?? manager, true);
                }
                // Nonstandard skins get the fully exterior placement.
                bool ownRig = actor.Visuals.HasNode("Visuals/Puppet");
                var hitbox = CueReady(actor.Hitbox) ? Frame(actor.Hitbox) : actorBox;
                bool facesLeft = CueReady(actor.Body) && (local * actor.Body.GetGlobalTransformWithCanvas()).X.X < 0;
                if (!_anchor.Place(_ribbon, actorBox, facesLeft, ownRig, hitbox)) { Hide(); return; }
                _canHover = !ui.Hand.InCardPlay && !global.TargetManager.IsInSelection;
                if (!_canHover) { _dwell = 0; _ribbon.Hover(false); }
                root.Show();
            }
            catch (Exception)
            {
                if (GodotObject.IsInstanceValid(_ribbon.Root)) Hide();
            }
        }
    }
}
