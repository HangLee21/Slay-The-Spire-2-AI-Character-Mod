#if LIUBAI_RENDER
using Godot;
using MegaCrit.Sts2.Core.Entities.UI;
namespace MegaCrit.Sts2.Core.Nodes.Cards;

// Minimal game-facing test double. Resources, ownership of scene nodes and
// %Portrait lookup use the actual Godot .NET implementation.
public sealed partial class NCard : Control
{
    public CardModel? Model;
    public ModelVisibility Visibility = ModelVisibility.Visible;
    public TextureRect Face = new() {
        Name="Portrait", ExpandMode=TextureRect.ExpandModeEnum.IgnoreSize,
        StretchMode=TextureRect.StretchModeEnum.Scale, MouseFilter=MouseFilterEnum.Ignore
    };

    public override void _Ready()
    {
        AddChild(Face);
        Face.Owner=this;
        Face.UniqueNameInOwner=true;
        Face.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
    }

    public delegate void InspectHook(NCard view,ref Texture2D incoming);
    public static Action<NCard> AfterRefresh = null!;
    public static InspectHook OnInspect = null!;
    private void UpdatePortrait() => AfterRefresh(this);
    public void ShowCard(Texture2D original)
    {
        Face.Texture=original;
        UpdatePortrait();
    }

    public void SetPortraitTexture(Texture2D texture)
    {
        OnInspect(this,ref texture);
        Face.Texture=texture;
    }
}
#endif
