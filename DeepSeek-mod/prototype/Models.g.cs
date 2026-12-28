// Generated from design/cards.json and design/items.json.
#nullable enable
using BaseLib.Utils.Attributes;
using MegaCrit.Sts2.Core.Models.CardPools;
using MegaCrit.Sts2.Core.Entities.Relics;
using MegaCrit.Sts2.Core.Entities.Potions;
namespace DeepSeekFish;

// 打击
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-B01")]
public sealed class B01 : FishCard
{
    public B01() : base(new("B01",1,1,CardType.Attack,CardRarity.Basic,TargetType.AnyEnemy,[],[CardTag.Strike],
        [new("hit",6,"")],
        [new("hit",9,"")],
        [new("hit",3,"")],
        [new("hit",5,"")],
        [new("Bowl0",6,9), new("Bowl1",3,5)],"造成 6 点伤害。\n[gold]半份[/gold] 造成 3 点伤害。","造成 9 点伤害。\n[gold]半份[/gold] 造成 5 点伤害。")) { }
    
}

// 防御
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-B02")]
public sealed class B02 : FishCard
{
    public B02() : base(new("B02",1,1,CardType.Skill,CardRarity.Basic,TargetType.Self,[],[CardTag.Defend],
        [new("block",5,"")],
        [new("block",8,"")],
        [new("block",3,"")],
        [new("block",4,"")],
        [new("Bowl0",5,8), new("Bowl1",3,4)],"获得 5 点格挡。\n[gold]半份[/gold] 获得 3 点格挡。","获得 8 点格挡。\n[gold]半份[/gold] 获得 4 点格挡。")) { }
    
}

// 看我的！
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-B03")]
public sealed class B03 : FishCard
{
    public B03() : base(new("B03",1,1,CardType.Attack,CardRarity.Basic,TargetType.AnyEnemy,[],[],
        [new("hit",8,""), new("all",4,"help")],
        [new("hit",11,""), new("all",6,"help")],
        [new("hit",4,"")],
        [new("hit",6,"")],
        [new("Bowl0",8,11), new("Bowl1",4,6), new("Bowl2",4,6)],"造成 8 点伤害。顶班，对所有敌人造成 4 点伤害。\n[gold]半份[/gold] 造成 4 点伤害。","造成 11 点伤害。顶班，对所有敌人造成 6 点伤害。\n[gold]半份[/gold] 造成 6 点伤害。")) { }
    
}

// 你先吃
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-B04")]
public sealed class B04 : FishCard, ITranscendenceCard
{
    public B04() : base(new("B04",1,1,CardType.Skill,CardRarity.Basic,TargetType.Self,[],[],
        [new("block",4,""), new("make",1,"")],
        [new("block",7,""), new("make",1,"")],
        [new("block",2,""), new("fish",1,"")],
        [new("block",4,""), new("fish",1,"")],
        [new("Bowl0",4,7), new("Bowl1",1,1), new("Bowl2",2,4), new("Bowl3",1,1)],"获得 4 点格挡。将 1 张《我补！》加入手牌。\n[gold]半份[/gold] 获得 2 点格挡。捞起 1 张牌。","获得 7 点格挡。将 1 张《我补！》加入手牌。\n[gold]半份[/gold] 获得 4 点格挡。捞起 1 张牌。")) { }
    public CardModel GetTranscendenceTransformedCard() => ModelDb.Card<A01>();
}

// 拍水花
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C01")]
public sealed class C01 : FishCard
{
    public C01() : base(new("C01",1,1,CardType.Attack,CardRarity.Common,TargetType.AnyEnemy,[],[],
        [new("hit",7,""), new("hit",4,"shared")],
        [new("hit",10,""), new("hit",5,"shared")],
        [new("hit",4,"")],
        [new("hit",5,"")],
        [new("Bowl0",7,10), new("Bowl1",4,5), new("Bowl2",4,5)],"造成 7 点伤害。本回合已分饭，造成 4 点伤害。\n[gold]半份[/gold] 造成 4 点伤害。","造成 10 点伤害。本回合已分饭，造成 5 点伤害。\n[gold]半份[/gold] 造成 5 点伤害。")) { }
    
}

// 掀桌
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C02")]
public sealed class C02 : FishCard
{
    public C02() : base(new("C02",1,1,CardType.Attack,CardRarity.Common,TargetType.AnyEnemy,[],[],
        [new("all",5,"")],
        [new("all",8,"")],
        [new("all",3,"")],
        [new("all",4,"")],
        [new("Bowl0",5,8), new("Bowl1",3,4)],"对所有敌人造成 5 点伤害。\n[gold]半份[/gold] 对所有敌人造成 3 点伤害。","对所有敌人造成 8 点伤害。\n[gold]半份[/gold] 对所有敌人造成 4 点伤害。")) { }
    
}

// 尾巴先到
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C03")]
public sealed class C03 : FishCard
{
    public C03() : base(new("C03",0,0,CardType.Attack,CardRarity.Common,TargetType.AnyEnemy,[],[],
        [new("hit",4,""), new("weak",1,"first")],
        [new("hit",6,""), new("weak",1,"first")],
        [],
        [],
        [new("Bowl0",4,6), new("Bowl1",1,1)],"造成 4 点伤害。若是本回合第一张牌，给予 1 层虚弱。","造成 6 点伤害。若是本回合第一张牌，给予 1 层虚弱。")) { }
    
}

// 敲个缝
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C04")]
public sealed class C04 : FishCard
{
    public C04() : base(new("C04",1,1,CardType.Attack,CardRarity.Common,TargetType.AnyEnemy,[],[],
        [new("hit",6,""), new("vuln",1,"")],
        [new("hit",9,""), new("vuln",2,"")],
        [new("vuln",1,"")],
        [new("vuln",2,"")],
        [new("Bowl0",6,9), new("Bowl1",1,2), new("Bowl2",1,2)],"造成 6 点伤害。给予 1 层易伤。\n[gold]半份[/gold] 给予 1 层易伤。","造成 9 点伤害。给予 2 层易伤。\n[gold]半份[/gold] 给予 2 层易伤。")) { }
    
}

// 一筷子俩
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C05")]
public sealed class C05 : FishCard
{
    public C05() : base(new("C05",1,1,CardType.Attack,CardRarity.Common,TargetType.AnyEnemy,[],[],
        [new("twice",3,"")],
        [new("twice",5,"")],
        [new("hit",3,"")],
        [new("hit",5,"")],
        [new("Bowl0",3,5), new("Bowl1",3,5)],"造成 3 点伤害两次。\n[gold]半份[/gold] 造成 3 点伤害。","造成 5 点伤害两次。\n[gold]半份[/gold] 造成 5 点伤害。")) { }
    
}

// 顶锅
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C06")]
public sealed class C06 : FishCard
{
    public C06() : base(new("C06",2,2,CardType.Attack,CardRarity.Common,TargetType.AnyEnemy,[],[],
        [new("hit",13,""), new("block",9,"help")],
        [new("hit",17,""), new("block",12,"help")],
        [],
        [],
        [new("Bowl0",13,17), new("Bowl1",9,12)],"造成 13 点伤害。顶班，获得 9 点格挡。","造成 17 点伤害。顶班，获得 12 点格挡。")) { }
    
}

// 起网
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C07")]
public sealed class C07 : FishCard
{
    public C07() : base(new("C07",1,1,CardType.Attack,CardRarity.Common,TargetType.AnyEnemy,[],[],
        [new("hit",6,""), new("fish",1,"")],
        [new("hit",9,""), new("fish",1,"")],
        [new("hit",3,"")],
        [new("hit",5,"")],
        [new("Bowl0",6,9), new("Bowl1",1,1), new("Bowl2",3,5)],"造成 6 点伤害。捞起 1 张牌。\n[gold]半份[/gold] 造成 3 点伤害。","造成 9 点伤害。捞起 1 张牌。\n[gold]半份[/gold] 造成 5 点伤害。")) { }
    
}

// 藏到水底
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C08")]
public sealed class C08 : FishCard
{
    public C08() : base(new("C08",1,1,CardType.Attack,CardRarity.Common,TargetType.AnyEnemy,[],[],
        [new("hit",8,""), new("sink",1,""), new("draw",1,"")],
        [new("hit",11,""), new("sink",1,""), new("draw",1,"")],
        [new("hit",4,""), new("sink",1,"")],
        [new("hit",6,""), new("sink",1,"")],
        [new("Bowl0",8,11), new("Bowl1",1,1), new("Bowl2",4,6)],"造成 8 点伤害。选一张手牌沉底。抽 1 张牌。\n[gold]半份[/gold] 造成 4 点伤害。选一张手牌沉底。","造成 11 点伤害。选一张手牌沉底。抽 1 张牌。\n[gold]半份[/gold] 造成 6 点伤害。选一张手牌沉底。")) { }
    
}

// 船锚打击
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C09")]
public sealed class C09 : FishCard
{
    public C09() : base(new("C09",2,2,CardType.Attack,CardRarity.Common,TargetType.AnyEnemy,[],[],
        [new("anchor",1,""), new("hit",15,"")],
        [new("anchor",1,""), new("hit",20,"")],
        [],
        [],
        [new("Bowl0",1,1), new("Bowl1",15,20)],"捞起本牌时，本回合费用至多为 1。造成 15 点伤害。","捞起本牌时，本回合费用至多为 1。造成 20 点伤害。")) { }
    
}

// 最后一口
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C10")]
public sealed class C10 : FishCard
{
    public C10() : base(new("C10",1,1,CardType.Attack,CardRarity.Common,TargetType.AnyEnemy,[],[],
        [new("hit",7,""), new("hit",6,"low")],
        [new("hit",10,""), new("hit",8,"low")],
        [new("hit",4,"")],
        [new("hit",5,"")],
        [new("Bowl0",7,10), new("Bowl1",6,8), new("Bowl2",4,5)],"造成 7 点伤害。收桌，造成 6 点伤害。\n[gold]半份[/gold] 造成 4 点伤害。","造成 10 点伤害。收桌，造成 8 点伤害。\n[gold]半份[/gold] 造成 5 点伤害。")) { }
    
}

// 围裙兜住
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C11")]
public sealed class C11 : FishCard
{
    public C11() : base(new("C11",1,1,CardType.Skill,CardRarity.Common,TargetType.Self,[],[],
        [new("block",7,""), new("nextDraw",1,"shared")],
        [new("block",10,""), new("nextDraw",1,"shared")],
        [new("block",4,"")],
        [new("block",5,"")],
        [new("Bowl0",7,10), new("Bowl1",1,1), new("Bowl2",4,5)],"获得 7 点格挡。本回合已分饭，下回合多抽 1 张牌。\n[gold]半份[/gold] 获得 4 点格挡。","获得 10 点格挡。本回合已分饭，下回合多抽 1 张牌。\n[gold]半份[/gold] 获得 5 点格挡。")) { }
    
}

// 锅盖扣好
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C12")]
public sealed class C12 : FishCard
{
    public C12() : base(new("C12",0,0,CardType.Skill,CardRarity.Common,TargetType.Self,[],[],
        [new("block",3,""), new("block",3,"low")],
        [new("block",5,""), new("block",3,"low")],
        [],
        [],
        [new("Bowl0",3,5), new("Bowl1",3,3)],"获得 3 点格挡。收桌，获得 3 点格挡。","获得 5 点格挡。收桌，获得 3 点格挡。")) { }
    
}

// 多盛一勺
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C13")]
public sealed class C13 : FishCard
{
    public C13() : base(new("C13",1,1,CardType.Skill,CardRarity.Common,TargetType.Self,[],[],
        [new("make",2,"")],
        [new("make",3,"")],
        [new("make",1,"")],
        [new("make",1,"")],
        [new("Bowl0",2,3), new("Bowl1",1,1)],"将 2 张《我补！》加入手牌。\n[gold]半份[/gold] 将 1 张《我补！》加入手牌。","将 3 张《我补！》加入手牌。\n[gold]半份[/gold] 将 1 张《我补！》加入手牌。")) { }
    
}

// 慢点嚼
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C14")]
public sealed class C14 : FishCard
{
    public C14() : base(new("C14",1,1,CardType.Skill,CardRarity.Common,TargetType.AnyEnemy,[],[],
        [new("weak",2,""), new("draw",1,"")],
        [new("weak",3,""), new("draw",1,"")],
        [new("weak",1,"")],
        [new("weak",2,"")],
        [new("Bowl0",2,3), new("Bowl1",1,1), new("Bowl2",1,2)],"给予 2 层虚弱。抽 1 张牌。\n[gold]半份[/gold] 给予 1 层虚弱。","给予 3 层虚弱。抽 1 张牌。\n[gold]半份[/gold] 给予 2 层虚弱。")) { }
    
}

// 沉下去
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C15")]
public sealed class C15 : FishCard
{
    public C15() : base(new("C15",0,0,CardType.Skill,CardRarity.Common,TargetType.Self,[],[],
        [new("block",4,""), new("sink",1,"")],
        [new("block",7,""), new("sink",1,"")],
        [],
        [],
        [new("Bowl0",4,7)],"获得 4 点格挡。选一张手牌沉底。","获得 7 点格挡。选一张手牌沉底。")) { }
    
}

// 拽两下
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C16")]
public sealed class C16 : FishCard
{
    public C16() : base(new("C16",1,1,CardType.Skill,CardRarity.Common,TargetType.Self,[],[],
        [new("fish",1,""), new("draw",1,"")],
        [new("fish",1,""), new("draw",2,"")],
        [new("fish",1,"")],
        [new("fish",1,"")],
        [new("Bowl0",1,1), new("Bowl1",1,2), new("Bowl2",1,1)],"捞起 1 张牌。抽 1 张牌。\n[gold]半份[/gold] 捞起 1 张牌。","捞起 1 张牌。抽 2 张牌。\n[gold]半份[/gold] 捞起 1 张牌。")) { }
    
}

// 换个思路
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C17")]
public sealed class C17 : FishCard
{
    public C17() : base(new("C17",1,1,CardType.Skill,CardRarity.Common,TargetType.Self,[],[],
        [new("draw",2,""), new("sink",1,"")],
        [new("draw",3,""), new("sink",1,"")],
        [new("draw",1,"")],
        [new("draw",1,"")],
        [new("Bowl0",2,3), new("Bowl1",1,1)],"抽 2 张牌。选一张手牌沉底。\n[gold]半份[/gold] 抽 1 张牌。","抽 3 张牌。选一张手牌沉底。\n[gold]半份[/gold] 抽 1 张牌。")) { }
    
}

// 打烊啦
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C18")]
public sealed class C18 : FishCard
{
    public C18() : base(new("C18",1,1,CardType.Skill,CardRarity.Common,TargetType.Self,[],[],
        [new("block",6,""), new("block",6,"low")],
        [new("block",9,""), new("block",8,"low")],
        [new("block",3,"")],
        [new("block",5,"")],
        [new("Bowl0",6,9), new("Bowl1",6,8), new("Bowl2",3,5)],"获得 6 点格挡。收桌，获得 6 点格挡。\n[gold]半份[/gold] 获得 3 点格挡。","获得 9 点格挡。收桌，获得 8 点格挡。\n[gold]半份[/gold] 获得 5 点格挡。")) { }
    
}

// 洗菜盆
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C19")]
public sealed class C19 : FishCard
{
    public C19() : base(new("C19",2,2,CardType.Skill,CardRarity.Common,TargetType.Self,[],[],
        [new("block",13,""), new("draw",2,"help")],
        [new("block",17,""), new("draw",2,"help")],
        [],
        [],
        [new("Bowl0",13,17), new("Bowl1",2,2)],"获得 13 点格挡。顶班，抽 2 张牌。","获得 17 点格挡。顶班，抽 2 张牌。")) { }
    
}

// 打个包
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-C20")]
public sealed class C20 : FishCard
{
    public C20() : base(new("C20",1,1,CardType.Skill,CardRarity.Common,TargetType.Self,[],[],
        [new("block",6,""), new("hold",1,"")],
        [new("block",9,""), new("hold",2,"")],
        [new("hold",1,"")],
        [new("hold",1,"")],
        [new("Bowl0",6,9), new("Bowl1",1,2), new("Bowl2",1,1)],"获得 6 点格挡。选择至多 1 张其他手牌保留一回合。\n[gold]半份[/gold] 选择至多 1 张其他手牌保留一回合。","获得 9 点格挡。选择至多 2 张其他手牌保留一回合。\n[gold]半份[/gold] 选择至多 1 张其他手牌保留一回合。")) { }
    
}

// 大的给你
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U01")]
public sealed class U01 : FishCard
{
    public U01() : base(new("U01",1,1,CardType.Attack,CardRarity.Uncommon,TargetType.AnyEnemy,[],[],
        [new("hit",9,"")],
        [new("hit",12,"")],
        [new("hit",6,"")],
        [new("hit",8,"")],
        [new("Bowl0",9,12), new("Bowl1",6,8)],"造成 9 点伤害。\n[gold]半份[/gold] 造成 6 点伤害。","造成 12 点伤害。\n[gold]半份[/gold] 造成 8 点伤害。")) { }
    
}

// 双人划桨
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U02")]
public sealed class U02 : FishCard
{
    public U02() : base(new("U02",2,2,CardType.Attack,CardRarity.Uncommon,TargetType.AnyEnemy,[],[],
        [new("hit",13,""), new("block",10,"shared")],
        [new("hit",17,""), new("block",13,"shared")],
        [],
        [],
        [new("Bowl0",13,17), new("Bowl1",10,13)],"造成 13 点伤害。本回合已分饭，获得 10 点格挡。","造成 17 点伤害。本回合已分饭，获得 13 点格挡。")) { }
    
}

// 砸扁了再说
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U03")]
public sealed class U03 : FishCard
{
    public U03() : base(new("U03",1,1,CardType.Attack,CardRarity.Uncommon,TargetType.AnyEnemy,[],[],
        [new("hit",8,""), new("vuln",2,"help")],
        [new("hit",11,""), new("vuln",3,"help")],
        [new("hit",4,"")],
        [new("hit",6,"")],
        [new("Bowl0",8,11), new("Bowl1",2,3), new("Bowl2",4,6)],"造成 8 点伤害。顶班，给予 2 层易伤。\n[gold]半份[/gold] 造成 4 点伤害。","造成 11 点伤害。顶班，给予 3 层易伤。\n[gold]半份[/gold] 造成 6 点伤害。")) { }
    
}

// 盆底朝外
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U04")]
public sealed class U04 : FishCard
{
    public U04() : base(new("U04",1,1,CardType.Attack,CardRarity.Uncommon,TargetType.AnyEnemy,[],[],
        [new("stockHit",5,"")],
        [new("stockHit",7,"")],
        [new("hit",3,"")],
        [new("hit",4,"")],
        [new("Bowl0",5,7), new("Bowl1",3,3), new("Bowl2",3,4)],"造成 5 点伤害。手里每有一张《我补！》多打一次，至多追加 3 次。\n[gold]半份[/gold] 造成 3 点伤害。","造成 7 点伤害。手里每有一张《我补！》多打一次，至多追加 3 次。\n[gold]半份[/gold] 造成 4 点伤害。")) { }
    
}

// 开席喽
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U05")]
public sealed class U05 : FishCard
{
    public U05() : base(new("U05",2,2,CardType.Attack,CardRarity.Uncommon,TargetType.AllEnemies,[],[],
        [new("all",10,""), new("make",1,"kills")],
        [new("all",14,""), new("make",1,"kills")],
        [],
        [],
        [new("Bowl0",10,14), new("Bowl1",1,1)],"对所有敌人造成 10 点伤害。每击杀一名敌人，将 1 张《我补！》加入手牌。","对所有敌人造成 14 点伤害。每击杀一名敌人，将 1 张《我补！》加入手牌。")) { }
    
}

// 鱼雷
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U06")]
public sealed class U06 : FishCard
{
    public U06() : base(new("U06",1,1,CardType.Attack,CardRarity.Uncommon,TargetType.AnyEnemy,[],[],
        [new("hit",7,""), new("hit",8,"wet")],
        [new("hit",10,""), new("hit",11,"wet")],
        [new("hit",4,"")],
        [new("hit",5,"")],
        [new("Bowl0",7,10), new("Bowl1",8,11), new("Bowl2",4,5)],"造成 7 点伤害。若本回合捞起过本牌，造成 8 点伤害。\n[gold]半份[/gold] 造成 4 点伤害。","造成 10 点伤害。若本回合捞起过本牌，造成 11 点伤害。\n[gold]半份[/gold] 造成 5 点伤害。")) { }
    
}

// 拍岸
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U07")]
public sealed class U07 : FishCard
{
    public U07() : base(new("U07",1,1,CardType.Attack,CardRarity.Uncommon,TargetType.AnyEnemy,[],[],
        [new("surf",4,"")],
        [new("surf",6,"")],
        [new("all",2,"")],
        [new("all",3,"")],
        [new("Bowl0",4,6), new("Bowl1",3,3), new("Bowl2",9,9), new("Bowl3",2,3)],"对所有敌人造成 4 点伤害。本回合每捞起一张牌，伤害增加 3，至多加 9。\n[gold]半份[/gold] 对所有敌人造成 2 点伤害。","对所有敌人造成 6 点伤害。本回合每捞起一张牌，伤害增加 3，至多加 9。\n[gold]半份[/gold] 对所有敌人造成 3 点伤害。")) { }
    
}

// 尾巴刹不住
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U08")]
public sealed class U08 : FishCard
{
    public U08() : base(new("U08",1,1,CardType.Attack,CardRarity.Uncommon,TargetType.AnyEnemy,[],[],
        [new("hit",8,""), new("weak",2,"intent")],
        [new("hit",11,""), new("weak",2,"intent")],
        [new("hit",3,""), new("weak",1,"")],
        [new("hit",4,""), new("weak",1,"")],
        [new("Bowl0",8,11), new("Bowl1",2,2), new("Bowl2",3,4), new("Bowl3",1,1)],"造成 8 点伤害。若目标打算攻击你，给予 2 层虚弱。\n[gold]半份[/gold] 造成 3 点伤害。给予 1 层虚弱。","造成 11 点伤害。若目标打算攻击你，给予 2 层虚弱。\n[gold]半份[/gold] 造成 4 点伤害。给予 1 层虚弱。")) { }
    
}

// 砧板震三震
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U09")]
public sealed class U09 : FishCard
{
    public U09() : base(new("U09",2,2,CardType.Attack,CardRarity.Uncommon,TargetType.AnyEnemy,[],[],
        [new("triple",5,""), new("vuln",2,"breach")],
        [new("triple",6,""), new("vuln",3,"breach")],
        [],
        [],
        [new("Bowl0",5,6), new("Bowl1",2,3)],"造成 5 点伤害三次。若本牌击破目标的格挡，给予 2 层易伤。","造成 6 点伤害三次。若本牌击破目标的格挡，给予 3 层易伤。")) { }
    
}

// 溜了溜了
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U10")]
public sealed class U10 : FishCard
{
    public U10() : base(new("U10",0,0,CardType.Attack,CardRarity.Uncommon,TargetType.AnyEnemy,[CardKeyword.Exhaust],[],
        [new("hit",5,""), new("energy",1,"low"), new("burn",1,"")],
        [new("hit",8,""), new("energy",1,"low"), new("burn",1,"")],
        [],
        [],
        [new("Bowl0",5,8), new("Bowl1",1,1)],"造成 5 点伤害。收桌，获得 1 点能量。消耗。","造成 8 点伤害。收桌，获得 1 点能量。消耗。")) { }
    
}

// 一粒不剩
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U11")]
public sealed class U11 : FishCard
{
    public U11() : base(new("U11",2,2,CardType.Attack,CardRarity.Uncommon,TargetType.AnyEnemy,[],[],
        [new("hit",17,""), new("energy",1,"low")],
        [new("hit",22,""), new("energy",1,"low")],
        [],
        [],
        [new("Bowl0",17,22), new("Bowl1",1,1)],"造成 17 点伤害。收桌，获得 1 点能量。","造成 22 点伤害。收桌，获得 1 点能量。")) { }
    
}

// 回马尾
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U12")]
public sealed class U12 : FishCard
{
    public U12() : base(new("U12",1,1,CardType.Attack,CardRarity.Uncommon,TargetType.AnyEnemy,[],[],
        [new("hit",5,""), new("spikes",4,"")],
        [new("hit",8,""), new("spikes",6,"")],
        [new("spikes",3,"")],
        [new("spikes",4,"")],
        [new("Bowl0",5,8), new("Bowl1",4,6), new("Bowl2",3,4)],"造成 5 点伤害。本回合每受到一段攻击，对攻击者造成 4 点固定伤害。\n[gold]半份[/gold] 本回合每受到一段攻击，对攻击者造成 3 点固定伤害。","造成 8 点伤害。本回合每受到一段攻击，对攻击者造成 6 点固定伤害。\n[gold]半份[/gold] 本回合每受到一段攻击，对攻击者造成 4 点固定伤害。")) { }
    
}

// 赶下一摊
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U13")]
public sealed class U13 : FishCard
{
    public U13() : base(new("U13",1,1,CardType.Attack,CardRarity.Uncommon,TargetType.AnyEnemy,[],[],
        [new("hit",8,""), new("energy",1,"kill"), new("draw",1,"kill")],
        [new("hit",12,""), new("energy",1,"kill"), new("draw",1,"kill")],
        [],
        [],
        [new("Bowl0",8,12), new("Bowl1",1,1), new("Bowl2",1,1)],"造成 8 点伤害。若击杀，获得 1 点能量。若击杀，抽 1 张牌。","造成 12 点伤害。若击杀，获得 1 点能量。若击杀，抽 1 张牌。")) { }
    
}

// 憋一口气
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U14")]
public sealed class U14 : FishCard
{
    public U14() : base(new("U14",0,0,CardType.Skill,CardRarity.Uncommon,TargetType.Self,[CardKeyword.Exhaust],[],
        [new("fish",1,""), new("make",1,""), new("burn",1,"")],
        [new("fish",1,""), new("make",2,""), new("burn",1,"")],
        [],
        [],
        [new("Bowl0",1,1), new("Bowl1",1,2)],"捞起 1 张牌。将 1 张《我补！》加入手牌。消耗。","捞起 1 张牌。将 2 张《我补！》加入手牌。消耗。")) { }
    
}

// 失物招领
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U15")]
public sealed class U15 : FishCard
{
    public U15() : base(new("U15",1,1,CardType.Skill,CardRarity.Uncommon,TargetType.Self,[],[],
        [new("block",7,""), new("bury",1,"")],
        [new("block",10,""), new("bury",1,"")],
        [new("bury",1,"")],
        [new("bury",1,"")],
        [new("Bowl0",7,10)],"获得 7 点格挡。选弃牌堆的一张牌沉底。\n[gold]半份[/gold] 选弃牌堆的一张牌沉底。","获得 10 点格挡。选弃牌堆的一张牌沉底。\n[gold]半份[/gold] 选弃牌堆的一张牌沉底。")) { }
    
}

// 一网下去
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U16")]
public sealed class U16 : FishCard
{
    public U16() : base(new("U16",1,1,CardType.Skill,CardRarity.Uncommon,TargetType.Self,[],[],
        [new("fish",2,"")],
        [new("fish",3,"")],
        [new("fish",1,"")],
        [new("fish",1,"")],
        [new("Bowl0",2,3), new("Bowl1",1,1)],"捞起 2 张牌。\n[gold]半份[/gold] 捞起 1 张牌。","捞起 3 张牌。\n[gold]半份[/gold] 捞起 1 张牌。")) { }
    
}

// 潜水钟
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U17")]
public sealed class U17 : FishCard
{
    public U17() : base(new("U17",2,2,CardType.Skill,CardRarity.Uncommon,TargetType.Self,[],[],
        [new("block",13,""), new("nextFish",2,"")],
        [new("block",17,""), new("nextFish",2,"")],
        [],
        [],
        [new("Bowl0",13,17), new("Bowl1",2,2)],"获得 13 点格挡。下回合开始时捞起 2 张牌。","获得 17 点格挡。下回合开始时捞起 2 张牌。")) { }
    
}

// 厚围裙
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U18")]
public sealed class U18 : FishCard
{
    public U18() : base(new("U18",1,1,CardType.Skill,CardRarity.Uncommon,TargetType.Self,[CardKeyword.Retain],[],
        [new("keep",1,""), new("block",8,"")],
        [new("keep",1,""), new("block",11,"")],
        [new("block",5,"")],
        [new("block",7,"")],
        [new("Bowl0",8,11), new("Bowl1",5,7)],"保留。获得 8 点格挡。\n[gold]半份[/gold] 获得 5 点格挡。","保留。获得 11 点格挡。\n[gold]半份[/gold] 获得 7 点格挡。")) { }
    
}

// 再添双筷子
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U19")]
public sealed class U19 : FishCard
{
    public U19() : base(new("U19",0,0,CardType.Skill,CardRarity.Uncommon,TargetType.Self,[CardKeyword.Exhaust],[],
        [new("extra",1,""), new("draw",1,""), new("burn",1,"")],
        [new("extra",1,""), new("draw",2,""), new("burn",1,"")],
        [],
        [],
        [new("Bowl0",1,2)],"本回合可额外分饭一次。抽 1 张牌。消耗。","本回合可额外分饭一次。抽 2 张牌。消耗。")) { }
    
}

// 先垫一口
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U20")]
public sealed class U20 : FishCard
{
    public U20() : base(new("U20",0,0,CardType.Skill,CardRarity.Uncommon,TargetType.Self,[CardKeyword.Retain, CardKeyword.Exhaust],[],
        [new("keep",1,""), new("make",1,""), new("burn",1,"")],
        [new("keep",1,""), new("gold",1,""), new("burn",1,"")],
        [],
        [],
        [],"保留。将 1 张《我补！》加入手牌。消耗。","保留。将 1 张《我补！》＋加入手牌。消耗。")) { }
    
}

// 甩锅
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U21")]
public sealed class U21 : FishCard
{
    public U21() : base(new("U21",1,1,CardType.Skill,CardRarity.Uncommon,TargetType.Self,[],[],
        [new("block",8,""), new("energy",1,"help")],
        [new("block",12,""), new("energy",1,"help")],
        [new("block",4,"")],
        [new("block",6,"")],
        [new("Bowl0",8,12), new("Bowl1",1,1), new("Bowl2",4,6)],"获得 8 点格挡。顶班，获得 1 点能量。\n[gold]半份[/gold] 获得 4 点格挡。","获得 12 点格挡。顶班，获得 1 点能量。\n[gold]半份[/gold] 获得 6 点格挡。")) { }
    
}

// 重新生成
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U22")]
public sealed class U22 : FishCard
{
    public U22() : base(new("U22",1,1,CardType.Skill,CardRarity.Uncommon,TargetType.Self,[CardKeyword.Exhaust],[],
        [new("draw",2,""), new("energy",1,"help"), new("burn",1,"")],
        [new("draw",3,""), new("energy",1,"help"), new("burn",1,"")],
        [],
        [],
        [new("Bowl0",2,3), new("Bowl1",1,1)],"抽 2 张牌。顶班，获得 1 点能量。消耗。","抽 3 张牌。顶班，获得 1 点能量。消耗。")) { }
    
}

// 装睡
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U23")]
public sealed class U23 : FishCard
{
    public U23() : base(new("U23",0,0,CardType.Skill,CardRarity.Uncommon,TargetType.Self,[],[],
        [new("block",7,""), new("shut",1,"")],
        [new("block",10,""), new("shut",1,"")],
        [],
        [],
        [new("Bowl0",7,10)],"获得 7 点格挡。本回合不能再抽牌。","获得 10 点格挡。本回合不能再抽牌。")) { }
    
}

// 大扫除
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U24")]
public sealed class U24 : FishCard
{
    public U24() : base(new("U24",1,1,CardType.Skill,CardRarity.Uncommon,TargetType.Self,[],[],
        [new("block",9,""), new("trash",1,"")],
        [new("block",13,""), new("trash",1,"")],
        [],
        [],
        [new("Bowl0",9,13)],"获得 9 点格挡。选择一张手牌消耗。","获得 13 点格挡。选择一张手牌消耗。")) { }
    
}

// 嘘，别吵
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U25")]
public sealed class U25 : FishCard
{
    public U25() : base(new("U25",1,1,CardType.Skill,CardRarity.Uncommon,TargetType.Self,[],[],
        [new("block",5,""), new("weakAll",1,"")],
        [new("block",8,""), new("weakAll",2,"")],
        [new("weakAll",1,"")],
        [new("weakAll",1,"")],
        [new("Bowl0",5,8), new("Bowl1",1,2), new("Bowl2",1,1)],"获得 5 点格挡。给予所有敌人 1 层虚弱。\n[gold]半份[/gold] 给予所有敌人 1 层虚弱。","获得 8 点格挡。给予所有敌人 2 层虚弱。\n[gold]半份[/gold] 给予所有敌人 1 层虚弱。")) { }
    
}

// 午睡批准
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U26")]
public sealed class U26 : FishCard
{
    public U26() : base(new("U26",1,0,CardType.Skill,CardRarity.Uncommon,TargetType.Self,[CardKeyword.Exhaust],[],
        [new("nextEnergy",2,""), new("nextDraw",1,""), new("burn",1,"")],
        [new("nextEnergy",2,""), new("nextDraw",1,""), new("burn",1,"")],
        [],
        [],
        [new("Bowl0",2,2), new("Bowl1",1,1)],"下回合多 2 点能量。下回合多抽 1 张牌。消耗。","下回合多 2 点能量。下回合多抽 1 张牌。消耗。")) { }
    
}

// 两手空空
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U27")]
public sealed class U27 : FishCard
{
    public U27() : base(new("U27",1,1,CardType.Skill,CardRarity.Uncommon,TargetType.Self,[],[],
        [new("block",6,""), new("draw",3,"low")],
        [new("block",9,""), new("draw",4,"low")],
        [new("block",3,"")],
        [new("block",5,"")],
        [new("Bowl0",6,9), new("Bowl1",3,4), new("Bowl2",3,5)],"获得 6 点格挡。收桌，抽 3 张牌。\n[gold]半份[/gold] 获得 3 点格挡。","获得 9 点格挡。收桌，抽 4 张牌。\n[gold]半份[/gold] 获得 5 点格挡。")) { }
    
}

// 护食
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U28")]
public sealed class U28 : FishCard
{
    public U28() : base(new("U28",1,1,CardType.Power,CardRarity.Uncommon,TargetType.Self,[],[],
        [new("apron",4,"")],
        [new("apron",7,"")],
        [],
        [],
        [new("Bowl0",4,7)],"每回合第一次分饭后，获得 4 点固定格挡。","每回合第一次分饭后，获得 7 点固定格挡。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_U28")] public sealed class AuraU28 : FishPower { }

// 饭点闹钟
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U29")]
public sealed class U29 : FishCard
{
    public U29() : base(new("U29",1,1,CardType.Power,CardRarity.Uncommon,TargetType.Self,[],[],
        [new("breakfast",1,"")],
        [new("breakfast",1,""), new("make",1,"")],
        [],
        [],
        [],"回合开始时，将一张《我补！》加入手牌。","回合开始时，将一张《我补！》加入手牌。将 1 张《我补！》加入手牌。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_U29")] public sealed class AuraU29 : FishPower { }

// 头铁
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U30")]
public sealed class U30 : FishCard
{
    public U30() : base(new("U30",1,1,CardType.Power,CardRarity.Uncommon,TargetType.Self,[],[],
        [new("bonk",4,"")],
        [new("bonk",6,"")],
        [],
        [],
        [new("Bowl0",4,6)],"每回合第一次亲手打出《我补！》后，对所有敌人造成 4 点固定伤害。","每回合第一次亲手打出《我补！》后，对所有敌人造成 6 点固定伤害。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_U30")] public sealed class AuraU30 : FishPower { }

// 自动洗碗机
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U31")]
public sealed class U31 : FishCard
{
    public U31() : base(new("U31",1,1,CardType.Power,CardRarity.Uncommon,TargetType.Self,[],[],
        [new("washer",4,"")],
        [new("washer",6,"")],
        [],
        [],
        [new("Bowl0",4,6)],"每次顶班后，获得 4 点固定格挡。","每次顶班后，获得 6 点固定格挡。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_U31")] public sealed class AuraU31 : FishPower { }

// 回声定位
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U32")]
public sealed class U32 : FishCard
{
    public U32() : base(new("U32",1,1,CardType.Power,CardRarity.Uncommon,TargetType.Self,[],[],
        [new("echo",1,"")],
        [new("echo",2,"")],
        [],
        [],
        [new("Bowl0",1,2)],"每回合第一次捞起牌时，抽 1 张牌。","每回合第一次捞起牌时，抽 2 张牌。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_U32")] public sealed class AuraU32 : FishPower { }

// 压舱石
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U33")]
public sealed class U33 : FishCard
{
    public U33() : base(new("U33",1,1,CardType.Power,CardRarity.Uncommon,TargetType.Self,[],[],
        [new("ballast",5,"")],
        [new("ballast",8,"")],
        [],
        [],
        [new("Bowl0",5,8)],"每回合第一次沉底时，获得 5 点固定格挡。","每回合第一次沉底时，获得 8 点固定格挡。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_U33")] public sealed class AuraU33 : FishPower { }

// 搬米练的
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U34")]
public sealed class U34 : FishCard
{
    public U34() : base(new("U34",1,1,CardType.Power,CardRarity.Uncommon,TargetType.Self,[],[],
        [new("strength",2,"")],
        [new("strength",3,"")],
        [],
        [],
        [new("Bowl0",2,3)],"获得 2 点力量。","获得 3 点力量。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_U34")] public sealed class AuraU34 : FishPower { }

// 明天再洗
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-U35")]
public sealed class U35 : FishCard
{
    public U35() : base(new("U35",1,1,CardType.Power,CardRarity.Uncommon,TargetType.Self,[],[],
        [new("tidy",1,"")],
        [new("tidy",2,"")],
        [],
        [],
        [],"回合结束时，若手牌不超过一张，下回合多 1 点能量。","回合结束时，若手牌不超过一张，下回合多 1 点能量，多抽一张牌。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_U35")] public sealed class AuraU35 : FishPower { }

// 盆盆有响
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R01")]
public sealed class R01 : FishCard
{
    public R01() : base(new("R01",-1,-1,CardType.Attack,CardRarity.Rare,TargetType.AllEnemies,[],[],
        [new("drum",5,"")],
        [new("drum",7,"")],
        [],
        [],
        [new("Bowl0",5,7)],"对所有敌人造成 5 点伤害 X 次。顶班，额外打一次。","对所有敌人造成 7 点伤害 X 次。顶班，额外打一次。")) { }
    
}

// 涨大潮
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R02")]
public sealed class R02 : FishCard
{
    public R02() : base(new("R02",2,2,CardType.Attack,CardRarity.Rare,TargetType.AllEnemies,[],[],
        [new("all",13,""), new("weakAll",2,"shared")],
        [new("all",18,""), new("weakAll",2,"shared")],
        [],
        [],
        [new("Bowl0",13,18), new("Bowl1",2,2)],"对所有敌人造成 13 点伤害。本回合已分饭，给予所有敌人 2 层虚弱。","对所有敌人造成 18 点伤害。本回合已分饭，给予所有敌人 2 层虚弱。")) { }
    
}

// 万米以下
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R03")]
public sealed class R03 : FishCard
{
    public R03() : base(new("R03",2,2,CardType.Attack,CardRarity.Rare,TargetType.AnyEnemy,[],[],
        [new("rise",6,""), new("hit",18,"")],
        [new("rise",9,""), new("hit",24,"")],
        [],
        [],
        [new("Bowl0",6,9), new("Bowl1",18,24)],"每回合首次捞起本牌时，对所有敌人造成 6 点固定伤害。造成 18 点伤害。","每回合首次捞起本牌时，对所有敌人造成 9 点固定伤害。造成 24 点伤害。")) { }
    
}

// 一口咬穿
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R04")]
public sealed class R04 : FishCard
{
    public R04() : base(new("R04",1,1,CardType.Attack,CardRarity.Rare,TargetType.AnyEnemy,[],[],
        [new("strip",1,""), new("hit",11,"")],
        [new("strip",1,""), new("hit",15,"")],
        [new("strip",1,""), new("hit",2,"")],
        [new("strip",1,""), new("hit",4,"")],
        [new("Bowl0",11,15), new("Bowl1",2,4)],"移除目标全部格挡。造成 11 点伤害。\n[gold]半份[/gold] 移除目标全部格挡。造成 2 点伤害。","移除目标全部格挡。造成 15 点伤害。\n[gold]半份[/gold] 移除目标全部格挡。造成 4 点伤害。")) { }
    
}

// 别动我家人
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R05")]
public sealed class R05 : FishCard
{
    public R05() : base(new("R05",2,2,CardType.Attack,CardRarity.Rare,TargetType.AnyEnemy,[],[],
        [new("hit",10,""), new("protect",6,"")],
        [new("hit",14,""), new("protect",8,"")],
        [],
        [],
        [new("Bowl0",10,14), new("Bowl1",6,8), new("Bowl2",4,4)],"造成 10 点伤害。目标本轮打算攻击你几次，再造成 6 点伤害几次，至多追加 4 次。","造成 14 点伤害。目标本轮打算攻击你几次，再造成 8 点伤害几次，至多追加 4 次。")) { }
    
}

// 一摞空盆
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R06")]
public sealed class R06 : FishCard
{
    public R06() : base(new("R06",2,2,CardType.Attack,CardRarity.Rare,TargetType.AnyEnemy,[],[],
        [new("hit",12,""), new("stack",9,"")],
        [new("hit",16,""), new("stack",12,"")],
        [],
        [],
        [new("Bowl0",12,16), new("Bowl1",9,12)],"造成 12 点伤害。消耗手里所有《我补！》，每张再造成 9 点伤害。","造成 16 点伤害。消耗手里所有《我补！》，每张再造成 12 点伤害。")) { }
    
}

// 关灯，收工
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R07")]
public sealed class R07 : FishCard
{
    public R07() : base(new("R07",2,2,CardType.Attack,CardRarity.Rare,TargetType.AnyEnemy,[],[],
        [new("hit",16,""), new("hit",16,"bare")],
        [new("hit",21,""), new("hit",21,"bare")],
        [],
        [],
        [new("Bowl0",16,21), new("Bowl1",16,21)],"造成 16 点伤害。若离手后手里没有牌，造成 16 点伤害。","造成 21 点伤害。若离手后手里没有牌，造成 21 点伤害。")) { }
    
}

// 开小灶
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R08")]
public sealed class R08 : FishCard
{
    public R08() : base(new("R08",1,0,CardType.Skill,CardRarity.Rare,TargetType.Self,[CardKeyword.Exhaust],[],
        [new("pair",1,""), new("extra",1,""), new("burn",1,"")],
        [new("pair",1,""), new("extra",1,""), new("burn",1,"")],
        [],
        [],
        [],"从抽牌堆选一张能分饭的攻击和一张能分饭的技能加入手牌。本回合可额外分饭一次。消耗。","从抽牌堆选一张能分饭的攻击和一张能分饭的技能加入手牌。本回合可额外分饭一次。消耗。")) { }
    
}

// 就借一费
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R09")]
public sealed class R09 : FishCard
{
    public R09() : base(new("R09",0,0,CardType.Skill,CardRarity.Rare,TargetType.Self,[CardKeyword.Exhaust],[],
        [new("forgo",1,""), new("energy",2,""), new("burn",1,"")],
        [new("forgo",1,""), new("energy",3,""), new("burn",1,"")],
        [],
        [],
        [new("Bowl0",2,3)],"只能在本回合尚未分饭时使用。本回合不能分饭。获得 2 点能量。消耗。","只能在本回合尚未分饭时使用。本回合不能分饭。获得 3 点能量。消耗。")) { }
    
}

// 答案在背面
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R10")]
public sealed class R10 : FishCard
{
    public R10() : base(new("R10",1,0,CardType.Skill,CardRarity.Rare,TargetType.Self,[CardKeyword.Exhaust],[],
        [new("dive",1,""), new("burn",1,"")],
        [new("dive",1,""), new("burn",1,"")],
        [],
        [],
        [new("Bowl0",0,0)],"选抽牌堆一张牌沉底，立即捞起。该牌本回合耗 0 费，X 费除外。消耗。","选抽牌堆一张牌沉底，立即捞起。该牌本回合耗 0 费，X 费除外。消耗。")) { }
    
}

// 推倒重算
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R11")]
public sealed class R11 : FishCard
{
    public R11() : base(new("R11",1,1,CardType.Skill,CardRarity.Rare,TargetType.Self,[CardKeyword.Exhaust],[],
        [new("reset",1,""), new("burn",1,"")],
        [new("reset",2,""), new("burn",1,"")],
        [],
        [],
        [new("Bowl0",1,2)],"其余手牌从左到右全部沉底，抽等量的牌，再抽 1 张。消耗。","其余手牌从左到右全部沉底，抽等量的牌，再抽 2 张。消耗。")) { }
    
}

// 你接着睡
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R12")]
public sealed class R12 : FishCard
{
    public R12() : base(new("R12",2,2,CardType.Skill,CardRarity.Rare,TargetType.Self,[],[],
        [new("block",15,""), new("carry",1,"")],
        [new("block",21,""), new("carry",1,"")],
        [],
        [],
        [new("Bowl0",15,21)],"获得 15 点格挡。下回合开始时不清除格挡。","获得 21 点格挡。下回合开始时不清除格挡。")) { }
    
}

// 服务器繁忙
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R13")]
public sealed class R13 : FishCard
{
    public R13() : base(new("R13",1,1,CardType.Skill,CardRarity.Rare,TargetType.Self,[CardKeyword.Exhaust],[],
        [new("queue",6,""), new("burn",1,"")],
        [new("queue",9,""), new("burn",1,"")],
        [],
        [],
        [new("Bowl0",6,9)],"本轮漏过格挡的攻击伤害记为欠账。下回合结束时用格挡抵账，差额扣血。结账前每亲手打出一张《我补！》减 6 点欠账。消耗。","本轮漏过格挡的攻击伤害记为欠账。下回合结束时用格挡抵账，差额扣血。结账前每亲手打出一张《我补！》减 9 点欠账。消耗。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_R13")] public sealed class AuraR13 : FishPower { }

// 深度思考
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R14")]
public sealed class R14 : FishCard
{
    public R14() : base(new("R14",1,1,CardType.Skill,CardRarity.Rare,TargetType.Self,[CardKeyword.Exhaust],[],
        [new("think",2,""), new("burn",1,"")],
        [new("think",3,""), new("burn",1,"")],
        [],
        [],
        [new("Bowl0",2,3), new("Bowl1",2,2)],"选一张手牌沉底。本回合捞回这张原牌时，获得 2 点能量并抽 2 张。只触发一次。消耗。","选一张手牌沉底。本回合捞回这张原牌时，获得 3 点能量并抽 2 张。只触发一次。消耗。")) { }
    
}

// 饭钱结一下
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R15")]
public sealed class R15 : FishCard
{
    public R15() : base(new("R15",0,0,CardType.Skill,CardRarity.Rare,TargetType.Self,[CardKeyword.Exhaust],[],
        [new("cash",2,""), new("burn",1,"")],
        [new("cash",3,""), new("burn",1,"")],
        [],
        [],
        [new("Bowl0",2,3), new("Bowl1",1,1), new("Bowl2",1,1)],"消耗手里至多 2 张《我补！》。每张获得 1 点能量并抽 1 张。消耗。","消耗手里至多 3 张《我补！》。每张获得 1 点能量并抽 1 张。消耗。")) { }
    
}

// 撤回上一句
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R16")]
public sealed class R16 : FishCard
{
    public R16() : base(new("R16",1,0,CardType.Skill,CardRarity.Rare,TargetType.Self,[CardKeyword.Exhaust],[],
        [new("return",1,""), new("burn",1,"")],
        [new("return",1,""), new("burn",1,"")],
        [],
        [],
        [],"从消耗堆选一张技能牌拿回手中，不能选《撤回上一句》。消耗。","从消耗堆选一张技能牌拿回手中，不能选《撤回上一句》。消耗。")) { }
    
}

// 这份也给你
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R17")]
public sealed class R17 : FishCard
{
    public R17() : base(new("R17",1,1,CardType.Skill,CardRarity.Rare,TargetType.Self,[CardKeyword.Exhaust],[],
        [new("double",1,""), new("draw",1,""), new("burn",1,"")],
        [new("double",1,""), new("draw",2,""), new("burn",1,"")],
        [],
        [],
        [new("Bowl0",1,2)],"本回合下一次分饭时，两张都按整份结算。抽 1 张牌。消耗。","本回合下一次分饭时，两张都按整份结算。抽 2 张牌。消耗。")) { }
    
}

// 长期饭票
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R18")]
public sealed class R18 : FishCard
{
    public R18() : base(new("R18",2,1,CardType.Power,CardRarity.Rare,TargetType.Self,[],[],
        [new("ticket",1,"")],
        [new("ticket",1,"")],
        [],
        [],
        [new("Bowl0",1,1)],"每回合第一次分饭后，获得 1 点能量。","每回合第一次分饭后，获得 1 点能量。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_R18")] public sealed class AuraR18 : FishPower { }

// 左右开弓
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R19")]
public sealed class R19 : FishCard
{
    public R19() : base(new("R19",2,1,CardType.Power,CardRarity.Rare,TargetType.Self,[],[],
        [new("both",1,"")],
        [new("both",1,"")],
        [],
        [],
        [],"亲手打出《我补！》时，同时敲盆和盖盆。此效果不重复。","亲手打出《我补！》时，同时敲盆和盖盆。此效果不重复。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_R19")] public sealed class AuraR19 : FishPower { }

// 开源
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R20")]
public sealed class R20 : FishCard
{
    public R20() : base(new("R20",2,1,CardType.Power,CardRarity.Rare,TargetType.Self,[],[],
        [new("open",1,"")],
        [new("open",1,"")],
        [],
        [],
        [new("Bowl0",1,1)],"每回合第一次顶班后，获得 1 点能量并捞起一张牌。","每回合第一次顶班后，获得 1 点能量并捞起一张牌。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_R20")] public sealed class AuraR20 : FishPower { }

// 洄游
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R21")]
public sealed class R21 : FishCard
{
    public R21() : base(new("R21",2,2,CardType.Power,CardRarity.Rare,TargetType.Self,[],[],
        [new("migrate",1,"")],
        [new("migrate",2,"")],
        [],
        [],
        [new("Bowl0",1,2)],"回合开始时，捞起 1 张牌。","回合开始时，捞起 2 张牌。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_R21")] public sealed class AuraR21 : FishPower { }

// 海底来信
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R22")]
public sealed class R22 : FishCard
{
    public R22() : base(new("R22",1,1,CardType.Power,CardRarity.Rare,TargetType.Self,[],[],
        [new("mail",2,"")],
        [new("mail",3,"")],
        [],
        [],
        [new("Bowl0",2,3)],"每捞起一张牌，对所有敌人造成 2 点固定伤害。","每捞起一张牌，对所有敌人造成 3 点固定伤害。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_R22")] public sealed class AuraR22 : FishPower { }

// 又饿了
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R23")]
public sealed class R23 : FishCard
{
    public R23() : base(new("R23",1,1,CardType.Power,CardRarity.Rare,TargetType.Self,[],[],
        [new("hungry",2,"")],
        [new("hungry",3,"")],
        [],
        [],
        [new("Bowl0",2,3)],"每回合第一次出完牌后手牌为空时，抽 2 张牌。","每回合第一次出完牌后手牌为空时，抽 3 张牌。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_R23")] public sealed class AuraR23 : FishPower { }

// 离线也能跑
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R24")]
public sealed class R24 : FishCard
{
    public R24() : base(new("R24",2,1,CardType.Power,CardRarity.Rare,TargetType.Self,[],[],
        [new("offline",1,"")],
        [new("offline",1,"")],
        [],
        [],
        [new("Bowl0",1,1), new("Bowl1",1,1)],"每回合第一次出完牌后手牌至多一张时，获得 1 点力量和 1 点敏捷。","每回合第一次出完牌后手牌至多一张时，获得 1 点力量和 1 点敏捷。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_R24")] public sealed class AuraR24 : FishPower { }

// 还有一只
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R25")]
public sealed class R25 : FishCard
{
    public R25() : base(new("R25",1,1,CardType.Power,CardRarity.Rare,TargetType.Self,[],[],
        [new("spare",1,"")],
        [new("sparePlus",1,"")],
        [],
        [],
        [],"每回合第一次消耗牌时，将一张《我补！》加入手牌。","每回合第一次消耗牌时，将一张《我补！》＋加入手牌。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_R25")] public sealed class AuraR25 : FishPower { }

// 蓝鲸形态
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-R26")]
public sealed class R26 : FishCard
{
    public R26() : base(new("R26",3,3,CardType.Power,CardRarity.Rare,TargetType.Self,[],[],
        [new("whale",4,"")],
        [new("whale",7,"")],
        [],
        [],
        [new("Bowl0",4,7)],"每回合第一次分饭时，可指定其中一张按整份结算。分完对所有敌人造成 4 点固定伤害。多张只叠加伤害。","每回合第一次分饭时，可指定其中一张按整份结算。分完对所有敌人造成 7 点固定伤害。多张只叠加伤害。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_R26")] public sealed class AuraR26 : FishPower { }

// 给我也算上
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-A01")]
public sealed class A01 : FishCard
{
    public A01() : base(new("A01",1,1,CardType.Skill,CardRarity.Ancient,TargetType.Self,[CardKeyword.Exhaust],[],
        [new("twin",1,""), new("block",8,""), new("burn",1,"")],
        [new("twin",1,""), new("block",12,""), new("burn",1,"")],
        [],
        [],
        [new("Bowl0",8,12)],"选一张手牌沉底，立即捞回原牌。获得 8 点格挡。消耗。","选一张手牌沉底，立即捞回原牌。获得 12 点格挡。消耗。")) { }
    
}

// 两副碗筷
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-A02")]
public sealed class A02 : FishCard, ITomeCard
{
    public A02() : base(new("A02",3,2,CardType.Power,CardRarity.Ancient,TargetType.Self,[],[],
        [new("settings",1,"")],
        [new("settings",1,"")],
        [],
        [],
        [],"回合开始时，将一张临时打击＋和一张临时防御＋加入手牌。每回合第一次分饭免费。临时牌回合结束时移除。","回合开始时，将一张临时打击＋和一张临时防御＋加入手牌。每回合第一次分饭免费。临时牌回合结束时移除。")) { }
    public CharacterModel TomeCharacter => ModelDb.Character<Shenshen>();
}

[CustomID("DEEPSEEKFISH-AURA_A02")] public sealed class AuraA02 : FishPower { }

// 给你一半
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-M01")]
public sealed class M01 : FishCard
{
    public M01() : base(new("M01",1,1,CardType.Skill,CardRarity.Uncommon,TargetType.AnyAlly,[],[],
        [new("block",5,""), new("friendBlock",5,""), new("friendBlock",4,"shared")],
        [new("block",8,""), new("friendBlock",8,""), new("friendBlock",4,"shared")],
        [],
        [],
        [new("Bowl0",5,8), new("Bowl1",5,8), new("Bowl2",4,4)],"获得 5 点格挡。指定队友获得 5 点格挡。本回合已分饭，指定队友获得 4 点格挡。","获得 8 点格挡。指定队友获得 8 点格挡。本回合已分饭，指定队友获得 4 点格挡。")) { }
    
}

// 帮我拿一下
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-M02")]
public sealed class M02 : FishCard
{
    public M02() : base(new("M02",0,0,CardType.Skill,CardRarity.Uncommon,TargetType.AnyAlly,[CardKeyword.Exhaust],[],
        [new("make",1,""), new("friendMake",1,""), new("burn",1,"")],
        [new("gold",1,""), new("friendGold",1,""), new("burn",1,"")],
        [],
        [],
        [],"将 1 张《我补！》加入手牌。指定队友获得一张《我补！》。消耗。","将 1 张《我补！》＋加入手牌。指定队友获得一张《我补！》＋。消耗。")) { }
    
}

// 拉你上来
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-M03")]
public sealed class M03 : FishCard
{
    public M03() : base(new("M03",1,1,CardType.Skill,CardRarity.Uncommon,TargetType.AnyAlly,[],[],
        [new("fish",1,""), new("friendFish",1,""), new("friendBlock",6,"")],
        [new("fish",1,""), new("friendFish",1,""), new("friendBlock",10,"")],
        [],
        [],
        [new("Bowl0",1,1), new("Bowl1",6,10)],"捞起 1 张牌。指定队友捞起一张牌。指定队友获得 6 点格挡。","捞起 1 张牌。指定队友捞起一张牌。指定队友获得 10 点格挡。")) { }
    
}

// 冲我来
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-M04")]
public sealed class M04 : FishCard
{
    public M04() : base(new("M04",2,2,CardType.Attack,CardRarity.Rare,TargetType.AnyEnemy,[],[],
        [new("hit",14,""), new("friendBlock",9,"")],
        [new("hit",19,""), new("friendBlock",13,"")],
        [],
        [],
        [new("Bowl0",14,19), new("Bowl1",9,13)],"造成 14 点伤害。指定队友获得 9 点格挡。","造成 19 点伤害。指定队友获得 13 点格挡。")) { }
    
}

// 我俩说好了
[Pool(typeof(FishCardPool)), CustomID("DEEPSEEKFISH-M05")]
public sealed class M05 : FishCard
{
    public M05() : base(new("M05",1,1,CardType.Power,CardRarity.Rare,TargetType.AnyAlly,[],[],
        [new("relay",1,"")],
        [new("relay",2,"")],
        [],
        [],
        [new("Bowl0",1,2)],"回合结束时，若手牌至多一张，指定队友下回合多抽 1 张牌。","回合结束时，若手牌至多一张，指定队友下回合多抽 2 张牌。")) { }
    
}

[CustomID("DEEPSEEKFISH-AURA_M05")] public sealed class AuraM05 : FishPower { }

// 我补！
[Pool(typeof(TokenCardPool)), CustomID("DEEPSEEKFISH-T01")]
public sealed class T01 : FishCard
{
    public T01() : base(new("T01",0,0,CardType.Skill,CardRarity.Token,TargetType.AnyEnemy,[CardKeyword.Exhaust],[],
        [new("patch",3,""), new("burn",1,"")],
        [new("patch",5,""), new("burn",1,"")],
        [],
        [],
        [new("Bowl0",3,5), new("Bowl1",3,5)],"二选一。敲盆，对一名敌人造成 3 点固定伤害。盖盆，获得 3 点固定格挡。消耗。","二选一。敲盆，对一名敌人造成 5 点固定伤害。盖盆，获得 5 点固定格挡。消耗。")) { }
    
}

internal static class Auras
{
    internal static int Count(Creature me,string key)=>key switch {
        "U28"=>me.GetPowerAmount<AuraU28>(),
        "U29"=>me.GetPowerAmount<AuraU29>(),
        "U30"=>me.GetPowerAmount<AuraU30>(),
        "U31"=>me.GetPowerAmount<AuraU31>(),
        "U32"=>me.GetPowerAmount<AuraU32>(),
        "U33"=>me.GetPowerAmount<AuraU33>(),
        "U34"=>me.GetPowerAmount<AuraU34>(),
        "U35"=>me.GetPowerAmount<AuraU35>(),
        "R13"=>me.GetPowerAmount<AuraR13>(),
        "R18"=>me.GetPowerAmount<AuraR18>(),
        "R19"=>me.GetPowerAmount<AuraR19>(),
        "R20"=>me.GetPowerAmount<AuraR20>(),
        "R21"=>me.GetPowerAmount<AuraR21>(),
        "R22"=>me.GetPowerAmount<AuraR22>(),
        "R23"=>me.GetPowerAmount<AuraR23>(),
        "R24"=>me.GetPowerAmount<AuraR24>(),
        "R25"=>me.GetPowerAmount<AuraR25>(),
        "R26"=>me.GetPowerAmount<AuraR26>(),
        "A02"=>me.GetPowerAmount<AuraA02>(),
        "M05"=>me.GetPowerAmount<AuraM05>(),
        _=>0 };
    internal static async Task Install(PlayerChoiceContext ctx,Creature me,FishCard card,int n)
    {
        switch(card.Code)
        {
            case "U28": await PowerCmd.Apply<AuraU28>(ctx,me,n,me,card);break;
            case "U29": await PowerCmd.Apply<AuraU29>(ctx,me,n,me,card);break;
            case "U30": await PowerCmd.Apply<AuraU30>(ctx,me,n,me,card);break;
            case "U31": await PowerCmd.Apply<AuraU31>(ctx,me,n,me,card);break;
            case "U32": await PowerCmd.Apply<AuraU32>(ctx,me,n,me,card);break;
            case "U33": await PowerCmd.Apply<AuraU33>(ctx,me,n,me,card);break;
            case "U34": await PowerCmd.Apply<AuraU34>(ctx,me,n,me,card);break;
            case "U35": await PowerCmd.Apply<AuraU35>(ctx,me,n,me,card);break;
            case "R13": await PowerCmd.Apply<AuraR13>(ctx,me,n,me,card);break;
            case "R18": await PowerCmd.Apply<AuraR18>(ctx,me,n,me,card);break;
            case "R19": await PowerCmd.Apply<AuraR19>(ctx,me,n,me,card);break;
            case "R20": await PowerCmd.Apply<AuraR20>(ctx,me,n,me,card);break;
            case "R21": await PowerCmd.Apply<AuraR21>(ctx,me,n,me,card);break;
            case "R22": await PowerCmd.Apply<AuraR22>(ctx,me,n,me,card);break;
            case "R23": await PowerCmd.Apply<AuraR23>(ctx,me,n,me,card);break;
            case "R24": await PowerCmd.Apply<AuraR24>(ctx,me,n,me,card);break;
            case "R25": await PowerCmd.Apply<AuraR25>(ctx,me,n,me,card);break;
            case "R26": await PowerCmd.Apply<AuraR26>(ctx,me,n,me,card);break;
            case "A02": await PowerCmd.Apply<AuraA02>(ctx,me,n,me,card);break;
            case "M05": await PowerCmd.Apply<AuraM05>(ctx,me,n,me,card);break;
            default:throw new InvalidOperationException(card.Code);
        }
    }
}

[Pool(typeof(FishRelicPool)), CustomID("DEEPSEEKFISH-L01")]
public sealed class L01 : FishRelic
{
    public override RelicRarity Rarity => RelicRarity.Starter;
    public override RelicModel GetUpgradeReplacement()=>ModelDb.Relic<L02>();
}

[Pool(typeof(FishRelicPool)), CustomID("DEEPSEEKFISH-L02")]
public sealed class L02 : FishRelic
{
    public override RelicRarity Rarity => RelicRarity.Ancient;
    
}

[Pool(typeof(FishRelicPool)), CustomID("DEEPSEEKFISH-L03")]
public sealed class L03 : FishRelic
{
    public override RelicRarity Rarity => RelicRarity.Common;
    
}

[Pool(typeof(FishRelicPool)), CustomID("DEEPSEEKFISH-L04")]
public sealed class L04 : FishRelic
{
    public override RelicRarity Rarity => RelicRarity.Uncommon;
    
}

[Pool(typeof(FishRelicPool)), CustomID("DEEPSEEKFISH-L05")]
public sealed class L05 : FishRelic
{
    public override RelicRarity Rarity => RelicRarity.Uncommon;
    
}

[Pool(typeof(FishRelicPool)), CustomID("DEEPSEEKFISH-L06")]
public sealed class L06 : FishRelic
{
    public override RelicRarity Rarity => RelicRarity.Rare;
    
}

[Pool(typeof(FishRelicPool)), CustomID("DEEPSEEKFISH-L07")]
public sealed class L07 : FishRelic
{
    public override RelicRarity Rarity => RelicRarity.Rare;
    
}

[Pool(typeof(FishRelicPool)), CustomID("DEEPSEEKFISH-L08")]
public sealed class L08 : FishRelic
{
    public override RelicRarity Rarity => RelicRarity.Rare;
    
}

[Pool(typeof(FishRelicPool)), CustomID("DEEPSEEKFISH-L09")]
public sealed class L09 : FishRelic
{
    public override RelicRarity Rarity => RelicRarity.Shop;
    
}

[Pool(typeof(FishRelicPool)), CustomID("DEEPSEEKFISH-L10")]
public sealed class L10 : FishRelic
{
    public override RelicRarity Rarity => RelicRarity.Event;
    
}

[Pool(typeof(FishPotionPool)), CustomID("DEEPSEEKFISH-P01")]
public sealed class P01 : FishPotion
{
    public override PotionRarity Rarity => PotionRarity.Common;
    
}

[Pool(typeof(FishPotionPool)), CustomID("DEEPSEEKFISH-P02")]
public sealed class P02 : FishPotion
{
    public override PotionRarity Rarity => PotionRarity.Uncommon;
    
}

[Pool(typeof(FishPotionPool)), CustomID("DEEPSEEKFISH-P03")]
public sealed class P03 : FishPotion
{
    public override PotionRarity Rarity => PotionRarity.Rare;
    
}

[Pool(typeof(TokenCardPool)), CustomID("DEEPSEEKFISH-KNOCK")]
public sealed class Knock : MenuCard { public Knock() : base("T01") { } }

[Pool(typeof(TokenCardPool)), CustomID("DEEPSEEKFISH-COVER")]
public sealed class Cover : MenuCard { public Cover() : base("B02") { } }

[Pool(typeof(TokenCardPool)), CustomID("DEEPSEEKFISH-WING")]
public sealed class Wing : MenuCard { public Wing() : base("R05") { } }

[Pool(typeof(TokenCardPool)), CustomID("DEEPSEEKFISH-CLOCK")]
public sealed class Clock : MenuCard { public Clock() : base("U29") { } }
