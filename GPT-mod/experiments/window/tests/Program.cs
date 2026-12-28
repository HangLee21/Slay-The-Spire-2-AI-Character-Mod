var count=0;
void Check(bool passed,string what){
    if(!passed) throw new Exception(what);
    Console.WriteLine($"OK {++count}: {what}");
}
var room=new Room();
var a=new Player(new LiuBai(),room);
var ta=Ink.For(a);
var hand=a.PlayerCombatState!.Hand.Cards;
DawnTarget.Register();
Check(CustomTargetType.Calls==0,"default enum fails closed");
DawnTarget.LiubaiInviteWanyin=(TargetType)12001;
DawnTarget.Register();DawnTarget.Register();
Check(CustomTargetType.Calls==1,"once-only registration");
ta.Last=new CardModel();ta.SealInvitation();await ta.DeliverInvitation();
Check(!DawnTarget.Available(a) && hand.Count==0,"solo");
var b=new Player(new LiuBai(),room);
var other=new Player(new object(),room);
ta.SealInvitation();await ta.DeliverInvitation();
Check(!DawnTarget.Available(a) && hand.Count==0,"two Liubais and a different teammate");
var away=new Player(new ClaudeLady.LadyClaude(),new Room());
Check(!DawnTarget.Accepts(away.Creature,a),"different room");
var x=new Player(new ClaudeLady.LadyClaude(),room);
var y=new Player(new ClaudeLady.LadyClaude(),room);
Check(!DawnTarget.Accepts(new Creature {Player=x,CombatState=room},a) &&
    !DawnTarget.Accepts(y.Creature,other) && !DawnTarget.Accepts(other.Creature,b) &&
    !DawnTarget.Accepts(a.Creature,a),"proxy, wrong owner, wrong target, self");
Check(DawnTarget.Accepts(y.Creature,a) && DawnTarget.Accepts(x.Creature,a),"both live guests selectable");
ta.Last=null;ta.SealInvitation();await ta.DeliverInvitation();
Check(hand.Count==0,"empty close does not qualify");
ta.Last=new CardModel();ta.Ended=true;ta.SealInvitation();await ta.DeliverInvitation();
Check(hand.Count==0,"nothing at end of turn");
ta.Ended=false;
for(var i=0;i<10;i++)hand.Add(new CardModel());
await ta.DeliverInvitation();
Check(hand.Count==10 && !hand.OfType<D01>().Any(),"full hand defers");
hand.RemoveAt(0);await ta.DeliverInvitation();
var card=hand.OfType<D01>().Single();
Check(card.Playable && card.Owner==a && x.PlayerCombatState!.Hand.Cards.Count==0 &&
    card.Definition.Cost==0 && card.Definition.Keywords.SequenceEqual(new[]{CardKeyword.Retain,CardKeyword.Exhaust}),
    "retry once in owner's hand and verify print");
hand.RemoveAt(0);ta.SealInvitation();await ta.DeliverInvitation();
Check(hand.OfType<D01>().Count()==1,"no second invitation");
await card.Play(new(){Target=x.Creature,IsAutoPlay=true},Answer.Change);
Check(Ink.For(x).NextEnergy==0 && x.Guard==0,"no automatic invitation");
CreatureCmd.DuringAnim=()=>x.Creature.IsAlive=false;
await card.Play(new(){Target=x.Creature},Answer.Change);
Check(Ink.For(x).NextEnergy==0 && Ink.For(y).NextEnergy==0 && x.Guard+y.Guard==0,"invalidated mid-animation, no redirect");
var hooks=new InkHooks();
await hooks.AfterDeath(new(),x.Creature,null,false,0);
Check(hand.Contains(card) && card.Playable,"one guest still present");
await card.Play(new(){Target=y.Creature},Answer.Continue);
Check(Ink.For(y).NextEnergy==1 && y.Guard==6 && x.Guard==0,"wing knot");
var tb=Ink.For(b);tb.Last=new CardModel();tb.SealInvitation();await tb.DeliverInvitation();
var second=b.PlayerCombatState!.Hand.Cards.OfType<D01>().Single();
second.Upgrade();await second.Play(new(){Target=y.Creature},Answer.Change);
Check(Ink.For(y).NextEnergy==2 && y.Guard==15,"two owners same guest, upgraded claw pivot");
x.Creature.IsAlive=true;
await card.Play(new(){Target=x.Creature},Answer.None);
Check(Ink.For(x).NextEnergy==1 && x.Guard==0,"no knot, energy only");
foreach(var pile in a.PlayerCombatState.All.Skip(1))pile.Cards.Add(room.CreateCard<D01>(a));
x.Creature.IsAlive=false;y.Creature.IsAlive=false;
await hooks.AfterDeath(new(),y.Creature,null,false,0);
Check(a.PlayerCombatState.All.All(p=>!p.Cards.OfType<D01>().Any()) &&
    !b.PlayerCombatState.Hand.Cards.Any() && !card.Playable && hand.Count==8,"withdraw only special cards from all piles, both owners");
a.PlayerCombatState=new State();x.Creature.IsAlive=true;
var next=Ink.For(a);next.Last=new CardModel();next.SealInvitation();await next.DeliverInvitation();
Check(a.PlayerCombatState.Hand.Cards.Count==1,"fresh combat state gets a new opportunity");
Console.WriteLine($"Dawn.cs: {count} checks, simulated API only");