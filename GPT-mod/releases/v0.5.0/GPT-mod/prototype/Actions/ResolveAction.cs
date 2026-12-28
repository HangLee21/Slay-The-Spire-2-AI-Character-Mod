using MegaCrit.Sts2.Core.Commands;
using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.GameActions.Multiplayer;
using MegaCrit.Sts2.Core.Models.Cards;
using MegaCrit.Sts2.Core.Models.Powers;
using MegaCrit.Sts2.Core.ValueProps;

namespace Liubai;

public abstract partial class InkCard
{
    private async Task ResolveAction(PlayerChoiceContext ctx, CardPlay play)
    {
        var me = Owner.Creature;
        var combat = CombatState;
        if (combat == null || !me.IsAlive) return;
        var turn = Ink.For(Owner);
        var target = play.Target;
        var ally = target?.Player;

        // 同一段的多次命中共用一次攻击指令。数值不同或夹有选牌的后段另发指令。
        async Task Hit(decimal? amount = null, int hits = 1, bool followUp = false)
        {
            if (hits <= 0 || !me.IsAlive || combat.HittableEnemies.Count == 0) return;
            var attack = DamageCmd.Attack(amount ?? DynamicVars.Damage.BaseValue).FromCard(this, play);
            switch (TargetType)
            {
                case TargetType.AllEnemies:
                    attack.TargetingAllOpponents(combat);
                    break;
                case TargetType.RandomEnemy:
                    attack.TargetingRandomOpponents(combat, allowDuplicates: true);
                    break;
                default:
                    if (target is not { IsHittable: true }) return;
                    attack.Targeting(target);
                    break;
            }
            if (followUp) attack.WithNoAttackerAnim();
            else if (Owner.Character is LiuBai)
            {
                // 一条指令可以有多个目标或多段伤害，只在首段起手一次。
                bool tail = Code is "C02" or "C07" or "C09" or "U12" or "U13" or "M03" or "R04";
                int hitMs = tail ? InkMotion.TailHitMs : InkMotion.PalmHitMs;
                attack.WithAttackerAnim(tail ? "Tail" : "Attack", hitMs / 1000f).OnlyPlayAnimOnce();
            }
            await attack.WithHitCount(hits).Execute(ctx);
        }

        async Task Guard(decimal? amount = null, Creature? receiver = null)
        {
            var recipient = receiver ?? me;
            decimal value = amount ?? DynamicVars.Block.BaseValue;
            if (recipient.IsAlive && value > 0)
                await CreatureCmd.GainBlock(recipient, value, ValueProp.Move, play);
        }

        async Task Apply<T>(int stacks) where T : PowerModel
        {
            if (target is { IsAlive: true, CanReceivePowers: true })
                await PowerCmd.Apply<T>(ctx, target, stacks, me, this);
        }

        async Task ApplyAll<T>(int stacks) where T : PowerModel
        {
            await PowerCmd.Apply<T>(ctx, combat.HittableEnemies.ToArray(), stacks, me, this);
        }

        async Task Draw(int count)
        {
            if (CanChooseNow) await CardPileCmd.Draw(ctx, count, Owner);
        }

        switch (Code)
        {
            case "B01":
            case "B03":
            case "U07": // 保留带来的成长已经写入此实例的 DamageVar。
            case "U10":
                await Hit();
                break;

            case "B02":
            case "B04":
            case "C19":
            case "U16":
            case "T01":
                await Guard();
                break;

            case "C01":
                await Hit();
                if (turn.Continues(play)) await Hit(IsUpgraded ? 8 : 5, followUp: true);
                break;
            case "C02":
                await Hit(DynamicVars.Damage.BaseValue + (turn.Turned || turn.Continued ? 3 : 0));
                break;
            case "C03":
                await Hit();
                if (turn.Turns(play)) await Apply<VulnerablePower>(IsUpgraded ? 2 : 1);
                break;
            case "C04":
                await Hit();
                await Apply<VulnerablePower>(IsUpgraded ? 3 : 2);
                break;
            case "C05":
                await Hit(hits: turn.Skills > 0 ? 3 : 2);
                break;
            case "C06":
                await Hit();
                await Draw(turn.Continues(play) ? 2 : 1);
                break;
            case "C07":
            case "U11":
                await Hit();
                if (CanChooseNow) await Ink.Scale(Owner, this is U11 && IsUpgraded ? 2 : 1);
                break;
            case "C08":
                await Hit(DynamicVars.Damage.BaseValue + (me.Block > 0 ? 5 : 0));
                break;
            case "C09":
                await Hit();
                if (await RecoverToTop(ctx, CardType.Skill, optional: true)) ++turn.NextDraw;
                break;
            case "C10":
                await Hit();
                await Apply<WeakPower>(IsUpgraded ? 2 : 1);
                break;
            case "C11":
                await Guard();
                await ChooseRetain(ctx);
                break;
            case "C12":
                await Apply<WeakPower>(IsUpgraded ? 3 : 2);
                await Draw(1);
                break;
            case "C13":
                await Draw(IsUpgraded ? 2 : 1);
                var placed = await PlaceHandCardOnTop(ctx);
                if (!play.IsAutoPlay && play.IsFirstInSeries && turn.Last == this)
                    turn.TopAttack = placed?.Type == CardType.Attack;
                break;
            case "C14":
                await Guard();
                if (await ExhaustMaterials(ctx, 1) > 0 && CanChooseNow) await Ink.Scale(Owner, 1);
                break;
            case "C15":
                await Draw(IsUpgraded ? 3 : 2);
                await ChooseDiscard(ctx);
                break;
            case "C16":
                await Guard(DynamicVars.Block.BaseValue + (turn.Continues(play) ? 3 : 0));
                break;
            case "C17":
            {
                // 动画开始之后仍有可能失去格挡。未足额支付就不给费。
                if (!CanPayExchange) break;
                var price = DynamicVars["Ink1"].BaseValue;
                var before = me.Block;
                await CreatureCmd.LoseBlock(ctx, me, price, me);
                if (before - me.Block >= price && CanChooseNow) await PlayerCmd.GainEnergy(1, Owner);
                break;
            }
            case "C18":
                await Ink.Scale(Owner, IsUpgraded ? 3 : 2);
                break;
            case "C20":
                await Guard();
                if (turn.Attacks > 0) await Guard(4);
                break;

            case "U01":
                await Hit();
                if (target?.HasPower<WeakPower>() == true) await Apply<VulnerablePower>(IsUpgraded ? 3 : 2);
                break;
            case "U02":
                await Hit(hits: turn.Exhausts > 0 ? 2 : 1);
                break;
            case "U03":
                await Hit(DynamicVars.Damage.BaseValue + (IsUpgraded ? 7 : 5) * turn.BlockGains);
                break;
            case "U04":
                await Hit();
                if (turn.Attacks == 1) await Draw(2);
                break;
            case "U05":
                await Hit();
                if ((await ChooseDiscard(ctx, optional: true))?.Type == CardType.Skill)
                {
                    await Hit(4, followUp: true);
                    if (turn.Beats.TryGetValue(play,out var sever) && sever.Manual) sever.Cut=true;
                }
                break;
            case "U06":
                await Hit();
                await ApplyAll<WeakPower>(IsUpgraded ? 2 : 1);
                break;
            case "U08":
                await Hit();
                if (turn.HadZeroBefore(play)) await Draw(2);
                break;
            case "U09":
            {
                await Hit();
                var pick = await ChooseFromTop(ctx, IsUpgraded ? 4 : 2, 0, Math.Min(1, HandRoom));
                await TakeIntoHand(pick, PileType.Draw);
                break;
            }
            case "U12":
            {
                await Hit();
                var pick = await ChoosePileCards(ctx, PileType.Discard, 0, Math.Min(1, HandRoom),
                    c => c.Type == CardType.Skill && Ink.BaseCost(c) == 0);
                await TakeIntoHand(pick, PileType.Discard);
                break;
            }
            case "U13":
                await Hit(hits: 3);
                // 本次实际选到的不同敌人合成一段格挡。无需额外抽随机数。
                if (CanChooseNow && turn.Beats.TryGetValue(play, out var snow) && snow.Touched.Count > 0)
                    await Guard(DynamicVars.Block.BaseValue + (snow.Touched.Count - 1) * (IsUpgraded ? 3 : 2));
                break;
            case "U14":
            {
                int count = await ExhaustMaterials(ctx, 2);
                for (int i = 0; i < count; ++i) await Guard();
                break;
            }
            case "U15":
                await PlayerCmd.GainEnergy(1, Owner);
                if (await PlaceHandCardOnTop(ctx) is not null) turn.NextDraw += IsUpgraded ? 2 : 1;
                break;
            case "U17":
                await Guard();
                await Draw(1);
                break;
            case "U18":
                await Draw(IsUpgraded ? 3 : 2);
                if ((await ChooseRetain(ctx))?.Type == CardType.Attack) await Guard();
                break;
            case "U19":
            {
                await ApplyAll<WeakPower>(IsUpgraded ? 2 : 1);
                int weakened = combat.Enemies.Count(c => c.IsAlive && c.HasPower<WeakPower>());
                await Guard(DynamicVars.Block.BaseValue * weakened);
                break;
            }
            case "U20":
            {
                int look = IsUpgraded ? 5 : 3;
                var picks = await ChooseFromTop(ctx, look, 0, look);
                // 只移动选中的抽堆牌，不触发主动弃手牌的效果。
                foreach (var pick in picks)
                    if (pick.Pile?.Type == PileType.Draw) await CardPileCmd.Add(pick, PileType.Discard);
                break;
            }
            case "U21":
                await Guard();
                await RecoverToTop(ctx, CardType.Attack, optional: false);
                break;
            case "U22":
                await Draw(IsUpgraded ? 4 : 3);
                --turn.NextDraw;
                break;
            case "U23":
                await Draw(IsUpgraded ? 4 : 3);
                await ExhaustMaterials(ctx, 1, required: true);
                break;
            case "U24":
            {
                var pick = await ChoosePileCards(ctx, PileType.Draw, 1, Math.Min(1, HandRoom),
                    c => c.Type == CardType.Attack);
                await TakeIntoHand(pick, PileType.Draw, IsUpgraded ? 2 : 1);
                break;
            }
            case "U25":
                await Guard();
                turn.Melt.Add(IsUpgraded ? 2 : 1);
                break;
            case "U26":
            {
                // 记录实际选中的牌。消耗失败、材料中途离手或战斗已结束均不返费。
                var card = (await ChooseHandCards(ctx, 1, 1)).FirstOrDefault();
                if (card == null || !CanChooseNow || card.Owner != Owner || card.Pile?.Type != PileType.Hand) break;
                var result = await CardCmd.Exhaust(ctx, card);
                if (result is { success: true, targetPile: PileType.Exhaust } && CanChooseNow)
                    await PlayerCmd.GainEnergy(card is T01 ? 2 : 1, Owner);
                break;
            }
            case "U27":
                // 原生临时降力量模型接收正数层数，负责人工制品和回合结束恢复。
                await Apply<DarkShacklesPower>(IsUpgraded ? 10 : 7);
                await Guard();
                break;

            case "R01":
                await Hit(hits: turn.Turned ? 2 : 1);
                if (turn.Turned) await Guard();
                break;
            case "R02":
                await FirstHit.BeforeHitCount(ctx, play);
                await Hit(hits: 3 + Math.Clamp(target?.GetPowerAmount<VulnerablePower>() ?? 0, 0, 4));
                break;
            case "R03":
                await Hit(DynamicVars.Damage.BaseValue + Math.Min(5, turn.KnotsOpened) * (IsUpgraded ? 2 : 1), ResolveEnergyXValue());
                break;
            case "R04":
                await Hit();
                await Hit(me.Block, followUp: true);
                if (turn.BlockGains >= 3) await Hit(me.Block / 2, followUp: true);
                break;
            case "R05":
                ++turn.Debt;
                await Hit();
                break;
            case "R06":
                await Hit();
                await Hit(IsUpgraded ? 8 : 6, await ExhaustMaterials(ctx, 3), followUp: true);
                break;
            case "R07":
                await Hit();
                foreach (var enemy in combat.HittableEnemies.Where(e => e.HasPower<WeakPower>()).ToArray())
                    await PowerCmd.Apply<StrengthPower>(ctx, enemy, IsUpgraded ? -3 : -2, me, this);
                break;
            case "R08":
                await Hit(hits: 1 + Math.Min(4, Owner.PlayerCombatState!.ExhaustPile.Cards.Count / 2));
                break;
            case "R09":
            {
                int count = await ExhaustMaterials(ctx, CardPile.MaxCardsInHand, wholeHand: true);
                for (int i = 0; i < count && CanChooseNow; ++i)
                {
                    await Draw(1);
                    await Guard();
                }
                break;
            }
            case "R10":
                ++turn.NextEnergy;
                await PlayerCmd.GainEnergy(IsUpgraded ? 3 : 2, Owner);
                await CardPileCmd.AddGeneratedCardToCombat(combat.CreateCard<Dazed>(Owner), PileType.Draw,
                    Owner, CardPilePosition.Random);
                break;
            case "R11":
                await Guard();
                // 只记录一次当前格挡，敌回合所受伤害不回写这份预存。
                if (CanChooseNow) turn.NextBlock += me.Block;
                break;
            case "R12":
            {
                int count = Math.Min(HandRoom, IsUpgraded ? 3 : 2);
                var picks = await ChoosePileCards(ctx, PileType.Discard, 0, count);
                await TakeIntoHand(picks, PileType.Discard, 1);
                break;
            }
            case "R13":
                turn.ExtraRetain += 3;
                turn.NextDraw += 2;
                ++turn.NextEnergy;
                break;
            case "R14":
            {
                var picks = await ChooseFromTop(ctx, IsUpgraded ? 6 : 4, 0, 2, EligibleForAutoPlay);
                // 锁定本次牌顶的实例和次序。前一张可能抽走、消耗或打出下一张。
                var order = Owner.PlayerCombatState?.DrawPile.Cards.Take(IsUpgraded ? 6 : 4).ToArray() ?? [];
                foreach (var pick in order.Where(c => picks.Contains(c)))
                {
                    if (!CanChooseNow) break;
                    if (pick.Pile?.Type == PileType.Draw && pick.Owner == Owner && EligibleForAutoPlay(pick))
                        await CardCmd.AutoPlay(ctx, pick, null);
                }
                break;
            }
            case "R15":
                await ApplyAll<WeakPower>(IsUpgraded ? 2 : 1);
                await ApplyAll<VulnerablePower>(IsUpgraded ? 2 : 1);
                break;
            case "R16":
                await Draw(IsUpgraded ? 4 : 3);
                if (await PlaceHandCardOnTop(ctx) is not null) await Ink.Scale(Owner, 1);
                break;
            case "R17":
                await Guard(DynamicVars.Block.BaseValue + 3 * turn.Exhausts);
                turn.KeepBlock = true;
                break;

            case "A01":
                await Guard();
                await Draw(2);
                break;
            case "M01":
                await Guard();
                if (ally != null && ally != Owner) await Guard(receiver: ally.Creature);
                break;
            case "M02":
                if (ally != null && ally != Owner && ally.Creature.IsAlive)
                    await CardPileCmd.DrawWithoutBlockingOnOtherPlayers(ctx, IsUpgraded ? 3 : 2, ally, this);
                await Ink.Scale(Owner, 1);
                break;
            case "M03":
                await Hit();
                if (target is { IsAlive: true }) Ink.Mark(Owner, target, IsUpgraded ? 2 : 1);
                break;
            case "M05":
                if (ally != null && ally != Owner && ally.Creature.IsAlive)
                {
                    var friend = Ink.For(ally);
                    friend.NextDraw += 2;
                    ++friend.NextEnergy;
                }
                await Draw(2);
                break;
            default:
                throw new InvalidOperationException("未登记的留白行动牌 " + Code);
        }
    }
}
