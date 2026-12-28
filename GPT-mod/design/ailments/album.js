(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const query = el('query'), viewer = el('viewer'), painting = el('painting');
  const cards = JSON.parse(el('data').textContent);
  const buttons = new Map(all('[data-open]').map(button => [button.dataset.open, button]));
  const filters = all('[data-filter]'), groups = all('[data-group]'), steps = all('[data-step]');
  const labels = {status:'状态', token:'状态 · 战斗选项', curse:'诅咒'};
  const normalize = text => text.normalize('NFKC').toLowerCase().replace(/[\s_.-]/g, '');
  const searchText = card => normalize([
    card.name, card.id, card.note, card.effect, card.source, labels[card.pool],
    ...card.paintings.map(p => p.stem)
  ].join(' '));
  const frames = new Map();
  for (const card of cards) {
    for (const [index, image] of card.paintings.entries()) {
      frames.set(image.stem, {card, image, index});
    }
  }
  const missing = new Set();
  let filter = 'all', shown = [], current = '';

  function refresh() {
    const words = query.value.trim().split(/\s+/).map(normalize);
    const hits = cards.filter(card =>
      (filter === 'all' || card.pool === filter || (filter === 'status' && card.pool === 'token')) &&
      words.every(word => searchText(card).includes(word))
    );
    const keep = new Set(hits.flatMap(card => card.paintings.map(p => p.stem)));
    // 键盘翻页与画面上的排列保持一致，凋萎只计一种牌。
    shown = Array.from(buttons.keys()).filter(stem => keep.has(stem));
    for (const [stem, button] of buttons) button.hidden = !keep.has(stem);
    for (const section of groups) section.hidden = !hits.some(card => card.pool === section.dataset.group);
    for (const button of filters) button.setAttribute('aria-pressed', String(filter === button.dataset.filter));
    el('series').hidden = !keep.has('Wither1');
    el('count').textContent = hits.length + ' 种 · ' + shown.length + ' 幅';
    el('empty').hidden = shown.length !== 0;
  }

  function reset() {
    filter = 'all';
    query.value = '';
    refresh();
  }

  function bookmark(stem) {
    // 本地文件的地址栏写权限因浏览器而异，失败时翻页仍然可用。
    try {
      history.replaceState(null, '', location.href.split('#')[0] + (stem ? '#' + stem : ''));
    } catch { /* file:// */ }
  }

  function showMissing(image) {
    painting.hidden = true;
    painting.removeAttribute('src');
    el('original').removeAttribute('href');
    el('original').hidden = true;
    el('missing').hidden = false;
    el('missing').textContent = image.src ? '找不到 ' + image.src + '。请保留画册旁的 art 文件夹。' : '画稿待补';
  }

  function show(stem) {
    const number = shown.indexOf(stem);
    if (number < 0) return;
    const {card, image, index} = frames.get(stem);
    current = stem;
    const series = card.paintings.length > 1;
    el('position').textContent = String(number + 1).padStart(2, '0') + ' / ' + String(shown.length).padStart(2, '0');
    el('category').textContent = labels[card.pool];
    el('title').textContent = card.name;
    el('effect').textContent = card.effect;
    el('source').textContent = card.source;
    el('identifier').textContent = card.id;
    el('choice').hidden = card.pool !== 'token';
    el('steps').hidden = !series;
    for (const step of steps) step.setAttribute('aria-pressed', String(series && +step.dataset.step === index + 1));
    el('previous').disabled = el('next').disabled = shown.length < 2;
    painting.alt = card.name + (series ? ' · 第' + '一二三'[index] + '阶' : '');
    if (image.src && !missing.has(stem)) {
      el('missing').hidden = true;
      el('original').hidden = false;
      el('original').href = image.src;
      el('original').textContent = '原图 ' + image.w + ' × ' + image.h + ' ↗';
      painting.hidden = false;
      painting.src = image.src;
    } else {
      showMissing(image);
    }
    if (!viewer.open) viewer.showModal();
    viewer.scrollTop = 0;
    bookmark(stem);
  }

  function focusTile(stem) {
    const button = buttons.get(stem);
    if (!button || button.hidden) return;
    button.focus({preventScroll:true});
    button.scrollIntoView({block:'nearest', inline:'nearest'});
  }

  function closeViewer() {
    if (!viewer.open) return;
    viewer.close();
    bookmark('');
    focusTile(current);
    current = '';
  }

  function fromAddress() {
    const key = normalize(location.hash.slice(1).replace(/^CARD\./i, ''));
    if (!key) { closeViewer(); return; }
    const match = Array.from(frames.values()).find(({card, image}) =>
      normalize(image.stem) === key || normalize(card.id) === key
    );
    if (!match) return;
    if (!shown.includes(match.image.stem)) reset();
    show(match.image.stem);
  }

  function follow(stem, delta) {
    return shown[(shown.indexOf(stem) + delta + shown.length) % shown.length];
  }

  // 三联画、战斗选项和普通缩略图的列数不同，按实际行高和横向距离选上下邻图。
  function vertical(stem, direction) {
    const origin = buttons.get(stem).getBoundingClientRect();
    const center = rect => rect.left + rect.width / 2;
    let next = stem, bestY = Infinity, bestX = Infinity;
    for (const other of shown) {
      const rect = buttons.get(other).getBoundingClientRect();
      const y = (rect.top - origin.top) * direction;
      const x = Math.abs(center(rect) - center(origin));
      if (y > 1 && (y < bestY || (y === bestY && x < bestX))) {
        next = other;
        bestY = y;
        bestX = x;
      }
    }
    return next;
  }

  function onKey(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || event.defaultPrevented) return;
    const key = event.key;
    if (!viewer.open && event.target === query) {
      if (key === 'Enter' && shown.length) show(shown[0]);
      else if (key === 'Escape') { query.value = ''; refresh(); }
      else return;
    } else if (viewer.open && key === 'Escape') {
      closeViewer();
    } else {
      const stem = viewer.open ? current : event.target?.dataset?.open;
      if (!shown.length) return;
      if (!stem) {
        if (event.target !== document.body || !['ArrowRight', 'ArrowLeft'].includes(key)) return;
        focusTile(key === 'ArrowRight' ? shown[0] : shown[shown.length - 1]);
      } else {
        let next;
        if (key === 'Home') next = shown[0];
        else if (key === 'End') next = shown[shown.length - 1];
        else if (key === 'ArrowLeft' || key === 'ArrowRight') next = follow(stem, key === 'ArrowRight' ? 1 : -1);
        else if (key === 'ArrowUp' || key === 'ArrowDown') {
          const step = key === 'ArrowDown' ? 1 : -1;
          next = viewer.open ? follow(stem, step) : vertical(stem, step);
        } else return;
        if (viewer.open) show(next);
        else focusTile(next);
      }
    }
    event.preventDefault();
  }

  for (const [stem, button] of buttons) button.onclick = () => show(stem);
  for (const step of steps) step.onclick = () => show('Wither' + step.dataset.step);
  for (const button of filters) button.onclick = () => {
    filter = button.dataset.filter;
    refresh();
  };
  el('reset').onclick = () => { reset(); query.focus(); };
  query.oninput = refresh;
  el('previous').onclick = () => show(follow(current, -1));
  el('next').onclick = () => show(follow(current, 1));
  el('close').onclick = closeViewer;
  viewer.onclick = event => { if (event.target === viewer) closeViewer(); };
  viewer.oncancel = event => { event.preventDefault(); closeViewer(); };
  document.addEventListener('keydown', onKey);
  window.addEventListener('hashchange', fromAddress);
  function onMissing(img) {
    const stem = img === painting ? current : img.closest('[data-open]')?.dataset.open;
    if (!stem || !frames.has(stem)) return;
    missing.add(stem);
    const panel = buttons.get(stem).querySelector('.panel');
    panel.textContent = '图片缺失';
    panel.classList.add('missing');
    if (current === stem) showMissing(frames.get(stem).image);
  }
  document.addEventListener('error', event => {
    if (event.target.tagName === 'IMG') onMissing(event.target);
  }, true);
  for (const img of all('.tile img')) if (img.complete && img.currentSrc && !img.naturalWidth) onMissing(img);
  refresh();
  fromAddress();
})();
