// v0.5.0 release models. The v0.4.0 generator does not include the dual knot rules.
#nullable enable
using BaseLib.Utils.Attributes;
using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.Models.CardPools;
using MegaCrit.Sts2.Core.Localization.DynamicVars;
namespace Liubai;

// 打击
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-B01")]
public sealed class B01 : InkCard
{
    public B01() : base(new("B01", 1, 1, CardType.Attack, CardRarity.Basic, TargetType.AnyEnemy, [], [CardTag.Strike], [new("Damage",6,9)])) { }
}

// 防御
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-B02")]
public sealed class B02 : InkCard
{
    public B02() : base(new("B02", 1, 1, CardType.Skill, CardRarity.Basic, TargetType.Self, [], [CardTag.Defend], [new("Block",5,8)])) { }
}

// 佯攻
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-B03")]
public sealed class B03 : InkCard
{
    public B03() : base(new("B03", 1, 1, CardType.Attack, CardRarity.Basic, TargetType.AnyEnemy, [], [], [new("Damage",6,9)])) { }
}

// 翼下藏锋
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-B04")]
public sealed class B04 : InkCard, ITranscendenceCard
{
    public B04() : base(new("B04", 1, 1, CardType.Skill, CardRarity.Basic, TargetType.Self, [], [], [new("Block",5,8)])) { }
    public CardModel GetTranscendenceTransformedCard() => ModelDb.Card<A01>();
}

// 追问
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C01")]
public sealed class C01 : InkCard
{
    public C01() : base(new("C01", 1, 1, CardType.Attack, CardRarity.Common, TargetType.AnyEnemy, [], [], [new("Damage",7,10), new("Ink2",5,8)])) { }
}

// 扫尾
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C02")]
public sealed class C02 : InkCard
{
    public C02() : base(new("C02", 1, 1, CardType.Attack, CardRarity.Common, TargetType.AllEnemies, [], [], [new("Damage",6,9)])) { }
}

// 抢白
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C03")]
public sealed class C03 : InkCard
{
    public C03() : base(new("C03", 0, 0, CardType.Attack, CardRarity.Common, TargetType.AnyEnemy, [], [], [new("Damage",3,5), new("Ink2",1,2)])) { }
}

// 裂帛
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C04")]
public sealed class C04 : InkCard
{
    public C04() : base(new("C04", 2, 2, CardType.Attack, CardRarity.Common, TargetType.AnyEnemy, [], [], [new("Damage",12,16), new("Ink2",2,3)])) { }
}

// 飞剪
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C05")]
public sealed class C05 : InkCard
{
    public C05() : base(new("C05", 1, 1, CardType.Attack, CardRarity.Common, TargetType.AnyEnemy, [], [], [new("Damage",4,6)])) { }
}

// 叩门打击
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C06")]
public sealed class C06 : InkCard
{
    public C06() : base(new("C06", 1, 1, CardType.Attack, CardRarity.Common, TargetType.AnyEnemy, [], [CardTag.Strike], [new("Damage",8,11)])) { }
}

// 削鳞
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C07")]
public sealed class C07 : InkCard
{
    public C07() : base(new("C07", 1, 1, CardType.Attack, CardRarity.Common, TargetType.AnyEnemy, [], [], [new("Damage",6,9)])) { }
}

// 掠雪
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C08")]
public sealed class C08 : InkCard
{
    public C08() : base(new("C08", 2, 2, CardType.Attack, CardRarity.Common, TargetType.AnyEnemy, [], [], [new("Damage",14,18)])) { }
}

// 回钩
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C09")]
public sealed class C09 : InkCard
{
    public C09() : base(new("C09", 1, 1, CardType.Attack, CardRarity.Common, TargetType.AnyEnemy, [], [], [new("Damage",10,13)])) { }
}

// 霜牙
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C10")]
public sealed class C10 : InkCard
{
    public C10() : base(new("C10", 1, 1, CardType.Attack, CardRarity.Common, TargetType.AnyEnemy, [], [], [new("Damage",7,9), new("Ink2",1,2)])) { }
}

// 折返
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C11")]
public sealed class C11 : InkCard
{
    public C11() : base(new("C11", 1, 1, CardType.Skill, CardRarity.Common, TargetType.Self, [], [], [new("Block",6,9)])) { }
}

// 吹雪
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C12")]
public sealed class C12 : InkCard
{
    public C12() : base(new("C12", 1, 1, CardType.Skill, CardRarity.Common, TargetType.AnyEnemy, [], [], [new("Ink1",2,3)])) { }
}

// 半句话
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C13")]
public sealed class C13 : InkCard
{
    public C13() : base(new("C13", 0, 0, CardType.Skill, CardRarity.Common, TargetType.Self, [CardKeyword.Exhaust], [], [new("Ink1",1,2)])) { }
}

// 蜕衣
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C14")]
public sealed class C14 : InkCard
{
    public C14() : base(new("C14", 1, 1, CardType.Skill, CardRarity.Common, TargetType.Self, [], [], [new("Block",5,8)])) { }
}

// 振翼
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C15")]
public sealed class C15 : InkCard
{
    public C15() : base(new("C15", 1, 1, CardType.Skill, CardRarity.Common, TargetType.Self, [], [], [new("Ink1",2,3)])) { }
}

// 贴地
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C16")]
public sealed class C16 : InkCard
{
    public C16() : base(new("C16", 0, 0, CardType.Skill, CardRarity.Common, TargetType.Self, [], [], [new("Block",4,7)])) { }
}

// 换气
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C17")]
public sealed class C17 : InkCard
{
    public C17() : base(new("C17", 0, 0, CardType.Skill, CardRarity.Common, TargetType.Self, [], [], [new("Ink1",4,3)])) { }
}

// 鳞雨
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C18")]
public sealed class C18 : InkCard
{
    public C18() : base(new("C18", 1, 1, CardType.Skill, CardRarity.Common, TargetType.Self, [], [], [new("Ink1",2,3)])) { }
}

// 伏山
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C19")]
public sealed class C19 : InkCard
{
    public C19() : base(new("C19", 2, 2, CardType.Skill, CardRarity.Common, TargetType.Self, [], [], [new("Block",14,18), new("Ink2",1,2)])) { }
}

// 侧身
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-C20")]
public sealed class C20 : InkCard
{
    public C20() : base(new("C20", 1, 1, CardType.Skill, CardRarity.Common, TargetType.Self, [], [], [new("Block",6,9)])) { }
}

// 裂冰
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U01")]
public sealed class U01 : InkCard
{
    public U01() : base(new("U01", 1, 1, CardType.Attack, CardRarity.Uncommon, TargetType.AnyEnemy, [], [], [new("Damage",9,12), new("Ink2",2,3)])) { }
}

// 绕梁
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U02")]
public sealed class U02 : InkCard
{
    public U02() : base(new("U02", 1, 1, CardType.Attack, CardRarity.Uncommon, TargetType.AllEnemies, [], [], [new("Damage",6,9)])) { }
}

// 借势
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U03")]
public sealed class U03 : InkCard
{
    public U03() : base(new("U03", 1, 1, CardType.Attack, CardRarity.Uncommon, TargetType.AnyEnemy, [], [], [new("Damage",5,7), new("Ink3",5,7)])) { }
}

// 破晓
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U04")]
public sealed class U04 : InkCard
{
    public U04() : base(new("U04", 2, 2, CardType.Attack, CardRarity.Uncommon, TargetType.AnyEnemy, [], [], [new("Damage",18,23)])) { }
}

// 断线
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U05")]
public sealed class U05 : InkCard
{
    public U05() : base(new("U05", 0, 0, CardType.Attack, CardRarity.Uncommon, TargetType.AnyEnemy, [], [], [new("Damage",4,6)])) { }
}

// 压风
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U06")]
public sealed class U06 : InkCard
{
    public U06() : base(new("U06", 2, 2, CardType.Attack, CardRarity.Uncommon, TargetType.AllEnemies, [], [], [new("Damage",11,15), new("Ink2",1,2)])) { }
}

// 藏锋不露
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U07")]
public sealed class U07 : InkCard
{
    public U07() : base(new("U07", 1, 1, CardType.Attack, CardRarity.Uncommon, TargetType.AnyEnemy, [CardKeyword.Retain], [], [new("Damage",8,11), new("Ink2",5,7)])) { }
}

// 余响打击
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U08")]
public sealed class U08 : InkCard
{
    public U08() : base(new("U08", 1, 1, CardType.Attack, CardRarity.Uncommon, TargetType.AnyEnemy, [], [CardTag.Strike], [new("Damage",7,10)])) { }
}

// 摘星
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U09")]
public sealed class U09 : InkCard
{
    public U09() : base(new("U09", 1, 1, CardType.Attack, CardRarity.Uncommon, TargetType.AnyEnemy, [], [], [new("Damage",8,11), new("Ink2",2,4)])) { }
}

// 裂谷
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U10")]
public sealed class U10 : InkCard
{
    public U10() : base(new("U10", 3, 3, CardType.Attack, CardRarity.Uncommon, TargetType.AnyEnemy, [], [], [new("Damage",24,31)])) { }
}

// 掀帘
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U11")]
public sealed class U11 : InkCard
{
    public U11() : base(new("U11", 1, 1, CardType.Attack, CardRarity.Uncommon, TargetType.AnyEnemy, [CardKeyword.Ethereal], [], [new("Damage",12,16), new("Ink2",1,2)])) { }
}

// 咬尾
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U12")]
public sealed class U12 : InkCard
{
    public U12() : base(new("U12", 1, 1, CardType.Attack, CardRarity.Uncommon, TargetType.AnyEnemy, [CardKeyword.Exhaust], [], [new("Damage",8,11)])) { }
}

// 回雪
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U13")]
public sealed class U13 : InkCard
{
    public U13() : base(new("U13", 1, 1, CardType.Attack, CardRarity.Uncommon, TargetType.RandomEnemy, [], [], [new("Damage",2,3), new("Block",2,3), new("Ink5",2,3)])) { }
}

// 抖落
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U14")]
public sealed class U14 : InkCard
{
    public U14() : base(new("U14", 0, 0, CardType.Skill, CardRarity.Uncommon, TargetType.Self, [CardKeyword.Exhaust], [], [new("Block",4,6)])) { }
}

// 偷闲
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U15")]
public sealed class U15 : InkCard
{
    public U15() : base(new("U15", 0, 0, CardType.Skill, CardRarity.Uncommon, TargetType.Self, [CardKeyword.Exhaust], [], [new("Ink3",1,2)])) { }
}

// 越冬
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U16")]
public sealed class U16 : InkCard
{
    public U16() : base(new("U16", 1, 1, CardType.Skill, CardRarity.Uncommon, TargetType.Self, [], [], [new("Block",8,11), new("Ink2",8,11)])) { }
}

// 霜镜
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U17")]
public sealed class U17 : InkCard
{
    public U17() : base(new("U17", 1, 1, CardType.Skill, CardRarity.Uncommon, TargetType.Self, [], [], [new("Block",5,8)])) { }
}

// 留一手
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U18")]
public sealed class U18 : InkCard
{
    public U18() : base(new("U18", 1, 1, CardType.Skill, CardRarity.Uncommon, TargetType.Self, [], [], [new("Ink1",2,3), new("Block",7,7)])) { }
}

// 逆风
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U19")]
public sealed class U19 : InkCard
{
    public U19() : base(new("U19", 1, 1, CardType.Skill, CardRarity.Uncommon, TargetType.AllEnemies, [], [], [new("Ink1",1,2), new("Block",4,5)])) { }
}

// 照夜
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U20")]
public sealed class U20 : InkCard
{
    public U20() : base(new("U20", 0, 0, CardType.Skill, CardRarity.Uncommon, TargetType.Self, [], [], [new("Ink1",3,5)])) { }
}

// 退潮
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U21")]
public sealed class U21 : InkCard
{
    public U21() : base(new("U21", 1, 1, CardType.Skill, CardRarity.Uncommon, TargetType.Self, [], [], [new("Block",6,9)])) { }
}

// 袖中风
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U22")]
public sealed class U22 : InkCard
{
    public U22() : base(new("U22", 0, 0, CardType.Skill, CardRarity.Uncommon, TargetType.Self, [CardKeyword.Ethereal, CardKeyword.Exhaust], [], [new("Ink1",3,4)])) { }
}

// 细嚼慢咽
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U23")]
public sealed class U23 : InkCard
{
    public U23() : base(new("U23", 1, 1, CardType.Skill, CardRarity.Uncommon, TargetType.Self, [], [], [new("Ink1",3,4)])) { }
}

// 抄近路
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U24")]
public sealed class U24 : InkCard
{
    public U24() : base(new("U24", 1, 1, CardType.Skill, CardRarity.Uncommon, TargetType.Self, [CardKeyword.Exhaust], [], [new("Ink2",1,2)])) { }
}

// 化雪
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U25")]
public sealed class U25 : InkCard
{
    public U25() : base(new("U25", 1, 1, CardType.Skill, CardRarity.Uncommon, TargetType.Self, [], [], [new("Block",5,8), new("Ink2",1,2)])) { }
}

// 换鳞
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U26")]
public sealed class U26 : InkCard
{
    public U26() : base(new("U26", 0, 0, CardType.Skill, CardRarity.Uncommon, TargetType.Self, [], [], [])) { }
}

// 白息
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U27")]
public sealed class U27 : InkCard
{
    public U27() : base(new("U27", 1, 1, CardType.Skill, CardRarity.Uncommon, TargetType.AnyEnemy, [CardKeyword.Exhaust], [], [new("Ink1",7,10), new("Block",6,9)])) { }
}

// 逆鳞
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U28")]
public sealed class U28 : InkCard
{
    public U28() : base(new("U28", 1, 1, CardType.Power, CardRarity.Uncommon, TargetType.Self, [], [], [new("Ink1",5,7)])) { }
}

[CustomID("LIUBAI-AURA_U28")]
public sealed class AuraU28 : InkPower { }

// 旧伤成甲
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U29")]
public sealed class U29 : InkCard
{
    public U29() : base(new("U29", 1, 1, CardType.Power, CardRarity.Uncommon, TargetType.Self, [], [], [new("Ink2",4,5)])) { }
}

[CustomID("LIUBAI-AURA_U29")]
public sealed class AuraU29 : InkPower { }

// 风读
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U30")]
public sealed class U30 : InkCard
{
    public U30() : base(new("U30", 1, 1, CardType.Power, CardRarity.Uncommon, TargetType.Self, [], [], [new("Ink1",2,3)])) { }
}

[CustomID("LIUBAI-AURA_U30")]
public sealed class AuraU30 : InkPower { }

// 晨练
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U31")]
public sealed class U31 : InkCard
{
    public U31() : base(new("U31", 1, 1, CardType.Power, CardRarity.Uncommon, TargetType.Self, [], [], [new("Ink2",1,2)])) { }
}

[CustomID("LIUBAI-AURA_U31")]
public sealed class AuraU31 : InkPower { }

// 枕书
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U32")]
public sealed class U32 : InkCard
{
    public U32() : base(new("U32", 1, 1, CardType.Power, CardRarity.Uncommon, TargetType.Self, [], [], [new("Ink2",5,8)])) { }
}

[CustomID("LIUBAI-AURA_U32")]
public sealed class AuraU32 : InkPower { }

// 腹稿
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U33")]
public sealed class U33 : InkCard
{
    public U33() : base(new("U33", 1, 1, CardType.Power, CardRarity.Uncommon, TargetType.Self, [], [], [new("Ink2",1,2)])) { }
}

[CustomID("LIUBAI-AURA_U33")]
public sealed class AuraU33 : InkPower { }

// 掉书袋
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U34")]
public sealed class U34 : InkCard
{
    public U34() : base(new("U34", 1, 1, CardType.Power, CardRarity.Uncommon, TargetType.Self, [], [], [new("Ink1",1,2)])) { }
}

[CustomID("LIUBAI-AURA_U34")]
public sealed class AuraU34 : InkPower { }

// 偏锋
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-U35")]
public sealed class U35 : InkCard
{
    public U35() : base(new("U35", 1, 1, CardType.Power, CardRarity.Uncommon, TargetType.Self, [], [], [new("Ink1",5,7), new("Ink2",4,6)])) { }
}

[CustomID("LIUBAI-AURA_U35")]
public sealed class AuraU35 : InkPower { }

// 万籁俱寂
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R01")]
public sealed class R01 : InkCard
{
    public R01() : base(new("R01", 2, 2, CardType.Attack, CardRarity.Rare, TargetType.AnyEnemy, [], [], [new("Damage",14,18), new("Block",8,12)])) { }
}

// 白虹贯日
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R02")]
public sealed class R02 : InkCard
{
    public R02() : base(new("R02", 2, 2, CardType.Attack, CardRarity.Rare, TargetType.AnyEnemy, [], [], [new("Damage",5,6)])) { }
}

// 倾盆
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R03")]
public sealed class R03 : InkCard
{
    public R03() : base(new("R03", -1, -1, CardType.Attack, CardRarity.Rare, TargetType.AllEnemies, [], [], [new("Damage",5,6), new("Ink3",1,2)])) { }
}

// 溃堤
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R04")]
public sealed class R04 : InkCard
{
    public R04() : base(new("R04", 2, 2, CardType.Attack, CardRarity.Rare, TargetType.AllEnemies, [], [], [new("Damage",9,13)])) { }
}

// 借来的明天
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R05")]
public sealed class R05 : InkCard
{
    public R05() : base(new("R05", 1, 1, CardType.Attack, CardRarity.Rare, TargetType.AnyEnemy, [], [], [new("Damage",19,25)])) { }
}

// 剥茧
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R06")]
public sealed class R06 : InkCard
{
    public R06() : base(new("R06", 1, 1, CardType.Attack, CardRarity.Rare, TargetType.AnyEnemy, [], [], [new("Damage",9,12), new("Ink4",6,8)])) { }
}

// 雪盲
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R07")]
public sealed class R07 : InkCard
{
    public R07() : base(new("R07", 2, 2, CardType.Attack, CardRarity.Rare, TargetType.AllEnemies, [CardKeyword.Exhaust], [], [new("Damage",14,18), new("Ink2",2,3)])) { }
}

// 旧誓
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R08")]
public sealed class R08 : InkCard
{
    public R08() : base(new("R08", 1, 1, CardType.Attack, CardRarity.Rare, TargetType.AnyEnemy, [], [], [new("Damage",6,8)])) { }
}

// 换骨
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R09")]
public sealed class R09 : InkCard
{
    public R09() : base(new("R09", 1, 1, CardType.Skill, CardRarity.Rare, TargetType.Self, [CardKeyword.Exhaust], [], [new("Block",3,4)])) { }
}

// 登云梯
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R10")]
public sealed class R10 : InkCard
{
    public R10() : base(new("R10", 0, 0, CardType.Skill, CardRarity.Rare, TargetType.Self, [CardKeyword.Exhaust], [], [new("Ink1",2,3)])) { }
}

// 龙眠
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R11")]
public sealed class R11 : InkCard
{
    public R11() : base(new("R11", 2, 2, CardType.Skill, CardRarity.Rare, TargetType.Self, [CardKeyword.Exhaust, CardKeyword.Retain], [], [new("Block",14,19)])) { }
}

// 故纸堆
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R12")]
public sealed class R12 : InkCard
{
    public R12() : base(new("R12", 1, 1, CardType.Skill, CardRarity.Rare, TargetType.Self, [CardKeyword.Exhaust], [], [new("Ink1",2,3)])) { }
}

// 留白
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R13")]
public sealed class R13 : InkCard
{
    public R13() : base(new("R13", 1, 0, CardType.Skill, CardRarity.Rare, TargetType.Self, [CardKeyword.Exhaust], [], [])) { }
}

// 倒悬
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R14")]
public sealed class R14 : InkCard
{
    public R14() : base(new("R14", 1, 0, CardType.Skill, CardRarity.Rare, TargetType.Self, [CardKeyword.Exhaust], [], [new("Ink1",4,6)])) { }
}

// 落雪无声
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R15")]
public sealed class R15 : InkCard
{
    public R15() : base(new("R15", 0, 0, CardType.Skill, CardRarity.Rare, TargetType.AllEnemies, [CardKeyword.Exhaust], [], [new("Ink1",1,2), new("Ink2",1,2)])) { }
}

// 回信
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R16")]
public sealed class R16 : InkCard
{
    public R16() : base(new("R16", 1, 1, CardType.Skill, CardRarity.Rare, TargetType.Self, [], [], [new("Ink1",3,4)])) { }
}

// 避风港
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R17")]
public sealed class R17 : InkCard
{
    public R17() : base(new("R17", 2, 1, CardType.Skill, CardRarity.Rare, TargetType.Self, [CardKeyword.Exhaust], [], [new("Block",10,10)])) { }
}

// 龙骨长城
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R18")]
public sealed class R18 : InkCard
{
    public R18() : base(new("R18", 2, 1, CardType.Power, CardRarity.Rare, TargetType.Self, [], [], [])) { }
}

[CustomID("LIUBAI-AURA_R18")]
public sealed class AuraR18 : InkPower { }

// 一字千钧
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R19")]
public sealed class R19 : InkCard
{
    public R19() : base(new("R19", 2, 2, CardType.Power, CardRarity.Rare, TargetType.Self, [], [], [new("Ink2",2,3)])) { }
}

[CustomID("LIUBAI-AURA_R19")]
public sealed class AuraR19 : InkPower { }

// 长夜将尽
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R20")]
public sealed class R20 : InkCard
{
    public R20() : base(new("R20", 1, 1, CardType.Power, CardRarity.Rare, TargetType.Self, [], [], [new("Ink2",2,3), new("Ink3",6,9)])) { }
}

[CustomID("LIUBAI-AURA_R20")]
public sealed class AuraR20 : InkPower { }

// 薄冰
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R21")]
public sealed class R21 : InkCard
{
    public R21() : base(new("R21", 2, 1, CardType.Power, CardRarity.Rare, TargetType.Self, [], [], [])) { }
}

[CustomID("LIUBAI-AURA_R21")]
public sealed class AuraR21 : InkPower { }

// 风眼
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R22")]
public sealed class R22 : InkCard
{
    public R22() : base(new("R22", 1, 1, CardType.Power, CardRarity.Rare, TargetType.Self, [], [], [new("Ink2",1,2)])) { }
}

[CustomID("LIUBAI-AURA_R22")]
public sealed class AuraR22 : InkPower { }

// 重读
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R23")]
public sealed class R23 : InkCard
{
    public R23() : base(new("R23", 2, 1, CardType.Power, CardRarity.Rare, TargetType.Self, [], [], [])) { }
}

[CustomID("LIUBAI-AURA_R23")]
public sealed class AuraR23 : InkPower { }

// 吞云吐雾
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R24")]
public sealed class R24 : InkCard
{
    public R24() : base(new("R24", 2, 2, CardType.Power, CardRarity.Rare, TargetType.Self, [], [], [new("Ink2",9,13)])) { }
}

[CustomID("LIUBAI-AURA_R24")]
public sealed class AuraR24 : InkPower { }

// 白龙过隙
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R25")]
public sealed class R25 : InkCard
{
    public R25() : base(new("R25", 2, 1, CardType.Power, CardRarity.Rare, TargetType.Self, [], [], [])) { }
}

[CustomID("LIUBAI-AURA_R25")]
public sealed class AuraR25 : InkPower { }

// 白龙形态
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-R26")]
public sealed class R26 : InkCard
{
    public R26() : base(new("R26", 3, 3, CardType.Power, CardRarity.Rare, TargetType.Self, [CardKeyword.Ethereal], [], [])) { }
}

[CustomID("LIUBAI-AURA_R26")]
public sealed class AuraR26 : InkPower { }

// 一翼遮天
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-A01")]
public sealed class A01 : InkCard
{
    public A01() : base(new("A01", 1, 1, CardType.Skill, CardRarity.Ancient, TargetType.Self, [], [], [new("Block",16,22)])) { }
}

// 未完之书
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-A02")]
public sealed class A02 : InkCard, ITomeCard
{
    public A02() : base(new("A02", 3, 2, CardType.Power, CardRarity.Ancient, TargetType.Self, [], [], [])) { }
    public CharacterModel TomeCharacter => ModelDb.Character<LiuBai>();
}

[CustomID("LIUBAI-AURA_A02")]
public sealed class AuraA02 : InkPower { }

// 遮雨
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-M01")]
public sealed class M01 : InkCard
{
    public M01() : base(new("M01", 1, 1, CardType.Skill, CardRarity.Uncommon, TargetType.AnyAlly, [], [], [new("Block",6,8)])) { }
}

// 抛绳
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-M02")]
public sealed class M02 : InkCard
{
    public M02() : base(new("M02", 0, 0, CardType.Skill, CardRarity.Uncommon, TargetType.AnyAlly, [CardKeyword.Exhaust], [], [new("Ink1",2,3)])) { }
}

// 指路
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-M03")]
public sealed class M03 : InkCard
{
    public M03() : base(new("M03", 1, 1, CardType.Attack, CardRarity.Uncommon, TargetType.AnyEnemy, [], [], [new("Damage",8,11), new("Ink2",1,2)])) { }
}

// 同舟
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-M04")]
public sealed class M04 : InkCard
{
    public M04() : base(new("M04", 2, 1, CardType.Power, CardRarity.Rare, TargetType.Self, [], [], [])) { }
}

[CustomID("LIUBAI-AURA_M04")]
public sealed class AuraM04 : InkPower { }

// 接力
[Pool(typeof(InkCardPool)), CustomID("LIUBAI-M05")]
public sealed class M05 : InkCard
{
    public M05() : base(new("M05", 1, 0, CardType.Skill, CardRarity.Rare, TargetType.AnyAlly, [CardKeyword.Exhaust], [], [])) { }
}

// 落鳞
[Pool(typeof(TokenCardPool)), CustomID("LIUBAI-T01")]
public sealed class T01 : InkCard
{
    public T01() : base(new("T01", 0, 0, CardType.Skill, CardRarity.Token, TargetType.Self, [CardKeyword.Ethereal, CardKeyword.Exhaust], [], [new("Block",3,5)])) { }
}

// 状态提示仅含持续收益。升级层与普通层共享图标，白龙预告使用结算时的 DragonForecast。
public abstract partial class InkPower
{
    protected override IEnumerable<DynamicVar> CanonicalVars => this switch
    {
        AuraU28 => [new DynamicVar("InkValue",5)],
        AuraU29 => [new DynamicVar("InkValue",4)],
        AuraU30 => [new DynamicVar("InkValue",2)],
        AuraU31 => [new DynamicVar("InkValue",1)],
        AuraU32 => [new DynamicVar("InkValue",5)],
        AuraU33 => [new DynamicVar("InkValue",1)],
        AuraU34 => [new DynamicVar("InkValue",1)],
        AuraU35 => [new DynamicVar("InkValue",5), new DynamicVar("InkOther",4)],
        AuraR19 => [new DynamicVar("InkValue",2)],
        AuraR20 => [new DynamicVar("InkValue",2), new DynamicVar("InkOther",6)],
        AuraR21 => [new DynamicVar("InkValue",2)],
        AuraR22 => [new DynamicVar("InkValue",1)],
        AuraR24 => [new DynamicVar("InkValue",9)],
        AuraR25 => [new DynamicVar("InkValue",4), new DynamicVar("InkOther",2)],
        AuraR26 => [new DynamicVar("InkValue",0), new DynamicVar("InkOther",0)],
        AuraM04 => [new DynamicVar("InkValue",7)],
        _ => []
    };

    internal void RefreshInkValues(Turn turn)
    {
        switch (this)
        {
            case AuraU28:
                DynamicVars["InkValue"].BaseValue=turn.Value<AuraU28>(5,7);
                break;
            case AuraU29:
                DynamicVars["InkValue"].BaseValue=turn.Value<AuraU29>(4,5);
                break;
            case AuraU30:
                DynamicVars["InkValue"].BaseValue=turn.Value<AuraU30>(2,3);
                break;
            case AuraU31:
                DynamicVars["InkValue"].BaseValue=turn.Value<AuraU31>(1,2);
                break;
            case AuraU32:
                DynamicVars["InkValue"].BaseValue=turn.Value<AuraU32>(5,8);
                break;
            case AuraU33:
                DynamicVars["InkValue"].BaseValue=turn.Value<AuraU33>(1,2);
                break;
            case AuraU34:
                DynamicVars["InkValue"].BaseValue=turn.Value<AuraU34>(1,2);
                break;
            case AuraU35:
                DynamicVars["InkValue"].BaseValue=turn.Value<AuraU35>(5,7);
                DynamicVars["InkOther"].BaseValue=turn.Value<AuraU35>(4,6);
                break;
            case AuraR19:
                DynamicVars["InkValue"].BaseValue=turn.Value<AuraR19>(2,3);
                break;
            case AuraR20:
                DynamicVars["InkValue"].BaseValue=turn.Value<AuraR20>(2,3);
                DynamicVars["InkOther"].BaseValue=turn.Value<AuraR20>(6,9);
                break;
            case AuraR21:
                DynamicVars["InkValue"].BaseValue=turn.Value<AuraR21>(2,2);
                break;
            case AuraR22:
                DynamicVars["InkValue"].BaseValue=turn.Value<AuraR22>(1,2);
                break;
            case AuraR24:
                DynamicVars["InkValue"].BaseValue=turn.Value<AuraR24>(9,13);
                break;
            case AuraR25:
                DynamicVars["InkValue"].BaseValue=turn.Value<AuraR25>(4,4);
                DynamicVars["InkOther"].BaseValue=turn.Value<AuraR25>(2,2);
                break;
            case AuraR26:
                var nextDragon=turn.DragonForecast();
                DynamicVars["InkValue"].BaseValue=nextDragon.Hit;
                DynamicVars["InkOther"].BaseValue=nextDragon.Block;
                break;
            case AuraM04:
                DynamicVars["InkValue"].BaseValue=turn.Value<AuraM04>(7,7);
                break;
        }
    }
}
