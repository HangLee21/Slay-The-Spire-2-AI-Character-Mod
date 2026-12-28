'use strict';
// Use the normal actions so draw order, counters, logs and undo all agree.
globalThis.LiuLeadIn = function (engine, initial, turns) {
  let battle = initial;
  const previous = [];
  const apply = cmd => {
    const next = engine.step(battle, cmd);
    previous.push(battle);
    battle = next;
  };
  for (const ids of turns) {
    for (const id of ids) {
      const card = engine.view(battle).hand.find(c=>c.id===id && c.playable);
      if (!card) throw new Error('开局演示缺少可用的 '+id);
      apply({type:'play',uid:card.uid,target:0});
    }
    apply({type:'end'});
  }
  return {battle,previous};
};
