// These methods live inside the *offline* rules closure. No state is shared
  // between the four lanes or carried into the game.
  function labActive(s, key) {
    return s.variant === key && power(s, 'R26') > 0;
  }
  function labOther(type) { return type === ATTACK ? SKILL : ATTACK; }
  function labFree(s, uid) {
    return labActive(s, 'borrow') && s.hand.includes(uid) &&
      s.flags.freeKind === info(s, uid).type && typeof base(s, uid) === 'number';
  }
  function labBefore(s, frame) {
    // A second answer belongs to the ORIGINAL seal. The attack/skill class is
    // tested before the card body, never against a reversed ending.
    if (!s.knot && labActive(s, 'pair') && s.flags.waitingFor === frame.type) {
      s.knot = s.flags.waitingSeal;
      s.flags.waitingSeal = null;
      s.flags.waitingFor = null;
      frame.second = true;
    }
    if (labActive(s, 'chain')) {
      const n = s.flags.linksMade || 0;
      frame.willLink = n < power(s, 'R26', 2, 3);
    }
  }
  function labAnswer(s, frame) {
    if (frame.response === '转意') s.flags.pivotSeen = true;
    else s.flags.continueSeen = true;
    if (labActive(s, 'pair')) {
      if (!frame.second) {
        s.flags.waitingSeal = frame.oldKnot;
        s.flags.waitingFor = labOther(frame.type);
      }
      frame.extraBase = power(s, 'R26', 0, 1);
    }
    if (labActive(s, 'borrow')) frame.offer = labOther(frame.type);
  }
  function labAfter(s, frame) {
    if (frame.mode !== 'manual' || !qualifying(frame.type) || !active(s)) return;
    if (frame.extraBase) {
      // Repeat ONLY the original base payout, not a second response, L02,
      // L03, L04, Long Night, or the body of the card that opened the knot.
      if (frame.response === '转意') draw(s, 1, '双解加成');
      else if (frame.oldKnot === '翼') block(s, 4, '双解加成');
      else {
        const e = frame.target == null ? lowest(s) : s.enemies[frame.target];
        if (e && e.hp) damage(s, e, 4, '双解加成');
        else note(s, '原目标已倒下，跳过额外尾击。');
      }
    }
    if (!active(s)) return;
    if (frame.offer) {
      s.flags.freeKind = frame.offer;
      note(s, '借势 · 本回合下一张非 X 费' + frame.offer + '免费。');
      event(s,'offer',{kind:frame.offer});
    }
    if (frame.redeemed && power(s, 'R26', 0, 1)) draw(s, 1, '借势加成');
    if (frame.willLink) {
      // C13 only knows how it ends AFTER player placement. Do not run any
      // end-of-turn payouts and do not count this creation as an opening.
      s.knot = finishKnot(s);
      s.flags.linksMade = (s.flags.linksMade || 0) + 1;
      event(s, 'link', {knot:s.knot});
      note(s, '连结 · 当场系好' + s.knot + '结，下一张主动攻击或技能可解。');
    }
  }
  function labCharge(s, uid, auto) {
    if (auto || !labFree(s, uid)) return false;
    const saved = s.cards[uid].echo ? 0 : Math.max(0,base(s,uid)-s.cards[uid].discount);
    s.flags.freeKind = null;
    event(s, 'redeem', {saved, id:info(s,uid).id});
    note(s, '借势 · ' + name(s,uid) + '免费，省下 ' + saved + ' 点能量。');
    return true;
  }
