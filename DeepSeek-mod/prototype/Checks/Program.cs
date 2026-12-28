using System.Reflection;
using System.Text.Json;

var ctx=new PlayerChoiceContext();
var hooks=new FishHooks();
int checks=0;
void Check(bool ok,string label)
{
    if(!ok) throw new Exception(label);
    ++checks;
}
(Player p,Turn t,Creature enemy) Desk()
{
    var p=new Player();
    var buddy=new Player();
    var fight=new ICombatState{Players=[p,buddy]};
    p.Creature=new Creature{Player=p,CombatState=fight};
    buddy.Creature=new Creature{Player=buddy,CombatState=fight};
    var e=new Creature{CombatState=fight,CurrentHp=500,Monster=new()};
    fight.Enemies.Add(e);
    CombatManager.Instance.State=fight;
    var t=Turn.For(p);
    t.Start();
    CardSelectCmd.Skip=false;
    return (p,t,e);
}
FishCard New(Player p,string id,bool up=false)
{
    var c=(FishCard)Activator.CreateInstance(typeof(B01).Assembly.GetType("DeepSeekFish."+id,true)!)!;
    c.Owner=p;
    if(up) c.Upgrade();
    return c;
}
async Task Play(FishCard c,Creature e)
{
    var t=Turn.For(c.Owner);
    var target=c.TargetType switch {TargetType.Self=>t.Me,TargetType.AnyAlly=>t.Fight.Players[1].Creature,_=>e};
    await CardPileCmd.Add(c,PileType.Play);
    var play=new CardPlay(c,target);
    await c.Play(ctx,play);
    if(c.Keywords.Contains(CardKeyword.Exhaust)) await CardCmd.Exhaust(ctx,c);
    else await CardPileCmd.Add(c,PileType.Discard);
    await hooks.AfterCardChangedPiles(c,PileType.Play,null);
    await hooks.AfterCardPlayed(ctx,play);
}
using var db=JsonDocument.Parse(Assembly.GetExecutingAssembly().GetManifestResourceStream("cards.json")!);
var all=db.RootElement.EnumerateArray().Select(c=>c.GetProperty("id").GetString()!).ToArray();
int singles=0,pairs=0;
var outcomes=new List<object>();
string[] Shareable(string type)=>db.RootElement.EnumerateArray().Where(c=>c.GetProperty("type").GetString()==type&&c.GetProperty("half").GetArrayLength()>0).Select(c=>c.GetProperty("id").GetString()!).ToArray();
foreach(var id in all)
foreach(bool up in new[]{false,true})
{
    var (p,t,e)=Desk();
    CardSelectCmd.Skip=true;
    foreach(string s in new[]{"T01","T01","B01","B02"}) t.State.Hand.Add(New(p,s));
    foreach(string s in new[]{"B01","B02","R03","U06","C09"}) t.State.DrawPile.Add(New(p,s));
    t.State.DiscardPile.Add(New(p,"U23"));
    t.State.ExhaustPile.Add(New(p,"U21"));
    var card=New(p,id,up);
    await Play(card,e);
    Check(t.Played==1 && t.Shares==0 && t.Hand.Count<=10,id+" single");
    await t.Close(ctx);
    t.Start();
    await t.Breakfast(ctx);
    singles++;
}
foreach(var a in Shareable("攻击"))
foreach(var b in Shareable("技能"))
for(int i=0;i<8;i++)
{
    var (p,t,e)=Desk();
    var atk=New(p,a,(i&1)!=0);
    var skill=New(p,b,(i&2)!=0);
    t.State.Hand.Add(skill);
    t.Full=i>=4;
    t.State.Hand.Add(New(p,"T01"));
    for(int j=0;j<6;j++) t.State.DrawPile.Add(New(p,"B01"));
    await Play(atk,e);
    outcomes.Add(new{a,b,i,damage=500-e.CurrentHp,block=t.Me.Block,fish=t.Fished,count=t.Hand.Count});
    Check(t.Shares==1 && t.Played==2 && !t.CanShare && t.Partner==null,a+"+"+b);
    if(i<4 && a=="B01" && b=="B02") Check(e.CurrentHp==500-((i&1)==0?3:5) && t.Me.Block==((i&2)==0?3:4),"starter pair");
    pairs++;
}
{
    var (p,t,e)=Desk();
    p.Relics.AddRange([new L08(),new L03(),new L02()]);
    t.State.Hand.Add(New(p,"B02",true));
    var a=New(p,"B01");
    await Play(a,e);
    Check(e.CurrentHp==495 && t.NextPatch==1 && t.Me.Block==4 && !a.IsUpgraded && t.State.DrawPile.Cards.Last()==a,"scale / bento");
    t.Start();
    await t.Breakfast(ctx);
    Check(t.Hand.Single() is T01,"breakfast");
    await Play(New(p,"B03"),e);
    Check(e.CurrentHp==483 && t.Hand.Count==0 && t.Helped,"helper");
}
{
    var (p,t,e)=Desk();
    var token=New(p,"B02");
    t.State.Hand.Add(token);
    p.Energy=0;
    await new P03{Owner=p}.Drink(ctx);
    var atk=New(p,"B01");
    t.State.Hand.Add(atk);
    Check(hooks.TryModifyEnergyCostInCombatLate(atk,1,out decimal cost)&& cost==0,"free");
    await Play(atk,e);
    Check(e.CurrentHp==494 && t.Me.Block==5 && t.CanShare && !t.Full && !t.Free,"moon");
}
{
    var (p,t,e)=Desk();
    var token=New(p,"B01");
    t.State.Hand.Add(token);
    await Play(New(p,"R14"),e);
    await t.Sink(New(p,"B01"));
    await t.Fish(ctx,1);
    Check(p.Energy==3,"same name");
    await t.Fish(ctx,1);
    Check(p.Energy==5 && t.Hand.Contains(token),"same object");
    await Play(New(p,"U23"),e);
    await t.Sink(New(p,"C09"));
    await t.Fish(ctx,1);
    Check(t.Hand.Last() is C09 && t.Hand.Last().EnergyCost.Value==1,"quiet");
}
{
    var (p,t,e)=Desk();
    await Play(New(p,"R13"),e);
    await t.Close(ctx);
    decimal Take(DamagePreviewTiming time)=>hooks.ModifyHpLostAfterOstyLate(t.Me,14,ValueProp.Move,e,null,time);
    Check(Take(DamagePreviewTiming.Immediate)==0 && t.Debt==0,"no preview debt");
    Check(Take(DamagePreviewTiming.None)==0 && t.Debt==14,"debt");
    await hooks.AfterDamageReceived(ctx,t.Me,new DamageResult(),ValueProp.Move,e,null);
    t.Start();
    await Play(New(p,"T01"),e);
    Check(t.Due==8,"repay");
    t.Me.Block=5;
    await t.Close(ctx);
    Check(t.Me.CurrentHp==67 && t.Due==0 && t.Me.Block==0,"settle with block");
}
{
    var (p,t,e)=Desk();
    var bowl=new L01();
    p.Relics.Add(bowl);
    t.Refresh();
    Check(bowl.ShowCounter && bowl.DisplayAmount==1,"one pair left");
    t.State.Hand.Add(New(p,"B02"));
    await Play(New(p,"B01"),e);
    Check(bowl.DisplayAmount==0,"pair used");
    await new P03{Owner=p}.Drink(ctx);
    Check(bowl.DisplayAmount==1,"moon extra");
    await hooks.AfterCombatEnd(new CombatRoom(t.Fight));
    Check(!bowl.ShowCounter,"hide between rooms");
}
{
    var (p,t,e)=Desk();
    var bottom=New(p,"C09");
    var next=New(p,"B02");
    t.State.DrawPile.Add(New(p,"B01"));
    t.State.DrawPile.Add(next);
    t.State.DrawPile.Add(bottom);
    t.Me.Powers[typeof(AuraU32)]=1;
    p.Hand=8;
    await t.Fish(ctx,2);
    Check(t.Hand[8]==bottom && t.Hand[9]==next && t.Fished==2,"net before bonus draws");
}
{
    var (p,t,e)=Desk();
    p.Relics.Add(new L10());
    CardSelectCmd.Skip=true;
    await hooks.AfterPlayerTurnStart(ctx,p);
    Check(!t.Called && t.Me.Block==0,"save spoon");
    CardSelectCmd.Skip=false;
    await hooks.AfterPlayerTurnStart(ctx,p);
    await hooks.AfterPlayerTurnStart(ctx,p);
    Check(t.Called && t.Me.Block==8,"use spoon once");
    p.Hand=9;
    await new P01{Owner=p}.Drink(ctx);
    Check(t.Hand.Last() is T01 {IsUpgraded:true} && t.State.DiscardPile.Cards.Single() is T01 {IsUpgraded:true},"soup overflow");
    var original=t.State.DiscardPile.Cards.Single();
    p.Hand=0;
    await new P02{Owner=p}.Drink(ctx);
    Check(t.Hand.Single()==original && t.Fished==1,"soda");
}
{
    var (p,t,e)=Desk();
    t.State.Hand.Add(New(p,"B02"));
    var c=New(p,"B01");
    c.EnergyCost.SetThisTurn(0,true);
    await Play(c,e);
    Check(t.Shares==1 && p.Energy==2,"solo discount does not waive pair fee");
    await Play(New(p,"A02"),e);
    await t.Close(ctx);t.Start();await t.Breakfast(ctx);
    Check(t.Hand.Count==2 && t.Hand.All(c=>c.IsUpgraded) && t.FreePair,"two temporary cards");
    await t.Close(ctx);
    Check(t.Hand.Count==0,"remove temporary cards");
}
Check(singles==186&&pairs==2040,"coverage");
File.WriteAllText(Path.Combine(AppContext.BaseDirectory,"pairs.json"),JsonSerializer.Serialize(outcomes));
Console.WriteLine($"C# simulated commands PASS singles={singles} pairs={pairs} assertions={checks}");

