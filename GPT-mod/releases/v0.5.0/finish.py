exec(open(__file__.replace('finish.py','hooks.py'),encoding='utf8').read().split("patch('Dawn.cs'")[0])
patch("Visuals/KnotCharms.cs",
 ('var old = _state.Previous;\n        var future = _state.Second!=Seal.Empty ? _state.Second : _state.Next;\n        bool ready = _state.Ready;', '''var old = _state.Ended ? _state.Next : _state.Previous;
        var second = _state.Ended ? _state.NextSecond : _state.Second;
        var future = second!=Seal.Empty ? second :
            _state.Ended || (_state.Ready && _state.Next==old) ? Seal.Empty : _state.Next;
        bool ready = _state.Ready || (_state.Ended && old!=Seal.Empty);'''),
 ('if (_state.Second!=Seal.Empty)\n            Root.DrawString','if (second!=Seal.Empty)\n            Root.DrawString'),
 ('        else if (_state.Ended && _state.NextSecond!=Seal.Empty)\n            Charm(primary,35,_state.NextSecond,true,false);\n',''),
 ('if (_state.Next == Seal.Empty && _state.Second==Seal.Empty) return false;', '''if (_state.Ended ? _state.NextSecond==Seal.Empty :
            _state.Second==Seal.Empty && (_state.Next==Seal.Empty || (_state.Ready && _state.Next==_state.Previous))) return false;'''))
patch('Visuals/KnotRibbon.cs',
 ('const bool preview = false;',''),
 ('preview ? Tone(state.Previous) : Linen','Linen'),
 ('preview ? Tone(claw ? Seal.Wing : Seal.Claw) : Linen','Linen'))
patch('Weave.cs',('p.Creature==dealer && card!=null && card.Owner==p','p.Creature==dealer && card!=null'))
patch('ReactionHooks.cs',('if (cardSource?.Owner==owner && turn.Recording','if (turn.Recording'))
patch('Checks/WeaveChecks.cs',('        var multi=new Desk(friends:1,enemies:3);','''        var seq=new Desk();
        seq.Aura<AuraR26>();await seq.Start();
        seq.T.Pending=Seal.Wing;await seq.Play<C19>(true);await seq.Play<U10>(true);
        Eq(seq.T.DragonForecast(),(31,22),"试牌桌伏山裂谷");
        await seq.Finish();await seq.Start();await seq.Finish();
        Eq(seq.Hits.Last().Base,31m,"空过仍有31伤");
        Eq(seq.Guards.Last().Amount,22m,"空过仍有22挡");
        var multi=new Desk(friends:1,enemies:3);'''))
patch('Checks/WeaveChecks.cs',('        Is(!d.S.Hand.Cards.OfType<D01>().Any(),"单人无信");','''        Is(!d.S.Hand.Cards.OfType<D01>().Any(),"单人无信");
        var copy=new Desk();copy.P.Give<L01>();await copy.Start();
        await copy.Play<B03>(auto:true);Eq(copy.T.Pending,Seal.Empty,"自动不系");
        await copy.Play<B03>(repeats:2);
        Eq((copy.T.Pending,copy.T.Second),(Seal.Wing,Seal.Empty),"重放不解不系");
        await copy.Play<C10>();await copy.Play<U21>();
        Eq((copy.T.Pending,copy.T.Second),(Seal.Wing,Seal.Wing),"满时不挤掉原结");
        await copy.Play<B02>();await copy.Play<U21>();
        Eq((copy.T.Pending,copy.T.Second),(Seal.Wing,Seal.Claw),"满位未系不占次数");'''))
