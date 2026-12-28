exec(open(__file__.replace('scenarios.py','hooks.py'),encoding='utf8').read().split("patch('Dawn.cs'")[0])
patch('Checks/Program.cs',('await Run("94 种牌','''DawnTarget.LiubaiInviteWanyin=(TargetType)1234;
        DawnTarget.Register();
        await Run("双结顺序与多人回信",WeaveAndLetter);
        await Run("94 种牌'''),
('if (c is C17 or U26) CardPile.Put','if (c is D01) d.Players[1].Character=new ClaudeLady.LadyClaude();\n            if (c is C17 or U26 or D01) CardPile.Put'),
('await d.Play(c);','await d.Play(c,c is D01?d.Players[1].Creature:null);'))
patch('Checks/PlayChecks.cs',('Seq(d.DrawRequests.Select(r=>r.Count),2,1);','Seq(d.DrawRequests.Select(r=>r.Count),1,1,1);'),('d.Me.Block,7+6+9','d.Me.Block,5+6+9'))
patch('Checks/HintChecks.cs',('Try<AuraR26>(3,4,2,3); ',''),
 ('Forecast(3,2);','Forecast(0,0);'),('Forecast(6,4);','Forecast(10,0);'),
 ('Forecast(10,7);','Forecast(10,0);'),('Forecast(17,12);','Forecast(10,10);'))
patch('Checks/PayoffChecks.cs',(('    private static async Task DragonMemory()', '    private static async Task TerminalRules()'),''),
 ('Seal.Wing,"主动跳过时不继承上次的反写"','Seal.Claw,"未解的新爪保留，跳过置顶不再加结"'),
 ('Seal.Wing,"自动置顶不改主动收笔"','Seal.Claw,"自动置顶不解结也不改主动收笔"'))
