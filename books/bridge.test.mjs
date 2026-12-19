import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {libraries,selectedLibrary,branchMatch,borrowable,weekLink,directLoanLink} from './bridge.mjs';
import {PILOT_LIBRARIES,bookHref} from '../week/library-bridge.mjs';

test('every pilot library has the same identifier and reciprocal routes',()=>{
 for(const {slug,id,name} of PILOT_LIBRARIES){
  assert.deepEqual([selectedLibrary(slug).place,selectedLibrary(slug).name],[id,name]);
  assert.equal(bookHref(id),'../books/?library='+slug+'&from=week');
  assert.equal(weekLink(slug),'../week/#week?library='+slug);
 }
 assert.equal(selectedLibrary('__proto__'),null);
 assert.equal(weekLink('https://untrusted.test/'),'../week/');
 assert.equal(weekLink('kys',true),'../week/?bookReturn=1');
});

test('recommendations only show matching available copies, never unknown or another branch',()=>{
 const title='채식주의자',isbn='9788936434595';
 const data=[
  {name:'구립 까망돌도서관',title,isbn,direct:'unknown'},
  {name:'동작구립 김영삼도서관',title,isbn,direct:'yes'},
  {name:'까망돌도서관',title,isbn:'123',direct:'yes'}
 ];
 const branch=libraries.kkamangdol;
 assert.equal(borrowable(data,branch,{title,isbn}),undefined);
 assert.equal(borrowable(data,branch,{title,isbn:'123'}),data[2]);
 assert.equal(borrowable(data,libraries.kys,{title}),data[1]);
 assert.equal(branchMatch('동작구립 영어마루도서관',libraries['english-maru']),false);
 assert.equal(branchMatch('동작영어마루도서관',libraries['english-maru']),true);
});

test('generated Pages documents retain static routes and parse their scripts',()=>{
 const finder=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 const shelf=readFileSync(new URL('./library/index.html',import.meta.url),'utf8');
 assert.match(finder,/href="\.\.\/week\//);
 assert.match(finder,/href="\.\/library\//);
 assert.match(finder,/https:\/\/nearby-books\.jeongbeomlee\.chatgpt\.site/);
 assert.match(shelf,/'\.\.\/#'/);
 assert.match(shelf,/id="export-records"/);
 assert.match(shelf,/id="import-records"/);
 new vm.Script(finder.match(/<script type="module">([\s\S]*?)<\/script>/)[1].replace(/^import .*;$/gm,''));
 new vm.Script(shelf.match(/<script type="module">([\s\S]*?)<\/script>/)[1].replace(/^import .*;$/gm,''));
});

test('public API restricts branch codes and cross-origin reads to the new Pages origin',async()=>{
 const {default:app}=await import('./src/index.js');
 const native=globalThis.fetch, calls=[];
 try{
  globalThis.fetch=async u=>{calls.push(new URL(u));return new Response('<div class="search-info">총 0건</div>',{headers:{'content-type':'text/html'}})};
  for(const [slug,code] of [['kys','lib_MK'],['kkamangdol','lib_ML'],['english-maru','lib_MC']]){
   const res=await app.fetch(new Request('https://fake.test/api/dongjak?q=sample&branch='+slug,{headers:{Origin:'https://jaybleee.github.io'}}),{});
   assert.equal(res.status,200);
   assert.equal(res.headers.get('Access-Control-Allow-Origin'),'https://jaybleee.github.io');
   assert.deepEqual(calls.at(-1).searchParams.getAll('libraryCodes'),[code]);
  }
  const invalid=await app.fetch(new Request('https://fake.test/api/dongjak?q=sample&branch=constructor',{headers:{Origin:'https://other.test'}}),{});
  assert.equal(invalid.status,400);
  assert.equal(invalid.headers.get('Access-Control-Allow-Origin'),null);
  assert.equal(calls.length,3);
  const legacy=await app.fetch(new Request('https://fake.test/api/dongjak?q=sample'),{});
  assert.equal(legacy.status,200);
  assert(calls.at(-1).searchParams.getAll('libraryCodes').includes('ALL'));
 }finally{globalThis.fetch=native}
});

test('an available copy without a detail ID links to the exact branch and title search',()=>{
 const hit={name:'김영삼도서관',title:'알사탕',isbn:'9788993242300',direct:'yes',detail:null};
 const a=directLoanLink(hit,['ALL','lib_MK'],'kys');
 const u=new URL(a.href);
 assert.equal(a.kind,'search');
 assert.equal(u.hostname,'lib.dongjak.go.kr');
 assert.equal(u.searchParams.get('search_text'),'알사탕');
 assert.deepEqual(u.searchParams.getAll('libraryCodes'),['lib_MK']);
 const d=directLoanLink({...hit,detail:{manageCode:'MK',regNo:'JK123456'}},[],'kys');
 assert.equal(d.kind,'detail');
 assert.equal(new URL(d.href).pathname,'/dj/intro/search/detail.do');
});

test('the live recommendation pools can grow without duplicates and have reasons',async()=>{
 const {englishBranchPicks}=await import('./src/branch-pool.mjs');
 const {recommendationPools}=await import('./src/recommendations.js');
 const key=x=>x.title.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 assert.equal(new Set(englishBranchPicks.map(key)).size,50);
 assert(englishBranchPicks.every(b=>b.reason.length>=15));
 assert(new Set(recommendationPools.flat().map(key)).size>=175);
 assert.match(readFileSync(new URL('./index.html',import.meta.url),'utf8'),/대출 가능한 책 더 찾기/);
});

test('set-ISBN catalog detail preserves the official query and exposes the individual ISBN',async()=>{
 const {getCatalog}=await import('./src/catalog.js');
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async()=>new Response(`<div class="search-info">총 1건</div><div class="row">
  <a class="name goDetail" isbn="9788993242300세트 9791158360375" manageCode="MK" regNo="JK0000002205">알사탕</a>
  <p><font>소장도서관</font> : 김영삼도서관</p><table class="statusBox"><tbody><tr><td>대출가능</td><td>—</td><td>예약불가</td><td>—</td></tr></tbody></table></div>`,{headers:{'content-type':'text/html'}});
  const x=await getCatalog('알사탕',1,['lib_MK'],()=>true);
  assert.equal(x.books[0].isbn,'9791158360375');
  assert.equal(x.books[0].detail.regNo,'JK0000002205');
  assert.equal(x.books[0].detail.isbn,'9788993242300세트 9791158360375');
 }finally{globalThis.fetch=original}
});

test('read and owned books are excluded from old and fresh recommendations without changing shelf',async()=>{
 const {EXCLUSIONS_KEY,SHELF_KEY,knownIndex,mergeCandidates,normalizeDiscoveries}=await import('./preferences.mjs');
 const values={ [SHELF_KEY]:{books:[{title:'Goodnight Moon',stage:'done'},{title:'다음에 읽을 책',stage:'want'},{title:'수박 수영장',owned:true}]},
  [EXCLUSIONS_KEY]:[{title:'Dear Zoo',reason:'read',isbn:'9781416947370'}] };
 const store={getItem:key=>JSON.stringify(values[key])};
 const fresh=normalizeDiscoveries({version:1,byLibrary:{'english-maru':[{title:'Goodnight moon'},{title:'Dear Zoo'},{title:'A New Book',reason:'공식 신착 목록에 올라온 책입니다.'}]}},'english-maru');
 const pool=mergeCandidates(fresh,[{title:'수박 수영장'},{title:'다음에 읽을 책'},{title:'Another Zoo',isbn:'9781416947370'}],knownIndex(store));
 assert.deepEqual(pool.map(b=>b.title),['A New Book','다음에 읽을 책']);
 assert.equal(values[SHELF_KEY].books.length,3);
});

test('not interested persists separately from already read and excludes only the selected title',async()=>{
 const {EXCLUSIONS_KEY,exclusions,isKnown,knownIndex}=await import('./preferences.mjs');
 const storage={getItem:key=>key===EXCLUSIONS_KEY?JSON.stringify([{title:'Peepo!',reason:'uninterested'},{title:'Dear Zoo',reason:'read'}]):null};
 assert.deepEqual(exclusions(storage).map(x=>x.reason),['uninterested','read']);
 assert.equal(isKnown({title:'Peepo!'},knownIndex(storage)),true);
 assert.equal(isKnown({title:'Goodnight Moon'},knownIndex(storage)),false);
 assert.match(readFileSync(new URL('./index.html',import.meta.url),'utf8'),/관심 없어요/);
});

test('one tap marks a book in the shelf without replacing notes or inventing a completion date',async()=>{
 const {SHELF_KEY,libraryMark,knownIndex,isKnown}=await import('./preferences.mjs');
 const records={ [SHELF_KEY]:JSON.stringify({books:[{id:'old-id',title:'아무튼, 메모',author:'정혜윤',stage:'reading',note:'기존 메모',owned:true,finish:''}],goals:{2026:12}}) };
 const store={getItem:key=>records[key]||null,setItem:(key,value)=>{records[key]=value}};
 const marked=libraryMark(store,{title:'아무튼, 메모',author:'정혜윤'},'done');
 assert.deepEqual([marked.id,marked.stage,marked.note,marked.owned,marked.finish],['old-id','done','기존 메모',true,'']);
 const added=libraryMark(store,{title:'좋은 전략 나쁜 전략',author:'리처드 루멜트'},'want');
 assert.equal(added.stage,'want');
 assert.equal(libraryMark(store,{title:'아무튼, 메모'},'want').stage,'done');
 assert.equal(isKnown(added,knownIndex(store)),true);
 assert.equal(JSON.parse(records[SHELF_KEY]).goals[2026],12);
 assert.match(readFileSync(new URL('./library/index.html',import.meta.url),'utf8'),/get\('stage'\)/);
});

test('business and essay have separate pools of real titles with original recommendation notes',async()=>{
 const {businessPicks,essayPicks}=await import('./src/business-essay.mjs');
 for(const pool of [businessPicks,essayPicks]){
  assert.equal(pool.length,16);
  assert.equal(new Set(pool.map(x=>x.title)).size,16);
  assert(pool.every(b=>b.reason.length>15&&b.src.startsWith('https://store.kyobobook.co.kr')));
 }
 const finder=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 assert.match(finder,/'경제 · 경영','에세이'/);
 assert.match(finder,/관심책에 담기/);
 assert.doesNotMatch(finder,/id="known-form"/);
});

test('Week, Books and the private shelf use the same versioned shell without mixing service accents',()=>{
 const css=readFileSync(new URL('../ui/design.css',import.meta.url),'utf8');
 assert.match(css,/\.suite-week\{--suite-accent:var\(--suite-week\)/);
 assert.match(css,/\.suite-books\{--suite-accent:var\(--suite-books\)/);
 for(const [path,kind,href] of [['../week/index.html','week','../ui/design.css?v=1'],['./index.html','books','../ui/design.css?v=1'],['./library/index.html','books','../../ui/design.css?v=1']]){
  const page=readFileSync(new URL(path,import.meta.url),'utf8');
  assert(page.includes('class="suite-'+kind+'"'));
  assert(page.includes('href="'+href+'"'));
  assert.match(page,/<header class="suite-header">/);
  assert.match(page,/suite-brand/);
 }
});

test('hiding a recommendation fills the same slot without rotating other books',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 const render=html.slice(html.indexOf('function renderRecommendations(){'),html.indexOf("if($('rec-list'))renderRecommendations();"));
 const withdraw=html.slice(html.indexOf('function withdrawRecommendation(book){'),html.indexOf('function recommendationFeedback'));
 class Item {
  constructor(text,cls){this.textContent=text;this.className=cls;this.children=[];this.dataset={};this.attrs={}}
  append(...items){for(const item of items){item.parent=this;this.children.push(item)}}
  addEventListener(){}
  querySelectorAll(){return []}
  classList={toggle(){}};
  replaceWith(item){item.parent=this.parent;this.parent.children[this.parent.children.indexOf(this)]=item}
  remove(){this.parent.children.splice(this.parent.children.indexOf(this),1)}
  replaceChildren(...items){this.children=[];this.append(...items)}
  setAttribute(k,v){this.attrs[k]=v}
  getAttribute(k){return this.attrs[k]}
 }
 const root=new Item(),hidden=new Set();
 const lane=[...Array.from('ABCDEFGH',title=>({title}))], other=[{title:'Z'}];
 const tiles=()=>root.children.flatMap(s=>s.children.find(r=>r.className==='rec-cover-row').children);
 const visible=()=>tiles().map(t=>t.children[1].textContent);
 const sandbox={
  $:()=>root,el:(_tag,t,c)=>new Item(t,c),pastReco:[],recommendationCover:()=>new Item('','rec-cover'),recommendationCoverObserver:{observe(){},unobserve(){},disconnect(){}},recommendationCoverQueue:[],
  pickRecommendationBatch:pools=>pools.map(p=>p.slice(0,4)),recoPools:[lane,other],recLaneLabels:['첫 항목','다른 항목'],
  recKey:t=>t.toLowerCase(),recommendationHidden:b=>hidden.has(b.title),localStorage:{setItem:()=>{}},branchWork:null,
  tagRecommendationRow:(r,b)=>{r.dataset.recKey=b.title.toLowerCase()},document:{querySelectorAll:tiles}
 };
 vm.createContext(sandbox);vm.runInContext(render+withdraw+';renderRecommendations()',sandbox);
 assert.deepEqual(visible(),['A','B','C','D','Z']);
 assert.deepEqual(root.children.map(s=>s.children.filter(r=>r.className==='rec-cover-row').length),[1,1]);
 assert.equal(tiles()[0].children[0].className,'rec-cover');
 // Skip a saved/hidden candidate that was never shown.
 hidden.add('E');hidden.add('B');sandbox.withdrawRecommendation({title:'B'});
 assert.deepEqual(visible(),['A','F','C','D','Z']);
 hidden.add('F');sandbox.withdrawRecommendation({title:'F'});
 assert.deepEqual(visible(),['A','G','C','D','Z']);
 hidden.add('G');sandbox.withdrawRecommendation({title:'G'});
 assert.deepEqual(visible(),['A','H','C','D','Z']);
 hidden.add('H');sandbox.withdrawRecommendation({title:'H'});
 assert.deepEqual(visible(),['A','C','D','Z']);
});

test('marking a saved book as owned keeps its reading stage, notes, and completion date',async()=>{
 const {SHELF_KEY,libraryMark}=await import('./preferences.mjs');
 const old={id:'saved-1',title:'함께 읽는 책',author:'작가',owned:false,stage:'done',finish:'2026-12-19',note:'그림 감상'};
 let storage=JSON.stringify({books:[old],goals:{2026:20}});
 const medium={getItem:k=>k===SHELF_KEY?storage:null,setItem:(_k,v)=>{storage=v}};
 const after=libraryMark(medium,old,'owned');
 assert.deepEqual([after.id,after.owned,after.stage,after.finish,after.note],['saved-1',true,'done','2026-12-19','그림 감상']);
 assert.equal(JSON.parse(storage).books.length,1);
});

test('finder and family bookshelf link both ways through one compact top-level menu',()=>{
 const get=path=>readFileSync(new URL(path,import.meta.url),'utf8');
 const routes=[['./index.html','./','./library/','동네책찾기'],['./library/index.html','../','./','가족 책장']];
 for(const [file,finder,shelf,active] of routes){
  const html=get(file);
  const menu=html.match(/<nav class="book-bottom-nav"[^>]*>(.*?)<\/nav>/)?.[1];
  assert.ok(menu);
  const tabs=[...menu.matchAll(/<a href="([^"]+)"( aria-current="page")?>.*?<span>([^<]+)<\/span><\/a>/g)];
  assert.deepEqual(tabs.map(tab=>tab[1]),[finder,shelf]);
  assert.deepEqual(tabs.filter(tab=>tab[2]).map(tab=>tab[3]),[active]);
  assert.match(html,/<meta name="viewport"[^>]*viewport-fit=cover/);
  assert.match(html,/<header[^>]*>.*?suite-link--week.*?이번 주 아이랑/);
 }
 assert.equal((get('./library/index.html').match(/role="tab" aria-controls="panel"/g)||[]).length,4);
});
