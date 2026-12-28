'use strict';

// File access stays in the adapters. Both the offline builder and the CLI use this file.
const ReviewKit = (() => {
  const extensions = /\.(?:png|jpe?g|webp)$/i;
  const text = (v, fallback = '') => typeof v === 'string' && v.trim() ? v.trim() : fallback;
  function relative(path) {
    if (typeof path !== 'string' || !extensions.test(path) ||
        /[:\x00-\x1f]/.test(path) || path.split(/[\\/]/).some(s => ['', '.', '..'].includes(s))) {
      throw Error('需要相对路径的 PNG、JPG 或 WebP 图片，收到 ' + JSON.stringify(path));
    }
    return path.replaceAll('\\', '/');
  }
  const key = path => relative(path).replace(extensions, '').normalize('NFC').toLowerCase();
  const numbered = (i, count) => String(i + 1).padStart(Math.max(2, String(count).length), '0');
  function scan(paths, older = []) {
    const prev = new Map();
    for (const p of older.filter(p => extensions.test(p))) {
      if (prev.has(key(p))) throw Error('上版有重名文件，请只保留一种格式。' + p);
      prev.set(key(p), '上版/' + relative(p));
    }
    const files = paths.filter(p => extensions.test(p)).map(relative);
    files.sort(new Intl.Collator('zh-CN', { numeric: true }).compare);
    return files.map((file, i) => {
      const id = key(file);
      const name = file.split('/').pop().replace(extensions, '').replace(/^\d+[\s_\-·.]+(?=.)/, '');
      return { no: numbered(i, files.length), id, name, file, old: prev.get(id) };
    });
  }
  function normalize(input) {
    const title = text(input?.title);
    const round = text(input?.round, '卡面审阅');
    const ratio = input?.ratio ?? [25, 19];
    if (!title) throw Error('请填写项目名称。');
    if (!Array.isArray(input.cards) || !input.cards.length) throw Error('没有卡面。请检查图片目录或卡表中的 cards 数组。');
    if (!Array.isArray(ratio) || ratio.length !== 2 || ratio.some(x => !Number.isFinite(x) || x <= 0)) {
      throw Error('画框比例 ratio 需要两个正数。');
    }
    const ids = new Set(), nos = new Set();
    const cards = input.cards.map((row, i) => {
      if (!row || typeof row !== 'object') throw Error('第 ' + (i+1) + ' 张卡格式不对。');
      const file = relative(row.file);
      const old = row.old ? relative(row.old) : undefined;
      const id = text(row.id, key(file)), name = text(row.name, file.split('/').pop().replace(extensions, ''));
      const no = String(row.no ?? numbered(i, input.cards.length)).trim();
      if (!/^\d{1,9}$/.test(no) || nos.has(Number(no))) throw Error('编号重复或格式不对，检查 ' + no + ' ' + name);
      if (ids.has(id.toLowerCase())) throw Error('卡片 ID 重复，请检查同名图片或卡表。' + id);
      if (row.retained != null && typeof row.retained !== 'boolean') throw Error(name + ' 的 retained 需要 true 或 false。');
      ids.add(id.toLowerCase());
      nos.add(Number(no));
      return {
        id, name, no, file, old, retained: row.retained, feedback: text(row.feedback),
        cost: typeof row.cost === 'number' && Number.isFinite(row.cost) ? String(row.cost) : text(row.cost),
        rarity: text(row.rarity), description: text(row.description),
        frame: ['attack','skill','power','ancient'].includes(row.frame) ? row.frame : '',
        en: text(row.en), type: text(row.type), tags: text(row.tags), alt: text(row.alt, name),
        oldAlt: text(row.oldAlt, name + '（上版）'),
        primaryTitle: text(row.primaryTitle, '现稿'), alternateTitle: text(row.alternateTitle, '上版')
      };
    });
    const focus = input.focus ?? [];
    const validIds = new Set(cards.map(c => c.id));
    if (!Array.isArray(focus) || focus.some(id => !validIds.has(id)) || new Set(focus).size !== focus.length) {
      throw Error('focus 需要填写不重复的卡片 ID 数组，每项都应存在于卡表中。');
    }
    return {
      focus,
      id: text(input.id, title), title, round, roundId: text(input.roundId, round),
      view: ['card','compact'].includes(input.view) ? input.view : 'art',
      frameNote: text(input.frameNote), intro: text(input.intro), ratio, cards, emblem: input.emblem === 'antlers' ? 'antlers' : 'cards'
    };
  }
  function imageInfo(bytes, file) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const str = (offset, len) => String.fromCharCode(...bytes.subarray(offset, offset + len));
    const byte = i => view.getUint8(i), short = i => view.getUint16(i);
    let w, h, mime;
    try {
      if (str(0, 8) === '\x89PNG\r\n\x1a\n' && str(12, 4) === 'IHDR' &&
          str(bytes.length - 8, 4) === 'IEND') {
        mime = 'image/png';
        w = view.getUint32(16); h = view.getUint32(20);
      } else if (str(0, 4) === 'RIFF' && str(8, 4) === 'WEBP' && view.getUint32(4, true) + 8 <= bytes.length) {
        mime = 'image/webp';
        const marker = str(12, 4);
        if (marker === 'VP8X') {
          w = 1 + (view.getUint32(24, true) & 0xffffff);
          h = 1 + (view.getUint32(27, true) & 0xffffff);
        } else if (marker === 'VP8L' && byte(20) === 47) {
          const packed = view.getUint32(21, true);
          w = 1 + (packed & 0x3fff); h = 1 + ((packed >>> 14) & 0x3fff);
        } else if (marker === 'VP8 ' && str(23, 3) === '\x9d\x01\x2a') {
          w = view.getUint16(26, true) & 0x3fff; h = view.getUint16(28, true) & 0x3fff;
        }
      } else if (short(0) === 0xffd8) {
        mime = 'image/jpeg';
        for (let i = 2; i < bytes.length - 4;) {
          if (byte(i++) !== 255) break;
          while (byte(i) === 255) i++;
          const marker = byte(i++), n = short(i);
          if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
            h = short(i+3); w = short(i+5); break;
          }
          if (n < 2 || marker === 0xda) break;
          i += n;
        }
      }
    } catch { /* A truncated header fails the same validation. */ }
    if (!mime || !w || !h) throw Error('无法识别图片，请检查文件。' + file);
    return { w, h, mime };
  }
  const safeJSON = value => JSON.stringify(value).replaceAll('<', '\\u003c');
  async function digest(bytes) {
    const hash = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('');
  }
  function base64(bytes) {
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
    let raw = '';
    for (let i = 0; i < bytes.length; i += 0x4000) raw += String.fromCharCode(...bytes.subarray(i, i+0x4000));
    return btoa(raw);
  }
  function priorVotes(project, previous) {
    const votes = new Map();
    if (!previous) return votes;
    if (previous.schema !== 'card-review/v1' || !Array.isArray(previous.cards)) {
      throw Error('上轮记录格式不符。请使用审阅页导出的 JSON。');
    }
    if (previous.projectId !== project.id) throw Error('上轮记录的项目标识不符，未导入。');
    if (previous.roundId === project.roundId) throw Error('请为新一轮指定不同的轮次，继续原进度请直接在审阅页里导入。');
    for (const vote of previous.cards) {
      if (!text(vote?.id) || votes.has(vote.id) || typeof vote.keep !== 'boolean' ||
          typeof vote.previous !== 'boolean' || vote.previous && !vote.keep ||
          typeof vote.note !== 'string' || !/^[\da-f]{64}$/.test(vote.previous ? vote.oldHash : vote.artHash)) {
        throw Error('上轮记录不完整或有重复项。');
      }
      votes.set(vote.id, vote);
    }
    return votes;
  }

  async function build(input, template, read, options = {}) {
    const project = normalize(input), votes = priorVotes(project, options.previous);
    const assets = [], files = new Map(), unique = new Map();
    async function asset(file) {
      if (files.has(file)) return files.get(file);
      const bytes = await read(file);
      if (!bytes) throw Error('找不到图片 ' + file);
      const info = imageInfo(bytes, file);
      const hash = await digest(bytes);
      if (!unique.has(hash)) {
        const preview = await options.preview?.(bytes, info, hash, file) || bytes;
        const p = preview === bytes ? info : imageInfo(preview, file);
        const src = String(assets.length + 1);
        assets.push('<script id="img-' + src + '" data-mime="' + p.mime + '" type="application/octet-stream">' +
          base64(preview) + '<\/script>\n');
        unique.set(hash, { src, hash, w: info.w, h: info.h, bytes: bytes.byteLength,
          original: preview === bytes || await digest(preview) === hash });
      }
      files.set(file, unique.get(hash));
      return files.get(file);
    }
    let current = 0;
    for (const c of project.cards) {
      const vote = votes.get(c.id);
      Object.assign(c, await asset(c.file));
      if (c.old) {
        const old = await asset(c.old);
        if (old.hash === c.hash) delete c.old;
        else {
          c.oldHash = old.hash; c.oldSrc = old.src; c.oldOriginal = old.original;
          c.oldBytes = old.bytes; c.oldW = old.w; c.oldH = old.h;
        }
      }
      // An approval follows the actual artwork, even if the reviewer chose the old version.
      const chosen = vote && (vote.previous ? vote.oldHash : vote.artHash);
      const kept = vote?.keep && c.hash === chosen;
      c.active = !(c.retained ?? kept);
      c.changed = c.active && !!c.old;
      if (c.active && !c.feedback && vote?.note) c.feedback = vote.note.trim();
      delete c.retained;
      c.version = [c.hash, c.oldHash || '-', c.active ? 'review' : 'kept'].join('.');
      current++;
      options.progress?.(current, project.cards.length, c.name);
    }
    // Use a single replacement pass. Text in a manifest must never be evaluated as template syntax.
    // Blob parts avoid one huge UTF-16 string in the graphical builder.
    if (options.asParts) {
      const [before,after] = template.split('<!--ARTWORK-->');
      if (after === undefined) throw Error('审阅模板缺少图片位置。');
      const fill = part => part.replace('/*CARDS*/', () => safeJSON(project));
      return { parts:[fill(before),...assets,fill(after)], project, images:unique.size };
    }
    const values = { '/*CARDS*/': safeJSON(project), '<!--ARTWORK-->': assets.join('') };
    const html = template.replace(/\/\*CARDS\*\/|<!--ARTWORK-->/g, token => values[token]);
    return { html, project, images: unique.size };
  }
  return { normalize, scan, build, imageInfo, safeJSON };
})();
if (typeof module !== 'undefined') module.exports = ReviewKit;
