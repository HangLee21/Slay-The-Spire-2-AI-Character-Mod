using MegaCrit.Sts2.Core.Commands;
using MegaCrit.Sts2.Core.Entities.Powers;
using MegaCrit.Sts2.Core.GameActions.Multiplayer;

namespace Liubai;

public abstract partial class InkCard
{
    // 能力叠层先交给游戏结算。被阻止或被移除的层不提供奖励。
    private async Task ResolvePower(PlayerChoiceContext ctx)
    {
        var me=Owner.Creature;
        var turn=Ink.For(Owner);
        async Task Apply<T>() where T:InkPower
        {
            var before=me.GetPowerAmount<T>();
            await PowerCmd.Apply<T>(ctx,me,1,me,this);
            if (me.GetPower<T>() is { } aura && me.GetPowerAmount<T>() > before)
                turn.AddAura(aura,IsUpgraded,me.GetPowerAmount<T>()-before);
        }
        switch (Code)
        {
            case "U28": await Apply<AuraU28>(); break;
            case "U29": await Apply<AuraU29>(); break;
            case "U30": await Apply<AuraU30>(); break;
            case "U31": await Apply<AuraU31>(); break;
            case "U32": await Apply<AuraU32>(); break;
            case "U33": await Apply<AuraU33>(); break;
            case "U34": await Apply<AuraU34>(); break;
            case "U35": await Apply<AuraU35>(); break;
            case "R18": await Apply<AuraR18>(); break;
            case "R19": await Apply<AuraR19>(); break;
            case "R20": await Apply<AuraR20>(); break;
            case "R21": await Apply<AuraR21>(); break;
            case "R22": await Apply<AuraR22>(); break;
            case "R23": await Apply<AuraR23>(); break;
            case "R24": await Apply<AuraR24>(); break;
            case "R25": await Apply<AuraR25>(); break;
            case "R26": await Apply<AuraR26>(); break;
            case "A02": await Apply<AuraA02>(); break;
            case "M04": await Apply<AuraM04>(); break;
            default: throw new InvalidOperationException("找不到能力 "+Code);
        }
    }
}
