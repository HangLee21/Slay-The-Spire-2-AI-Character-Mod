using System.Reflection;
using Godot;
using HarmonyLib;
using Liubai;
using MegaCrit.Sts2.Core.Assets;
using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.Entities.UI;
using MegaCrit.Sts2.Core.Helpers;
using MegaCrit.Sts2.Core.Nodes;
using MegaCrit.Sts2.Core.Nodes.Cards;
using MegaCrit.Sts2.Core.Runs;
using Cards = MegaCrit.Sts2.Core.Models.Cards;

internal static class Program
{
    private const string Atlas="res://images/atlases/card_atlas.sprites/";
    private const string Large="res://images/packed/card_portraits/";
    private const string ArtRoot="res://Liubai/art/ailments/";
    private static int _assertions;
    private static void Check(bool ok,string message)
    {
        if (!ok) throw new InvalidOperationException(message);
        ++_assertions;
    }
    private static void HookAndSwitch()
    {
        var small=typeof(AilmentPortraitRefresh).GetCustomAttribute<HarmonyPatch>()!;
        var big=typeof(AilmentPortraitInspect).GetCustomAttribute<HarmonyPatch>()!;
        Check(small.Type==typeof(NCard) && small.Name=="UpdatePortrait" && small.Arguments.Length==0,"小图补丁目标");
        Check(big.Type==typeof(NCard) && big.Name=="SetPortraitTexture" && big.Arguments.SequenceEqual([typeof(Texture2D)]),"检视补丁目标");
        foreach(var type in new[]{typeof(AilmentPortraitRefresh),typeof(AilmentPortraitInspect)})
            Check(type.GetMethods(BindingFlags.NonPublic|BindingFlags.Static).Count(m=>m.IsDefined(typeof(HarmonyPrepare)))==1,"检查开关");
        const string key="LIUBAI_DISABLE_AILMENT_PORTRAITS";
        string? previous=Environment.GetEnvironmentVariable(key);
        try
        {
            Environment.SetEnvironmentVariable(key,"1");
            Check(!AilmentPortraitRefresh.Prepare() && !AilmentPortraitInspect.Prepare(),"进程内开关");
            Environment.SetEnvironmentVariable(key,null);
            string path=Path.Combine(AppContext.BaseDirectory,"disable-ailment-portraits.txt");
            if (!File.Exists(path))
            {
                Check(AilmentPortraitRefresh.Prepare() && AilmentPortraitInspect.Prepare(),"按默认设置注册两处补丁");
                // 仅在测试程序集旁创建独占、句柄关闭即删除的空文件，绝不覆盖已有文件。
                using (new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.Read,1,FileOptions.DeleteOnClose))
                    Check(!AilmentPortraitRefresh.Prepare() && !AilmentPortraitInspect.Prepare(),"文件令两处入口同时停用");
                Check(AilmentPortraitRefresh.Prepare() && AilmentPortraitInspect.Prepare(),"移除开关可恢复");
            }
            else Check(!AilmentPortraitRefresh.Prepare() && !AilmentPortraitInspect.Prepare(),"保护现存开关");
        }
        finally { Environment.SetEnvironmentVariable(key,previous); }
    }

    private static Texture2D Original(string sprite,bool full=false)
    {
        if (sprite=="status/sadness") return Asset(Large+"status/beta/sadness.png");
        if (full) return Asset(Large+sprite+".png");
        return AtlasManager.Sprites[sprite]=new AtlasTexture {ResourcePath=Atlas+sprite+".tres"};
    }
    private static Texture2D Asset(string path,int w=100,int h=76) =>
        ResourceLoader.Cache[path]=new Texture2D(path,w,h);
    private static NCard Show(CardModel model,Texture2D source) => new() {Model=model,Face=new(){Texture=source}};
    private static void Small(NCard view)=>AilmentPortraitRefresh.Postfix(view);
    private static Texture2D Inspect(NCard view,Texture2D source)
    {
        AilmentPortraitInspect.Prefix(view,ref source);
        return source;
    }
    // 另一模组同名、同 ID 的牌也不能进入名单。
    private sealed class Burn : CardModel;
    private static void Failures()
    {
        const string name="status/burn",file=ArtRoot+"Burn.png";
        var small=Original(name);
        var big=Original(name,true);
        void Skip(string why,Action<NCard>? setup=null)
        {
            var view=Show(new Cards.Burn(),small);
            setup?.Invoke(view);
            Small(view);
            Check(view.Writes==0 && Inspect(view,big)==big,why);
        }
        Skip("未导入素材");
        Asset(file,0,76);
        Skip("无尺寸素材");
        Asset(file).Valid=false;
        Skip("资源已释放");
        Asset(file);
        ResourceLoader.Broken=true;
        Skip("资源加载异常");
        ResourceLoader.Broken=false;
        int loads=ResourceLoader.Loads;
        Skip("模型缺失",v=>v.Model=null);
        Skip("卡牌图鉴",v=>v.Model!.IsMutable=false);
        Skip("未持有",v=>v.Model!.Owner=null);
        Skip("非本地",v=>v.Model!.Owner!.NetId=42);
        Skip("非留白",v=>v.Model!.Owner!.Character=new object());
        Skip("同 ID 非本局对象",v=>v.Model!.RunState!.Players=[new Player()]);
        Skip("未开局",v=>v.Model!.RunState=null);
        Skip("已结束",v=>v.Model!.RunState!.IsGameOver=true);
        Skip("未见",v=>v.Visibility=ModelVisibility.NotSeen);
        Skip("已锁",v=>v.Visibility=ModelVisibility.Locked);
        Skip("伪装同名",v=>v.Model=new Burn());
        Skip("ID 不同",v=>v.Model!.Id=new("CARD","DAZED"));
        Skip("模型大类不符",v=>v.Model!.Id=new("POWER","BURN"));
        Skip("类型不符",v=>v.Model!.Type=CardType.Attack);
        Skip("节点无效",v=>v.Valid=false);
        Skip("节点已移出",v=>v.Leaving=true);
        Skip("贴图节点不存在",v=>v.Face=null);
        Skip("贴图节点待销毁",v=>v.Face!.Leaving=true);
        Skip("贴图不存在",v=>v.Face!.Texture=null);
        Skip("外部皮肤",v=>v.Face!.Texture=new Texture2D("res://skin/Burn.png"));
        Skip("空路径纹理",v=>v.Face!.Texture=new AtlasTexture());
        Skip("空路径非图集",v=>v.Face!.Texture=new Texture2D());
        Skip("同路径不同对象",v=>v.Face!.Texture=new AtlasTexture{ResourcePath=small.ResourcePath});
        Skip("其他状态图",v=>v.Face!.Texture=Original("status/dazed"));
        Skip("同路径非图集",v=>v.Face!.Texture=new Texture2D(small.ResourcePath));
        RunManager.Instance.IsInProgress=false; Skip("未进入本局"); RunManager.Instance.IsInProgress=true;
        RunManager.Instance.IsCleaningUp=true; Skip("正在清理"); RunManager.Instance.IsCleaningUp=false;
        NGame.Main=false; Skip("非主线程"); NGame.Main=true;
        NonInteractiveMode.IsActive=true; Skip("自动测试"); NonInteractiveMode.IsActive=false;
        DisplayServer.Name="headless"; Skip("无头"); DisplayServer.Name="test";
        Check(ResourceLoader.Loads==loads,"未命中时不应加载自制纹理");
        var card=Show(new Cards.Burn(),small);
        foreach (var other in new[]{new Texture2D("res://skin/big.png"),new Texture2D(),new Texture2D(big.ResourcePath),Original("status/wound",true)})
            Check(Inspect(card,other)==other,"外来大图或空路径不碰");
        card.FailWrite=true;
        Small(card);
        Check(card.Face!.Texture==small && card.Writes==2,"设置中断后恢复原图");
        Small(card);
        Check(card.Face.Texture==ResourceLoader.Cache[file] && card.Writes==3,"异常后无递归状态残留");
        ResourceLoader.Cache[file].Valid=false;
    }

    private static void ReusedView()
    {
        var wither=new Cards.Wither();
        var view=new NCard {Model=wither};
        foreach(int i in new[]{1,2,3,3,1,3,2,1})
        {
            string sprite="status/wither"+i;
            var raw=ResourceLoader.Cache[ArtRoot+"Wither"+i+".png"];
            var stock=Original(sprite);
            wither.PortraitPath=stock.ResourcePath;
            // 小图由原生图集缓存直接返回，没有设置路径。模拟窗口重复使用同一个视图和模型。
            stock.ResourcePath="";
            view.Face!.Texture=stock;
            Small(view);
            Check(view.Face.Texture==raw,"无路径的原生凋萎图集 "+i);
            view.SetPortraitTexture(Original(sprite,true));
            Check(view.Face.Texture==raw,"复用视图和模型切换到 "+i);
        }
        var third=Original("status/wither3",true);
        Check(Inspect(view,third)==third,"其他档位的大图不能用旧模型提前接管");
        wither.PortraitPath=Atlas+"status/wither3.tres";
        view.SetPortraitTexture(third);
        Check(view.Face!.Texture==ResourceLoader.Cache[ArtRoot+"Wither3.png"],"检视切换先于小图刷新");
        view.Face.Texture=new Texture2D("res://other/withers.png");
        Check(Inspect(view,third)==third,"原版大图不能覆盖外部皮肤");
        var other=Original("status/wither2");
        other.ResourcePath="res://another/atlas.tres";
        view.Face.Texture=other;
        Small(view);
        Check(view.Face.Texture==other,"原缓存上的外部路径也让出");
        var cold=Original("status/wound");
        view.Model=new Cards.Wound();
        view.Face.Texture=cold;
        AtlasManager.Sprites.Remove("status/wound");
        Small(view);
        Check(view.Face.Texture==cold,"冷缓存时保持原状");
        var large=Original("status/wound",true);
        ResourceLoader.Cache.Remove(large.ResourcePath);
        view.Face.Texture=Original("status/wound");
        Check(Inspect(view,large)==large,"检视纹理未缓存时保持原状");
    }

    private static void Catalog()
    {
        var types=typeof(CardModel).Assembly.GetTypes().Where(t=>t.Namespace==typeof(Cards.Burn).Namespace && !t.IsAbstract).ToArray();
        Check(types.Length==36,"预期 36 张原生模型");
        int pages=0;
        foreach (var t in types)
        {
            var model=(CardModel)Activator.CreateInstance(t)!;
            string pool=model is Choice?"token":model is Status?"status":"curse";
            var view=new NCard {Model=model};
            foreach(string suffix in model is Cards.Wither ? new[]{"1","2","3"} : new[]{""})
            {
                string key=pool+"/"+model.Id.Entry.ToLowerInvariant()+suffix;
                string path=ArtRoot+t.Name+suffix+".png";
                var raw=Asset(path);
                var small=Original(key);
                var big=model is Cards.Sadness ? small : Original(key,true);
                view.Face!.Texture=small;
                int loads=ResourceLoader.Loads;
                Small(view);
                Check(view.Face.Texture==raw,key+" 小图");
                view.SetPortraitTexture(big);
                Check(view.Face.Texture==raw,key+" 检视大图");
                Check(Inspect(Show(model,small),big)==raw,key+" 直接检视");
                view.Face.Texture=small;
                Small(view);
                Check(view.Face.Texture==raw && ResourceLoader.Loads==loads+1,key+" 重复刷新复用");
                var foreign=new Texture2D("res://skin/takeover.png");
                view.SetPortraitTexture(foreign);
                Check(view.Face.Texture==foreign && Inspect(view,big)==big,key+" 其它皮肤接管");
                ++pages;
            }
        }
        Check(pages==38,"三档凋萎共 38 幅");
        var sad=Original("status/sadness");
        sad.ResourcePath=Atlas+"status/sadness.tres";
        ResourceLoader.Cache[sad.ResourcePath]=sad;
        var fallback=Show(new Cards.Sadness(),sad);
        Small(fallback);
        Check(fallback.Face!.Texture==ResourceLoader.Cache[ArtRoot+"Sadness.png"],"回落纹理保留请求路径");
        var wrong=Show(new Cards.Wither(),Original("status/wither2"));
        var first=Original("status/wither1",true);
        Check(Inspect(wrong,first)==first,"禁止用旧档覆盖当前档");
        var skin=new Texture2D("res://other.png");
        wrong.Face!.Texture=skin;
        wrong.Model=null;
        Small(wrong);
        Check(wrong.Face.Texture==skin,"节点复用不残留");
    }
    private static void Region()
    {
        const string path=ArtRoot+"Infection.png";
        var stock=Original("status/infection");
        var view=Show(new Cards.Infection(),stock);
        foreach (var (width,height,x,y) in new[]{(150,76,25,0),(100,100,0,12)})
        {
            ResourceLoader.Cache[path].Valid=false;
            if (view.Face!.Texture!=stock) view.Face.Texture!.Valid=false;
            var raw=Asset(path,width,height);
            view.Face.Texture=stock;
            Small(view);
            Check(view.Face.Texture is AtlasTexture {FilterClip:true} area && area.Atlas==raw &&
                area.Region==new Rect2(x,y,100,76),"显示区域居中适配");
            Check(Inspect(view,Original("status/infection",true))==view.Face.Texture,"检视复用同一区域");
            Check(raw.GetWidth()==width && raw.GetHeight()==height,"保留原资源");
        }
    }
    private static void HandAndInspect()
    {
        // Catalog and Region above used only full artwork and cover a missing thumbnail.
        // Now provide both sizes and check that large native resources only load on demand.
        foreach(var t in typeof(CardModel).Assembly.GetTypes().Where(t=>t.Namespace==typeof(Cards.Burn).Namespace && !t.IsAbstract))
        {
            var model=(CardModel)Activator.CreateInstance(t)!;
            string pool=model is Choice?"token":model is Status?"status":"curse";
            foreach(string suffix in model is Cards.Wither?new[]{"1","2","3"}:new[]{""})
            {
                string sprite=pool+"/"+model.Id.Entry.ToLowerInvariant()+suffix;
                string file=t.Name+suffix+".png";
                string hand="res://Liubai/art/ailments-small/"+file;
                string large=ArtRoot+file;
                var preview=Asset(hand,325,247);
                var original=Original(sprite);
                var full=model is Cards.Sadness?original:Original(sprite,true);
                var view=Show(model,original);
                int start=ResourceLoader.Loads;
                Small(view);
                Check(view.Face!.Texture==preview && ResourceLoader.Loads==start+1,"只用手牌尺寸 "+file);
                view.SetPortraitTexture(full);
                var read=view.Face.Texture;
                Check(read==ResourceLoader.Cache[large] || read is AtlasTexture a && a.Atlas==ResourceLoader.Cache[large],
                    "检视使用大图 "+file);
                Check(Inspect(view,full)==read,"检视复用大图 "+file);
                view.Face.Texture=original;
                Small(view);
                Check(view.Face.Texture==preview,"检视后重回小图 "+file);
                var other=new Texture2D("res://skin/"+file);
                view.Face.Texture=other;
                Check(Inspect(view,full)==full,"外部接手后不动大图 "+file);
            }
        }
    }

    private static void Main()
    {
        HookAndSwitch();
        Failures();
        Catalog();
        ReusedView();
        Region();
        HandAndInspect();
        Console.WriteLine($"通过 {_assertions} 项。36 个模型，38 幅图，包含大小图、混装与异常回退。仅执行本地契约。");
    }
}
