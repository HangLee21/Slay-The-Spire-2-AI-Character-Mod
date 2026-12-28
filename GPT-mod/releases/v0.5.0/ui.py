exec(open(__file__.replace('ui.py','hooks.py'),encoding='utf8').read().split("patch('Dawn.cs'")[0])
patch('Visuals/KnotRibbon.cs',
 ('// The two alternatives for the next answer, including only active forms.','// The two end-of-turn records. Each layer remembers its own best plays.'),
 ('internal bool Active => Hit > 0;', 'internal bool Active => Hit > 0 || Block > 0 || Automatic;'),
 ('int Opened, DragonReading Dragon = default)', 'int Opened, DragonReading Dragon = default, Seal Second=Seal.Empty, Seal NextSecond=Seal.Empty)'),
 (('        var old = before.Previous;', '        // Read the actual Last Stroke.'),'''        var old=turn.Pending;
        var resolution=Answer.None;
        if (turn.Ended) old=Seal.Empty;
        else if (old==Seal.Empty && turn.Last!=null)
        {
            if (played is { Answer: not Answer.None }) (old,resolution)=(played.Open,played.Answer);
            else if (before.Resolved!=Answer.None) (old,resolution)=(before.Previous,before.Resolved);
        }
        var next=turn.Ended ? turn.Pending : turn.NextSeal;
'''),
 ('var form = hit > 0 ? new DragonReading(hit, block, turn.Last == null && next == Seal.Claw) : default;',
 'var form = new DragonReading(hit,block,turn.Value<AuraR26>()>0 && turn.Last==null && next==Seal.Claw);'),
 ('turn.KnotsOpened, form);','turn.KnotsOpened, form,turn.Ended ? Seal.Empty : turn.Second,turn.Ended ? turn.Second : turn.NextSecond);'),
 ('string previous = zh ? "上回合" : "Last turn";','''if (state.Second!=Seal.Empty) status="→ "+Name(state.Second);
        string previous = zh ? "当前" : "Current";'''),
 ('bool claw = state.Previous','if (state.NextSecond!=Seal.Empty) flip="→ "+Name(state.NextSecond);\n        bool claw = state.Previous'),
 ('float width = suffixX + Measure(zh ? "已续写" : "Continued", 17) + 48 + countW;', 'float width = suffixX + Math.Max(Measure(status,17),Measure(zh ? "→ 翼结" : "→ Wing Knot",17)) + 48 + countW;'),
 (('            // Forecast the form', '            int size = 16;'),'''            y += step;
            const bool preview = false;
            string label = zh ? "白龙 · 回合末" : "Form · End";
            string a = zh ? $"群伤 {form.Hit}" : $"{form.Hit} to all";
            string b = zh ? $"格挡 {form.Block}" : $"{form.Block} Block";
'''),
 ('双结 · 大结记上回合，小结预告收笔','双结 · 大结先解，有第二枚时小结排在其后'),
 ('Silk charms · last turn and next knot','Silk charms · untie the larger one first'))
patch('Visuals/KnotCharms.cs',
 ('var future = _state.Next;', 'var future = _state.Second!=Seal.Empty ? _state.Second : _state.Next;'),
 ('if (_state.Next == Seal.Empty) return false;', 'if (_state.Next == Seal.Empty && _state.Second==Seal.Empty) return false;'),
 ('if (previous.Next != now.Next || previous.Reversed != now.Reversed)','if (previous.Next != now.Next || previous.Reversed != now.Reversed || previous.Second!=now.Second)'),
 ('Charm(primary, large, old, ready, true);','''Charm(primary, large, old, ready, true);
        if (_state.Second!=Seal.Empty)
            Root.DrawString(_font,next+new Vector2(10,17),"2",fontSize:15,modulate:Gold);
        else if (_state.Ended && _state.NextSecond!=Seal.Empty)
            Charm(primary,35,_state.NextSecond,true,false);'''))
