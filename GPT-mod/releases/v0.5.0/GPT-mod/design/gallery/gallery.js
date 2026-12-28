'use strict';
(() => {
const $ = q => document.querySelector(q);
const all = q => [...document.querySelectorAll(q)];
const esc = text => String(text ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const icon = key => '<svg aria-hidden="true" class="ico"><use href="#'+key+'-icon"/></svg>';
const option = (v,s,selected=false) => '<option value="'+esc(v)+'"'+(selected?' selected':'')+'>'+esc(s)+'</option>';
const uniq = arr => [...new Set(arr)];
const source = JSON.parse($('#source').textContent);
const cards = source.cards;
const card = Object.fromEntries(cards.map(c => [c.id,c]));
const covers = () => cards.filter(c => c.art);
const keyOf = c => c.id;
const my = id => esc(card[id].name);
const visuals = {
    art:      {path:'./art/cards/',   label:'卡面横图'},
    portrait: {path:'./art/ancient/', label:'先古竖画'},
    badge:    {path:'./art/powers/',  label:'能力徽记'}
};
const artSrc = (c,kind='art') => visuals[kind].path+c.id+'.png?v='+c[kind].key;
const cardIcons = {攻击:'attack',技能:'skill',能力:'power'};
const ctrls = ['pool','rarity','cost','role','region'];
const page = {
    view:'catalog',type:'',status:covers().length?'paint':'all',upgraded:false,bare:false,
    shown:[], pair:[], small:{order:covers().map(keyOf),open:new Set(),named:false,size:96,gray:false,quiz:null,range:'ten'},
    compare:{size:96,gray:false}, returning:false, modal:null,
};
const viewer = $('#viewer');
const course = ['catalog','small','compare'];
const cText = c => page.upgraded ? c.plus : c.text;
const fee = c => page.upgraded ? c.costPlus : c.cost;
const norm = s => String(s).normalize('NFKC').toLowerCase().replace(/[\s·，、。]/g,'');
function drawText(text){
    return esc(text).split(/(?<=。)/u).map(clause=>{
        const marked=clause.replace(/\d+(?:×N)?|[XN]|续写|转意|收笔|虚无|保留|消耗(?!堆)/g,s=>'<b>'+s+'</b>');
        return clause.length<=9?'<span class="phrase">'+marked+'</span>':marked
    }).join('');
}
const svgTip = '<span class="card-tip" aria-hidden="true"><svg viewBox="0 0 32 12" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M2 2q3.8 0 5.5 4.5L10 5q2 0 4 3M30 2q-3.8 0-5.5 4.5L22 5q-2 0-4 3"/><path d="M16 1 19 5 16 10 13 5Z" fill="#e9def7"/></svg></span>';
const sampleSets = [
  ['B01','C01'],['B02','R11'],['C08','R25'],['C15','U06'],['C18','R09'],
  ['U18','M03'],['C12','R24'],['U01','R14'],['C16','U04'],['B04','U07'],['U07','U23'],
  ['U09','U20'],['C13','R23'],['U28','R21'],['U03','R03'],['U30','A02'],
  ['C19','R26'],['R11','R26']
];
let messageTimer;
function notify(message) {
    clearTimeout(messageTimer);
    $('#notice').textContent=message;
    messageTimer=setTimeout(()=>$('#notice').textContent='',2400);
}
function shuffle(ids) {
    const xs=[...ids];
    for(let i=xs.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [xs[i],xs[j]]=[xs[j],xs[i]];
    }
    return xs;
}
function replaceCardAddress(url){
    // 某些本地文件浏览器不允许改地址。继续翻画，只保留进入时的链接。
    try { history.replaceState(history.state,'',url) } catch {}
}
function closeView(clearLink=true){
    if(clearLink&&page.modal?.linked)replaceCardAddress(location.href.split('#')[0]);
    if(viewer.open)viewer.close();
    page.modal=null;
}
function selectPage(which,keepScroll=false){
    closeView();
    if(which!=='compare'&&/^#[a-z]\d\d-[a-z]\d\d$/i.test(location.hash))
        replaceCardAddress(location.href.split('#')[0]);
    page.view=which;
    course.forEach(x=>$('#'+x).hidden=which!==x);
    all('[data-view]').forEach(b=>{
        if (b.dataset.view===which)b.setAttribute('aria-current','page');
        else b.removeAttribute('aria-current');
    });
    if(which!=='compare')page.returning=false;
    render();
    if(!keepScroll)window.scrollTo(0,0);
}
function render(){
    if(page.view==='catalog')renderCatalog();
    if(page.view==='small')renderSmall();
    if(page.view==='compare')renderCompare();
    renderTray();
    $('#footProgress').textContent='已绘 '+covers().length+' 种　·　待绘 '+(cards.length-covers().length)+' 种';
}
function imageOf(c,options={}){
    const {anon=false,pin=false,eager=false}=options;
    if(!c.art){
        const text=c.broken?'原图不可用':'待绘';
        const focus=c.plan?.focus?'<span class="sketch-note">看图 · '+esc(c.plan.focus)+'</span>':'';
        return '<span class="art missing"><strong>'+text+' <span class="id">'+c.id+'</span></strong>'+focus+'</span>'
    }
    const alt=anon?'待辨认的插图':c.name;
    return '<span class="art'+(pin?' pin':'')+'"><img alt="'+esc(alt)+'" data-art="'+c.id+'" src="'+artSrc(c)+'" width="'+c.art.w+'" height="'+c.art.h+'" loading="'+(eager?'eager':'lazy')+'" decoding="async"></span>';
}
function noResults(title,tip,action=''){
    return '<div class="empty"><h3>'+esc(title)+'</h3><p>'+esc(tip)+'</p>'+action+'</div>';
}
function choiceButtons(prop,rows,active){
    return rows.map(([value,label,svg])=>'<button data-'+prop+'="'+esc(value)+'" aria-pressed="'+(active===value)+'">'+(svg?icon(svg):'')+esc(label)+'</button>').join('');
}
function menu(id,defaultLabel,rows){
    $('#'+id).innerHTML=option('',defaultLabel)+rows.map(row=>Array.isArray(row)?option(...row):option(row,row)).join('');
}
function setupCatalog(){
    $('#manual').hidden=!source.manual;
    $('#types').innerHTML=choiceButtons('type',[['','全类型'],['攻击','攻击','attack'],['技能','技能','skill'],['能力','能力','power']],page.type);
    $('#paintFilter').innerHTML=choiceButtons('status',[['paint','已绘'],['all','全部'],['empty','待绘']],page.status);
    menu('pool','全部来源',uniq(cards.map(c=>c.pool)));
    menu('rarity','全部稀有度',uniq(cards.map(c=>c.rarity)));
    menu('cost','全部费用',['0','1','2','3','X'].map(n=>[n,n+' 费']));
    menu('role','全部用途',uniq(cards.flatMap(c=>c.roles)));
    const regions=['密林','暗港','巢穴','荣耀','共享'].filter(k=>cards.some(c=>c.plan?.region===k));
    menu('region','分镜地点',regions);
    $('#region').hidden=!regions.length;
    $('#query').addEventListener('input',renderCatalog);
    ctrls.forEach(id=>$('#'+id).onchange=renderCatalog);
    $('#more').onclick=()=>{
        $('#extra').hidden=!$('#extra').hidden;
        $('#more').setAttribute('aria-expanded',!$('#extra').hidden);
    };
    $('#upgrade').onchange=e=>{page.upgraded=e.target.checked;renderCatalog()};
    $('#borderless').onchange=e=>{page.bare=e.target.checked;renderCatalog()};
}
function matches(){
    const q=norm($('#query').value),[p,r,cost,role,where]=ctrls.map(k=>$('#'+k).value);
    const painted=page.status==='paint',empty=page.status==='empty';
    return cards.filter(c=>{
        if((painted&&!c.art)||(empty&&c.art))return false;
        if(page.type&&page.type!==c.type)return false;
        if(where&&where!==c.plan?.region)return false;
        if(p&&p!==c.pool||r&&r!==c.rarity||cost&&cost!==String(fee(c))||role&&!c.roles.includes(role))return false;
        return !q||norm([c.name,c.id,c.text,c.plus,c.pool,c.rarity,c.type,c.plan?.focus,c.plan?.region,c.plan?.environment,...c.roles].join(' ')).includes(q);
    });
}
function displayName(c){
    return my(c.id)+(page.upgraded?'+':'');
}
function gem(c){return '<span class="deck-gem" aria-label="'+esc(fee(c))+' 费">'+esc(fee(c))+'</span>'}
function pairButton(c,style=''){
    const chosen=page.pair.includes(c.id),label=chosen?'移出对比':'加入对比';
    return '<button class="'+(style?'soft '+style:'add')+'" data-pin="'+c.id+'" aria-label="'+label+' '+my(c.id)+'" title="'+label+'" aria-pressed="'+chosen+'">'+icon(chosen?'check':'pair')+(style?label:'')+'</button>';
}
function tile(c,i){
    const picked=page.pair.includes(c.id),t=cText(c);
    let body=imageOf(c,{eager:i<8});
    if(!page.bare){
        const long=c.name.length>=5||(page.upgraded&&c.name.length>=4);
        body='<span class="deck-head">'+gem(c)+'<span class="deck-name'+(long?' long':'')+'">'+displayName(c)+'</span></span>'+body+
        '<span class="card-text"><span class="meta">'+icon(cardIcons[c.type])+esc(c.type)+'<span class="rarity">'+esc(c.rarity)+'</span></span>'+
        '<span class="effect'+(t.length>35?' long':'')+'">'+drawText(t)+'</span>'+svgTip+'</span>';
    }
    return '<article class="grid-entry'+(picked?' is-selected':'')+(c.art?'':' unpainted')+(page.upgraded?' is-up':'')+'"><button class="card-main" data-open="'+c.id+'" aria-label="查看 '+displayName(c)+(c.art?'':'，待绘')+'">'+body+'</button>'+(c.art&&covers().length>1?pairButton(c):'')+'</article>';
}
function resetFilters(){
    ctrls.forEach(k=>$('#'+k).value='');
    $('#query').value='';
    page.type='';
    page.status='all';
    renderCatalog();
}
function renderCatalog(){
    const results=matches(),num=results.length,nPaint=covers().length;
    page.shown=results.map(keyOf);
    all('[data-type]').forEach(b=>b.setAttribute('aria-pressed',page.type===b.dataset.type));
    all('[data-status]').forEach(b=>b.setAttribute('aria-pressed',page.status===b.dataset.status));
    const nFilters=ctrls.filter(k=>$('#'+k).value).length;
    $('#activeFilters').textContent=nFilters||'';
    const noun=page.status==='paint'?'已绘':page.status==='empty'?'待绘':'显示';
    const featured=card.R26?.art&&!page.bare&&num===cards.length;
    $('#counts').innerHTML='<span>'+noun+'</span><b>'+num+'</b><span>种</span><em>/</em><span>共 '+cards.length+' 种</span>'+
       (page.upgraded?'<span class="extra-count">· 升级版</span>':'')+
       (featured?'<a class="new-card" href="#R26">改版 · '+my('R26')+icon('right')+'</a>':'');
    $('#grid').className='grid '+(page.bare?'naked':'covered')+(num<=4?' sparse':'');
    if(!num){
        const message=page.status==='paint'&&!nPaint?'本地暂时没有可用画稿。':page.status==='empty'&&nPaint===cards.length?'所有卡图都已就位。':'换一组筛选条件，或展开全部卡牌。';
        $('#grid').innerHTML=noResults('没有符合条件的牌',message,'<button class="secondary" data-act="reset">查看全部卡牌</button>');
    }else $('#grid').innerHTML=results.map(tile).join('');
}
function renderTray(){
    const ok=page.view==='catalog'&&page.pair.length>0&&covers().length>1;
    const tray=$('#tray');
    tray.hidden=!ok;
    if(!ok){tray.innerHTML='';return}
    const first=page.pair.length===1;
    tray.innerHTML='<span class="summary">已选</span><span class="selected">'+page.pair.map(my).join(' ・ ')+'</span>'+
      '<button class="soft quiet" data-act="clearPins">清空</button><button class="soft primary" data-act="openPins">'+(first?'找一张对比':'并排看')+icon('right')+'</button>';
}
function togglePin(id){
    if(!card[id].art)return;
    if(page.pair.includes(id))page.pair=page.pair.filter(k=>k!==id);
    else page.pair=[...page.pair,id].slice(-2);
    if(page.view==='catalog'){
        all('[data-pin]').forEach(b=>{
            if(viewer.contains(b))return;
            const key=b.dataset.pin,article=b.closest('.grid-entry');
            article?.classList.toggle('is-selected',page.pair.includes(key));
            b.outerHTML=pairButton(card[key]);
        });
    }
    renderTray();
    if(viewer.open)renderViewer();
}
function peerIds(key,ids){
    const c=card[key];
    const suggested=[...(c.peers||[]),...sampleSets.filter(pair=>pair.includes(key)).flat(),...cards.filter(n=>n.peers?.includes(key)).map(keyOf)];
    return uniq(suggested).filter(k=>k!==key&&ids.includes(k));
}
function partner(id){
    const ids=covers().map(keyOf);
    return peerIds(id,ids)[0]||ids.find(k=>k!==id&&card[k].type===card[id].type)||ids.find(k=>k!==id);
}
function firstPair(){
    const ids=covers().map(keyOf);
    if(ids.length<2)return [];
    if(page.pair.length===1)return [page.pair[0],partner(page.pair[0])];
    if(page.pair.length===2)return page.pair;
    const a=ids.find(k=>peerIds(k,ids).length)||ids[0];
    return [a,partner(a)];
}
function openPair(a,b,origin=false){
    page.pair=[a,b].filter(k=>card[k]?.art);
    page.returning=origin;
    selectPage('compare');
}
function sizePicker(obj){
    return '<div class="sizes"><span class="subtle">小图宽度</span><div class="group">'+choiceButtons('width',[64,96,128,160].map(n=>[n,String(n)]),obj.size)+'</div><span class="subtle">像素</span></div>';
}
function switchControl(prop,text,active){
    return '<label class="switch"><input type="checkbox" data-control="'+prop+'"'+(active?' checked':'')+'><span></span>'+text+'</label>';
}
function stylePage(view){
    const s=page[view],el=$('#'+view);
    el.classList.toggle('gray',s.gray);
    el.style.setProperty('--sz',s.size+'px');
}
function heading(title,text,actions=''){
    return '<div class="table-title"><div><h2>'+esc(title)+'</h2><p>'+esc(text)+'</p></div><div class="rail">'+actions+'</div></div>';
}
function reportPlan(c){
    const p=c.plan;
    if(!p||!(p.focus||p.silhouette||p.avoid))return '';
    return '<div class="parts"><h3>画面细节</h3>'+
      (p.focus?'<p><b>焦点　</b>'+esc(p.focus)+'</p>':'')+
      (p.silhouette?'<p><b>轮廓　</b>'+esc(p.silhouette)+'</p>':'')+
      (p.environment?'<p><b>场景　</b>'+esc(p.environment)+'</p>':'')+
      (p.avoid?'<p><b>留意　</b>'+esc(p.avoid)+'</p>':'')+'</div>';
}

function enlarge(id,ids,solo=false,linked=false){
    page.modal={id,ids:ids?.includes(id)?ids.slice():[id],solo,linked,visual:'art'};
    renderViewer();
    if(!viewer.open)viewer.showModal();
    viewer.querySelector('[data-act="close"]')?.focus({preventScroll:true});
}
function followCardLink(){
    const id=location.hash.slice(1).toUpperCase();
    if(/^[A-Z]\d\d-[A-Z]\d\d$/.test(id)){
        const [left,right]=id.split('-');
        if(left!==right&&card[left]?.art&&card[right]?.art){
            closeView(false);
            openPair(left,right);
            return;
        }
    }
    if(!Object.hasOwn(card,id)){
        if(page.modal?.linked)closeView(false);
        return;
    }
    const ids=page.view==='compare'?page.pair:page.view==='small'?page.small.order:page.shown;
    enlarge(id,ids,false,true);
}
function trialLink(c){
    const deck=[c.id+(page.upgraded?'+':''),'B03','B04','C16','C07','B01','B02','C10','C01','U23','C08','B02'];
    const params=new URLSearchParams({deck:deck.join(','),fixed:'1'});
    return '<a class="try-card" href="留白-战斗演练.html#'+esc(params)+'" target="_blank" rel="noopener" '+
        'title="首手试打「'+displayName(c)+'」，在新标签页打开">带这张试打'+icon('out')+'</a>';
}
function turnPage(step){
    const m=page.modal;
    if(!m)return;
    const idx=m.ids.indexOf(m.id);
    m.id=m.ids[(idx+step+m.ids.length)%m.ids.length];
    renderViewer();
}
// 补充图只在详情内载入。对比、盲认、导出始终使用横图。
function detailImage(c,kind,thumb=false){
    const {w,h}=c[kind];
    const mark=kind==='art'?'data-art="'+c.id+'"':'data-extra="'+kind+'" data-owner="'+c.id+'"';
    const alt=thumb?'':my(c.id)+' · '+visuals[kind].label;
    return '<img '+mark+' src="'+artSrc(c,kind)+'" alt="'+alt+'" width="'+w+'" height="'+h+'" decoding="async">';
}
function visualPicker(c,active){
    const available=Object.keys(visuals).filter(k=>c[k]);
    if(!c.art||available.length<2)return '';
    const choices=available.map(k=>{
        const label=visuals[k].label;
        return '<button data-visual="'+k+'" aria-pressed="'+(k===active)+'" aria-label="'+label+'" title="'+label+'">'+
            detailImage(c,k,true)+'<span><span class="visual-prefix">'+label.slice(0,2)+'</span>'+label.slice(2)+'</span></button>';
    });
    return '<div class="group visual-picker" role="group" aria-label="切换画稿">'+choices.join('')+'</div>';
}
function renderViewer(){
    const m=page.modal;
    if(!m)return;
    const c=card[m.id],i=m.ids.indexOf(m.id)+1,many=m.ids.length>1;
    // 只有从牌号直达时才同步地址，翻牌不增加后退次数。
    if(m.linked&&location.hash.toUpperCase()!=='#'+m.id)replaceCardAddress('#'+m.id);
    if(!c.art)m.solo=false;
    if(!c.art||!c[m.visual])m.visual='art';
    const asset=c[m.visual],picker=visualPicker(c,m.visual);
    const actions=(many?'<small>'+i+' / '+m.ids.length+'</small>'+
      '<button class="icon" data-act="prev" aria-label="上一张">'+icon('left')+'</button>'+
      '<button class="icon" data-act="next" aria-label="下一张">'+icon('right')+'</button>':'')+
      '<button class="icon" data-act="close" aria-label="关闭详情">'+icon('x')+'</button>';
    const hasOther=c.art&&covers().length>1&&page.view!=='compare';
    const picture=m.visual==='art'?imageOf(c,{eager:true}):
        '<span class="art '+m.visual+'">'+detailImage(c,m.visual)+'</span>';
    const visual=asset?'<button class="big-art" data-act="zoom" aria-label="'+(m.solo?'返回卡牌详情':'放大'+visuals[m.visual].label)+'">'+picture+'<span class="zoom">'+icon('zoom')+'</span></button>':picture;
    const coop=card[c.partner];
    const dimensions=asset?asset.w+' × '+asset.h:'';
    const caption=m.solo&&asset?'<small>'+dimensions+'</small>':'';
    const group=hasOther?'<div class="rail">'+pairButton(c,'secondary')+
      '<button class="soft primary" data-act="suggest">'+(page.pair.length===2&&page.pair.includes(m.id)?'对比已选':'并排对比')+icon('right')+'</button></div>':'';
    viewer.className=m.solo?'solo':'';
    const oldFocus=viewer.contains(document.activeElement)?document.activeElement.dataset:{};
    viewer.innerHTML='<div class="viewer-shell'+(page.upgraded?' is-up':'')+'">'+
      '<div class="viewer-head"><h2>'+gem(c)+displayName(c)+caption+'</h2>'+picker+'<div class="rail">'+actions+'</div></div>'+
      '<div class="viewer-main"><div class="view-main">'+visual+'</div><div class="viewer-side">'+
      '<div class="label"><span class="tag">'+c.id+'</span><span>'+[...new Set([c.pool,c.rarity,c.type])].map(esc).join(' · ')+'</span>'+trialLink(c)+'</div>'+
      '<div class="textbox"><span>基础　'+esc(c.cost)+' 费</span><p>'+drawText(c.text)+'</p></div>'+
      '<div class="textbox promo"><span>升级　'+esc(c.costPlus)+' 费</span><p>'+drawText(c.plus)+'</p></div>'+
      '<div class="side-roles">'+icon('mark')+c.roles.map(esc).join('　')+'</div>'+
      '<div><span class="subtle">搭档</span><button class="small-link" data-related="'+coop.id+'">'+my(coop.id)+icon('right')+'</button><p class="hint">'+esc(c.line)+'</p></div>'+
      '<p class="hint"><b>何时跳过　</b>'+esc(c.pass)+'</p>'+group+
      (c.plan?.focus?'<details class="plan"><summary>画面细节 · '+esc(c.plan.region||c.plan.group)+'</summary>'+reportPlan(c)+'</details>':'')+
      (asset?'<small>'+dimensions+'　点图可切换大图</small>':'<small>此牌尚无可用插图。</small>')+
      '</div></div></div>';
    viewer.scrollTop=0;
    if(oldFocus.act)viewer.querySelector('[data-act="'+oldFocus.act+'"]')?.focus({preventScroll:true});
    if(oldFocus.visual)viewer.querySelector('[data-visual="'+m.visual+'"]')?.focus({preventScroll:true});
}
function wall(){
    const s=page.small,n=s.order.length;
    const available=matches().filter(c=>c.art).length;
    const batches=[['ten','随机 '+Math.min(10,n)+' 张'],['full','全部 '+n+' 张'],['filtered','图鉴筛选的 '+available+' 张']];
    if(s.range==='filtered'&&available<1)s.range='ten';
    const buttons='<button class="quiet" data-act="shuffle">'+icon('shuffle')+'打乱</button>'+
     '<select class="range" id="batch" aria-label="盲测范围">'+batches.map(([k,label])=>option(k,label,s.range===k)).join('')+'</select>'+
     '<button class="primary" data-act="quiz"'+(n<2?' disabled':'')+'>开始盲测'+icon('right')+'</button>';
    const controls='<div class="controls">'+sizePicker(s)+'<div class="rail">'+switchControl('gray','灰度',s.gray)+switchControl('named','显示牌名',s.named)+
        '<button data-act="hideAll" class="quiet soft"'+(!s.open.size&&!s.named?' disabled':'')+'>全部遮住</button></div></div>';
    const tiles=s.order.map((k,i)=>{
        const named=s.named||s.open.has(k),c=card[k];
        return '<button class="'+(named?'show':'')+'" data-tile="'+i+'" aria-label="'+(named?'查看 '+my(k):'揭晓第 '+(i+1)+' 张')+'">'+imageOf(c,{anon:!named,eager:i<16})+
          '<span class="caption">'+(named?my(k):'第 '+(i+1)+' 张')+'</span></button>';
    }).join('');
    return heading('小图辨认','先凭颜色和轮廓认牌。点一下揭晓牌名，再点查看原图。',buttons)+
      '<div class="slab">'+controls+'<div class="mini-grid">'+tiles+'</div>'+
      (n===1?'<p class="note">集齐两张画稿就能开始盲测。</p>':'')+'</div>';
}
function beginQuiz(repeat=null){
    const ids=covers().map(keyOf);
    if(ids.length<2)return;
    const s=page.small;
    const pool=repeat||((s.range==='filtered')?matches().filter(c=>c.art).map(keyOf):ids);
    if(!pool.length){notify('这个范围暂无可用插图，请先到图鉴调整筛选。');return}
    const questions=shuffle(pool).slice(0,!repeat&&s.range==='ten'?10:pool.length);
    const tests=questions.map(id=>{
        const friends=peerIds(id,ids);
        const same=ids.filter(k=>k!==id&&card[k].type===card[id].type);
        const options=uniq([id,...shuffle(friends),...shuffle(same),...shuffle(ids)]).slice(0,4);
        return {id,choices:shuffle(options),pick:null};
    });
    s.quiz={tests,at:0};
    renderSmall();
    window.scrollTo(0,0);
}
function answer(index){
    const q=page.small.quiz,t=q?.tests[q.at];
    if(!t||t.pick!==null)return;
    const chosen=index===-1?'':t.choices[index];
    if(chosen===undefined)return;
    t.pick=chosen;
    t.width=page.small.size;t.gray=page.small.gray;
    renderSmall();
}
function saveAnswers(){
    const q=page.small.quiz;
    if(!q||q.at<q.tests.length)return;
    const columns=[['题次','编号','牌名','选择编号','选择牌名','结果','宽度像素','颜色','图片指纹']];
    q.tests.forEach((t,i)=>columns.push([i+1,t.id,card[t.id].name,t.pick||'',card[t.pick]?.name||'',t.id===t.pick?'正确':t.pick?'错误':'跳过',t.width,t.gray?'灰度':'彩色',card[t.id].art.key]));
    const quote=v=>'"'+String(v).replace(/^[=+@-]/,m=>"'"+m).replace(/"/g,'""')+'"';
    const content=columns.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
    const url=URL.createObjectURL(new Blob(['\ufeff',content],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');
    a.href=url;a.download='留白-辨图记录.csv';document.body.appendChild(a);
    a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),9000);
}
function tally(q){
    return q.tests.reduce((sum,row)=>sum+Number(row.pick===row.id),0);
}
function quiz(){
    const q=page.small.quiz,s=page.small,t=q.tests[q.at],len=q.tests.length,score=tally(q);
    const actions='<button class="secondary" data-act="backWall">'+icon('left')+'返回小图</button>';
    if(!t){
        const skip=q.tests.filter(x=>x.pick==='').length;
        const title='答对 '+score+' / '+len+' 张';
        const subtitle='答错 '+(len-score-skip)+' 张，跳过 '+skip+' 张。结果只在本页保留。';
        const rows=q.tests.map((x,i)=>{
            const k=x.id,good=x.pick===k;
            return '<div class="record"><div class="rail">'+imageOf(card[k],{pin:true})+'<strong>'+my(k)+'</strong></div>'+
            '<span class="col"><span class="'+(good?'good':'subtle')+'">'+(good?'答对':x.pick?'认作「'+my(x.pick)+'」':'已跳过')+'</span><small>'+x.width+' 像素 · '+(x.gray?'灰度':'彩色')+'</small></span>'+
            (good||!x.pick?'<button class="soft" data-review="'+i+'">看原图</button>':'<button class="soft secondary" data-wrong="'+i+'">看区别</button>')+'</div>';
        }).join('');
        const retry=score<len?'<button data-act="retry">重测错题</button>':'';
        return heading(title,subtitle,actions+'<button data-act="saveAnswers">导出记录</button>'+retry+'<button class="primary" data-act="quiz">再来一轮</button>')+'<div class="slab">'+rows+'</div>';
    }
    const done=t.pick!==null,good=t.pick===t.id;
    const opts=t.choices.map((k,i)=>{
        const cl=done?(k===t.id?'correct':k===t.pick?'wrong':''):'';
        return '<button class="'+cl+'" data-answer="'+i+'"'+(done?' disabled':'')+'><span class="letter">'+(i+1)+'</span>'+my(k)+(cl==='correct'?icon('check'):cl==='wrong'?icon('x'):'')+'</button>';
    }).join('');
    const prompt=good?'答对了。':t.pick?'你选了「'+my(t.pick)+'」。':'已跳过。';
    const feedback=done?'<div class="feedback" role="status">'+prompt+' 画面是「'+my(t.id)+'」。</div>':'';
    const controls=done?'<div class="rail">'+(!good&&t.pick?'<button data-wrong="'+q.at+'" class="secondary">并排看区别</button>':'')+
      '<button class="primary next" data-act="nextQuestion">'+(q.at===len-1?'看结果':'下一张')+icon('right')+'</button></div>':
      '<button class="quiet" data-act="skip">暂时跳过</button>';
    return heading('认一认这张牌','本轮 '+len+' 张，已答对 '+score+' 张。按数字键也可以作答。',actions)+
     '<div class="slab"><div class="controls">'+sizePicker(s)+switchControl('gray','灰度',s.gray)+'</div>'+
     '<div class="quiz"><figure class="quizfigure">'+imageOf(card[t.id],{pin:true,anon:!done,eager:true})+
     '<figcaption class="subtle">'+(done?my(t.id):'第 '+(q.at+1)+' / '+len+' 张')+'</figcaption></figure>'+
     '<div><div class="numbers">第 '+(q.at+1)+' 题</div><h3>这幅画对应哪一张牌？</h3><div class="answers">'+opts+'</div>'+feedback+controls+'</div></div></div>';
}
function renderSmall(){
    stylePage('small');
    const s=page.small;
    $('#small').innerHTML=!s.order.length?noResults('还没有可用画稿','新增插图后就能在这里查看缩略效果。'):
                               s.quiz?quiz():wall();
}
function suggestedPairs(){
    const ids=covers().map(keyOf),result=[],seen=new Set();
    for (const k of ids){
        for (const candidate of peerIds(k,ids)){
            const key=[k,candidate].sort().join('|');
            if(!seen.has(key)){seen.add(key);result.push([k,candidate])}
        }
    }
    return result;
}
function renderCompare(){
    stylePage('compare');
    const available=covers(),n=available.length,s=page.compare;
    if(n<2){
        $('#compare').innerHTML=noResults('需要两张画稿','当前有 '+n+' 张可用插图。','<button class="secondary" data-view="catalog">回到图鉴</button>');
        return;
    }
    page.pair=firstPair();
    const [a,b]=page.pair;
    const direct='#'+a+'-'+b;
    if(!page.returning&&!page.modal?.linked&&location.hash!==direct)replaceCardAddress(direct);
    const actions=(page.returning?'<button class="secondary" data-act="backQuiz">'+icon('left')+'回到盲测</button>':'')+
        '<button data-act="randomPair">'+icon('shuffle')+'换一组</button><button class="primary" data-act="clearPair">重新挑选</button>';
    const control='<div class="controls">'+sizePicker(s)+switchControl('gray','灰度',s.gray)+'</div>';
    const select=(k,i)=>'<select data-side="'+i+'" aria-label="'+(i===0?'左侧卡图':'右侧卡图')+'">'+available.map(c=>option(c.id,c.id+'　'+c.name,c.id===k)).join('')+'</select>';
    const chooser='<div class="pair-pick">'+select(a,0)+'<button class="icon" data-act="swap" aria-label="交换左右">'+icon('swap')+'</button>'+select(b,1)+'</div>';
    const peers=suggestedPairs();
    const rank=([x,y])=>Number(x===a||y===a)+Number(x===b||y===b);
    const choices=peers.filter(p=>rank(p)<2).sort((p,q)=>rank(q)-rank(p)).slice(0,6);
    const presets=choices.length?'<div class="rail preset-pairs"><span class="subtle">相近主题</span>'+choices.map(([x,y])=>
      '<button class="soft" data-showpair="'+x+'|'+y+'">'+my(x)+' / '+my(y)+'</button>').join('')+'</div>':'';
    const columns=[a,b].map(k=>{
        const c=card[k];
        return '<div class="pair-column"><button class="big-art" data-pairview="'+k+'" aria-label="放大 '+my(k)+'">'+imageOf(c,{eager:true})+
        '<span class="zoom">'+icon('zoom')+'</span></button><div class="pin-panel">'+imageOf(c,{pin:true,eager:true})+
        '<small>'+my(k)+'　'+esc(c.type)+'</small></div>'+reportPlan(c)+'</div>';
    }).join('');
    $('#compare').innerHTML=heading('并排对比','点图放大，或切到灰度，只凭明暗和轮廓分辨。',actions)+
        '<div class="slab">'+control+chooser+'<div class="pair-row">'+columns+'</div>'+presets+'</div>';
}

function command(op){
    const s=page.small;
    switch(op){
        case 'reset':resetFilters();break;
        case 'prev':turnPage(-1);break;
        case 'next':turnPage(1);break;
        case 'zoom':page.modal.solo=!page.modal.solo;renderViewer();break;
        case 'close':closeView();break;
        case 'suggest':{
            const k=page.modal.id;
            if(page.pair.includes(k)&&page.pair.length===2)openPair(...page.pair);
            else openPair(k,page.pair.find(id=>id!==k)||partner(k));break
        }
        case 'clearPins':page.pair=[];render();break;
        case 'openPins':openPair(...firstPair());break;
        case 'clearPair':page.pair=[];page.bare=false;$('#borderless').checked=false;resetFilters();page.status='paint';selectPage('catalog');break;
        case 'swap':page.pair.reverse();renderCompare();break;
        case 'randomPair':{
            const ids=shuffle(covers().map(keyOf)),different=ids.find(k=>!page.pair.includes(k));
            if(different)page.pair=[different,partner(different)];
            else page.pair.reverse();
            renderCompare();break
        }
        case 'shuffle':s.order=shuffle(s.order);s.open.clear();renderSmall();break;
        case 'hideAll':s.named=false;s.open.clear();renderSmall();break;
        case 'quiz':beginQuiz();break;
        case 'retry':beginQuiz(s.quiz.tests.filter(x=>x.pick!==x.id).map(keyOf));break;
        case 'saveAnswers':saveAnswers();break;
        case 'backWall':s.quiz=null;renderSmall();break;
        case 'backQuiz':selectPage('small');break;
        case 'skip':answer(-1);break;
        case 'nextQuestion':{
            if(s.quiz&&s.quiz.tests[s.quiz.at]?.pick!==null){s.quiz.at++;renderSmall()}
            break
        }
    }
}
document.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b||b.disabled)return;
    const a=b.dataset,s=page.small;
    if(a.view)selectPage(a.view);
    if(a.act)command(a.act);
    if(a.type!==undefined){page.type=a.type;renderCatalog()}
    if(a.status){page.status=a.status;renderCatalog()}
    if(a.open)enlarge(a.open,page.shown);
    if(a.visual&&page.modal&&Object.hasOwn(visuals,a.visual)&&card[page.modal.id][a.visual]){
        page.modal.visual=a.visual;
        renderViewer();
    }
    if(a.pin)togglePin(a.pin);
    if(a.related){
        const m=page.modal;
        if(!m.ids.includes(a.related))m.ids=[m.id,a.related];
        m.id=a.related;renderViewer()
    }
    if(a.width){
        page[page.view].size=Number(a.width);
        if(page.view==='small')renderSmall();
        else renderCompare();
    }
    if(a.tile!==undefined){
        const k=s.order[Number(a.tile)];
        if(s.named||s.open.has(k))enlarge(k,s.order,true);
        else{s.open.add(k);renderSmall()}
    }
    if(a.answer!==undefined)answer(Number(a.answer));
    if(a.wrong!==undefined){
        const t=s.quiz.tests[Number(a.wrong)];
        page.compare.size=t.width;page.compare.gray=t.gray;
        openPair(t.id,t.pick,true)
    }
    if(a.review!==undefined)enlarge(s.quiz.tests[Number(a.review)].id,s.quiz.tests.map(t=>t.id),true);
    if(a.pairview)enlarge(a.pairview,page.pair,true);
    if(a.showpair){page.pair=a.showpair.split('|');renderCompare()}
});
document.addEventListener('change',e=>{
    const b=e.target,a=b.dataset;
    if(b.id==='batch')page.small.range=b.value;
    if(a.control){
        page[page.view][a.control]=b.checked;
        if(a.control==='named')page.small.open.clear();
        if(a.control==='gray')stylePage(page.view);
        else renderSmall();
    }
    if(a.side!==undefined){
        const i=Number(a.side);
        if(page.pair[1-i]===b.value)page.pair.reverse();
        else page.pair[i]=b.value;
        renderCompare();
    }
});
document.addEventListener('keydown',e=>{
    if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return;
    if(viewer.open){
        if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
            e.preventDefault();turnPage(e.key==='ArrowRight'?1:-1);
        }
        return;
    }
    if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;
    const q=page.small.quiz;
    if(page.view==='small'&&q&&q.tests[q.at]){
        if(/^[1-4]$/.test(e.key))answer(Number(e.key)-1);
        if(e.key==='Enter'&&q.tests[q.at].pick!==null&&e.target.tagName!=='BUTTON')command('nextQuestion');
    }
});
viewer.addEventListener('click',e=>{if(e.target===viewer)closeView()});
viewer.addEventListener('cancel',e=>{e.preventDefault();closeView()});
window.addEventListener('hashchange',followCardLink);
document.addEventListener('error',e=>{
    const {extra,owner}=e.target?.dataset||{};
    if(extra==='portrait'||extra==='badge'){
        // 竖画和徽记丢失时只移除这一项，不重置正在进行的辨认或选好的对比。
        if(!card[owner]?.[extra])return;
        card[owner][extra]=null;
        if(page.modal?.id===owner)renderViewer();
        return;
    }
    const k=e.target?.dataset?.art,c=card[k];
    if(!c?.art)return;
    delete c.art;
    c.broken=true;
    page.pair=page.pair.filter(id=>id!==k);
    page.small.order=page.small.order.filter(id=>id!==k);
    page.small.quiz=null;
    if(!covers().length&&page.status==='paint')page.status='all';
    if(page.modal)renderViewer();
    render();
    notify('找不到 '+k+' 的原图，已标记为待绘。')
},true);
setupCatalog();
render();
followCardLink();
})();
