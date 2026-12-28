using System;
using System.Linq;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.Loader;
using System.Text.Json;
using System.Collections.Generic;

static class Check
{
    const BindingFlags Any = BindingFlags.Public|BindingFlags.NonPublic|BindingFlags.Static|BindingFlags.Instance;
    static void Require(bool ok, string msg) { if(!ok)throw new Exception(msg); }
    static object Blank(Type t) => RuntimeHelpers.GetUninitializedObject(t);
    static void Put(object o, Type t,string key,object val) => t.GetField(key,Any)!.SetValue(o,val);

    public static int Main(string[] args)
    {
        string managed=Path.GetFullPath(args[0]), build=Path.GetFullPath(args[1]);
        AssemblyLoadContext.Default.Resolving += (_,a) => {
            string file=Path.Combine(managed,a.Name+".dll");
            return File.Exists(file) ? AssemblyLoadContext.Default.LoadFromAssemblyPath(file) : null;
        };
        var game=Assembly.LoadFrom(Path.Combine(managed,"sts2.dll"));
        var mod=Assembly.LoadFrom(Path.Combine(build,"mods","SilentBrush","SilentBrush.dll"));
        var art=JsonDocument.Parse(File.ReadAllText(Path.Combine(build,"art.json"))).RootElement;
        var resources=JsonDocument.Parse(File.ReadAllText(Path.Combine(build,"index.json"))).RootElement.GetProperty("textures").EnumerateArray().Select(t=>t.GetProperty("uri").GetString()!).ToHashSet();
        var mt=game.GetType("MegaCrit.Sts2.Core.Modding.ModManifest",true)!;
        using(var input=File.OpenRead(Path.Combine(build,"mods","SilentBrush","SilentBrush.json"))){
            var vals=new object?[]{input,null};
            var manifest=mt.GetMethod("ReadFromStream",Any)!.Invoke(null,vals)!;
            object Field(string n)=>mt.GetField(n,Any)!.GetValue(manifest)!;
            Require(vals[1]==null && (string)Field("id")=="SilentBrush" && (bool)Field("hasDll") && (bool)Field("hasPck") && !(bool)Field("affectsGameplay"),"manifest");
            Console.WriteLine("MANIFEST_OK SilentBrush");
        }
        const string models="MegaCrit.Sts2.Core.Models.";
        Type Get(string type) => game.GetType(models+type,true)!;
        var card=Get("CardModel"); var abs=Get("AbstractModel");var mid=Get("ModelId");
        var getIcon=card.GetMethod("get_PortraitPath",Any)!;
        var getFull=card.GetMethod("get_PortraitPngPath",Any)!;
        var getBeta=card.GetMethod("get_BetaPortraitPath",Any)!;
        var entry=mod.GetType("SilentBrush.Entry",true)!;
        Require(entry.CustomAttributes.Any(t=>t.AttributeType.Name=="ModInitializerAttribute" && (string)t.ConstructorArguments[0].Value! == "Initialize"),"initializer");
        var fixtures=new List<(object model,string id,string pool,string small,string large,string beta)>();
        foreach(var row in art.EnumerateArray())
        {
            string id=row.GetProperty("id").GetString()!,pool=row.GetProperty("pool").GetString()!;
            var type=game.GetType(models+"Cards."+id.Replace("_",""),true,true)!;
            var poolType=Get("CardPools."+char.ToUpperInvariant(pool[0])+pool.Substring(1)+"CardPool");
            object obj=Blank(type);
            var method=Get("ModelDb").GetMethods(Any).Single(x=>x.Name=="GetId" && !x.IsGenericMethod && x.GetParameters().Length==1 && x.GetParameters()[0].ParameterType==typeof(Type));
            var modelId=method.Invoke(null,new object[]{type})!;
            Require((string)mid.GetProperty("Entry",Any)!.GetValue(modelId)! ==id.ToUpperInvariant(),"game ID "+id);


            Put(obj,abs,"<Id>k__BackingField",modelId);
            Put(obj,card,"_pool",Blank(poolType));
            string small=(string)getIcon.Invoke(obj,null)!, large=(string)getFull.Invoke(obj,null)!;
            Require(small=="res://images/atlases/card_atlas.sprites/"+pool+"/"+id+".tres" && large=="res://images/packed/card_portraits/"+pool+"/"+id+".png", "unexpected initial path "+id);
            fixtures.Add((obj,id,pool,small,large,(string)getBeta.Invoke(obj,null)!));
        }
        var n=(int)entry.GetMethod("Install",Any)!.Invoke(null,new object[]{(Func<string,bool>)resources.Contains})!;
        Require(n==93&&fixtures.Count==93,"count");
        foreach(var f in fixtures){
            var small=(string)getIcon.Invoke(f.model,null)!;
            var large=(string)getFull.Invoke(f.model,null)!;
            Require(small=="res://SilentBrush/small/"+f.id+".png" && large=="res://SilentBrush/large/"+f.id+".png", "patched getter "+f.id+" "+small+" "+large);
            Require((string)getBeta.Invoke(f.model,null)! == f.beta,"beta art");
        }
        var routes=mod.GetType("SilentBrush.Routes",true)!;
        var replace=routes.GetMethod("Replace",Any)!;
        foreach(var path in new[]{"res://images/atlases/card_atlas.sprites/ironclad/bash.tres","res://images/packed/card_portraits/silent/beta/neutralize.png","res://AnotherMod/neutralize.png"}){
            object[] parameters={fixtures[0].model,path};
            replace.Invoke(null,parameters);
            Require((string)parameters[1]==path,"foreign art");
        }
        resources.Remove("res://SilentBrush/large/neutralize.png");
        var k=(int)routes.GetMethod("Prepare",Any)!.Invoke(null,new object[]{(Func<string,bool>)resources.Contains})!;
        var fallback=fixtures.Single(f=>f.id=="neutralize");
        Require(k==92&&(string)getIcon.Invoke(fallback.model,null)! ==fallback.small && (string)getFull.Invoke(fallback.model,null)! ==fallback.large,"fallback");
        Console.WriteLine("CHECK_OK 93 base-game types, 186 Harmony getter results, 93 beta paths, 3 unrelated paths, missing-pair fallback");
        return 0;
    }
}

