/* 航记逐步重放。只从已验证的航记和本地规则生成，状态保留在这一页。 */
(function(){
 'use strict';
 function build(db){
    const Q=globalThis.LiuVoyage,E=globalThis.LiuEngine,p=db.sail;
    const card=Object.fromEntries(db.cards.map(a=>[a.id,a]));
    const key=c=>c.id+(c.plus?'+':'');
    const parts=[],frames=[];
    let t=Q.create(db.decks,p.seed,p.gift),trail=[],s=null,back=[],o=null;
    const check=(ok,text)=>{if(!ok)throw Error('航记不匹配 · '+text)};
    function stage(caption,note,match,cmd,badge='',ms=3600){
       frames.push({voyage:t,trail,battle:s,previous:back,opts:o,caption,note,match,badge,cmd,ms});
    }
    function room(cmd,caption,note,badge='',ms=4000){
       const aim='[data-voyage="'+cmd.type+'"][data-key="'+(cmd.id??cmd.n??'')+'"]';
       stage(caption,note,aim,cmd,badge,ms);
       const next=Q.step(t,cmd);trail=trail.concat(t);t=next;
    }
    function fight(){
       check(t.phase==='fight','进入战斗');
       const k=t.part,rounds=p.tapes[k];
       o=Q.prepare(t);s=E.create(db.cards,o);back=[];parts.push(frames.length);
       for(const [i,line] of rounds.entries()){
         check(E.view(s).turn===i+1,'回合顺序');
         const note=p.tips[k][i];
         for(const [j,word] of line.split(/\s+/).entries()){
            const v=E.view(s);
            let cmd,title,match,badge='';
            if(word==='|'){
               cmd={type:'end'};match='[data-act="end"]';title='结束回合';
               if(v.finish)title+=' · 留'+v.finish+'结'
            }else if(word==='P01'){
               const b=v.potions.find(z=>z.id===word&&z.playable);
               check(b,'找不到鳞光露');
               cmd={type:'potion',index:b.index};badge='items/'+word;title='喝下鳞光露';match='[data-act="potion"][data-index="'+b.index+'"]'
            }else{
               const [id,aim='0']=word.split('@');
               const c=v.hand.find(z=>key(z)===id&&z.playable);
               check(c,'找不到手里的 '+id);
               cmd={type:'play',uid:c.uid,target:Number(aim)};
               match='[data-act="play"][data-uid="'+c.uid+'"]';badge='cards/'+c.id;
               title=card[c.id].name+(c.plus?'+':'');
               if(c.target==='enemy'&&v.enemies.length>1)title+=' → '+v.enemies[cmd.target].name
            }
            stage(title,note,match,cmd,badge,word==='|'?2200:j===0?3900:2250);
            const next=E.step(s,cmd);
            check(!next.pending,'操作需要手动选择');
            next.peak=Math.max(s.peak||0,next.turn===1?next.block:0);
            back=back.concat(s);s=next
         }
       }
       const battle=E.view(s),r=p.expected[k],out={type:'win',battle,peak:s.peak||0};
       check(battle.status==='won'&&[battle.turn,battle.hp,t.hp-battle.hp,battle.total.damage,battle.total.plays].every((a,n)=>a===r[n]),Q.actNames[k]+' 结算');
       stage(Q.actNames[k]+' · 守住了',r[0]+' 回合，打出 '+r[4]+' 张牌，造成 '+r[3]+' 点伤害。这一场没有掉血。','[data-act="advance"]',out,'ui/portrait',3000);
       t=Q.step(t,out);trail=[];s=null;back=[];o=null
    }
    room({type:'path',id:p.route},'出发 · 追回三封信','先看三只纸鸥的血量。这趟船上用得着群攻，下一站还得兼顾单体伤害和防守。','ui/portrait',4400);
    room({type:'get',id:p.first},'先拿扫尾','每只纸鸥刚好 6 血。用一张牌解决三个目标，省下来两点能量。','cards/'+p.first);
    fight();
    room({type:'get',id:p.second},'加一张绕梁','手里已经有削鳞。它送的那片鳞可以先挡一下，消耗后让绕梁多打一遍。','cards/'+p.second);
    room({type:'answer',id:p.branch},'把笔递给她','这次想把营火的行动留给锻造。她送的半张船票，到了火边能回 8 点生命。','items/L10',6200);
    room({type:'next'},'收好船票','纸的背面还有字。先留着，等船靠岸再看。','items/L10',4050);
    room({type:'get',id:p.market},'选小银秤','落鳞自己消耗，能再挡 4 点。每回合只触发一次，鳞光露留到灯塔。','items/'+p.market);
    fight();
    room({type:'get',id:p.third},'拿长夜将尽','钟偶有 94 点生命，够我们慢慢长力量。若要救急，转意也能给格挡。','cards/'+p.third);
    room({type:'camp',id:'forge'},'去锻造','船票已经回了 8 血。趁还有营火行动，把翼下藏锋升级。','items/L10',5200);
    const pos=t.deck.indexOf(p.camp);check(pos>=0,'锻造对象');
    room({type:'pick',n:pos},'锻造翼下藏锋','先把它升一次。接下来的古老牙齿能把这次升级带过去。','cards/'+p.camp);
    check(Q.present(t).kind===p.offered,'先古礼物');
    room({type:'gift',id:p.take},'收下古老牙齿','第 '+(pos+1)+' 张翼下藏锋+ 变成一翼遮天+。这张技能能守住一轮，还能留下爪结。','cards/A01',5600);
    fight();
    stage('灯亮了','这一趟用了 '+t.fights.reduce((sum,x)=>sum+x.plays,0)+' 张牌。拖动进度条，可以从任意一步接手。','',null,'ui/portrait',0);
    return {frames,parts}
 }
 globalThis.LiuReplay=Object.freeze({build})
})();
