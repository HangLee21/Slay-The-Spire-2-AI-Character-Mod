using Godot;
using MegaCrit.Sts2.Core.Entities.Cards;

namespace Liubai;

// The two end-of-turn records. Each layer remembers its own best plays.
internal readonly record struct DragonReading(int Hit, int Block, bool Automatic)
{
    internal bool Active => Hit > 0 || Block > 0 || Automatic;
}

// The resolved knot must survive subsequent cards and replays on this turn.
// At turn end Pending has already been overwritten with the *next* knot.
internal readonly record struct KnotReading(
    Seal Previous, Answer Resolved, Seal Next, bool Ended, bool Reversed,
    bool Twin, bool Sweep, bool Bookmark, int Opened, DragonReading Dragon = default, Seal Second=Seal.Empty, Seal NextSecond=Seal.Empty)
{
    internal bool Ready => Previous != Seal.Empty && !Ended && Resolved == Answer.None;

    internal static KnotReading Read(KnotReading before, Turn turn, Beat? played)
    {
        var old=turn.Pending;
        var resolution=Answer.None;
        if (turn.Ended) old=Seal.Empty;
        else if (old==Seal.Empty && turn.Last!=null)
        {
            if (played is { Answer: not Answer.None }) (old,resolution)=(played.Open,played.Answer);
            else if (before.Resolved!=Answer.None) (old,resolution)=(before.Previous,before.Resolved);
        }
        var next=turn.Ended ? turn.Pending : turn.NextSeal;
        // Read the actual Last Stroke. Automatic cards and repeated plays
        // neither replace it nor decide which knot it ties.
        var reversed = (turn.Last?.Type, next) is
            (CardType.Attack, Seal.Wing) or (CardType.Skill, Seal.Claw);
        var (hit, block) = turn.DragonForecast();
        var form = new DragonReading(hit,block,turn.Value<AuraR26>()>0 && turn.Last==null && next==Seal.Claw);
        return new(old, resolution, next, turn.Ended, reversed, turn.Knot is L02,
            !turn.BattleOnce.Contains("L03") && Ink.Relic<L03>(turn.Player) != null,
            !turn.BattleOnce.Contains("L04") && Ink.Relic<L04>(turn.Player) != null,
            turn.KnotsOpened, form,turn.Ended ? Seal.Empty : turn.Second,turn.Ended ? turn.Second : turn.NextSecond);
    }
}

// Only the silk charms occupy the field. Their hover card is a separate canvas
// item so the text is shaped once per change, never on an animation tick.
internal sealed partial class KnotRibbon
{
    internal Control Root { get; } = new()
    {
        Name = "LiubaiKnot", TextureFilter = CanvasItem.TextureFilterEnum.LinearWithMipmaps,
        MouseFilter = Control.MouseFilterEnum.Ignore,
        FocusMode = Control.FocusModeEnum.None, Visible = false, Size = new(116, 100)
    };
    internal Control Tip { get; } = new()
    {
        Name = "KnotDetail", MouseFilter = Control.MouseFilterEnum.Ignore,
        FocusMode = Control.FocusModeEnum.None, Visible = false
    };

    private static readonly Color Linen = new("FFF6E5"), Muted = new("CEDBE6"),
        Amber = new("FAD199"), Mint = new("ACE3D6"), Gold = new("F9DC94"), Lilac = new("E1C5FF");
    private readonly Texture2D _claw = Art.Texture("ui/claw"), _wing = Art.Texture("ui/wing");
    private readonly StyleBoxFlat _surface = new()
    {
        BgColor = new("201E2DFA"), BorderColor = new("968799"),
        BorderWidthBottom = 2, BorderWidthTop = 2, BorderWidthLeft = 2, BorderWidthRight = 2,
        CornerRadiusTopLeft = 11, CornerRadiusBottomLeft = 11,
        CornerRadiusTopRight = 11, CornerRadiusBottomRight = 11,
        ShadowColor = new("07091B99"), ShadowSize = 6, ShadowOffset = new(0, 3)
    };
    private readonly StyleBoxFlat _counter = new()
    {
        BgColor = new("3D3345"), CornerRadiusTopLeft = 10, CornerRadiusBottomLeft = 10,
        CornerRadiusTopRight = 10, CornerRadiusBottomRight = 10
    };

    private readonly List<(string Text, int Size, Color Tint, float X, float Y)> _words = new();
    private KnotReading _state;
    private Font? _font;
    private bool _zh, _showForm;
    private float _iconX, _bottomY, _countX;

    internal KnotRibbon()
    {
        Root.AddChild(Tip);
        Root.Draw += DrawCharms;
        Tip.Draw += DrawDetails;
    }

    private static Color Tone(Seal knot) => knot switch
    {
        Seal.Claw => Amber, Seal.Wing => Mint, _ => Muted
    };

    internal void Present(KnotReading state, bool zh, Font font)
    {
        var form = state.Dragon;
        bool showForm = form.Active;
        if (_state == state && _zh == zh && ReferenceEquals(font, _font) && _showForm == showForm) return;
        OnReadingChanged(_state, state, _font == null);
        (_state, _zh, _font, _showForm) = (state, zh, font, showForm);
        float step = Math.Max(27, Mathf.Ceil(font.GetHeight(18)) + 2);
        float y = Math.Max(24, Mathf.Ceil(font.GetHeight(20) * .5f) + 7);
        _words.Clear();
        string Name(Seal seal) => seal switch
        {
            Seal.Wing => zh ? "翼结" : "Wing Knot",
            Seal.Claw => zh ? "爪结" : "Claw Knot",
            _ => zh ? "无结" : "None"
        };
        string status = state.Resolved switch
        {
            Answer.Continue => zh ? "已续写" : "Continued",
            Answer.Change => zh ? "已转意" : "Pivoted",
            _ when state.Previous == Seal.Empty => "",
            _ when state.Ended => zh ? "已消散" : "Expired",
            _ => zh ? "待解" : "Ready"
        };
        if (state.Second!=Seal.Empty) status="→ "+Name(state.Second);
        string previous = zh ? "当前" : "Current";
        string next = state.Ended ? (zh ? "下回合" : "Next turn") : (zh ? "现在收笔" : "End now");
        string count = zh ? $"本场解结 {state.Opened}" : $"{state.Opened} untied";
        string flip = state.Reversed ? (zh ? "反写" : "Reversed") :
            form.Automatic ? (zh ? "自动留结" : "Automatic") : "";
        if (state.NextSecond!=Seal.Empty) flip="→ "+Name(state.NextSecond);
        bool claw = state.Previous == Seal.Claw;
        string same = claw ? (zh ? "攻击续写" : "Attack · Continue") : (zh ? "技能续写" : "Skill · Continue");
        string other = claw ? (zh ? "技能转意" : "Skill · Pivot") : (zh ? "攻击转意" : "Attack · Pivot");
        string benefit = !claw ? (zh ? "+4 格挡" : "+4 Block") :
            state.Sweep ? (zh ? "全体 4 伤害" : "4 to all") : (zh ? "追加 4 伤害" : "4 extra damage");
        string pivot = zh ? "抽 1 张" : "Draw 1";
        string scale = state.Twin ? (zh ? "+1 落鳞" : "+1 Shed Scale") : "";
        int n = (state.Twin ? 1 : 0) + (state.Bookmark ? 1 : 0);
        string energy = n == 0 ? "" : zh ? $"+{n} 能量" : $"+{n} Energy";

        float Measure(string text, int size) => Mathf.Ceil(font.GetStringSize(text, fontSize: size).X);
        void Word(string text, int size, Color tint, float x, float y)
        {
            if (text.Length != 0) _words.Add((text, size, tint, x, y));
        }
        // Measure the locale font. The open tooltip doesn't move when only
        // the colour of the next knot changes.
        float lead = Math.Max(Measure(previous, 17), Measure(zh ? "现在收笔" : "Next turn", 17));
        _iconX = lead + 19;
        float titleX = _iconX + 34;
        float suffixX = titleX + Math.Max(Measure(Name(Seal.Claw), 20), Measure(Name(Seal.Wing), 20)) + 10;
        float countW = Math.Max(Measure(count, 16), Measure(zh ? "本场解结 88" : "88 untied", 16));
        float width = suffixX + Math.Max(Measure(status,17),Measure(zh ? "→ 翼结" : "→ Wing Knot",17)) + 48 + countW;
        float effectX = 30 + Measure(zh ? "攻击续写" : "Attack · Continue", 17);
        width = Math.Max(width, effectX + Measure(zh ? "追加 4 伤害" : "4 extra damage", 18)
            + Measure(zh ? "+1 落鳞" : "+1 Shed Scale", 16) + 38);
        _countX = width - countW - 21;

        Word(previous, 17, Muted, 14, y);
        Word(Name(state.Previous), 20, state.Ready ? Tone(state.Previous) : Muted, titleX, y);
        Word(status, 17, state.Ready ? Linen : Muted, suffixX, y);
        Word(count, 16, Gold, _countX + (countW - Measure(count, 16)) * .5f, y);
        if (state.Ready)
        {
            y += step + 1;
            Word(same, 17, Tone(state.Previous), 14, y);
            Word(benefit, 18, Linen, effectX, y);
            Word(scale, 16, Gold, width - 14 - Measure(scale, 16), y);
            y += step;
            Word(other, 17, Tone(claw ? Seal.Wing : Seal.Claw), 14, y);
            Word(pivot, 18, Linen, effectX, y);
            Word(energy, 16, Gold, width - 14 - Measure(energy, 16), y);
        }
        if (showForm)
        {
            y += step;
            
            string label = zh ? "白龙 · 回合末" : "Form · End";
            string a = zh ? $"群伤 {form.Hit}" : $"{form.Hit} to all";
            string b = zh ? $"格挡 {form.Block}" : $"{form.Block} Block";
            int size = 16;
            float Free() => width - 28 - Measure(label, size) - Measure(a, size) - Measure(b, size);
            while (size > 14 && Free() < 18) --size;
            if (Free() < 18)
            {
                // Preserve the two amounts even for extreme stacks.
                label = zh ? "白龙" : "Form";
                if (Free() < 18)
                {
                    a = zh ? $"群伤 {form.Hit}" : $"{form.Hit} to all";
                    b = zh ? $"格挡 {form.Block}" : $"{form.Block} Block";
                }
            }
            Word(label, size, Lilac, 14, y);
            Word(a, size, Linen, 14 + Measure(label, size) + Free() * .5f, y);
            Word(b, size, Linen, width - 14 - Measure(b, size), y);
        }
        _bottomY = y + step + 10;
        Word(next, 17, Muted, 14, _bottomY);
        Word(Name(state.Next), 20, Tone(state.Next), titleX, _bottomY);
        Word(flip, 16, Gold, width - 14 - Measure(flip, 16), _bottomY);
        Root.AccessibilityName = zh ? "双结 · 大结先解，有第二枚时小结排在其后" : "Silk charms · untie the larger one first";
        Root.AccessibilityDescription = string.Join("\n",
            _words.GroupBy(w => w.Y).Select(row => string.Join(" ", row.Select(w => w.Text))));
        Tip.Size = new(width, _bottomY + 24);
        Tip.QueueRedraw();
        Root.QueueRedraw();
    }

    private void DrawDetails()
    {
        try
        {
            if (_font == null || _words.Count == 0) return;
            Tip.DrawStyleBox(_surface, new Rect2(Vector2.Zero, Tip.Size));
            Tip.DrawStyleBox(_counter, new Rect2(_countX - 8, _words[0].Y - 13, Tip.Size.X - _countX - 5, 26));
            Tip.DrawLine(new(14, _bottomY - 18), new(Tip.Size.X - 14, _bottomY - 18),
                new Color("CDBEDE6F"), 1);
            void Icon(Seal seal, float y, float opacity)
            {
                if (seal == Seal.Empty) return;
                var icon = seal == Seal.Claw ? _claw : _wing;
                if (GodotObject.IsInstanceValid(icon))
                    Tip.DrawTextureRect(icon, new Rect2(_iconX - 1, y - 17, 34, 34), false, new Color(1, 1, 1, opacity));
            }
            Icon(_state.Previous, _words[0].Y, _state.Ready ? 1f : .57f);
            Icon(_state.Next, _bottomY, 1);
            foreach (var (text, size, tint, x, y) in _words)
            {
                float baseline = y + (_font.GetAscent(size) - _font.GetDescent(size)) * .5f;
                Tip.DrawString(_font, new(x, Mathf.Round(baseline)), text, fontSize: size, modulate: tint);
            }
        }
        catch (Exception) { /* Never propagate a render failure to combat. */ }
    }
}
