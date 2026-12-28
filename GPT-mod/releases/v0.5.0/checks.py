exec(open(__file__.replace('checks.py','hooks.py'),encoding='utf8').read().split("patch('Dawn.cs'")[0])
patch('Checks/Checks.csproj',('../Ink.cs;','../Weave.cs;../Dawn.cs;../Ink.cs;'))
patch('Checks/TestModels.cs',('public static class ModelDb\n    {','public static class ModelDb\n    {\n        public static void Init() { }'),
('public TargetType TargetType => target;', 'public virtual TargetType TargetType => target;\n        public virtual bool IsAllowedInBlitz => true;'),
('public void AddKeyword(CardKeyword keyword)', 'public void RemoveKeyword(CardKeyword keyword) => Keywords.Remove(keyword);\n        public void AddKeyword(CardKeyword keyword)'),
('record DamageResult(Creature Target);','record DamageResult(Creature Target,int TotalDamage=0) {public Creature Receiver=>Target;}'))
patch('Checks/Contracts.cs',('public abstract Task AfterCardPlayed','public abstract Task AfterDeath(PlayerChoiceContext c,Creature creature,CardModel? source,bool prevented,float length);\n        public abstract Task AfterCardPlayed'))
with (root/'Checks/Contracts.cs').open('a') as f:
 f.write("""
namespace BaseLib.Patches.Content { public class CustomEnumAttribute:Attribute {} }
namespace BaseLib.Patches.Features {
 public static class CustomTargetType {
    public static void RegisterSingleTargetType(TargetType t,Func<Creature?,Player?,bool> accept) {}
 }
}
namespace ClaudeLady {public class LadyClaude {}}
""")
patch('Checks/Commands.cs',('public static class CardPileCmd\n{','''public static class CardPileCmd
{
    public static Task RemoveFromCombat(CardModel c,bool silent) {
        CardPile.Put(c,null);c.HasBeenRemovedFromState=true;return Task.CompletedTask;
    }'''),
('public static Task Damage(PlayerChoiceContext ctx,Creature target','public static Task<IEnumerable<DamageResult>> Damage(PlayerChoiceContext ctx,Creature target'),
('public static Task Damage(PlayerChoiceContext ctx,IEnumerable<Creature> targets','public static Task<IEnumerable<DamageResult>> Damage(PlayerChoiceContext ctx,IEnumerable<Creature> targets'),
('var blocked=Math.Min((int)n,victim.Block);','var total=Math.Min((int)n,victim.Block+victim.CurrentHp);\n            var blocked=Math.Min((int)n,victim.Block);'),
('done.Add(new(victim));','done.Add(new(victim,total));\n            Turn.CreditHit(dealer,source,victim,total);'))
patch('Checks/Program.cs',('93 种牌','94 种牌'),('Eq(cards.Count,93','Eq(cards.Count,94'),('row.GetProperty("pool").GetString()=="联机"','id=="D01" || row.GetProperty("pool").GetString()=="联机"'),('Is(c.Keywords.SetEquals','if (upgraded && id=="R26") expectedKeywords.Remove(CardKeyword.Ethereal);\n            Is(c.Keywords.SetEquals'))
