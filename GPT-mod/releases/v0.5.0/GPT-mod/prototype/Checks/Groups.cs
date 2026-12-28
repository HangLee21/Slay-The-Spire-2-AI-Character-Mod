internal static partial class Program
{
    private static async partial Task Groups()
    {
        await Run("图鉴原型、持有者、预览与回合边界",ExchangePreview);
        await Run("换气实付、格挡不足、回手、跨轮与独立副本",BreathExchange);
        await Run("换鳞材料、升级保留、消耗失败与战斗结束",ScaleExchange);
        await Run("两张能量牌的自动支付与倒悬过滤",ExchangeAutomation);
        await Run("白龙形态的旧结、空过、混合叠层与重放",DragonMemory);
        await Run("倾盆、旧誓、龙眠与溃堤的结算上下限",TerminalRules);
        await Run("倒悬原序和离堆、保留、预抽与一次两层",TimingAndSelection);
        await Run("双向同舟、跨色裂谷与逆鳞递归",BlockReactions);
        await Run("主动弃耗、叠层上限与跨回合龙角",ExhaustReactions);
        await Run("风读、银秤、虚弱的来源与抗性",DiscardAndWeak);
        await Run("逆水梭置顶、拿回、洗牌及多人物件",Shuttle);
        await Run("白虹的 180 种化雪、队友、抵消与既有易伤组合",HitMatrix);
        await Run("随机、群体、多段、自动、重放与 X0",VariableHitTargets);
        await Run("跨色指路、懒枚举与来源过滤",PrefixBoundary);
        await Run("特殊留结、跨色收笔与换场重置",ClosingCards);
        await Run("借明天负债、收笔覆盖与抽牌差额",DebtAndDraw);
        await Run("留盾、越冬、枕书、龙骨与偏锋",RoundBlock);
        await Run("保留选择、重读、重复报告与天然保留",RetainWindow);
        await Run("未完之书多层、复制链、跨场与跳过",BookLineage);
        await Run("爪续写、尾尖、击杀与重放",ClawResponse);
        await Run("双生龙结、书签、禁抽、长夜与转意",TwinResponse);
        await Run("原费、实付、零费与真实首牌",CostAndTempo);
        await Run("第二攻击、第三技能与主动两面印",Thresholds);
        await Run("九件战斗遗物熔蜡、移除与重复实例",WaxAndRemoval);
        await Run("换骨与材料失败、半途离手和新牌",MaterialFailures);
        await Run("牌顶、禁抽、倒悬的自动出牌过滤",TopAndAuto);
        await Run("费用回收、分段结算、虚弱与动态格挡",RecoveryAndDamage);
        await Run("三瓶药水、队友即时和次轮收益",PotionsAndParty);
        await Run("连锁反应击杀最后一个敌人",CombatEndsInsideReaction);
        await Run("逆水梭的明确位置、实际牌顶与惰性输入",DestinationMatrix);
        await Run("置顶重入、跨玩家与异步并行",DestinationReentry);
        await Run("同步和异步失败、取消与调用者恢复",DestinationFailures);
    }
}
