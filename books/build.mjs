import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import app from './src/index.js';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const write=(f,data)=>writeFileSync(new URL(f,import.meta.url),data);
const assertReplace=(s,match,v)=>{if(!s.includes(match))throw Error('Template marker missing: '+match.slice(0,100));return s.replace(match,()=>v);};
const local='https://build.example';
const fork=async path=>(await app.fetch(new Request(local+path),{})).text();
function palette(html,depth='../'){
 return assertReplace(html,'</style>',read('./src/pages.css')+read('./src/book-nav.css')+'</style><link rel="stylesheet" href="'+depth+'ui/design.css?v=1">');
}
const bookMark='<span class="suite-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 5.5c-2.2-1.5-5.3-2-9-1v14c3.7-1 6.8-.5 9 1 2.2-1.5 5.3-2 9-1v-14c-3.7-1-6.8-.5-9 1Zm0 0v14"/></svg></span>';
function header(shelf){
 const heading=shelf?'<span class="suite-brand">'+bookMark+'가족 책장</span>':'<a href="./" class="home-link suite-brand" aria-label="동네책찾기 첫 화면">'+bookMark+'동네책찾기</a>';
 return '<header class="suite-header"><h1>'+heading+'</h1><nav class="navlinks suite-tools" aria-label="다른 서비스"><a class="plain-nav suite-link suite-link--week" href="'+(shelf?'../../week/':'../week/')+'">이번 주 아이랑</a></nav></header>';
}
function bottomTabs(shelf){
 const tabs=[
  ['동네책찾기',shelf?'../':'./',!shelf,'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4 4"/>'],
  ['가족 책장',shelf?'./':'./library/',shelf,'<path d="M3.5 20h17M5.5 4.5h4v15.5h-4zm4 2h4v13.5h-4zm4 2 4-1 3 12.5h-4z"/>']
 ];
 return '<nav class="book-bottom-nav" aria-label="주 메뉴">'+tabs.map(([label,href,current,icon])=>
  '<a href="'+href+'"'+(current?' aria-current="page"':'')+'><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+icon+'</svg><span>'+label+'</span></a>'
 ).join('')+'</nav>';
}
function withBottomTabs(html,shelf){
 const view=html.replace(/(<meta name="viewport" content="[^"]+)"/,'$1,viewport-fit=cover"');
 return assertReplace(view,'</main>','</main>'+bottomTabs(shelf));
}

let finder=palette(await fork('/'));
finder=assertReplace(finder,'</style>',read('./src/cover-rows.css')+'</style>');
finder=assertReplace(finder,'<html lang="ko">','<html lang="ko" class="suite-books"><meta name="referrer" content="no-referrer">');
finder=finder.replace(/<header>[\s\S]*?<\/header>/,()=>header(false));
finder=assertReplace(finder,'</form><section id="chips"',`</form><section class="branch" aria-label="도서관 선택"><div class="branch-row"><label class="sr" for="branch-choice">도서관 선택</label><select id="branch-choice"><option value="">동작구 전체 도서관</option></select><a id="branch-programs" href="../week/">이번 주 프로그램</a></div><section id="branch-picks" class="branch-picks" aria-labelledby="branch-title" hidden><div class="branch-picks-head"><h2 id="branch-title"></h2><button id="check-picks" class="quiet-action" type="button" aria-label="대출 가능한 추천책 확인">추천 확인</button></div><p id="branch-status" class="muted" role="status"></p><ul id="branch-list" class="rec-cover-row" aria-labelledby="branch-title" hidden></ul><div id="branch-book-detail" class="rec-drawer" hidden></div><details id="fresh-panel" class="fresh-panel" hidden><summary id="fresh-title">최근 신착 후보</summary><p class="sub">공식 신착 목록에 새로 들어온 책이에요. 아직 대출 상태는 확인하지 않았어요.</p><ul id="fresh-list"></ul><button id="fresh-more" class="quiet-action" type="button">신착 후보 더 보기</button></details></section></section><section id="chips"`);
finder=assertReplace(finder,'<button id="rec-more" class="quiet-action" type="button">다른 추천</button></div><ul id="rec-list" class="rec-list"', '<div class="reco-top-controls"><select id="rec-lane-choice" aria-label="추천 분야"></select><button id="rec-more" class="quiet-action" type="button">다른 추천</button></div></div><ul id="rec-list" class="rec-list" data-active-lane="all"');
finder=assertReplace(finder,'<section id="branch-picks"','<details id="branch-visit" class="branch-visit" hidden><summary>주소·방문 정보</summary><p id="branch-address" class="sub"></p><div class="loantools"><a id="branch-map" class="plain-nav" target="_blank" rel="noopener noreferrer">네이버지도로 길찾기</a><a id="branch-official" class="plain-nav" target="_blank" rel="noopener noreferrer">공식 도서관 안내</a></div></details><section id="branch-picks"');
finder=assertReplace(finder,'<script>','<script type="module">\nimport {familyEnabled,createFamilyClient} from "../week/family-sync.mjs?v=books-1";\nconst finderFamilyClient=familyEnabled?createFamilyClient():null;\nlet familyKnown=new Set();\nimport {placesExtra,placeCorrections} from "../week/config.mjs";\nimport {libraries,selectedLibrary,branchMatch,borrowable,weekLink,directLoanLink} from "./bridge.mjs?v=pilot-4";\nimport {englishBranchPicks} from "./src/branch-pool.mjs?v=pilot-2";\nimport {businessPicks,essayPicks} from "./src/business-essay.mjs";\nimport {EXCLUSIONS_KEY,SHELF_KEY,recKey,exclusions,knownIndex,isKnown,normalizeDiscoveries,mergeCandidates,libraryMark} from "./preferences.mjs?v=pilot-7";');
finder=assertReplace(finder,";const $=id=>",";recoPools.push(englishBranchPicks.map(b=>({...b,label:'영어 그림책'})),businessPicks,essayPicks);const $=id=>");
finder=assertReplace(finder,"'아기 그림책 · 0~18개월'];","'아기 그림책 · 0~18개월','영어 그림책','경제 · 경영','에세이'];");
finder=assertReplace(finder,"const missing=undefined===state||state==='unknown';","const missing=undefined===state||state==='unknown';if(type==='direct'&&state==='yes'){const a=directLinkFor(rec,undefined,'가능');if(a){td.append(a);return td;}}");
finder=finder.replaceAll("fetch('/api/","fetch(apiRoot+'/api/").replaceAll("a.href='/library#'","a.href='./library/#'");
finder=assertReplace(finder,"sort((a,b)=>Number(nearbyLoanNames.has", "sort((a,b)=>(selectedLibrary(branchSlug)?Number(branchMatch(b.name,selectedLibrary(branchSlug)))-Number(branchMatch(a.name,selectedLibrary(branchSlug)) ):0)||Number(nearbyLoanNames.has");
finder=assertReplace(finder,"th.title=r.name;th.scope='row';th.append(name);",`const slug=Object.keys(libraries).find(slug=>branchMatch(r.name,libraries[slug]));if(slug){name.className='section-link';const a=branchAction(r.name,weekLink(slug));a.className='section-link';a.setAttribute('aria-label',r.name+' 프로그램 보기');th.append(a);if(slug===branchSlug)tr.classList.add('is-branch');}else th.append(name);th.title=r.name;th.scope='row';`);
finder=finder.replace(/if\(typeof location!=='undefined'\)\{const incoming=.*?\}\}\n(?=<\/script>)/,()=>read('./src/finder-extra.js'));
finder=assertReplace(finder,'<p class="sub" id="status" role="status"></p>',`<details id="known-admin"><summary>숨긴 추천</summary><ul id="known-list"></ul></details><div id="rec-feedback" class="rec-feedback" hidden><p id="known-status" role="status"></p><div id="feedback-action"></div></div><p class="sub" id="status" role="status"></p>`);
finder=assertReplace(finder,'function openSearch(term,book){','function displaySearch(term,book){');
finder=assertReplace(finder,'<p class="sub" id="status" role="status"></p>','<button id="book-back" type="button" class="quiet-action" hidden>‹ 이전 화면</button><p class="sub" id="status" role="status"></p>');
finder=assertReplace(finder,'const apiRoot=',read('./src/preferences-extra.js')+'\nconst apiRoot=');
if(!finder.includes('branchSetup();'))throw Error('Missing branch behavior');
write('./index.html',withBottomTabs(finder,false));
let shelf=palette(await fork('/library'),'../../');
shelf=assertReplace(shelf,'<html lang="ko">','<html lang="ko" class="suite-books"><meta name="referrer" content="no-referrer">');
shelf=shelf.replace(/<header>[\s\S]*?<\/header>/,()=>header(true));
shelf=shelf.replace('href="/"','href="../"').replace('동네책찾기에서 책 찾기\',\'/','동네책찾기에서 책 찾기\',\'../').replace("'빌릴 곳 찾기','/#'","'빌릴 곳 찾기','../#'").replace("replaceState(null,'','/library')","replaceState(null,'',location.pathname)");
shelf=assertReplace(shelf,'</footer>',read('./src/backup.html')+'</footer>');
shelf=assertReplace(shelf,'</script>',read('./src/backup.js')+'</script>');
shelf=assertReplace(shelf,'<script>','<script type="module">\nimport {familyEnabled,createFamilyClient} from "../../week/family-sync.mjs?v=books-1";\nconst shelfFamilyClient=familyEnabled?createFamilyClient():null;');
mkdirSync(new URL('./library/',import.meta.url),{recursive:true});
write('./library/index.html',withBottomTabs(shelf,true));
