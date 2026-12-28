using MegaCrit.Sts2.Core.Combat;
using MegaCrit.Sts2.Core.Models.Powers;
using MegaCrit.Sts2.Core.MonsterMoves.Intents;

namespace DeepSeekFish;

public abstract partial class FishCard
{
    private async Task Resolve(PlayerChoiceContext ctx,CardPlay play,Turn t,bool full,bool upgraded)
    {
        var effects=full ? (upgraded?spec.Plus:spec.Normal) : (upgraded?spec.HalfPlus:spec.Half);
        var me=t.Me;
        var combat=t.Fight;
        var target=play.Target;
        var ally=target?.Player;
        if(this is M04) ally=combat.Players.FirstOrDefault(p=>p!=Owner && p.Creature.IsAlive);
        if(ally==Owner || ally?.PlayerCombatState==null || !ally.Creature.IsAlive) ally=null;
        bool first=t.Played++==0, attacked=false, hadBlock=target?.Block>0;
        int hand=t.Hand.Count, alive=combat.HittableEnemies.Count;
        bool intent=target?.Monster?.IntendsToAttack==true;
        int strikes=intent?Math.Min(4,target!.Monster!.NextMove.Intents.OfType<AttackIntent>().Sum(x=>x.Repeats)):0;
        if(Type!=CardType.Attack && Owner.Character is Shenshen hero)
        {
            var anim=this is R26?"BlueWhale":this is T01?"Clang":Type==CardType.Power?"PowerUp":GainsBlock?"Guard":"Cast";
            await CreatureCmd.TriggerAnim(me,anim,hero.CastAnimDelay);
        }
        bool helped=false;
        if(effects.Any(e=>e.When=="help" || e.Op=="drum") &&
            t.Hand.OfType<T01>().OrderBy(c=>c.IsUpgraded).FirstOrDefault() is {} helper)
        {
            await CardCmd.Exhaust(ctx,helper);
            helped=true;
        }
        async Task Hit(int n,int times=1,bool all=false)
        {
            while(times-->0 && t.Live && combat.HittableEnemies.Count>0)
            {
                var hit=DamageCmd.Attack(n).FromCard(this,play);
                if(all) hit.TargetingAllOpponents(combat);
                else if(target is {IsHittable:true}) hit.Targeting(target);
                else return;
                if(attacked) hit.WithNoAttackerAnim();
                else if(Owner.Character is Shenshen caster) hit.WithAttackerAnim("Attack",caster.AttackAnimDelay).OnlyPlayAnimOnce();
                attacked=true;
                await hit.Execute(ctx);
            }
        }
        async Task<CardModel[]> Select(string prompt,int max,Func<CardModel,bool> accepts)
        {
            int count=Math.Min(max,t.Hand.Count(accepts));
            if(count==0) return [];
            return (await CardSelectCmd.FromHand(ctx,Owner,Turn.Prefs(prompt,0,count),accepts,this)).ToArray();
        }

        foreach(var (op,n,when) in effects)
        {
            if(!t.Live) break;
            int kills=Math.Max(0,alive-combat.HittableEnemies.Count);
            if(!Bowl.Applies(when,hand,first,t.Shares>0,t.Wet.Contains(this),helped,intent,
                hadBlock && target?.Block==0,target?.IsDead==true,kills)) continue;
            switch(op)
            {
                case "burn": case "keep": case "anchor": case "rise": break;
                case "hit": await Hit(n); break;
                case "all": await Hit(n,1,true); break;
                case "twice": await Hit(n,2); break;
                case "triple": await Hit(n,3); break;
                case "stockHit": await Hit(n,1+Math.Min(3,t.Hand.OfType<T01>().Count())); break;
                case "surf": await Hit(n+3*Math.Min(3,t.Fished),1,true); break;
                case "drum": await Hit(n,ResolveEnergyXValue()+(helped?1:0),true); break;
                case "protect": await Hit(n,strikes); break;
                case "strip":
                    if(target?.Block>0) await CreatureCmd.LoseBlock(ctx,target,target.Block,me);
                    break;
                case "block": await CreatureCmd.GainBlock(me,n,ValueProp.Move,play); break;
                case "weak": if(target?.IsAlive==true) await PowerCmd.Apply<WeakPower>(ctx,target,n,me,this); break;
                case "weakAll":
                    foreach(var enemy in combat.HittableEnemies.ToArray())
                        await PowerCmd.Apply<WeakPower>(ctx,enemy,n,me,this);
                    break;
                case "vuln": if(target?.IsAlive==true) await PowerCmd.Apply<VulnerablePower>(ctx,target,n,me,this); break;
                case "strength": await PowerCmd.Apply<StrengthPower>(ctx,me,n,me,this); break;
                case "spikes": t.Spikes+=n; break;
                case "queue": t.Rate=Math.Max(t.Rate,n); break;
                case "carry": t.Carry=true; break;
                case "make": case "gold": await t.Make(n*(when=="kills"?kills:1),op=="gold"); break;
                case "draw": await t.Draw(ctx,n); break;
                case "energy": await t.Gain(n); break;
                case "nextEnergy": t.NextEnergy+=n; break;
                case "nextDraw": t.NextDraw+=n; break;
                case "nextFish": t.NextFish+=n; break;
                case "shut": t.Quiet=true; break;
                case "extra": t.Quota+=n; t.Refresh(); break;
                case "forgo": t.Forbidden=true; t.Refresh(); break;
                case "double": t.Full=true; break;
                case "fish": await t.Fish(ctx,n); break;
                case "reset":
                    var handCards=t.Hand.ToArray();
                    foreach(var c in handCards) await t.Sink(c);
                    await t.Draw(ctx,handCards.Length+n);
                    break;
                case "sink": case "bury": case "think": case "dive": case "twin":
                    var source=op switch {"bury"=>t.State.DiscardPile.Cards,"dive"=>t.State.DrawPile.Cards,_=>t.Hand};
                    if(await t.Pick(ctx,source,op is "dive" or "twin"?"DIVE":"SINK") is {} sunk)
                    {
                        await t.Sink(sunk);
                        if(op=="think") t.Thinking[sunk]=n;
                        if(op is "twin" or "dive") await t.Fish(ctx,1,op=="dive");
                    }
                    break;
                case "pair":
                    foreach(var kind in new[]{CardType.Attack,CardType.Skill})
                    {
                        var pool=t.State.DrawPile.Cards.OfType<FishCard>().Where(c=>c.Type==kind && c.CanShare);
                        if(!t.Space || await t.Pick(ctx,pool,"GET") is not {} chosen) continue;
                        t.Thinking.Remove(chosen);
                        if(t.Buoy==chosen) t.Buoy=null;
                        await CardPileCmd.Add(chosen,PileType.Hand);
                    }
                    break;
                case "return":
                    var pile=t.State.ExhaustPile.Cards.Where(c=>c.Type==CardType.Skill && c is not R16);
                    if(t.Space && await t.Pick(ctx,pile,"GET") is {} recovered) await CardPileCmd.Add(recovered,PileType.Hand);
                    break;
                case "hold":
                    foreach(var c in await Select("HOLD",n,_=>true)) CardCmd.ApplySingleTurnRetain(c);
                    break;
                case "trash":
                    if(await t.Pick(ctx,t.Hand,"TRASH") is {} trashed) await CardCmd.Exhaust(ctx,trashed);
                    break;
                case "stack": case "cash":
                    var spent=op=="stack"?t.Hand.Where(c=>c is T01).ToArray():await Select("TRASH",n,c=>c is T01);
                    foreach(var c in spent) await CardCmd.Exhaust(ctx,c);
                    if(op=="stack") await Hit(n,spent.Length);
                    else { await t.Gain(spent.Length); await t.Draw(ctx,spent.Length); }
                    break;
                case "patch":
                    bool both=t.Buff("R19")>0;
                    bool cover=!both && !play.IsAutoPlay && await t.Menu(ctx,false) is Cover;
                    if(!cover && target?.IsHittable==true) await CreatureCmd.Damage(ctx,target,n,ValueProp.Unpowered,me);
                    if(cover || both) await t.Guard(n);
                    if(play.IsAutoPlay) break;
                    t.Pay();
                    if(me.GetPower<AuraR13>() is {} debt && debt.Amount>t.Due)
                        await PowerCmd.ModifyAmount(ctx,debt,t.Due-debt.Amount,me,this);
                    if(!t.Patched) { t.Patched=true; await t.Wave(ctx,t.Buff("U30")); }
                    if(t.Live && !t.Crust && t.Has<L05>())
                    {
                        t.Crust=true;
                        var extra=combat.CreateCard<T01>(Owner);
                        CardCmd.Upgrade(extra);
                        await t.Sink(extra,true);
                    }
                    break;
                case "friendBlock":
                    if(ally!=null) await CreatureCmd.GainBlock(ally.Creature,n,ValueProp.Move,play);
                    break;
                case "friendFish": if(ally!=null) await Turn.For(ally).Fish(ctx,n); break;
                case "friendMake": case "friendGold":
                    if(ally!=null) await Turn.For(ally).Make(n,op=="friendGold");
                    break;
                case "relay":
                    if(ally!=null) t.Relay[ally]=t.Relay.GetValueOrDefault(ally)+n;
                    await Auras.Install(ctx,me,this,n);
                    break;
                case "tidy":
                    if(n==2) t.TidyDraw++;
                    await Auras.Install(ctx,me,this,1);
                    break;
                case "sparePlus": t.GoldSpare+=n; goto case "spare";
                case "spare": case "settings": case "whale": case "apron": case "breakfast":
                case "bonk": case "washer": case "echo": case "ballast": case "ticket":
                case "both": case "open": case "migrate": case "mail": case "hungry": case "offline":
                    await Auras.Install(ctx,me,this,n);
                    break;
                default: throw new InvalidOperationException(Code+" / "+op);
            }
        }
        if(helped && t.Live)
        {
            await t.Guard(t.Buff("U31"));
            if(!t.Helped)
            {
                t.Helped=true;
                int count=t.Buff("R20");
                await t.Gain(count);
                await t.Fish(ctx,count);
            }
        }
    }
}
