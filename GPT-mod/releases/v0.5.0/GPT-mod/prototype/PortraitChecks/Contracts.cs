global using MegaCrit.Sts2.Core.Models;
using System.Diagnostics.CodeAnalysis;
using System.Text.RegularExpressions;
using Godot;
using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.Entities.UI;

// 仅提供编译生产文件所需的接口。实际的白名单、替换判定、显示区域和异常处理都来自生产文件。
namespace HarmonyLib
{
    public sealed class HarmonyPatch(Type type,string name,Type[] args) : Attribute
    {
        public Type Type => type;
        public string Name => name;
        public Type[] Arguments => args;
    }
    public sealed class HarmonyPrepare : Attribute;
    public sealed class HarmonyPostfix : Attribute;
    public sealed class HarmonyPrefix : Attribute;
    public sealed class HarmonyPriority(int n) : Attribute { public int Value=>n; }
    public static class Priority { public const int Last=0; }
}

#if !LIUBAI_RENDER
namespace Godot
{
    public class GodotObject
    {
        private static ulong _next;
        private readonly ulong _id=++_next;
        public bool Valid=true;
        public static bool IsInstanceValid([NotNullWhen(true)] GodotObject? node)=>node?.Valid==true;
        public ulong GetInstanceId()=>_id;
    }
    public class Texture2D(string path="",int width=100,int height=76) : GodotObject
    {
        public string ResourcePath=path;
        public int GetWidth()=>width;
        public int GetHeight()=>height;
    }
    public readonly record struct Rect2(float X,float Y,float Width,float Height);
    public sealed class AtlasTexture : Texture2D
    {
        public Texture2D? Atlas;
        public Rect2 Region;
        public bool FilterClip;
    }
    public class Node : GodotObject
    {
        public bool Leaving;
        public bool IsQueuedForDeletion()=>Leaving;
    }
    public sealed class TextureRect : Node { public Texture2D? Texture; }
    public static class DisplayServer
    {
        public static string Name="test";
        public static string GetName()=>Name;
    }
    public static class ResourceLoader
    {
        internal static readonly Dictionary<string,Texture2D> Cache=new(StringComparer.Ordinal);
        public static int Loads;
        public static bool Broken;
        public static bool Exists(string path)=>Cache.ContainsKey(path);
        public static GodotObject? GetCachedRef(string path)=>Cache.GetValueOrDefault(path);
        public static T? Load<T>(string path) where T:Texture2D
        {
            ++Loads;
            if (Broken) throw new IOException("resource unavailable");
            return Cache.GetValueOrDefault(path) as T;
        }
    }
}

#endif

namespace Liubai
{
    public sealed class LiuBai;
    internal static class Art { public static string Path(string relative)=>"res://Liubai/art/"+relative+".png"; }
}

namespace MegaCrit.Sts2.Core.Entities.Cards { public enum CardType { Attack, Status, Curse } }
namespace MegaCrit.Sts2.Core.Entities.UI { public enum ModelVisibility { Visible, Locked, NotSeen } }
namespace MegaCrit.Sts2.Core.Helpers { public static class NonInteractiveMode { public static bool IsActive; } }
namespace MegaCrit.Sts2.Core.Nodes { public static class NGame { public static bool Main=true; public static bool IsMainThread()=>Main; } }
namespace MegaCrit.Sts2.Core.Runs
{
    public sealed class RunManager
    {
        public static RunManager Instance=new();
        public bool IsInProgress=true,IsCleaningUp;
    }
}
namespace MegaCrit.Sts2.Core.Models
{
    public sealed record ModelId(string Category,string Entry);
    public sealed class RunState { public bool IsGameOver; public Player[] Players=[]; }
    public sealed class Player { public int NetId=1; public object Character=new Liubai.LiuBai(); }
    public abstract class CardModel
    {
        public bool IsMutable=true;
        public Player? Owner=new();
        public RunState? RunState;
        public CardType Type;
        public ModelId Id;
        protected CardModel()
        {
            Type=this is Curse ? CardType.Curse : CardType.Status;
            Id=new("CARD",Regex.Replace(GetType().Name,"(?<!^)(?=[A-Z])","_").ToUpperInvariant());
            RunState=new() {Players=[Owner]};
        }
    }
    public abstract class Status : CardModel;
    public abstract class Choice : CardModel;
    public abstract class Curse : CardModel;
}
namespace MegaCrit.Sts2.Core.Context
{
    public static class LocalContext
    {
        public static bool IsMe(Player? player)=>player?.NetId==1;
        public static Player? GetMe(IEnumerable<Player> players)=>players.FirstOrDefault(IsMe);
    }
}
namespace MegaCrit.Sts2.Core.Assets
{
    public static class AtlasManager
    {
        public static readonly Dictionary<string,AtlasTexture> Sprites=new();
        public static AtlasTexture? GetSprite(string atlas,string sprite)=>atlas=="card_atlas"?Sprites.GetValueOrDefault(sprite):null;
    }
}
#if !LIUBAI_RENDER
namespace MegaCrit.Sts2.Core.Nodes.Cards
{
    public sealed class NCard : Node
    {
        public CardModel? Model;
        public ModelVisibility Visibility=ModelVisibility.Visible;
        public TextureRect? Face=new();
        public bool FailWrite;
        public int Writes;
        public T? GetNodeOrNull<T>(string key) where T:Node => key=="%Portrait"?Face as T:null;
        private void UpdatePortrait() { }
        public void SetPortraitTexture(Texture2D texture)
        {
            Liubai.AilmentPortraitInspect.Prefix(this,ref texture);
            ++Writes;
            Face!.Texture=texture;
            if (FailWrite) { FailWrite=false; throw new InvalidOperationException("display failed"); }
        }
    }
}

#endif

namespace MegaCrit.Sts2.Core.Models.Cards
{
    public sealed class Beckon : Status;
    public sealed class Burn : Status;
    public sealed class Dazed : Status;
    public sealed class Debris : Status;
    public sealed class FranticEscape : Status;
    public sealed class Infection : Status;
    public sealed class Wither : Status { public string PortraitPath=""; }
    public sealed class Sadness : Status;
    public sealed class Slimed : Status;
    public sealed class Soot : Status;
    public sealed class Toxic : Status;
    public sealed class Void : Status;
    public sealed class Wound : Status;
    public sealed class Amnesia : Choice;
    public sealed class Disintegration : Choice;
    public sealed class MindRot : Choice;
    public sealed class Sloth : Choice;
    public sealed class WasteAway : Choice;
    public sealed class AscendersBane : Curse;
    public sealed class BadLuck : Curse;
    public sealed class Clumsy : Curse;
    public sealed class CurseOfTheBell : Curse;
    public sealed class Debt : Curse;
    public sealed class Decay : Curse;
    public sealed class Doubt : Curse;
    public sealed class Enthralled : Curse;
    public sealed class Folly : Curse;
    public sealed class Greed : Curse;
    public sealed class Guilty : Curse;
    public sealed class Injury : Curse;
    public sealed class Normality : Curse;
    public sealed class PoorSleep : Curse;
    public sealed class Regret : Curse;
    public sealed class Shame : Curse;
    public sealed class SporeMind : Curse;
    public sealed class Writhe : Curse;
}
