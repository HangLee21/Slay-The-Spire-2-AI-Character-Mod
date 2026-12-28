#if LIUBAI_RENDER
using Godot;
using System.Text.Json;
using System.Reflection;
using System.Runtime.Loader;
using Liubai;
using MegaCrit.Sts2.Core.Assets;
using MegaCrit.Sts2.Core.Nodes.Cards;
using GameCards=MegaCrit.Sts2.Core.Models.Cards;

[assembly: System.Runtime.CompilerServices.InternalsVisibleTo("LiubaiPortraitMod")]
public sealed partial class Probe : Node
{
    // Only our PCK is mounted. The mock base-game fields receive empty engine
    // textures, never content from a game installation or another mod.
    private readonly SubViewport field = new() {
        Size=new Vector2I(1560,2030), RenderTargetUpdateMode=SubViewport.UpdateMode.Always
    };
    private readonly SystemFont reader = new() { FontNames=["Microsoft YaHei UI","Microsoft YaHei","Noto Sans CJK SC","PingFang SC"] };
    private readonly SystemFont heading = new() { FontNames=["FZKai-Z03","STKaiti","KaiTi","SimSun","Noto Serif CJK SC"] };
    private readonly List<NCard> views=[];
    private readonly HashSet<ulong> originals=[], pictures=[];
    private readonly List<Texture2D> standins=[];
    private int count;

    private void Expect(bool ok,string reason)
    {
        ++count;
        if (!ok) throw new InvalidOperationException(reason);
    }

    private void LabelAt(string text,float x,float y,int size,string colour,bool title=false)
    {
        var label=new Label { Position=new(x,y),Text=text };
        label.AddThemeFontOverride("font", title?heading:reader);
        label.AddThemeFontSizeOverride("font_size",size);
        label.AddThemeColorOverride("font_color",new Color(colour));
        field.AddChild(label);
    }

    private void Slab(float x,float y,float w,float h,string colour) =>
        field.AddChild(new ColorRect { Position=new(x,y),Size=new(w,h),Color=new Color(colour) });

    private Texture2D StandIn(string path)
    {
        var marker=new GradientTexture2D { Width=25,Height=19,Gradient=new Gradient() };
        // Assign a known path in this temporary, empty resource cache only.
        Expect(!ResourceLoader.HasCached(path),"Unexpected foreign resource");
        marker.TakeOverPath(path);
        Expect(ResourceLoader.GetCachedRef(path)?.GetInstanceId()==marker.GetInstanceId(),"stand-in not cached");
        standins.Add(marker);
        return marker;
    }

    private void CheckCard(CardModel model,string pool,string baseId,string name,int stage)
    {
        int index=views.Count;
        string key=pool+"/"+baseId.ToLowerInvariant()+(stage==0?"":stage.ToString());
        string art=Art.Path("ailments/"+model.GetType().Name+(stage==0?"":stage.ToString()));
        if (model is GameCards.Wither wither) wither.PortraitPath="res://images/atlases/card_atlas.sprites/"+key+".tres";
        bool curse=pool=="curse";
        int col=curse?(index-20)%6:index%5;
        int row=curse?(index-20)/6:index/5;
        int w=curse?225:275, h=w*19/25;
        int x=curse?55+col*245:55+col*290;
        int y=curse?1335+row*230:174+row*258+(index>=15?50:0);
        string caption=stage==0?name:name+"  ·  "+"一二三"[stage-1];
        LabelAt(caption,x,y+h+6,21,"f5ecdf");
        var card=new NCard { Model=model, Position=new(x,y), Size=new(w,h) };
        field.AddChild(card);
        views.Add(card);
        Expect(card.GetNodeOrNull<TextureRect>("%Portrait")==card.Face,"owner lookup "+key);

        var full=StandIn("res://images/packed/card_portraits/"+key+".png");
        Texture2D original;
        if (model is GameCards.Sadness)
        {
            // The current game contains neither the main sadness sprite nor its full PNG.
            // A mod supplying that missing PNG must retain it. Only the beta fallback is original.
            var external=full;
            original=full=StandIn("res://images/packed/card_portraits/status/beta/sadness.png");
            card.ShowCard(original);
            card.SetPortraitTexture(external);
            Expect(card.Face.Texture==external,"Sadness should defer to a new large portrait");
        }
        else
        {
            var entry=new AtlasTexture { Atlas=full,Region=new Rect2(0,0,25,19) };
            AtlasManager.Sprites.Add(key,entry);
            if (index%2==0) entry.TakeOverPath("res://images/atlases/card_atlas.sprites/"+key+".tres");
            original=entry;
        }
        ulong before=original.GetInstanceId();
        Expect(originals.Add(before),"duplicate mock binding");
        var stranger=new AtlasTexture { Atlas=full, Region=new Rect2(0,0,25,19) };
        card.ShowCard(stranger);
        Expect(card.Face.Texture==stranger,"another skin lost its texture");
        card.SetPortraitTexture(full);
        Expect(card.Face.Texture==full,"inspect must defer to external display");
        object own=model.Owner!.Character;
        model.Owner.Character=new object();
        card.ShowCard(original);
        Expect(card.Face.Texture==original,"other character affected");
        model.Owner.Character=own;
        model.Owner.NetId=2;
        card.ShowCard(original);
        Expect(card.Face.Texture==original,"teammate affected");
        model.Owner.NetId=1;
        card.ShowCard(original);
        Texture2D current=card.Face.Texture;
        Expect(current!=null && current.GetInstanceId()!=before,"missing small "+key);
        void CheckArt(Texture2D picture,string path,int width)
        {
            Texture2D painted=picture is AtlasTexture a?a.Atlas:picture;
            Expect(painted is CompressedTexture2D && painted.ResourcePath==path,"wrong painting "+path);
            Expect(pictures.Add(painted.GetInstanceId()),"duplicate loaded texture "+path);
            Expect(painted.GetWidth()==width && painted.GetHeight()>=width*.70,"import size "+path);
            if (picture is AtlasTexture region)
            {
                var rect=region.Region;
                Expect(region.FilterClip && rect.GetCenter().DistanceTo(painted.GetSize()/2)<.02f,"centering "+path);
                Expect(Math.Abs(rect.Size.X/rect.Size.Y-25f/19)<.0002f,"aspect "+path);
                Expect(rect.Size.X/painted.GetWidth()>.934f && rect.Size.Y/painted.GetHeight()>.99f,"extra crop "+path);
            }
            else Expect(19L*painted.GetWidth()==25L*painted.GetHeight(),"unfitted raw image "+path);
        }
        CheckArt(current!,art.Replace("/ailments/","/ailments-small/"),325);
        Expect(!ResourceLoader.HasCached(art),"large resource loaded in hand "+key);
        card.SetPortraitTexture(full);
        Expect(card.Face.Texture!=current && card.Face.Texture!=full,"lost large view "+key);
        var large=card.Face.Texture;
        CheckArt(large,art,1000);
        card.SetPortraitTexture(full);
        Expect(card.Face.Texture==large,"inspection does not reuse image "+key);
        card.SetPortraitTexture(stranger);
        Expect(card.Face.Texture==stranger,"late external override "+key);
        card.ShowCard(original);
        Expect(card.Face.Texture==current && original.GetInstanceId()==before,"shared material changed "+key);
    }

    private void MountHooks()
    {
        // The editor streams its main .NET assembly. The actual game mod loader
        // uses LoadFromAssemblyPath, which also gives the opt-out file a home.
        var context=AssemblyLoadContext.GetLoadContext(typeof(Probe).Assembly)!;
        var path=System.Environment.GetEnvironmentVariable("LIUBAI_PROBE_HOOK")!;
        var mod=context.LoadFromAssemblyPath(path);
        Expect(System.IO.Path.GetFullPath(mod.Location)==System.IO.Path.GetFullPath(path),"assembly location");
        MethodInfo Find(string kind,string method) => mod.GetType("Liubai.AilmentPortrait"+kind,true)!
            .GetMethod(method,BindingFlags.Static|BindingFlags.NonPublic)!;
        var ready=Find("Refresh","Prepare").CreateDelegate<Func<bool>>();
        var inspect=Find("Inspect","Prepare").CreateDelegate<Func<bool>>();
        Expect(ready() && inspect(),"hook methods unavailable");
        var file=System.IO.Path.Combine(System.IO.Path.GetDirectoryName(path)!,"disable-ailment-portraits.txt");
        using (var tmp=new FileStream(file,FileMode.CreateNew,System.IO.FileAccess.Write,FileShare.Read,1,FileOptions.DeleteOnClose))
            Expect(!ready() && !inspect(),"DLL-side opt-out");
        Expect(ready() && inspect(),"hook pair not restored after opt-out");
        NCard.AfterRefresh=Find("Refresh","Postfix").CreateDelegate<Action<NCard>>();
        NCard.OnInspect=Find("Inspect","Prefix").CreateDelegate<NCard.InspectHook>();
    }

    public override async void _Ready()
    {
        try
        {
            string pack=System.Environment.GetEnvironmentVariable("LIUBAI_PROBE_PACK")!;
            Expect(ProjectSettings.LoadResourcePack(pack,false),"cannot load PCK");
            AddChild(field);
            MountHooks();
            Slab(0,0,1560,2030,"211b2e");
            Slab(0,1256,1560,774,"2d1e2b");
            LabelAt("留白   /   状态与诅咒",55,24,48,"f7e6cd",true);
            LabelAt("银痕初醒     ·     36 种牌     /     38 幅画",1128,43,22,"dec7af");
            Slab(55,99,1450,1,"867285");
            LabelAt("战斗状态",55,117,32,"e1d3fe",true);
            LabelAt("13 种   ·   凋萎随强化换画",223,125,19,"c3b6d2");
            LabelAt("战斗选项",55,941,32,"d3e7df",true);
            LabelAt("5 种   ·   知识恶魔",223,949,19,"c1d7d2");
            LabelAt("诅咒",55,1276,32,"ffdbbd",true);
            LabelAt("18 种",157,1284,19,"e6bfb4");
            using var catalogue=JsonDocument.Parse(Godot.FileAccess.GetFileAsString("res://cards.json"));
            foreach (var row in catalogue.RootElement.EnumerateArray())
            {
                string Get(string field)=>row.GetProperty(field).GetString()!;
                var type=typeof(GameCards.Wither).Assembly.GetType("MegaCrit.Sts2.Core.Models.Cards."+Get("class"),true)!;
                int last=type==typeof(GameCards.Wither)?3:0;
                for (int i=last==3?1:0; i<=last; ++i)
                    CheckCard((CardModel)Activator.CreateInstance(type)!,Get("pool"),Get("id"),Get("name"),i);
            }
            Expect(views.Count==38 && pictures.Count==76,"missing or repeated frames");
            for (int i=0;i<3;++i) await ToSignal(RenderingServer.Singleton,RenderingServer.SignalName.FramePostDraw);
            using var shot=field.GetTexture().GetImage();
            foreach (var view in views)
            {
                Vector2I start=(Vector2I)view.Position;
                Vector2I size=(Vector2I)view.Size;
                Expect(view.Face.Size.DistanceTo(view.Size)<.01,"texture not sized to frame");
                var light=new List<float>();
                for(int i=1;i<=8;++i)
                    for(int j=1;j<=8;++j)
                    {
                        var pixel=shot.GetPixel(start.X+i*size.X/9,start.Y+j*size.Y/9);
                        light.Add(.2126f*pixel.R+.7152f*pixel.G+.0722f*pixel.B);
                    }
                Expect(light.Max()-light.Min()>.055f,"blank frame "+view.Model!.Id);
            }
            Expect(shot.SavePng("res://portraits.png")==Error.Ok,"save preview");
            GD.Print($"PORTRAIT_OK {count} checks / {pictures.Count} PCK textures (38 small + 38 large), SubViewport, local & external skins");
            AtlasManager.Sprites.Clear();
            GetTree().Quit(0);
        }
        catch(Exception ex)
        {
            GD.PushError(ex.ToString());
            GetTree().Quit(1);
        }
    }
}
#endif
