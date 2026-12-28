(function review() {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const escape = text => text.replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const icon = key => `<svg class="icon" aria-hidden="true"><use href="#${key}"/></svg>`;
  const cards = JSON.parse($('#artData').textContent);
  const byId = new Map(cards.map(card => [card.id, card]));
  const count = cards.filter(c => c.changed).length;
  const portraits = cards.filter(c => c.tall);
  const portraitCount = portraits.filter(c => c.tall.changed).length;
  const groups = {'已改':'已改', '形体':'仅形体', '辨识':'仅辨识', '两项':'两项', '保留':'保留', '全部':'全部'};
  const active = {tab:'sheets', category:count ? '已改' : '全部', subset:null, order:cards, edition:'now'};
  const detail = $('#detail');
  const list = $('#list');
  let shown = [], route = [], focused = null, focusedArt = null, previous = null;

  const inGroup = (c, key) => key === '全部' || (key === '已改' ? c.changed : key === c.group);
  const normalize = value => value.normalize('NFKC').toLowerCase().replace(/[\s·]/g, '');
  const variant = (card, edition) => card.changed && edition === 'old' ? 'old' : 'now';
  function image(card, edition, lazy=true, tall=false) {
    const art = tall ? card.tall : card;
    const version = variant(art, edition);
    const folder = version === 'old'
      ? (tall ? 'review/v02/ancient' : 'review/v02')
      : art.folder;
    return `<img alt="" decoding="async" loading="${lazy ? 'lazy' : 'eager'}" width="${art.w}" height="${art.h}" src="art/${folder}/${card.id}.png?v=${art[version]}">`;
  }
  function filter() {
    if (active.subset) return active.order.slice();
    const kind = $('#kind').value;
    const q = active.tab === 'small' ? '' : normalize($('#query').value);
    const matching = active.order.filter(c => inGroup(c,active.category) && (!kind || c.type === kind)
      && (!q || normalize(c.id + c.name).includes(q)));
    if (active.tab === 'sheets') matching.sort((a,b) => Number(b.changed) - Number(a.changed));
    return matching;
  }
  function controls() {
    const groupNames = Object.keys(groups);
    const nums = key => cards.filter(c => inGroup(c,key)).length;
    $('#groups').innerHTML = groupNames.map(key => `<button data-category="${key}">${groups[key]} <span>${nums(key)}</span></button>`).join('');
    $('#mobileGroup').innerHTML = groupNames.map(key => `<option value="${key}">${groups[key]} · ${nums(key)}</option>`).join('');
    const extra = `另有 ${portraits.length} 张先古竖画，改稿 ${portraitCount} 张`;
    $('#tallCount').textContent = extra;
    $('#total').textContent = `留白 · 0.2 版共 ${cards.length} 张横版卡面，改稿 ${count} 张，保留 ${cards.length-count} 张`
      + (portraits.length ? '。' + extra + '。' : '');
  }
  function peers(card, compare=false) {
    if (!card.compare.length) return '';
    const jumps = card.compare.map(id => {
      const other = byId.get(id);
      const jump = `<button class="peer" data-open="${id}" data-from="${card.id}" aria-label="查看${escape(other.name)}的对照">${image(other,'now')}${escape(other.name)}</button>`;
      if (!compare) return jump;
      const label = `并排看《${escape(card.name)}》和《${escape(other.name)}》在新版中的卡面`;
      return `<span class="pairChip">${jump}<a class="sideBySide" href="留白-卡面集.html#${card.id}-${id}" target="_blank" rel="noopener" title="${label}" aria-label="${label}（新窗口）">并排${icon('out')}</a></span>`;
    }).join('');
    return `<div class="peers"><div class="rail"><span>易混牌</span><button class="groupLink" data-subset="${card.id}">${icon('eye')}整组辨认</button></div><div class="peerList">${jumps}</div></div>`;
  }
  const name = c => `<span class="number">${c.id}</span>${escape(c.name)}`;
  function portraitLink(c) {
    if (!c.tall) return '';
    const old = c.tall.changed ? image(c,'old',true,true) : '';
    const label = c.tall.changed ? '新旧对照' : '保留原画';
    return `<button class="portraitLink" data-tall="${c.id}" aria-label="查看${escape(c.name)}的先古竖画，${label}">
      <span>${old}${image(c,'now',true,true)}</span><b>先古竖画</b>${label}${icon('right')}</button>`;
  }
  function notes(c) {
    const row = (label, value) => value ? `<p><b>${label}</b>${escape(value)}</p>` : '';
    return `<div class="notes">${row(c.changed?'问题':'观察',c.problem)}${row(c.changed?'改法':'保留',c.solution)}</div>`;
  }
  function sheet(c, i) {
    const picture = version => {
      const label = version === 'old' ? '旧稿' : '定稿';
      return `<button class="proof ${version}" data-open="${c.id}" data-view="${version}" aria-label="放大${escape(c.name)}${label}">
        <span class="frame">${image(c,version,i>1)}</span>
        <span class="caption">${label}${icon('zoom')}</span></button>`;
    };
    const group = {形体:'形体', 辨识:'辨识', 两项:'形体与辨识', 保留:'保留原画'}[c.group];
    return `<article class="sheet ${c.changed?'changed':'kept'}">
      <div class="drawings">${c.changed ? picture('old') : ''}${picture('now')}</div>
      <div class="report">
        <div class="heading"><h2>${name(c)}</h2><span class="type">${escape(c.type)}</span></div>
        <div class="actions"><span class="tag">${group}</span><button class="large" data-open="${c.id}" data-view="pair">${icon(c.changed?'pair':'zoom')}${c.changed?'放大对照':'放大查看'}</button></div>
        ${notes(c)}${portraitLink(c)}${peers(c)}
      </div>
    </article>`;
  }
  function thumb(c, i) {
    const named = $('#names').checked;
    const text = named ? escape(c.name) : `第 ${i+1} 张`;
    return `<button class="thumb" data-open="${c.id}" data-view="${active.edition}" aria-label="${text}，查看对照">
      <span class="frame">${image(c,active.edition)}</span>${named ? `<span>${text}</span>` : ''}</button>`;
  }
  function render() {
    const small = active.tab === 'small';
    for (const b of all('[data-tab]')) {
      if (b.dataset.tab === active.tab) b.setAttribute('aria-current','page');
      else b.removeAttribute('aria-current');
    }
    $('#facets').hidden = !!active.subset;
    $('#subset').hidden = !active.subset;
    $('#blind').hidden = !small;
    $('#query').hidden = small;
    $('#tallJump').hidden = small || !portraits.length;
    $('#mobileGroup').value = active.category;
    for (const b of all('[data-category]')) b.setAttribute('aria-pressed',String(b.dataset.category === active.category));
    for (const b of all('[data-edition]')) b.setAttribute('aria-pressed',String(b.dataset.edition === active.edition));
    shown = filter();
    $('#shuffle').disabled = shown.length < 2;
    $('#counter').innerHTML = `0.2 版 · 显示 <strong>${shown.length}</strong> 张${active.subset ? '' : ` <i>/</i> 本批 ${cards.length} 张`}`;
    $('#help').textContent = small
      ? '点击小图揭晓牌名。切换旧稿与定稿时位置不变，保留牌沿用原画。'
      : '点击画面对比当时的旧稿和定稿。新版可在卡面集查看。';
    list.className = small ? 'miniatures' : 'sheets';
    list.dataset.four = String(shown.length === 4 && $('#size').value === '96');
    list.style.setProperty('--thumb',`${$('#size').value}px`);
    list.innerHTML = shown.length
      ? shown.map(small ? thumb : sheet).join('')
      : '<div class="empty"><p>没有符合条件的卡面。</p><button id="clear">查看全部</button></div>';
  }
  function setTab(tab) {
    active.tab = tab;
    active.subset = null;
    active.order = cards;
    active.edition = 'now';
    $('#names').checked = false;
    render();
    window.scrollTo(0,0);
  }
  function openGroup(card) {
    if (!active.subset) previous = {...active, scroll:window.scrollY, names:$('#names').checked};
    if (detail.open) detail.close();
    active.tab = 'small';
    active.subset = card.id;
    active.order = [card,...card.compare.map(k => byId.get(k))];
    active.edition = 'now';
    $('#names').checked = false;
    shuffle();
    window.scrollTo(0,0);
    $('#exitSubset').focus({preventScroll:true});
  }
  function exitGroup() {
    if (!previous) return;
    const {scroll,names,...saved} = previous;
    Object.assign(active,saved);
    $('#names').checked = names;
    render();
    window.scrollTo(0,scroll);
    previous = null;
  }
  function shuffle() {
    active.order = active.order.slice();
    for (let i=active.order.length-1; i>0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [active.order[i],active.order[j]] = [active.order[j],active.order[i]];
    }
    render();
  }

  function switchDetail(view) {
    const mode = focusedArt.changed ? view : 'now';
    const stage = $('#stage');
    stage.dataset.mode = mode;
    for (const b of all('[data-mode-button]')) b.setAttribute('aria-pressed',String(b.dataset.modeButton === mode));
    for (const b of all('[data-plate]')) {
      b.hidden = mode !== 'pair' && mode !== b.dataset.plate;
      const action = mode === 'pair' ? `单看${b.dataset.plate==='old'?'旧稿':'定稿'}` : `切换到${mode==='old'?'定稿':'旧稿'}`;
      b.setAttribute('aria-label',action);
    }
    $('#tip').textContent = !focusedArt.changed ? '保留原画' : mode==='pair' ? '点击任一幅可单独查看。' : '点击画面切换旧稿与定稿。';
  }
  function inspect(card, view='pair', tall=false) {
    focused = card;
    focusedArt = tall ? card.tall : card;
    // 翻竖画只在两张先古间切换，不能把它们混进横卡列表或盲认题库。
    if (!tall && !route.includes(card)) route = shown.includes(card) ? shown : cards;
    const sequence = tall ? portraits : route;
    const format = card.tall ? `<div class="switch formats" role="group" aria-label="画幅">
      <button data-format="wide" aria-pressed="${!tall}">横版卡面</button>
      <button data-format="tall" aria-pressed="${tall}">${icon('portrait')}先古竖画</button></div>` : '';
    const plate = (v, label) => `<button data-plate="${v}" class="${v}">
      <span class="frame">${image(card,v,false,tall)}</span><span class="caption">${label}</span></button>`;
    const changes = focusedArt.changed ? `<div class="switch" role="group" aria-label="查看版本">
      <button data-mode-button="old">旧稿</button><button data-mode-button="pair">${icon('pair')}对照</button><button data-mode-button="now">定稿</button></div>` : '';
    const heading = `<div class="detailTitle"><h2 id="detailTitle">${name(card)}</h2>
      <a class="go" href="留白-卡面集.html#${card.id}" target="_blank" rel="noopener">查看新版${icon('out')}</a></div>`;
    const nav = sequence.length > 1 ? `<button data-step="-1" aria-label="上一张">${icon('left')}</button>
      <span>${sequence.indexOf(card)+1} / ${sequence.length}</span><button data-step="1" aria-label="下一张">${icon('right')}</button>` : '';
    detail.dataset.shape = tall ? 'tall' : 'wide';
    detail.style.setProperty('--portrait-ratio',String(focusedArt.w/focusedArt.h));
    detail.innerHTML = `<div class="detailHead">${heading}<div class="pager">${nav}<button class="close" aria-label="关闭" id="closeDetail" autofocus>${icon('close')}</button></div></div>
      <div class="detailBody">
        <div class="compareBar">${format}${changes}<span id="tip"></span></div>
        <div id="stage">${focusedArt.changed ? plate('old','旧稿')+plate('now','定稿') : `<div class="frame">${image(card,'now',false,tall)}</div>`}</div>
        <div class="detailNotes">${notes(focusedArt)}${tall ? '' : peers(card,true)}</div>
      </div>`;
    switchDetail(view);
    if (!detail.open) detail.showModal();
    else $('#closeDetail').focus({preventScroll:true});
    detail.scrollTop=0;
  }
  function openCard(card, view, source, tall=false) {
    if (!card) return;
    route = source ? [source, ...source.compare.map(k => byId.get(k))] : shown.includes(card) ? shown : cards;
    inspect(card,view || 'pair',tall && !!card.tall);
  }
  function step(delta) {
    const tall = detail.dataset.shape === 'tall';
    const sequence = tall ? portraits : route;
    if (sequence.length<2) return;
    const card = sequence[(sequence.indexOf(focused)+delta+sequence.length)%sequence.length];
    inspect(card,focusedArt.changed ? $('#stage').dataset.mode : 'pair',tall);
    $(`[data-step="${delta}"]`).focus({preventScroll:true});
  }

  document.addEventListener('error', event => {
    const img = event.target;
    if (img.tagName!=='IMG') return;
    const message = document.createElement('span');
    message.className = 'missing';
    message.textContent = '图片缺失';
    img.replaceWith(message);
  },true);
  document.addEventListener('click', event => {
    if (event.target===detail) {
      const box = detail.getBoundingClientRect();
      if (event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom) detail.close();
      return;
    }
    const button = event.target.closest('button');
    if (!button) return;
    const d = button.dataset;
    if (d.tab) return setTab(d.tab);
    if (d.category) { active.category=d.category; return render(); }
    if (d.edition) { active.edition=d.edition; return render(); }
    if (d.subset) return openGroup(byId.get(d.subset));
    if (d.tall) return openCard(byId.get(d.tall),'pair',null,true);
    if (d.format) {
      if (detail.dataset.shape !== d.format) {
        inspect(focused,'pair',d.format==='tall');
        $(`[data-format="${d.format}"]`).focus({preventScroll:true});
      }
      return;
    }
    if (d.open) return openCard(byId.get(d.open),d.view,byId.get(d.from));
    if (d.step) return step(Number(d.step));
    if (d.modeButton) return switchDetail(d.modeButton);
    if (d.plate) {
      const current = $('#stage').dataset.mode;
      const next = current==='pair' ? d.plate : current==='old' ? 'now' : 'old';
      switchDetail(next);
      $(`[data-plate="${next}"]`).focus({preventScroll:true});
      return;
    }
    switch (button.id) {
      case 'clear':
        active.category='全部';
        $('#kind').value=$('#query').value='';
        render();
        break;
      case 'shuffle': shuffle(); break;
      case 'tallJump': openCard(portraits[0],'pair',null,true); break;
      case 'exitSubset': exitGroup(); break;
      case 'closeDetail': detail.close(); break;
      case 'top': case 'floatTop': window.scrollTo(0,0); break;
    }
  });
  detail.addEventListener('keydown',e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
      e.preventDefault();
      step(e.key==='ArrowLeft'?-1:1);
    }
  });
  $('#query').addEventListener('input',render);
  for (const id of ['kind','names','size']) $('#'+id).addEventListener('change',render);
  $('#mobileGroup').addEventListener('change',e => { active.category=e.target.value; render(); });
  window.addEventListener('scroll',() => { $('#floatTop').hidden=window.scrollY<550; },{passive:true});
  controls();
  render();
  function followLink() {
    const key = location.hash.slice(1).toUpperCase();
    const card = byId.get(key.replace(/-TALL$/,''));
    if (card) openCard(card,'pair',null,key.endsWith('-TALL'));
    else if (detail.open) detail.close();
  }
  window.addEventListener('hashchange',followLink);
  followLink();
})();
