using Godot;
using HarmonyLib;
using MegaCrit.Sts2.Core.Commands;
using MegaCrit.Sts2.Core.Context;
using MegaCrit.Sts2.Core.Entities.Players;
using MegaCrit.Sts2.Core.Entities.Relics;
using MegaCrit.Sts2.Core.Localization;
using MegaCrit.Sts2.Core.Nodes.Rooms;
using MegaCrit.Sts2.Core.Nodes.Screens.GameOverScreen;
using MegaCrit.Sts2.Core.Rooms;
using MegaCrit.Sts2.Core.Runs;
using MegaCrit.Sts2.Core.Saves.Runs;

namespace Liubai;

[Pool(typeof(InkRelicPool))]
public sealed class L10 : InkRelic
{
    public override RelicRarity Rarity => RelicRarity.Event;
    public override bool IsAllowedInShops => false;
    public override bool IsAllowedAtNeow(Player player) => false;
    public override bool IsUsedUp => TicketTurned;

    private bool _turned;
    private RestSiteRoom? _pendingRoom;

    [SavedProperty]
    public bool TicketTurned
    {
        get => _turned;
        set
        {
            _turned = value;
            Status = value ? RelicStatus.Disabled : RelicStatus.Normal;
        }
    }

    public override async Task AfterRoomEntered(AbstractRoom room)
    {
        if (room is not RestSiteRoom rest || TicketTurned || Owner.Creature.IsDead)
            return;

        // 先标记，避免回复钩子重入。满血也翻票，营火选项完全留给玩家。
        TicketTurned = true;
        Flash();
        if (Owner.Creature.CurrentHp < Owner.Creature.MaxHp)
            await CreatureCmd.Heal(Owner.Creature, 8, playAnim: false);

        // 此时 NRestSiteRoom 尚未创建，只交给这一处营火展示，不把 UI 状态写进存档。
        if (LocalContext.IsMe(Owner))
            _pendingRoom = rest;
    }

    internal bool TakeLetter(RestSiteRoom room)
    {
        if (!ReferenceEquals(_pendingRoom, room))
            return false;
        _pendingRoom = null;
        return true;
    }
}

[HarmonyPatch(typeof(NRestSiteRoom), nameof(NRestSiteRoom.Create))]
internal static class TicketAtRestSite
{
    private static void Postfix(RestSiteRoom room, IRunState runState, NRestSiteRoom? __result)
    {
        if (__result is null || LocalContext.GetMe(runState)?.GetRelic<L10>() is not { } ticket)
            return;
        if (ticket.TakeLetter(room))
            TicketLetter.Show(__result, ticket);
    }
}

[HarmonyPatch(typeof(NGameOverScreen), nameof(NGameOverScreen.Create))]
internal static class TicketAtVictory
{
    private static void Postfix(RunState runState, NGameOverScreen? __result)
    {
        if (__result is null || runState.CurrentRoom?.IsVictoryRoom != true ||
            RunManager.Instance.IsAbandoned || runState.Players.Count != 1 ||
            LocalContext.GetMe(runState)?.GetRelic<L10>() is not { TicketTurned: false } ticket)
            return;

        // 旅途已结束，只读信。胜利演出可能已将生命归零，不能在这里触发回复。
        ticket.TicketTurned = true;
        TicketLetter.Show(__result, ticket);
    }
}

internal static class TicketLetter
{
    public static void Show(Control host, L10 ticket)
    {
        string Text(string suffix) =>
            new LocString("relics", ticket.Id.Entry + "." + suffix).GetFormattedText();

        // 随房间销毁，只有收起按钮拦截点击，不挤占选项或夺走手柄焦点。
        const Control.MouseFilterEnum pass = Control.MouseFilterEnum.Ignore;
        var panel = new PanelContainer
        {
            Name = "LiubaiTicketLetter", MouseFilter = pass, ZIndex = 8,
            AnchorLeft = 1, AnchorRight = 1, OffsetLeft = -540, OffsetRight = -32,
            OffsetTop = 134, OffsetBottom = 292
        };
        panel.AddThemeStyleboxOverride("panel", new StyleBoxFlat
        {
            BgColor = new Color("291E3BEF"),
            CornerRadiusTopLeft = 16, CornerRadiusTopRight = 16,
            CornerRadiusBottomLeft = 16, CornerRadiusBottomRight = 16,
            ContentMarginLeft = 16, ContentMarginRight = 12, ContentMarginTop = 12, ContentMarginBottom = 12
        });

        var row = new HBoxContainer { MouseFilter = pass };
        row.AddThemeConstantOverride("separation", 14);
        row.AddChild(new TextureRect
        {
            Texture = Art.Texture("story/E04"), MouseFilter = pass,
            CustomMinimumSize = new Vector2(124, 94),
            ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize,
            StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered
        });

        var body = new Label
        {
            Text = Text("back"), MouseFilter = pass, SizeFlagsHorizontal = Control.SizeFlags.ExpandFill,
            AutowrapMode = TextServer.AutowrapMode.WordSmart, VerticalAlignment = VerticalAlignment.Center
        };
        body.AddThemeFontSizeOverride("font_size", 21);
        body.AddThemeColorOverride("font_color", new Color("FAF7FF"));
        row.AddChild(body);

        var close = new Button
        {
            Text = Text("close"), FocusMode = Control.FocusModeEnum.None,
            SizeFlagsVertical = Control.SizeFlags.ShrinkCenter
        };
        close.AddThemeFontSizeOverride("font_size", 18);
        close.Pressed += panel.QueueFree;
        row.AddChild(close);
        panel.AddChild(row);
        panel.Ready += () =>
        {
            var timer = panel.CreateTween();
            timer.TweenInterval(20);
            timer.TweenCallback(Callable.From(panel.QueueFree));
        };
        host.AddChild(panel);
    }
}
