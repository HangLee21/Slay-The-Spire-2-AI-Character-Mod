'use strict';

// node test_gallery.cjs。仅校验生成页的数据与交互，不启动浏览器，不写出文件。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(process.argv[2] === '-' ? 0 : process.argv[2] || path.resolve(__dirname, '../../留白-卡面集.html'), 'utf8');
const source = JSON.parse(html.match(/<script id="source"[^>]*>(.*?)<\/script>/s)[1]);
const script = new vm.Script(html.match(/<script>(.*?)<\/script>/s)[1], {filename:'gallery.js'});
const ids = (cards, key) => cards.filter(c => Object.hasOwn(c, key)).map(c => c.id);
const badgeIds = 'U28 U29 U30 U31 U32 U33 U34 U35 R18 R19 R20 R21 R22 R23 R24 R25 R26 A02 M04'.split(' ');
const pool = require('../data/cards.json');
assert.match(html, /卡面集 v0\.3\.3/);
assert.match(html, /<header>.*href="留白-状态与诅咒\.html">状态与诅咒<\/a>.*<\/header>/s);
assert.doesNotMatch(html, /打击·探爪|防御·拢翼|art\/review\//);
assert.equal(source.cards.length,93);
assert.deepEqual(source.cards.map(c=>c.id),pool.map(c=>c.id));
for (const [i,c] of source.cards.entries()) {
    for (const field of ['name','rarity','pool','type','cost','costPlus','text','plus','roles','partner','line','pass']) {
        assert.deepEqual(c[field],pool[i][field],c.id+' '+field);
    }
    assert.ok(c.plan?.focus && c.plan.region && c.plan.environment && c.plan.silhouette,c.id+' 缺少分镜');
    assert.ok(c.peers.length>=2 && c.peers.length<=3,c.id+' 易混牌');
    for(const [slot,folder] of [['art','cards'],['badge','powers'],['portrait','ancient']]) {
        if(!c[slot]) continue;
        const png = fs.readFileSync(path.resolve(__dirname,'../../art',folder,c.id+'.png'));
        assert.equal(c[slot].key,createHash('sha256').update(png).digest('hex').slice(0,12),c.id+' '+slot+' 指纹');
    }
}
assert.deepEqual(source.cards.filter(c=>['B01','B02'].includes(c.id)).map(c=>c.name),['打击','防御']);
assert.deepEqual(ids(source.cards,'portrait'), ['A01','A02']);
assert.deepEqual(ids(source.cards,'badge'), badgeIds);
const loaded = kind => source.cards.filter(c => c[kind]).length;
assert.deepEqual(['art','portrait','badge'].map(loaded),[93,2,19]);
const images = source.cards.flatMap(c=>[c.art,c.portrait,c.badge].filter(Boolean));
assert.equal(new Set(images.map(i=>i.key)).size,114);
console.log('横图 ' + loaded('art') + '/93，竖画 ' + loaded('portrait') + '/2，徽记 ' + loaded('badge') + '/19');

function boot(data, restrictFileHistory=false, hash="#A01") {
    const elements = {}, events = {}, location = {hash, href:'file:///gallery.html'+hash};
    let csv;
    const query = id => elements[id] ??= {
        value:'',innerHTML:'',classList:{toggle(){}},style:{setProperty(){}},
        addEventListener(name,fn){this['on'+name]=fn},querySelector(){return null},contains(){return false},
        showModal(){this.open=true},close(){this.open=false}
    };
    query('#source').textContent = JSON.stringify(data);
    const document = {
        querySelector:query, querySelectorAll:()=>[], addEventListener:(key,fn)=>{events[key]=fn},
        createElement:()=>({click(){},remove(){}}), body:{appendChild(){}}
    };
    const window = {scrollTo(){},addEventListener:(key,fn)=>{events[key]=fn}};
    const history = {replaceState(_, __, url){if(restrictFileHistory)throw new Error('Denied change to local URL');location.hash=url.startsWith('#')?url:''}};
    const URL = {createObjectURL(blob){csv=blob;return 'blob:test'},revokeObjectURL(){}};
    script.runInNewContext({window,document,location,history,Blob,URL,URLSearchParams,setTimeout(){},clearTimeout(){}});
    const click = dataset => events.click({target:{closest:()=>({dataset})}});
    const lose = (owner, extra) => events.error({target:{dataset:{owner,extra}}});
    const key = key => events.keydown({key,preventDefault(){}});
    const batch = value => events.change({target:{id:'batch',value,dataset:{}}});
    return {query,click,lose,key,batch,location,csv:()=>csv,viewer:query('#viewer')};
}

function checkPool() {
    const {query,click,viewer,batch}=boot(source,false,'');
    const listed=()=>Array.from(query('#grid').innerHTML.matchAll(/data-open="(\w+)"/g),m=>m[1]);
    const filter=(name,value)=>{
        const control=query('#'+name);
        control.value=value;
        if(name==='query')control.oninput();
        else control.onchange();
    };
    assert.match(query('#counts').innerHTML,/href="#R26">改版 · 白龙形态/);
    for(const id of ['C08','U19','U31','M02','R10']){
        const art = source.cards.find(c=>c.id===id).art;
        assert.ok(query('#grid').innerHTML.includes('art/cards/'+id+'.png?v='+art.key));
    }
    click({type:'能力'});
    assert.deepEqual(listed(),badgeIds);
    click({type:''});
    filter('rarity','稀有');
    assert.equal(listed().length,28); // 26 张常规和 2 张联机
    filter('pool','常规');
    assert.deepEqual(listed(),Array.from({length:26},(_,i)=>'R'+String(i+1).padStart(2,'0')));
    filter('rarity','');
    assert.equal(listed().length,81);
    click({type:'能力'});
    assert.equal(listed().length,17);
    filter('cost','3');filter('region','暗港');filter('role','成长');
    for(const term of ['白龙形态','r26','变身后第N次解结','3×N','金色纸船']){
        filter('query',term);
        assert.deepEqual(listed(),['R26'],term);
    }
    assert.match(query('#grid').innerHTML,/白龙形态.*第<b>N<\/b>次解结.*续写.*<b>3×N<\/b>点伤害.*转意.*<b>2×N<\/b>点格挡/s);
    query('#upgrade').onchange({target:{checked:true}});
    assert.match(query('#grid').innerHTML,/白龙形态\+.*第<b>N<\/b>次解结.*续写.*<b>4×N<\/b>点伤害.*转意.*<b>3×N<\/b>点格挡/s);
    click({open:'R26'});click({visual:'badge'});
    assert.match(viewer.innerHTML,/class="art badge".*art\/powers\/R26\.png/s);
    assert.match(viewer.innerHTML,/留白-战斗演练.html#deck=R26%2B%2CB03.*&amp;fixed=1/);
    click({act:'close'});click({view:'small'});
    const wall=query('#small');
    assert.match(wall.innerHTML,/全部 93 张.*图鉴筛选的 1 张/);
    assert.doesNotMatch(wall.innerHTML,/白龙形态|art\/powers\//);
    batch('filtered');click({act:'quiz'});
    assert.match(wall.innerHTML,/本轮 1 张.*data-art="R26"/s);
    click({act:'skip'});click({act:'nextQuestion'});
    assert.match(wall.innerHTML,/答对 0 \/ 1 张/);
    click({act:'backWall'});batch('full');click({act:'quiz'});
    const seen=[];
    for(let i=0;i<93;i++){
        const id=wall.innerHTML.match(/data-art="(\w+)"/)[1];
        const options=[...wall.innerHTML.matchAll(/data-answer="(\d+)".*?<\/span>([^<]+)<\/button>/g)];
        assert.equal(new Set(options.map(m=>m[2])).size,4);
        const answer=options.find(m=>m[2]===pool.find(c=>c.id===id).name);
        assert.ok(answer,id);
        seen.push(id);click({answer:answer[1]});click({act:'nextQuestion'});
    }
    assert.deepEqual(seen.sort(),pool.map(c=>c.id).sort());
    assert.match(wall.innerHTML,/答对 93 \/ 93 张/);
}

async function verify() {
    checkPool();
    const dragon=boot(source,false,'#R26');
    assert.match(dragon.viewer.innerHTML,/白龙形态.*data-related="U21"/s);
    dragon.click({act:'suggest'});
    assert.equal(dragon.location.hash,'#R26-R17');
    const pair = boot(source,false,'#b04-u07');
    const focus = pair.query('#compare');
    assert.equal(focus.hidden,false);
    assert.match(focus.innerHTML,/data-pairview="B04".*data-pairview="U07"/s);
    assert.equal(pair.location.hash,'#B04-U07');
    assert.doesNotMatch(focus.innerHTML,/data-showpair="B04\|U07"/);
    pair.click({act:'swap'});
    assert.equal(pair.location.hash,'#U07-B04');
    pair.click({pairview:'U07'}); pair.click({act:'close'});
    assert.equal(pair.location.hash,'#U07-B04');
    pair.click({view:'small'});
    assert.equal(pair.location.hash,'');
    for(const value of ['#A01-A01','#A01-Z77','#B01-U111']){
        assert.notEqual(boot(source,false,value).query('#compare').hidden,false);
    }
    const fixed = boot(source,true,'#C08-R25');
    fixed.click({act:'swap'});
    assert.match(fixed.query('#compare').innerHTML,/data-pairview="R25".*data-pairview="C08"/s);
    const local = boot(source,true);
    local.click({visual:'portrait'}); local.click({act:'zoom'}); local.key('ArrowRight');
    assert.match(local.viewer.innerHTML,/art\/ancient\/A02\.png/);
    local.click({act:'close'}); assert.equal(local.viewer.open,false);
    const actual = boot(source);
    const grid = actual.query('#grid').innerHTML;
    assert.equal((grid.match(/data-open="/g)||[]).length, loaded('art'));
    assert.doesNotMatch(grid, /art\/(ancient|powers)\//);
    for (const card of source.cards.filter(c=>c.art)) {
        actual.click({open:card.id});
        const page = actual.viewer.innerHTML;
        assert.ok(page.includes('art/cards/'+card.id+'.png?v='+card.art.key));
        for (const [kind, folder] of [['portrait','ancient'],['badge','powers']]) {
            assert.equal(page.includes('data-visual="'+kind+'"'), !!card[kind], card.id+' '+kind);
            if (card[kind]) {
                actual.click({visual:kind});
                const image = actual.viewer.innerHTML.split('class="viewer-main"')[1];
                assert.ok(image.includes('art/'+folder+'/'+card.id+'.png?v='+card[kind].key));
                assert.ok(image.includes(card[kind].w+' × '+card[kind].h));
            }
        }
        actual.click({act:'close'});
    }

    // 使用真实文件指纹，模拟已载入页面后单独丢失 A02 的竖画或徽记。
    const {viewer,click,key,query,location,lose,csv} = boot(source);
    click({visual:'portrait'}); click({act:'zoom'}); key('ArrowRight');
    assert.equal(location.hash, '#A02');
    assert.equal(viewer.className,'solo');
    assert.match(viewer.innerHTML, /data-visual="portrait" aria-pressed="true"/);
    assert.match(viewer.innerHTML, /class="art portrait".*art\/ancient\/A02\.png/);
    click({visual:'badge'});
    assert.match(viewer.innerHTML, /class="art badge".*art\/powers\/A02\.png/);
    lose('A02','badge');
    assert.match(viewer.innerHTML, /data-visual="art" aria-pressed="true"/);
    assert.doesNotMatch(viewer.innerHTML, /art\/powers\/A02/);
    assert.match(viewer.innerHTML, /art\/ancient\/A02/);
    lose('A02','portrait');
    assert.doesNotMatch(viewer.innerHTML, /data-visual=/);
    assert.match(viewer.innerHTML, /art\/cards\/A02/);
    click({act:'close'});
    query('#upgrade').onchange({target:{checked:true}});
    click({open:'U28'}); click({visual:'badge'}); key('ArrowRight');
    assert.match(viewer.innerHTML, /class="art badge".*art\/powers\/U29\.png/);
    assert.match(viewer.innerHTML, /留白-战斗演练.html#deck=U29%2B%2CB03.*&amp;fixed=1/);
    click({act:'close'});

    click({view:'small'}); click({act:'quiz'});
    const test = query('#small');
    const first = test.innerHTML;
    lose('U30','badge');
    assert.equal(test.innerHTML,first);
    const correctId = first.match(/data-art="(\w+)"/)[1];
    const name = source.cards.find(c=>c.id===correctId).name;
    const options = [...first.matchAll(/data-answer="(\d+)".*?<\/span>([^<]+)<\/button>/g)];
    const wrong = options.find(m=>m[2]!==name);
    click({answer:wrong[1]}); click({wrong:'0'});
    assert.match(query('#compare').innerHTML,/data-act="backQuiz"/);
    assert.doesNotMatch(query('#compare').innerHTML,/art\/(ancient|powers)\//);
    click({act:'backQuiz'}); click({act:'nextQuestion'});
    for (let i=1;i<10;i++) {
        assert.match(test.innerHTML,/data-answer="0"/);
        assert.doesNotMatch(test.innerHTML,/art\/(ancient|powers)\//);
        click({answer:'0'}); click({act:'nextQuestion'});
    }
    assert.match(test.innerHTML,/data-act="saveAnswers"/);
    click({act:'saveAnswers'});
    const rows=(await csv().text()).trim().split('\r\n');
    assert.equal(rows.length,11);
    for (const [i,row] of rows.entries()) if(i) {
        const values=row.split('","');
        const c=source.cards.find(c=>c.id===values[1]);
        assert.ok(row.endsWith('"'+c.art.key+'"'), '第 '+i+' 题须记录横图指纹');
    }
    console.log('常规 81 张、其中稀有 26 张，白龙形态筛选、双卡直达、翻牌、补充图失效、升级试打、全池 93 题、错题对比和 CSV 指纹通过。');
}
verify().catch(e=>{console.error(e);process.exitCode=1});
