using System.IO;
using System.Reflection;
using Godot;
using HarmonyLib;
using MegaCrit.Sts2.Core.Assets;
using MegaCrit.Sts2.Core.Context;
using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.Entities.UI;
using MegaCrit.Sts2.Core.Helpers;
using MegaCrit.Sts2.Core.Nodes;
using MegaCrit.Sts2.Core.Nodes.Cards;
using MegaCrit.Sts2.Core.Runs;
using Cards = MegaCrit.Sts2.Core.Models.Cards;

namespace Liubai;

// 只替换本地 NCard 的显示纹理。保留模型、图鉴、预载、边框和原生叠加效果。
internal static class AilmentPortraits
{
    internal const string DisableFile = "disable-ailment-portraits.txt";
    internal const string DisableVariable = "LIUBAI_DISABLE_AILMENT_PORTRAITS";
    private const string AtlasRoot = "res://images/atlases/card_atlas.sprites/";
    private const string FullRoot = "res://images/packed/card_portraits/";
    private const string SadnessFallback = FullRoot+"status/beta/sadness.png";
    [ThreadStatic] private static NCard? _assigning;

    // 同一开关控制两处入口。游戏更新后若任一方法消失，整项显示功能都让出。
    internal static bool CanPatch()
    {
        try
        {
            if (System.Environment.GetEnvironmentVariable(DisableVariable)=="1") return false;
            string? dir=Path.GetDirectoryName(typeof(AilmentPortraits).Assembly.Location);
            if (string.IsNullOrEmpty(dir) || File.Exists(Path.Combine(dir,DisableFile))) return false;
            const BindingFlags flags=BindingFlags.Instance|BindingFlags.DeclaredOnly;
            return typeof(NCard).GetMethod("UpdatePortrait",flags|BindingFlags.NonPublic,null,Type.EmptyTypes,null)?.ReturnType==typeof(void)
                && typeof(NCard).GetMethod(nameof(NCard.SetPortraitTexture),flags|BindingFlags.Public,null,[typeof(Texture2D)],null)?.ReturnType==typeof(void);
        }
        catch (Exception) { return false; }
    }

    private static bool Same(Texture2D? a,Texture2D? b) =>
        GodotObject.IsInstanceValid(a) && GodotObject.IsInstanceValid(b) && a.GetInstanceId()==b.GetInstanceId();

    private sealed class Page(string sprite,string name)
    {
        private readonly string _atlas=AtlasRoot+sprite+".tres";
        private readonly string _full=FullRoot+sprite+".png";
        private readonly Painting _small=new(Art.Path("ailments-small/"+name));
        private readonly Painting _large=new(Art.Path("ailments/"+name));

        // 只承认游戏缓存里的同一个资源。不能向可能已有皮肤补丁的模型再询问默认图。
        internal bool Original(Texture2D texture,bool full)
        {
            string path=texture.ResourcePath;
            // AtlasManager 直接创建的 AtlasTexture 可能还没有路径。此时必须逐个键比对原生实例。
            if (texture is AtlasTexture && (path==_atlas || string.IsNullOrEmpty(path)))
                return Same(texture,AtlasManager.GetSprite("card_atlas",sprite));
            // 悲伤没有正式图集条目，原生 AtlasResourceLoader 会退到 beta PNG。
            if (sprite=="status/sadness")
                return (path==_atlas || path==SadnessFallback) &&
                    (Same(texture,ResourceLoader.GetCachedRef(path) as Texture2D) ||
                     Same(texture,ResourceLoader.GetCachedRef(SadnessFallback) as Texture2D));
            return full && path==_full && Same(texture,ResourceLoader.GetCachedRef(path) as Texture2D);
        }

        internal bool IsStage(Cards.Wither card) => card.PortraitPath==_atlas;

        internal bool Showing(Texture2D texture) => _small.Showing(texture) || _large.Showing(texture);
        internal Texture2D? Small() => _small.Load() ?? _large.Load();
        internal Texture2D? Large() => _large.Load();
    }

    // Use compact textures at hand size. Only the inspection path loads the
    // large resource. Both paths use the same crop and weak cache policy.
    private sealed class Painting(string path)
    {
        private WeakReference<Texture2D>? _preview;

        internal bool Showing(Texture2D texture) =>
            _preview!=null && _preview.TryGetTarget(out var own) && Same(texture,own);

        internal Texture2D? Load()
        {
            if (_preview!=null && _preview.TryGetTarget(out var cached) && GodotObject.IsInstanceValid(cached))
                return cached;
            if (!ResourceLoader.Exists(path)) return null;
            var image=ResourceLoader.Load<Texture2D>(path);
            if (!GodotObject.IsInstanceValid(image)) return null;
            int w=image.GetWidth(), h=image.GetHeight();
            if (w<=0 || h<=0) return null;
            // 仅调整显示区域，不创建像素副本，也不改变源纹理。
            if (19L*w!=25L*h)
            {
                float unit=Math.Min(w/25f,h/19f);
                float width=unit*25, height=unit*19;
                image=new AtlasTexture {
                    Atlas=image, FilterClip=true, Region=new Rect2((w-width)/2,(h-height)/2,width,height)
                };
            }
            _preview=new(image);
            return image;
        }
    }

    private sealed record Entry(string Id,CardType Type,Page[] Pages);
    private static readonly Dictionary<Type,Entry> Entries=BuildEntries();
    private static Dictionary<Type,Entry> BuildEntries()
    {
        var map=new Dictionary<Type,Entry>();
        void Add<T>(string pool,string id,int count=1) where T:CardModel
        {
            string sprite=pool+"/"+id.ToLowerInvariant();
            var pages=new Page[count];
            for (int i=0;i<count;i++)
            {
                string suffix=count==1?"":(i+1).ToString(System.Globalization.CultureInfo.InvariantCulture);
                pages[i]=new Page(sprite+suffix,typeof(T).Name+suffix);
            }
            map.Add(typeof(T),new(id,pool=="curse"?CardType.Curse:CardType.Status,pages));
        }
        Add<Cards.Beckon>("status","BECKON");
        Add<Cards.Burn>("status","BURN");
        Add<Cards.Dazed>("status","DAZED");
        Add<Cards.Debris>("status","DEBRIS");
        Add<Cards.FranticEscape>("status","FRANTIC_ESCAPE");
        Add<Cards.Infection>("status","INFECTION");
        Add<Cards.Wither>("status","WITHER",3);
        Add<Cards.Sadness>("status","SADNESS");
        Add<Cards.Slimed>("status","SLIMED");
        Add<Cards.Soot>("status","SOOT");
        Add<Cards.Toxic>("status","TOXIC");
        Add<Cards.Void>("status","VOID");
        Add<Cards.Wound>("status","WOUND");
        Add<Cards.Amnesia>("token","AMNESIA");
        Add<Cards.Disintegration>("token","DISINTEGRATION");
        Add<Cards.MindRot>("token","MIND_ROT");
        Add<Cards.Sloth>("token","SLOTH");
        Add<Cards.WasteAway>("token","WASTE_AWAY");
        Add<Cards.AscendersBane>("curse","ASCENDERS_BANE");
        Add<Cards.BadLuck>("curse","BAD_LUCK");
        Add<Cards.Clumsy>("curse","CLUMSY");
        Add<Cards.CurseOfTheBell>("curse","CURSE_OF_THE_BELL");
        Add<Cards.Debt>("curse","DEBT");
        Add<Cards.Decay>("curse","DECAY");
        Add<Cards.Doubt>("curse","DOUBT");
        Add<Cards.Enthralled>("curse","ENTHRALLED");
        Add<Cards.Folly>("curse","FOLLY");
        Add<Cards.Greed>("curse","GREED");
        Add<Cards.Guilty>("curse","GUILTY");
        Add<Cards.Injury>("curse","INJURY");
        Add<Cards.Normality>("curse","NORMALITY");
        Add<Cards.PoorSleep>("curse","POOR_SLEEP");
        Add<Cards.Regret>("curse","REGRET");
        Add<Cards.Shame>("curse","SHAME");
        Add<Cards.SporeMind>("curse","SPORE_MIND");
        Add<Cards.Writhe>("curse","WRITHE");
        return map;
    }

    private static Entry? LocalCard(NCard view)
    {
        if (ReferenceEquals(_assigning,view) || NonInteractiveMode.IsActive || !NGame.IsMainThread() ||
            !GodotObject.IsInstanceValid(view) || view.IsQueuedForDeletion() ||
            view.Visibility!=ModelVisibility.Visible || view.Model is not { IsMutable:true } model ||
            !Entries.TryGetValue(model.GetType(),out var entry) ||
            model.Type!=entry.Type || model.Id.Category!="CARD" || model.Id.Entry!=entry.Id ||
            model.Owner is not { Character:LiuBai } player || !LocalContext.IsMe(player) ||
            RunManager.Instance is not { IsInProgress:true, IsCleaningUp:false } ||
            model.RunState is not { IsGameOver:false } run ||
            !ReferenceEquals(LocalContext.GetMe(run.Players),player) ||
            DisplayServer.GetName()=="headless") return null;
        return entry;
    }

    private static Texture2D? Displayed(NCard view)
    {
        var rect=view.GetNodeOrNull<TextureRect>("%Portrait");
        return GodotObject.IsInstanceValid(rect) && !rect.IsQueuedForDeletion() ? rect.Texture : null;
    }

    // Reload 和 UpdateVisuals 都经过 UpdatePortrait。用公开方法设置两张贴图并重算模糊边界。
    internal static void Refresh(NCard view)
    {
        try
        {
            if (LocalCard(view) is not { } entry) return;
            var shown=Displayed(view);
            if (!GodotObject.IsInstanceValid(shown)) return;
            foreach (var page in entry.Pages)
            {
                if (!page.Original(shown,false) || page.Small() is not { } art) continue;
                var previous=_assigning;
                _assigning=view;
                try { view.SetPortraitTexture(art); }
                catch (Exception) { view.SetPortraitTexture(shown); }
                finally { _assigning=previous; }
                return;
            }
        }
        catch (Exception) { /* 无效场景或缺图时沿用原界面。 */ }
    }

    // 检视在刷新后还会单独设置 BigPortrait。其他皮肤给的参数和已经接管的画面均不碰。
    internal static void Inspect(NCard view,ref Texture2D incoming)
    {
        try
        {
            if (LocalCard(view) is not { } entry || !GodotObject.IsInstanceValid(incoming)) return;
            var shown=Displayed(view);
            if (!GodotObject.IsInstanceValid(shown)) return;
            foreach (var page in entry.Pages)
            {
                if (!page.Original(incoming,true)) continue;
                if (!page.Showing(shown) && !page.Original(shown,true))
                {
                    // 检视窗口可能复用同一个 NCard。只准从我们自己的凋萎旧图切到当前模型对应的新档。
                    if (view.Model is not Cards.Wither wither || !entry.Pages.Any(p=>p.Showing(shown)) ||
                        !page.IsStage(wither)) return;
                }
                if (page.Large() is { } art) incoming=art;
                return;
            }
        }
        catch (Exception) { /* 让原始参数继续进入游戏的显示方法。 */ }
    }
}

[HarmonyPatch(typeof(NCard),"UpdatePortrait",new Type[] {})]
internal static class AilmentPortraitRefresh
{
    [HarmonyPrepare] internal static bool Prepare() => AilmentPortraits.CanPatch();
    [HarmonyPostfix,HarmonyPriority(Priority.Last)]
    internal static void Postfix(NCard __instance) => AilmentPortraits.Refresh(__instance);
}

[HarmonyPatch(typeof(NCard),nameof(NCard.SetPortraitTexture),new[] {typeof(Texture2D)})]
internal static class AilmentPortraitInspect
{
    [HarmonyPrepare] internal static bool Prepare() => AilmentPortraits.CanPatch();
    [HarmonyPrefix,HarmonyPriority(Priority.Last)]
    internal static void Prefix(NCard __instance,ref Texture2D __0) => AilmentPortraits.Inspect(__instance,ref __0);
}
