#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const kit = require('./src/core.js');
const src = name => fs.readFileSync(path.join(__dirname, 'src', name), 'utf8').replace(/^\uFEFF/, '');
const json = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
function template() {
  return src('review.html')
    .replace('<!--FRAMES-->', () => src('frames.svg'))
    .replace('/*SCREEN*/', () => ['review.css','scale.css'].map(src).join('\n'))
    .replace('/*APP*/', () => ['originals.js','frames.js','selection.js','review.js'].map(src).join('\n'));
}
function launcher() {
  return src('builder.html')
    .replace('/*KIT*/', () => src('core.js'))
    .replace('/*PAGE*/', () => kit.safeJSON(template()))
    .replace('/*BUILDER*/', () => src('builder.js'));
}
function files(dir) {
  const list = [];
  function walk(rel) {
    for (const d of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const name = rel ? rel + '/' + d.name : d.name;
      if (d.isDirectory()) walk(name);
      if (d.isFile()) list.push(name);
    }
  }
  walk('');
  return list;
}
function readBelow(root, rel) {
  const file = fs.realpathSync(path.join(root, rel));
  const resolved = path.relative(fs.realpathSync(root), file);
  if (resolved.startsWith('..' + path.sep) || resolved === '..' || path.isAbsolute(resolved)) {
    throw Error('图片必须在项目目录内。' + rel);
  }
  return fs.readFileSync(file);
}
function save(file, data, force) {
  if (!file || !/\.html?$/i.test(file)) throw Error('请指定 .html 输出文件。');
  if (!force && fs.existsSync(file)) throw Error('目标已存在，请换一个文件名或显式指定 --force。');
  fs.writeFileSync(file, data, { flag: force ? 'w' : 'wx' });
  console.log(file + '  ' + (Buffer.byteLength(data) / 1048576).toFixed(1) + ' MB');
}
async function main(argv) {
  const pos = [], opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (['--launcher', '--force', '--scan', '--help'].includes(a)) opts[a.slice(2)] = true;
    else if (['--title', '--id', '--round', '--round-id', '--old', '--previous', '--cache'].includes(a)) {
      if (!argv[i+1] || argv[i+1].startsWith('--')) throw Error('缺少参数 ' + a);
      opts[a.slice(2)] = argv[++i];
    } else if (a.startsWith('-')) throw Error('不识别的参数 ' + a);
    else pos.push(a);
  }
  if (opts.help || !argv.length) {
    console.log([
      'node build.cjs 卡表.json 审阅.html [--previous 上轮记录.json]',
      'node build.cjs --scan 原图目录 审阅.html [--old 上版目录] [--title 项目名] [--round 轮次]',
      'node build.cjs --launcher [卡面审阅器.html]',
      '选项有 --id 项目标识 --round-id 轮次标识 --cache 预览目录 --force'
    ].join('\n'));
    return;
  }
  if (opts.launcher) {
    if (pos.length > 1) throw Error('生成工具只需要一个输出文件。');
    return save(pos[0] || path.join(__dirname,'卡面审阅器.html'), launcher(), opts.force);
  }
  if (pos.length !== 2) throw Error('请提供卡表或图片目录与输出文件名。运行 node build.cjs --help 查看用法。');
  const [source, out] = pos;
  const root = opts.scan ? path.resolve(source) : path.dirname(path.resolve(source));
  if (!opts.scan && opts.old) throw Error('使用卡表时，请把各张上版图片写在 old 字段。');
  const paths = opts.scan && files(root);
  if (opts.old && paths.some(p => p.startsWith('上版/'))) throw Error('单独指定上版目录时，现稿内请勿再放上版子目录。');
  const input = opts.scan
    ? { title: path.basename(root), cards: kit.scan(paths, opts.old ? files(opts.old) : []) }
    : json(source);
  if (opts.title) input.title = opts.title;
  if (opts.id) input.id = opts.id;
  if (opts.round) {
    input.round = opts.round;
    delete input.roundId;
  }
  if (opts['round-id']) input.roundId = opts['round-id'];
  const read = f => opts.old && f.startsWith('上版/') ? readBelow(opts.old, f.slice(3)) : readBelow(root, f);
  const result = await kit.build(input, template(), read, {
    previous: opts.previous ? json(opts.previous) : undefined,
    preview: opts.cache && ((bytes, info, hash) => {
      const file = path.join(opts.cache, hash + '.webp');
      if (!fs.existsSync(file)) return bytes;
      const data = fs.readFileSync(file);
      const p = kit.imageInfo(data, file);
      if (p.mime !== 'image/webp' || info.w !== p.w || info.h !== p.h) throw Error('预览格式或尺寸错误 ' + file);
      return data;
    })
  });
  save(out, result.html, opts.force);
  const { cards } = result.project;
  console.log('共 ' + cards.length + ' 张，沿用 ' + cards.filter(c => !c.active).length +
    ' 张，改稿 ' + cards.filter(c => c.changed).length + ' 张，新绘 ' +
    cards.filter(c => c.active && !c.changed).length + ' 张。');
}
if (require.main === module) main(process.argv.slice(2)).catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
module.exports = { template, launcher, main };
