'use strict';
const $ = id => document.getElementById(id);
const urls = [];
let useTable = false, pending = null, revision = 0, downloadUrl = '';
const folderName = input => input.files[0]?.webkitRelativePath.split('/')[0] || '';
const mapFiles = input => new Map([...input.files].map(f => [f.webkitRelativePath.split('/').slice(1).join('/'),f]));
function message(text, error = false) {
  $('status').textContent = text;
  $('status').classList.toggle('error', error);
}
async function json(input) {
  if (!input.files.length) return null;
  return JSON.parse((await input.files[0].text()).replace(/^\uFEFF/, ''));
}
function discard() {
  revision++;
  pending = null;
  $('make').disabled = true;
  $('download').hidden = true;
  $('download').removeAttribute('href');
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  downloadUrl = '';
  while (urls.length) URL.revokeObjectURL(urls.pop());
  $('tray').replaceChildren();
  $('empty').hidden = false;
  $('tray').hidden = true;
  $('heading').textContent = '卡面预览';
  $('count').textContent = '等待选图';
  $('about').textContent = '下载后双击 HTML 即可审阅。给同伴分享时，发这一个文件就够了。';
  $('progress').hidden = true;
  message('');
}
async function update() {
  discard();
  const snapshot = revision;
  try {
    const current = mapFiles($('dir')), old = !useTable ? mapFiles($('older')) : new Map();
    $('clearFolder').hidden = !current.size;
    $('clearOld').hidden = !old.size;
    $('clearVotes').hidden = !$('votes').files.length;
    const folder = folderName($('dir'));
    for (const [id, fallback] of [['dir','选择图片文件夹'],['older','选择上版文件夹（可选）'],
                                  ['votes','选择上轮导出的 JSON（可选）'],['manifest','选择卡表 JSON']]) {
      const input = $(id);
      input.parentElement.querySelector('span').textContent = folderName(input) || input.files[0]?.name || fallback;
    }
    if (!current.size) return;
    if (old.size && [...current.keys()].some(p => p.startsWith('上版/'))) throw Error('请选择单独的现稿和上版目录。');
    const input = useTable ? await json($('manifest')) : {
      title: $('title').value.trim() || folder, id: $('projectId').value, round: $('round').value,
      cards: ReviewKit.scan([...current.keys()], [...old.keys()])
    };
    if (revision !== snapshot) return;
    if (!input) { message('还需要选择项目卡表。'); return; }
    const project = ReviewKit.normalize(input);
    const resolve = path => old.size && path.startsWith('上版/') ? old.get(path.slice(3)) : current.get(path);
    for (const c of project.cards) {
      if (!resolve(c.file)) throw Error('未找到图片 ' + c.file + '，请核对所选目录。');
      if (c.old && !resolve(c.old)) throw Error('未找到上版图片 ' + c.old);
    }
    const previous = await json($('votes'));
    if (revision !== snapshot) return;
    $('tray').style.setProperty('--ratio', project.ratio.join(' / '));
    for (const c of project.cards.slice(0, 6)) {
      const fig = document.createElement('figure'), img = new Image();
      img.alt = c.alt;
      img.src = URL.createObjectURL(resolve(c.file));
      urls.push(img.src);
      const cap = document.createElement('figcaption'), no = document.createElement('i');
      no.textContent = c.no;
      cap.append(no,c.name);
      fig.append(img, cap);
      $('tray').append(fig);
    }
    $('empty').hidden = true;
    $('tray').hidden = false;
    $('count').textContent = project.cards.length + ' 张';
    $('about').textContent = project.title + ' · ' + project.round + '\n' +
      '已配对 ' + project.cards.filter(c => c.old).length + ' 张上版图，内容完全一致的只显示一张。';
    $('make').disabled = false;
    pending = { input, resolve, previous };
  } catch (e) {
    if (revision === snapshot) message(e instanceof SyntaxError ? 'JSON 文件格式有误。请检查卡表和上轮记录。' : e.message, true);
  }
}
async function preview(bytes, info, hash, file) {
  const blob = new Blob([bytes], {type: info.mime});
  const bitmap = await createImageBitmap(blob).catch(() => { throw Error('图片解码失败 ' + file); });
  try {
    if (!$('compress').checked || info.mime === 'image/webp') return bytes;
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap,0,0);
    const smaller = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.94));
    canvas.width = 0;
    canvas.height = 0;
    if (!smaller || smaller.size >= bytes.length) return bytes;
    return new Uint8Array(await smaller.arrayBuffer());
  } finally { bitmap.close(); }
}
$('make').onclick = async () => {
  if (!pending) return;
  const {input, resolve, previous} = pending, snapshot = revision;
  $('make').disabled = true;
  $('progress').value = 0;
  $('progress').hidden = false;
  message('正在检查图片…');
  try {
    const read = async file => {
      if (snapshot !== revision) throw Error('选择已改变');
      return new Uint8Array(await resolve(file).arrayBuffer());
    };
    const result = await ReviewKit.build(input, pageTemplate, read, {
      previous, preview, asParts: true,
      progress(i, n, name) {
        if (snapshot !== revision) return;
        $('progress').max = n; $('progress').value = i;
        message('正在整理 ' + i + ' / ' + n + '　' + name);
      }
    });
    if (snapshot !== revision) return;
    const blob = new Blob(result.parts, {type: 'text/html;charset=utf-8'});
    const {title, round, cards} = result.project;
    downloadUrl = URL.createObjectURL(blob);
    $('download').href = downloadUrl;
    $('download').download = (title + '-' + round).replace(/[\\/:*?"<>|\x00-\x1f]/g,'_') + '.html';
    $('download').hidden = false;
    $('about').textContent = title + ' · ' + round + '\n' + cards.filter(c=>!c.active).length +
      ' 张沿用，' + cards.filter(c=>c.changed).length + ' 张改稿，' +
      cards.filter(c=>c.active && !c.changed).length + ' 张新绘。';
    message('已生成 ' + (blob.size / 1048576).toFixed(1) + ' MB 的离线文件，' + (cards.every(c=>c.original&&(!c.old||c.oldOriginal))?'已内置原图，可直接打包。':'导出原图时需要选择对应的源文件。'));
    $('download').focus();
  } catch(e) {
    if (revision !== snapshot) return;
    $('make').disabled = false;
    message(e.message,true);
  } finally {
    if (revision === snapshot) $('progress').hidden = true;
  }
};
function mode(table) {
  if (useTable === table) return;
  useTable = table;
  $('simple').hidden = $('extra').hidden = table;
  $('config').hidden = !table;
  $('dirTitle').textContent = table ? '卡表所在目录' : '本轮图片';
  $('tableMode').setAttribute('aria-pressed', table);
  $('folderMode').setAttribute('aria-pressed', !table);
  $('dir').value = '';
  update();
}
$('folderMode').onclick = () => mode(false);
$('tableMode').onclick = () => mode(true);
for (const id of ['dir','older','votes','manifest','compress']) $(id).onchange = update;
for (const id of ['title','projectId','round']) $(id).oninput = update;
for (const [button, id] of [['clearFolder','dir'],['clearOld','older'],['clearVotes','votes']]) {
  $(button).onclick = () => { $(id).value=''; update(); };
}
$('sample').onclick = () => {
  const data = { id:'demo', title:'山海手记', round:'初审', view:'card', cards:[
    { id:'mountain', name:'远山', file:'远山.png', type:'技能', cost:1, rarity:'普通', description:'获得6点格挡。' },
    { id:'cloud', name:'流云', file:'流云.png', type:'攻击', cost:0, rarity:'罕见', description:'造成4点伤害。', old:'旧稿/流云.png', feedback:'云层再薄一点' },
    { id:'water', name:'溪流', file:'溪流.png', type:'能力', cost:2, rarity:'稀有', description:'每回合开始时，抽1张牌。', retained:true }
  ] };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  a.download = '示例卡表.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
};
update();
