'use strict';

// Original files only. A smaller preview may be used for display, never as an export source.
const Originals = (() => {
  function chosen(c, previous) {
    if (previous && !(c.old && c.oldHash && c.oldSrc)) throw Error('缺少上版原图索引。');
    return {
      no: c.no, id: c.id, name: c.name, previous: !!previous,
      file: previous ? c.old : c.file, src: previous ? c.oldSrc : c.src,
      hash: previous ? c.oldHash : c.hash, embedded: previous ? c.oldOriginal : c.original,
      size: previous ? c.oldBytes : c.bytes, w: previous ? c.oldW : c.w, h: previous ? c.oldH : c.h
    };
  }
  function clean(value) {
    const base = Array.from(value.normalize('NFC').replace(/[\x00-\x1f<>:"/\\|?*]/g, '_').trim())
      .slice(0,88).join('').replace(/[. ]+$/, '') || 'art';
    return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(base) ? '_' + base : base;
  }
  function names(items, mode) {
    const seen = new Set();
    return items.map(i => {
      const file = i.file.split('/').pop(), split = file.lastIndexOf('.'), ext = file.slice(split);
      const stem = clean(mode === 'id' ? i.id : mode === 'name' ? i.no + '-' + i.name : file.slice(0, split));
      let output = stem + ext, n = 1;
      while (seen.has(output.toLowerCase())) output = stem + '-' + (++n) + ext;
      seen.add(output.toLowerCase());
      return { ...i, output };
    });
  }
  function decode(b64) {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b64);
    const raw = atob(b64), bytes = new Uint8Array(raw.length);
    for (let i=0; i<raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }
  async function digest(bytes) {
    if (!globalThis.crypto?.subtle) throw Error('浏览器无法校验原图，请下载本页后用新版 Edge 或 Chrome 本地打开。');
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
  }
  async function check(item, bytes) {
    if (item.size !== bytes.length || item.hash !== await digest(bytes)) {
      throw Error('《' + item.name + '》的文件与卡表原图不一致，已停止导出。');
    }
    return bytes;
  }

  // ZIP32 STORE with UTF-8 filenames. Image streams are already compressed.
  const table = Uint32Array.from({length:256}, (_,i) => {
    let c = i;
    for (let bit=0; bit<8; bit++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    return c;
  });
  function crc32(bytes) {
    let crc = -1;
    for (let i=0; i<bytes.length; i++) crc = table[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
    return (crc ^ -1) >>> 0;
  }
  async function archive(items, read, tick = () => {}) {
    if (!items.length) throw Error('请先选择原图。');
    const tooBig = '原图过多或超过 ZIP 的 4 GB 上限，请分批导出。';
    if (items.length>=65535 || items.reduce((s,i)=>s+i.size,0)>=0xffffffff) throw Error(tooBig);
    const parts = [], directory = [], encoder = new TextEncoder(), now = new Date();
    const time = (now.getHours()<<11) | (now.getMinutes()<<5) | (now.getSeconds()>>1);
    const date = ((Math.max(1980,now.getFullYear())-1980)<<9) | ((now.getMonth()+1)<<5) | now.getDate();
    let offset = 0, total = 0, count = 0;
    for (const item of items) {
      const data = await check(item, await read(item)), name = encoder.encode(item.output);
      if (!name.length || name.length>65535 || /[\\/]/.test(item.output)) throw Error('文件名无效。');
      const local = new Uint8Array(30 + name.length), a = new DataView(local.buffer);
      a.setUint32(0,0x04034b50,true);
      a.setUint16(4,20,true);
      a.setUint16(6,0x0800,true);
      a.setUint16(10,time,true);
      a.setUint16(12,date,true);
      a.setUint32(14,crc32(data),true);
      a.setUint32(18,data.length,true);
      a.setUint32(22,data.length,true);
      a.setUint16(26,name.length,true);
      local.set(name,30);
      const central = new Uint8Array(46 + name.length), z = new DataView(central.buffer);
      z.setUint32(0,0x02014b50,true);
      z.setUint16(4,20,true);
      central.set(local.subarray(4,30),6);
      z.setUint32(42,offset,true);
      central.set(name,46);
      parts.push(local,new Blob([data]));
      directory.push(central);
      offset += local.length + data.length;
      total += central.length;
      if (total+offset+22>=0xffffffff) throw Error(tooBig);
      await tick(++count,items.length,item);
    }
    const end = new Uint8Array(22), e = new DataView(end.buffer);
    e.setUint32(0,0x06054b50,true);
    e.setUint16(8,count,true);
    e.setUint16(10,count,true);
    e.setUint32(12,total,true);
    e.setUint32(16,offset,true);
    return new Blob([...parts,...directory,end], {type:'application/zip'});
  }
  return { chosen, clean, names, decode, check, digest, crc32, archive };
})();
if (typeof module !== 'undefined') module.exports = Originals;
