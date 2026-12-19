import {themeCss} from './theme.js';
import {libraryPage} from './library.js';
import {getCatalog,plain,attr} from './catalog.js';
import {kyoboBook,kyoboBasic,kyoboDetail,publisherBook} from './kyobo.js';
import {recommendationPools,selectRecommendationBatch} from './recommendations.js';
const pilotBranchCodes=Object.freeze({kys:'lib_MK',kkamangdol:'lib_ML','english-maru':'lib_MC'});
const catalog='https://lib.dongjak.go.kr/dj/intro/search/index.do?menu_idx=111';
// The public catalog checks every branch when '전체도서관 선택' is checked. ALL alone returns zero rows. This is separate from the 배달북 eligibility allowlist.
const catalogCodes=["ALL","GuALL","DongALL","SiALL","lib_MK","lib_ML","lib_MA","lib_MN","lib_MC","lib_MF","lib_ME","lib_MD","lib_MH","lib_MP","lib_MJ","lib_NA","lib_NB","lib_NH","lib_NJ","lib_NK","lib_NM","lib_NC","lib_ND","lib_NE","lib_NF","lib_NP","lib_NQ","lib_NG","lib_NN","lib_PG","lib_PE","lib_PC","lib_PH","lib_PF","lib_PB","lib_NR"];
const districts={'sangdo':['상도2동 작은도서관','https://lib.dongjak.go.kr/dj/html.do?menu_idx=88'],'noryangjin':['노량진1동 작은도서관','https://lib.dongjak.go.kr/dj/html.do?menu_idx=85']};
const names=['김영삼','까망돌','사당솔밭','신대방누리','동작영어마루','약수','동작샘터','대방어린이','다울','국사봉숲속','노량진1동','노량진2동','상도1동','상도2동','상도3동','상도4동','흑석동','사당1동','사당2동','사당3동','사당5동','대방동','신대방1동','신대방2동','아트&힐링','담소','행복한래미안','성대골어린이','지혜샘터','만나'];
const norm=s=>String(s).normalize('NFKC').replace(/[^가-힣0-9]/g,'').replace(/^(서울특별시)?(동작구립|동작구|구립)/,'').replace(/(작은도서관|도서관|마을문고)$/,'');
const eligible=s=>names.some(n=>norm(s)===norm(n));
// Publisher/KPIPA exact ISBNs, not a guess based on partial title.
const catalogAliases=[{title:'제로 투 원',isbns:['9788947529877','9788947547567']}];
const examples=[{title:'불편한 편의점',author:'김호연',publisher:'나무옆의자',isbn:'9791161571188'},{title:'모순',author:'양귀자',publisher:'쓰다',isbn:'9788998441012'},{title:'채식주의자',author:'한강',publisher:'창비',isbn:'9788936434595'},{title:'별의 아이',author:'클레어 A. 니볼라',publisher:'대교',isbn:'9788939572591'}];
const isbnOk=s=>/^97[89]\d{10}$/.test(s)&&[...s].reduce((a,v,i)=>a+Number(v)*(i%2?3:1),0)%10===0;
async function naru(key,path,params){
 const url=new URL('https://www.data4library.kr/api/'+path);
 for(const [k,v] of Object.entries({...params,authKey:key,format:'json'}))url.searchParams.set(k,v);
 const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(5500)});
 if(!r.ok)throw Error();
 const j=await r.json(); if(!j.response||j.response.error)throw Error();return j.response;
}
const reply=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});
const html=String.raw`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>동네책찾기</title><style>
${themeCss}.loan-decision{padding:12px;margin:10px 0;border:1px solid var(--line,#d2d9e4);border-radius:12px}.loan-decision h3{margin-bottom:4px}.loan-decision .loantools{margin:7px 0}.loangroup>summary{cursor:pointer;min-height:44px;padding:10px 0;font-weight:600}form,p,h2,h3{margin:0}button,input,select,a.action{font:inherit}button,a.action,summary,select{touch-action:manipulation}.searchbar{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;margin:8px 0 5px}input,select{min-width:0;background:var(--paper);color:var(--ink);border:1px solid var(--control);border-radius:8px;padding:5px 8px}input{width:100%;min-height:40px}button,a.action{min-height:32px;padding:4px 8px;border:1px solid var(--control);border-radius:7px;display:inline-flex;align-items:center;justify-content:center;line-height:1.25;background:var(--soft);color:var(--green);font-size:.8125rem;font-weight:700;text-decoration:none;cursor:pointer;white-space:nowrap}button.search-submit{min-height:40px;padding:0 13px;background:#18476a;color:#fff;border-color:#18476a;font-size:.875rem}.actions,.chips,.headrow,.grouphead{display:flex;align-items:center;gap:5px;flex-wrap:wrap}.sub,footer{font-size:.8125rem;color:var(--dim);line-height:1.42}h2{font-size:1.125rem;letter-spacing:-.04em;line-height:1.25}h3{font-size:.9375rem}.headrow{justify-content:space-between;gap:4px 8px}.resultbody{margin:8px 0 0;border-top:1px solid var(--line);padding:8px 0 0}.headrow .sub,.loan-note{margin-top:3px}.loan-table{border-collapse:collapse;table-layout:fixed;width:100%;font-size:.8125rem}.loan-table th,.loan-table td{white-space:nowrap;padding:2px 1px;height:38px;text-align:center;border-bottom:1px solid var(--line);vertical-align:middle}.loan-table thead th{height:28px;font-size:.74rem;font-weight:650;color:var(--dim);background:#f6f8f9}.loan-table .name-head,.loan-table .loanname{text-align:left;padding-left:5px;overflow:hidden;text-overflow:ellipsis}.loan-table .loanname{font-weight:650}.loan-table .loanname .location-full{display:block;overflow:hidden;text-overflow:ellipsis}.loan-table .is-pickup .loanname{color:var(--green)}.loan-table col.short{width:41px}.loan-table col.medium{width:55px}.loan-table .state-action,.quiet-action{display:inline-flex;justify-content:center;align-items:center;min-height:34px;padding:2px 3px;color:var(--green);font-size:.8rem;font-weight:650;line-height:1.15;border:0;border-radius:0;background:transparent;text-decoration:underline;text-underline-offset:2px;white-space:nowrap;cursor:pointer}.loan-table form{display:flex;justify-content:center;margin:0}.loan-table .quiet{color:var(--dim);font-size:.75rem}.loan-table tbody tr:hover{background:#f6f8f9}.loangroup+.loangroup{margin-top:12px}.grouphead{padding:4px 0}.grouphead .quiet-action{min-height:26px}.section-mini{margin:12px 0 5px;font-size:.94rem}.rec-top{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:9px 0 1px}.rec-top h2{font-size:1rem;letter-spacing:-.02em}.rec-top button{text-decoration:none;min-height:32px}.rec-list{display:grid;gap:5px;grid-template-columns:repeat(2,minmax(0,1fr));align-items:center;list-style:none;padding:0 0 3px;margin:3px 0 0}.rec-list .rec-lane{grid-column:1/-1;font-size:.76rem;color:var(--dim);font-weight:720;margin:5px 0 0}.rec-list li{min-width:0;max-width:100%}.rec-book{display:inline-flex;width:100%;max-width:100%;min-height:44px;justify-content:flex-start;text-align:left;align-items:center;border:1px solid var(--line);border-radius:9px;background:var(--soft);font-size:.8rem;font-weight:650;color:var(--ink);padding:4px 9px}.rec-book:hover{background:#e9f1f6;border-color:var(--control)}.rec-copy{display:grid;gap:2px;min-width:0}.rec-name{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}.rec-reason{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:.74rem;line-height:1.2;color:var(--dim);font-weight:500}
.book-info-body{padding:0 0 5px}.book-info-body h3{font-size:.85rem;margin:7px 0 2px}.book-info-body p{font-size:.8rem;line-height:1.45}.book-info-body .book-meta{margin:2px 0 6px}.info-section{padding:6px 0 8px}.info-section .book-copy{white-space:pre-line;overflow-wrap:anywhere;line-height:1.65}.book-summary{display:grid;grid-template-columns:66px minmax(0,1fr);gap:12px;align-items:center;margin:4px 0 2px}.summary-cover{display:block;width:66px;height:87px;object-fit:contain;border-radius:4px;background:#f3f6f8;color:var(--dim)}.cover-placeholder{display:flex;align-items:center;justify-content:center;font-size:.68rem}.summary-title{font-size:1rem;line-height:1.22;overflow-wrap:anywhere;margin:0 0 5px}.summary-meta{font-size:.78rem;color:var(--dim);line-height:1.4;overflow-wrap:anywhere}.book-preview{margin-top:7px;padding-bottom:1px}.bookinfo .book-more{font-size:.8rem;min-height:32px;justify-content:flex-start;gap:10px;color:var(--green);width:max-content}.book-images{display:flex;flex-wrap:wrap;gap:10px;margin:8px 0}.book-images figure{margin:0}.book-images img{display:block;width:104px;height:148px;object-fit:contain;object-position:bottom;background:#f8fafb;border-radius:4px}.book-images figcaption{font-size:.73rem;color:var(--dim);text-align:center}.book-images a{display:block}.book-sources{border-top:1px solid var(--line);margin-top:7px;padding-top:7px}.book-sources-note{margin:0 0 5px;line-height:1.42}.book-source-links{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}.book-source-links a{display:flex;align-items:center;justify-content:center;min-height:36px;padding:4px 6px;text-align:center;font-size:.78rem;color:var(--green);border:1px solid var(--line);border-radius:7px;background:var(--soft);font-weight:660;white-space:normal;text-decoration:none;overflow-wrap:anywhere}.book-source-links a:hover{text-decoration:underline}.bookinfo summary:after{font-size:.9rem}.simple-link{color:var(--green);text-decoration:underline;text-underline-offset:2px;font-size:.82rem;font-weight:650}
.loantools{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:6px 0}.loan-note{margin:4px 0;color:var(--dim);font-size:.79rem;line-height:1.4}.bookinfo{border-top:1px solid var(--line);margin-top:6px}.bookinfo summary,.subinfo summary{display:flex;justify-content:space-between;align-items:center;min-height:36px;font-size:.875rem;font-weight:740;cursor:pointer;gap:6px;list-style:none}.bookinfo summary:after,.subinfo summary:after{content:"+";color:var(--green);font-size:1.1em}.bookinfo[open]>summary:after,.subinfo[open]>summary:after{content:"−"}.bookinfo summary::-webkit-details-marker,.subinfo summary::-webkit-details-marker{display:none}.subinfo{border-top:1px solid var(--line);padding:0 3px}.subinfo p{padding-bottom:5px;line-height:1.5}.edition{padding:5px 0;border-top:1px solid var(--line);display:flex;gap:5px;align-items:center;justify-content:space-between;flex-wrap:wrap}.edition span{font-size:.8125rem;color:var(--dim)}a{color:var(--green)}[hidden]{display:none!important}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
</style><main><header><h1><a href="/" class="home-link" aria-label="동네책찾기 첫 화면">동네책찾기</a></h1><a class="plain-nav" href="/library">나의 도서관</a></header>
<form id="search"><div class="searchbar"><label class="sr" for="q">책 제목 또는 ISBN</label><input id="q" required maxlength="120" type="search" placeholder="책 제목 또는 ISBN"><button class="search-submit" type="submit">검색</button></div></form><section id="chips" aria-labelledby="recs-title"><div class="rec-top"><h2 id="recs-title">우리 집 추천책</h2><button id="rec-more" class="quiet-action" type="button">다른 추천</button></div><ul id="rec-list" class="rec-list" aria-live="polite"></ul></section>
<p class="sub" id="status" role="status"></p><div id="results"></div></main>
<script>
const catalogAliases=__CATALOG_ALIASES__,districts=__DISTRICTS__,examples=__EXAMPLES__, catalog=__CATALOG__, catalogCodes=__CATALOG_CODES__, recoPools=__RECOMMENDATIONS__;const $=id=>document.getElementById(id),q=$('q'),results=$('results'),status=$('status');let job=0;
function el(tag,value,cls){const x=document.createElement(tag);x.textContent=value||'';if(cls)x.className=cls;return x}
function url(base,params){const u=new URL(base);Object.entries(params).forEach(([k,v])=>u.searchParams.set(k,v));return u.href}
function link(label,href){const x=el('a',label,'action');x.href=href;x.target='_blank';x.rel='noopener noreferrer';return x}
function kyoboHref(term){return 'https://search.kyobobook.co.kr/search?keyword='+encodeURIComponent(term)}
function kyoboLink(href){const a=el('a','교보문고에서 보기','simple-link');a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a}
function safe(href){try{const u=new URL(href);return /^https?:$/.test(u.protocol)?u.href:null}catch{return null}}
function card(title){const x=el('section','','resultbody');x.append(el('h2',title));results.append(x);return x}
let pastReco=[];try{pastReco=JSON.parse(localStorage.getItem('nearby-rotation-v4')||localStorage.getItem('nearby-rotation-v3'))||[]}catch{}
const recLaneLabels=['교보에서 고른 책','AI · 과학 · 일하는 법','도서관 인기 · 사서 추천','유아 그림책 · 3~7세','아기 그림책 · 0~18개월'];
const pickRecommendationBatch=__RECO_SELECTOR__;
function recommendationBody(book,withSearch=false,onDismiss){
 const block=el('div','','reason-content');
 const copy=el('p',book.reason||'함께 읽으며 그림과 이야기를 나누기 좋은 책이에요.');
 block.append(copy);
 if(book.label||book.author)block.append(el('p',[book.label,book.author].filter(Boolean).join(' · '),'why-source'));
 const actions=el('div','','known-actions');
 for(const [short,accessible,reason] of [['책 정보','책 정보 보기','search'],['관심책','관심책에 담기','want'],['읽었어요','이미 읽었어요','done'],['관심 없음','관심 없어요','uninterested']]){
  if(reason==='search'&&!withSearch)continue;
  const button=el('button',short);button.type='button';button.setAttribute('aria-label',accessible);
  button.onclick=async()=>{
   if(reason==='search'){q.value=book.query||book.title;if(book.isbn)openSearch(book.query||book.title,book);else $('search').requestSubmit();}
   else if(reason==='uninterested'?recordKnown(book,reason):await saveToMyLibrary(book,reason))onDismiss?.();
  };actions.append(button);
 }
 block.append(actions);return block;
}
function recommendationReason(book){
 const box=el('details','','rec-why');
 const summary=el('summary','추천 이유');summary.setAttribute('aria-label',book.title+' 추천 이유');
 box.append(summary,recommendationBody(book));return box;
}
// Cover lookups are separate from search and never delay the rows or their actions.
const recommendationCoverCache=new Map();
const recommendationCoverQueue=[];
let recommendationCoverActive=0;
function drainRecommendationCovers(){
 while(recommendationCoverActive<4&&recommendationCoverQueue.length){
  const [book,frame]=recommendationCoverQueue.shift();
  if(!frame.isConnected||frame.closest('[hidden]')||!frame.getClientRects().length)continue;
  recommendationCoverActive++;
  loadRecommendationCover(book,frame).finally(()=>{recommendationCoverActive--;drainRecommendationCovers();});
 }
}
async function loadRecommendationCover(book,frame){
 const validISBN=v=>{
  const isbn=String(v||'').replace(/[ -]/g,'');
  return /^97[89][0-9]{10}$/.test(isbn)&&[...isbn].reduce((sum,d,i)=>sum+Number(d)*(i%2?3:1),0)%10===0?isbn:'';
 };
 const isbn=validISBN(book.isbn), title=book.query||book.title, lookup=isbn||title;
 const key=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 const exact=item=>{
  if(!item)return false;
  if(isbn)return validISBN(item.isbn)===isbn;
  const edition=String(item.title||'').replace(/\s*\([^()]*(?:에디션|개정판|일반판|보급판|양장)[^()]*\)\s*$/i,'').split(/\s+[:：]\s+/)[0];
  return [title,book.title].some(t=>key(t)===key(edition))&&(!book.author||!item.author||key(item.author).includes(key(book.author))||key(book.author).includes(key(item.author)));
 };
 const read=async (route,params,ms)=>{
  try{
   const r=await fetch('/api/'+route+'?'+new URLSearchParams(params),{signal:AbortSignal.timeout(ms),credentials:'omit'});
   if(r.ok)return r.json();
  }catch{}
  return null;
 };
 try{
  const cacheKey=isbn||title+'|'+(book.author||'');
  if(!recommendationCoverCache.has(cacheKey)){
   const request=(async()=>{
    if(isbn)return {isbn};
    if(book.label!=='영어 그림책'){
     const item=(await read('kyobo',{q:lookup,phase:'basic'},12000))?.item;
     if(exact(item)&&validISBN(item.isbn))return item;
    }
    const params={q:title,page:'1'};
    if(book.label==='영어 그림책')params.branch='english-maru';
    const catalog=await read('dongjak',params,13000);
    return catalog?.books?.find(item=>validISBN(item.isbn)&&exact(item))||null;
   })();
   if(recommendationCoverCache.size>=160)recommendationCoverCache.delete(recommendationCoverCache.keys().next().value);
   recommendationCoverCache.set(cacheKey,request);
  }
  const item=await recommendationCoverCache.get(cacheKey);
  if(!frame.isConnected||!item)return;
  const edition=validISBN(item.isbn);
  const urls=[];
  const cover=safe(item.cover);if(cover?.startsWith('https://'))urls.push(cover);
  if(book.label==='영어 그림책')urls.push('https://covers.openlibrary.org/b/isbn/'+edition+'-M.jpg?default=false');
  urls.push('https://contents.kyobobook.co.kr/sih/fit-in/200x0/pdt/'+edition+'.jpg');
  const img=el('img');img.alt='';img.decoding='async';img.referrerPolicy='no-referrer';
  function tryNext(){const url=urls.shift();if(url&&frame.isConnected)img.src=url}
  img.onload=()=>{if(img.naturalWidth>5&&img.naturalHeight>5)frame.replaceChildren(img);else tryNext()};
  img.onerror=tryNext;tryNext();
 }catch{}
}
const recommendationCoverObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 for(const entry of entries){
  if(!entry.isIntersecting)continue;
  const frame=entry.target;recommendationCoverObserver.unobserve(frame);
  recommendationCoverQueue.push([frame.recommendationBook,frame]);
 }
 drainRecommendationCovers();
},{threshold:.15}):null;

function recommendationCover(book){
 const frame=el('span','','rec-cover');frame.setAttribute('aria-hidden','true');frame.recommendationBook=book;
 frame.append(el('span','표지 없음','rec-cover-placeholder'));
 if(recommendationCoverObserver)recommendationCoverObserver.observe(frame);
 else queueMicrotask(()=>{recommendationCoverQueue.push([book,frame]);drainRecommendationCovers()});
 return frame;
}

function renderRecommendations(){
 const seenHistory=Array.isArray(pastReco)?pastReco:[],list=$('rec-list');
 for(const frame of list.querySelectorAll('.rec-cover'))recommendationCoverObserver?.unobserve(frame);
 list.replaceChildren();
 const byLane=pickRecommendationBatch(recoPools.map(pool=>pool.filter(b=>!recommendationHidden(b))),seenHistory,9);
 const recKey=b=>b.title.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 pastReco=[byLane.map(items=>items.slice(0,3).map(recKey)),...seenHistory].slice(0,3);
 try{localStorage.setItem('nearby-rotation-v4',JSON.stringify(pastReco))}catch{}
 const shown=new Set(byLane.flat().map(recKey));
 let openDrawer=null;
 const order=[0,6,7,1,2,3,4,5].filter(lane=>lane<byLane.length);
 for(const lane of order){
  const picks=byLane[lane];
  const section=el('li','','rec-shelf');section.dataset.lane=lane;
  const header=el('div','','rec-lane'), heading=el('h3',recLaneLabels[lane]);
  heading.id='recommendation-lane-'+lane;
  const more=el('button','다음 ›','rec-lane-more');more.type='button';more.setAttribute('aria-label',recLaneLabels[lane]+' 다음 추천');
  header.append(heading,more);
  const row=el('div','','rec-cover-row');row.id='recommendation-row-'+lane;
  row.setAttribute('role','group');row.setAttribute('aria-labelledby',heading.id);more.setAttribute('aria-controls',row.id);
  const detail=el('div','','rec-drawer');detail.hidden=true;detail.id='recommendation-detail-'+lane;
  section.append(header,row,detail);list.append(section);
  const nextPick=()=>recoPools[lane].find(b=>!shown.has(recKey(b))&&!recommendationHidden(b));
  function makeTile(b){
   const tile=el('button','','rec-entry rec-trigger');tile.type='button';
   tile.setAttribute('aria-label',b.title+' 추천 이유');
   tile.setAttribute('aria-expanded','false');tile.setAttribute('aria-controls',detail.id);
   const frame=recommendationCover(b);
   tile.append(frame,el('span',b.title,'item-label'));tagRecommendationRow(tile,b);
   function close(){tile.setAttribute('aria-expanded','false');detail.hidden=true;detail.replaceChildren();openDrawer=null;}
   tile.onclick=()=>{
    const wasOpen=tile.getAttribute('aria-expanded')==='true';openDrawer?.();
    if(wasOpen)return;
    tile.setAttribute('aria-expanded','true');
    detail.replaceChildren(el('h4',b.title,'rec-drawer-title'),recommendationBody(b,true));detail.hidden=false;openDrawer=close;
   };
   tile.refillRecommendation=()=>{
    const hadFocus=document.activeElement===tile||tile.getAttribute('aria-expanded')==='true'&&detail.contains(document.activeElement);
    if(tile.getAttribute('aria-expanded')==='true')close();
    recommendationCoverObserver?.unobserve(frame);
    const next=nextPick();
    if(next){
     shown.add(recKey(next));const replacement=makeTile(next);
     tile.replaceWith(replacement);if(hadFocus)replacement.focus({preventScroll:true});
    }else{
     tile.remove();if(hadFocus)(row.firstElementChild||$('rec-more')).focus({preventScroll:true});
    }
    updateMore();
   };
   return tile;
  }
  function addMore(){
   const added=[];
   while(added.length<6){const b=nextPick();if(!b)break;shown.add(recKey(b));const tile=makeTile(b);row.append(tile);added.push(tile)}
   return added;
  }
  function updateMore(){
   section.classList.toggle('rec-shelf-empty',!row.children.length);
   more.hidden=row.children.length<=3&&!nextPick();
  }
  row.append(...picks.map(makeTile));updateMore();
  row.addEventListener('scroll',()=>{
   if(row.clientWidth&&row.scrollLeft>0&&row.scrollLeft+row.clientWidth>=row.scrollWidth-4&&nextPick()){
    addMore();updateMore();
   }
  },{passive:true});
  more.onclick=()=>{
   const atEnd=row.scrollLeft+row.clientWidth>=row.scrollWidth-4;
   if(atEnd&&nextPick())addMore();
   const target=atEnd&&row.scrollLeft+row.clientWidth>=row.scrollWidth-4?0:row.scrollLeft+row.clientWidth+8;
   row.scrollTo({left:target,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
   updateMore();
  };
 }
}
if($('rec-list'))renderRecommendations();$('rec-more').onclick=renderRecommendations;
function dongjakForm(term,label='동작구 검색 결과 열기'){const f=el('form');f.method='POST';f.action=catalog.split('?')[0];f.target='_blank';f.rel='noopener noreferrer';const params={menu_idx:'111',viewPage:'1',search_type:'L_TITLE',search_type2:'L_TITLE',search_text:term,booktype:'BOOK'};for(const [name,value] of [...Object.entries(params),...catalogCodes.map(code=>['libraryCodes',code])]){const i=el('input');i.type='hidden';i.name=name;i.value=value;f.append(i)}const go=el('button',label);go.type='submit';go.className='quiet-action';f.append(go);return f}
function saveBook(b,stage='want'){
 if(typeof saveToMyLibrary!=='function'){
  const link=el('a','책장에 담기','quiet-action');link.href='/library#'+new URLSearchParams({title:b.title||b.isbn||'',author:b.author||'',isbn:b.isbn||''});return link
 }
 const a=el('button',stage==='owned'?'소장 표시':'관심책에 담기','quiet-action');a.type='button';
 a.onclick=async()=>{a.disabled=true;if(await saveToMyLibrary(b,stage)){a.textContent=stage==='owned'?'소장 표시됨':'책장에 담겼어요'}else a.disabled=false};
 return a
}
const nearbyLoanNames=new Set(['상도2동 작은도서관','노량진1동 작은도서관']);
function loanDecision(groups,requested){
 const choices=[];
 for(const group of groups){
  if(requested&&!catalogMatch(group.title,requested))continue;
  for(const branch of group.branches.values()){
   const chosen=typeof selectedLibrary==='function'&&selectedLibrary(branchSlug);
   const near=chosen?branchMatch(branch.name,chosen):nearbyLoanNames.has(branch.name);
   const candidates=[['direct',branch.direct==='yes'&&branch.detail,near?0:2],['transfer',branch.transfer==='yes'&&branch.transferAction,1],['unmanned',branch.unmannedAction,3],['reservation',branch.reservation==='yes'&&(branch.reservationDetail||branch.detail),4]];
   for(const [type,params,rank] of candidates)if(params)choices.push({group,branch,type,rank});
  }
 }
 return choices.sort((a,b)=>a.rank-b.rank)[0]||null
}
function stateLink(label, href, description){
 const a=el('a',label,'state-action');a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.title=description;a.setAttribute('aria-label',description);return a
}
function statusCell(rec,type){
 const td=el('td'),name={direct:'방문 대출',reservation:'일반 도서 예약',transfer:'상호대차',unmanned:'무인예약'}[type];
 const params=type==='transfer'?rec.transferAction:type==='reservation'?rec.reservationDetail||rec.detail:rec.detail;
 const state=type==='unmanned'?(rec.unmannedAction?'yes':'unknown'):rec[type];
 const missing=undefined===state||state==='unknown';
 if(type==='unmanned'&&rec.unmannedAction){
  const f=el('form');f.method='POST';f.action=new URL('unmannedForm.do',catalog).href;f.target='_blank';f.rel='noopener noreferrer';
  for(const [name,value] of Object.entries(rec.unmannedAction)){const i=el('input');i.type='hidden';i.name=name;i.value=value;f.append(i)}
  const a=el('button','신청','state-action');a.type='submit';a.title=rec.name+' 무인예약 공식 화면';a.setAttribute('aria-label',a.title);f.append(a);td.append(f);
 }else if(state==='yes'&&params){td.append(stateLink(type==='reservation'?'신청':'가능',url(new URL('detail.do',catalog),params),rec.name+' '+name+' 공식 화면'))}
 else{const quiet=el('span',state==='yes'?'가능':state==='no'?'불가':'미확인','quiet');if(missing)quiet.setAttribute('aria-label',name+' 미확인');td.append(quiet)}
 return td
}
function renderLoans(root,rows,requested){
 const groups=new Map(), expanded=new Set([...root.querySelectorAll('details[open]')].map(d=>d.dataset.edition));
 for(const r of rows){
  const title=r.title.split(/\s*[:：=＝]\s*/)[0], author=(r.author||'').replace(/^(?:지은이|글쓴이|저자)\s*[:：]\s*/,'').replace(/\s+(?:지음|글)$/,'');
  const key=r.isbn||title+'|'+author;
  if(!groups.has(key))groups.set(key,{title,author,branches:new Map(),isbn:r.isbn});
  const g=groups.get(key), old=g.branches.get(r.name);
  if(!old)g.branches.set(r.name,{...r,reservationDetail:r.reservation==='yes'?r.detail:null});
  else{const rank={unknown:0,no:1,yes:2};if(rank[r.direct]>rank[old.direct])Object.assign(old,{direct:r.direct,detail:r.detail});if(rank[r.transfer]>rank[old.transfer])Object.assign(old,{transfer:r.transfer,transferAction:r.transferAction});if((rank[r.reservation]||0)>(rank[old.reservation]||0))Object.assign(old,{reservation:r.reservation,reservationDetail:r.detail});if(!old.unmannedAction&&r.unmannedAction)old.unmannedAction=r.unmannedAction;}
  if(g.isbn!==r.isbn)g.isbn='';
 }
 root.replaceChildren();
 if(!groups.size)root.append(el('p','현재 불러온 결과에 배달북 참여 도서관 소장이 표시되지 않았어요.','sub'));
 const decision=loanDecision(groups.values(),requested);
 const panel=el('section','','loan-decision');
 if(decision){
  const {group,branch,type}=decision;
  const labels={direct:'방문 대출 가능',transfer:'상호대차 가능',unmanned:'무인예약 접수 가능',reservation:'도서 예약 가능'};
  const actions={direct:'공식 소장정보 열기',transfer:'공식 상호대차 화면 열기',unmanned:'공식 무인예약 화면 열기',reservation:'공식 예약 화면 열기'};
  panel.append(el('h3',labels[type]+' · '+branch.name),el('p',group.title+(group.isbn?' · ISBN '+group.isbn:''),'sub'));
  const link=statusCell(branch,type).firstElementChild;
  if(link){
   const control=link.matches('form')?link.querySelector('button'):link;
   control.textContent=actions[type];control.setAttribute('aria-label',actions[type]+' ('+branch.name+')');
   const tools=el('div','','loantools');tools.append(link,saveBook(group),saveBook(group,'owned'));panel.append(tools);
  }
  panel.append(el('p',type==='transfer'?'받을 도서관을 공식 화면에서 선택하세요. 여기서는 신청되지 않아요.':
   type==='direct'?'확인한 소장 상태입니다. 방문 전 공식 화면에서 다시 확인하세요.':'신청은 공식 화면에서 마무리하세요. 여기서는 예약되지 않아요.','sub'));
 }else{panel.append(el('p','현재 확인한 판본에서 바로 진행할 수 있는 대출·예약 방법을 아직 확인하지 못했어요.','sub'))}
 root.append(panel);
 for(const [key,g] of groups){
  const box=el('details','','loangroup'),head=el('summary',[g.title,g.author,g.isbn?'ISBN '+g.isbn:'',g.branches.size+'곳'].filter(Boolean).join(' · '));
  box.dataset.edition=key;box.open=expanded.has(key);box.append(head);
  const bar=el('div','','loantools');bar.append(saveBook(g),saveBook(g,'owned'));box.append(bar);
  const table=el('table','','loan-table'),cols=el('colgroup');for(const c of ['', 'short','short','medium','medium'])cols.append(el('col','',c));
  const thead=el('thead'),thRow=el('tr'),tb=el('tbody');
  for(const title of ['도서관','대출','예약','상호대차','무인예약']){const th=el('th',title,title==='도서관'?'name-head':'');th.scope='col';thRow.append(th)}
  thead.append(thRow);table.append(cols,thead,tb);table.setAttribute('aria-label',g.title+' 도서관별 대출 및 예약 상태');
  const sorted=[...g.branches.values()].sort((a,b)=>Number(nearbyLoanNames.has(b.name)&&b.direct==='yes')-Number(nearbyLoanNames.has(a.name)&&a.direct==='yes')||Number(b.transfer==='yes')-Number(a.transfer==='yes')||Number(b.direct==='yes')-Number(a.direct==='yes')||a.name.localeCompare(b.name,'ko'));
  for(const r of sorted){
   const tr=el('tr','',nearbyLoanNames.has(r.name)?'is-pickup':''),th=el('th','','loanname'),name=el('span',r.name,'location-full');
   th.title=r.name;th.scope='row';th.append(name);tr.append(th,...['direct','reservation','transfer','unmanned'].map(t=>statusCell(r,t)));tb.append(tr);
  }
  box.append(table);root.append(box)
 }
}
function requestLimit(signal,ms){return typeof AbortSignal.any==='function'?AbortSignal.any([signal,AbortSignal.timeout(ms)]):signal}
function catalogKey(title){return String(title||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')}
function catalogMatch(title,term){
 const core=String(title||'').split(/[:：=＝]/)[0].replace(/\s*\([^()]*?(?:리커버|개정판|에디션|보급판|양장)[^()]*\)\s*$/u,'');
 return catalogKey(core)===catalogKey(term);
}
function catalogIsbn(isbn){return /^97[89]\d{10}$/.test(isbn||'')&&[...isbn].reduce((a,v,i)=>a+Number(v)*(i%2?3:1),0)%10===0}
async function showCatalog(term,n,book,signal,readBasic,provideIdentity){
 const x=card('동작구에서 이 책 빌리기'),message=el('p','도서관별 대출 상태 확인 중…','sub'),list=el('div'),more=el('button','더 보기');message.setAttribute('role','status');more.type='button';more.hidden=true;
 const tools=el('div','','loantools');more.className='quiet-action';x.append(message,list,tools);
 const active=()=>n===job&&!signal.aborted;
 const direct=catalogIsbn(book?.isbn)?book.isbn:catalogIsbn(term)?term:'';
 const alias=catalogAliases.find(a=>catalogKey(a.title)===catalogKey(term)||a.isbns.includes(direct));
 let lookup=alias?.title||book?.title||term,only=direct?[direct]:[],exactTerm=alias?.title||'',page=1,rows=[],loaded=0,byIsbn=Boolean(direct),firstData=null;
 const official=()=>tools.replaceChildren(more,...catalogIsbn(lookup)?[]:[dongjakForm(lookup,'동작구 공식 결과')]);official();
 const filter=(books)=>books.filter(b=>only.length?only.includes(b.isbn):!exactTerm||catalogMatch(b.title,exactTerm));
 async function request(q,p){const res=await fetch('/api/dongjak?'+new URLSearchParams({q,page:p}),{signal:requestLimit(signal,10000)});if(!res.ok)throw Error('catalog');return res.json()}
 function show(data){
  rows.push(...filter(data.books));loaded+=data.loaded;
  const matched=rows.filter(b=>catalogIsbn(b.isbn)&&(only.length||catalogMatch(b.title,term)));
  if(new Set(matched.map(b=>b.isbn)).size===1){const b=matched[0];provideIdentity?.({isbn:b.isbn,title:b.title.split(/[:：=＝]/)[0].trim(),author:b.author})}

  if(rows.length)renderLoans(list,rows,byIsbn?'':term);else list.replaceChildren();
  message.textContent=rows.length?(byIsbn?'ISBN 일치 자료 '+rows.length+'건':'소장 자료 '+loaded+'/'+data.total+'건 확인')+' · 현재 불러온 배달북 참여관 기준':data.hasNext?'확인한 페이지에는 일치하는 참여 도서관 소장이 없어요.':byIsbn?'동작구에서 이 ISBN과 일치하는 참여 도서관 소장을 찾지 못했어요.':'동작구에서 일치하는 참여 도서관 소장을 찾지 못했어요.';
  more.hidden=!data.hasNext||page>=10;more.textContent='더 보기';if(data.hasNext&&page>=10)message.textContent+=' · 나머지는 공식 검색에서 확인하세요.';page++;
 }
 async function resolveIdentity(){
  const found=await readBasic().catch(()=>null);if(!active())return null;
  if(!found||!catalogIsbn(found.isbn)||!found.title||catalogIsbn(found.title))return null;
  if(direct&&found.isbn!==direct)return null;
  if(!direct&&!catalogMatch(found.title,term))return null;
  return found;
 }
 async function load(){
  more.disabled=true;try{
   if(page===1&&catalogIsbn(lookup)){
    const found=await resolveIdentity();if(!active())return;
    if(!found){message.textContent='이 ISBN의 제목을 확인하지 못했어요. 제목으로 검색하거나 다시 조회해 주세요.';more.hidden=false;more.textContent='다시 조회';return}
    lookup=found.title;official();
   }
   let data;
   try{data=await request(lookup,page)}catch(e){if(page!==1||byIsbn||!active())throw e}
   if(!active())return;
   if(page===1&&!byIsbn&&(!data?.books.some(b=>catalogMatch(b.title,term)))){
    firstData=data;
    message.textContent='일치하는 제목이 없어 ISBN으로 다시 확인 중…';
    const found=await resolveIdentity();if(!active())return;
    if(found){
     byIsbn=true;only=[found.isbn];exactTerm='';const shouldRetry=!firstData||found.title!==lookup;
     lookup=found.title;official();
     if(shouldRetry)data=await request(lookup,1);
     if(!active())return;
    }else if(!firstData){throw Error('catalog')}
   }
   if(!active())return;
   show(data);
   // A popular title can fill the first page with another edition.
   while(byIsbn&&!rows.length&&data.hasNext&&page<=3&&active()){
    data=await request(lookup,page);if(active())show(data)
   }
  }catch{if(!active())return;message.textContent='대출 상태 미확인. 다시 조회하거나 동작구 공식 결과를 확인하세요.';more.hidden=false;more.textContent='다시 조회'}finally{more.disabled=false}
 }
 more.onclick=load;await load()
}
function kyoboSection(root,term,data,state,retry){
 root.replaceChildren();root.className='book-info-body';
 const href=data?.url||kyoboHref(term);
 if(data?.isbn)root.append(el('p','ISBN '+data.isbn,'sub book-meta'));
 const gallery=el('div','','book-images');
 for(const [caption,url] of [[data?.sideLabel||'책 측면',data?.side]]){
  if(!url)continue;
  const fig=el('figure'),photo=el('img'),link=el('a');photo.src=url;photo.alt=(data?.title||term)+' '+caption;photo.loading='lazy';photo.referrerPolicy='no-referrer';photo.onerror=()=>{fig.hidden=true};link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.append(photo);fig.append(link,el('figcaption',caption));gallery.append(fig);
 }
 if(data?.side)root.append(gallery);
 const sections=[
  [data?.sourceLabel?'책 소개':'출판사 책 소개',data?.intro||data?.publisherNote],
  [data?.tocLabel||'목차',data?.toc],
  ['저자 소개',data?.authorNote],
  ['리뷰',data?.rating?data.rating+'/10'+(Number.isFinite(data.reviewCount)?' · '+data.reviewCount.toLocaleString('ko-KR')+'건':''):Number.isFinite(data?.reviewCount)?'리뷰 '+data.reviewCount.toLocaleString('ko-KR')+'건':'']
 ];
 for(const [label,v] of sections){
  if(!v)continue;const info=el('section','','info-section');
  info.append(el('h3',label),el('p',v,'sub book-copy'));
  root.append(info);
 }
 if(state==='loading'||state==='detail')root.append(el('p',state==='loading'?'교보문고에서 책 정보를 확인하는 중…':'책 소개와 목차를 추가로 확인하는 중…','sub'));
 else if(!data)root.append(el('p',state==='error'?'교보문고가 응답하지 않았어요. 다시 불러올 수 있어요.':'교보문고에서 정확히 일치하는 책을 확인하지 못했어요.','sub'));
 else if(state==='partial'){
  const missing=[!data.intro&&!data.publisherNote?'책 소개':'',!data.authorNote?'저자 소개':''].filter(Boolean).join('·');
  if(missing)root.append(el('p',missing+'를 가져오지 못했어요.'+(data.publisherSource?' 아래 출처에서 확인할 수 있어요.':''),'sub'));
 }
 if((state==='error'||state==='partial')&&retry){const b=el('button','다시 불러오기','quiet-action');b.type='button';b.onclick=retry;root.append(b)}
 if(state!=='loading'){
  const footer=el('div','','book-sources'),links=el('div','','book-source-links');
  const labels=new Set((data?.sourceLabel||'').split(' / ').filter(Boolean));
  const excerpts=new Set(Object.values(data?.fieldSources||{}));
  if(excerpts.has('KOBIC · 출판사 제공')){for(const label of labels)if(label==='한국도서출판정보센터(KOBIC) · 출판사 제공')labels.delete(label);labels.add('KOBIC · 출판사 제공 발췌')}
  if(excerpts.has('교보문고'))labels.add('교보문고 발췌');
  if(labels.size)footer.append(el('p','출처: '+[...labels].join(' / '),'sub book-sources-note'));
  const urls=new Set();
  function sourceLink(label,url){
   if(!url||urls.has(url))return;
   urls.add(url);const a=el('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';links.append(a);
  }
  sourceLink(data?.tocSourceLabel||data?.originalLabel||'책 소개·목차 원문',data?.publisherSource);
  if(!urls.has(href)){links.append(kyoboLink(href));urls.add(href)}
  sourceLink(data?.introSourceLabel||'출판사 책 소개',data?.introSource);
  sourceLink('출판사 작가 소개',data?.authorSource);
  footer.append(links);root.append(footer);
 }
}
async function readKyobo(term,signal){
 const r=await fetch('/api/kyobo?'+new URLSearchParams({q:term,phase:'basic'}),{signal:requestLimit(signal,7000)});if(!r.ok)throw Error('kyobo');return (await r.json()).item;
}
function bookSummary(root,data,term){
 root.replaceChildren();
 if(!data){root.hidden=true;return}
 root.hidden=false;
 const coverBox=el('span'),meta=el('div'),placeholder=el('span','표지 없음','summary-cover cover-placeholder');
 if(data.cover){
  const photo=el('img');photo.className='summary-cover';photo.src=data.cover;photo.alt=(data.title||term)+' 앞표지';photo.decoding='async';photo.referrerPolicy='no-referrer';photo.onerror=()=>coverBox.replaceChildren(placeholder);coverBox.append(photo);
 }else coverBox.append(placeholder);
 meta.append(el('h2',data.title||term,'summary-title'));
 if(data.author)meta.append(el('p',data.author,'summary-meta'));
 const publication=[data.publisher,data.year].filter(Boolean).join(' · ');
 if(publication)meta.append(el('p',publication,'summary-meta'));
 root.append(coverBox,meta);
}
function sources(term,book,n,signal,libraryShown,readBasic,libraryIdentity){
 const shell=el('section','','book-preview'),preview=el('div','','book-summary'),panel=el('details','','bookinfo'),body=el('div'),headline=el('summary','더 보기','book-more');panel.append(headline,body);shell.append(preview,panel);shell.hidden=true;preview.hidden=true;
 if(book?.isbn&&book.title){const bar=el('div','','loantools');bar.append(saveBook(book));panel.append(bar)}results.insertBefore(shell,results.firstChild);
 const active=()=>n===job&&!signal?.aborted;
 let renderJob=0;
 function draw(data,state,retry){
  const stamp=++renderJob;
  Promise.resolve(libraryShown).then(()=>{if(active()&&stamp===renderJob){
   shell.hidden=!data&&state==='loading';headline.textContent=data?'더 보기':'교보문고 책 정보';bookSummary(preview,data,term);kyoboSection(body,term,data,state,retry);
  }})
 }
 let generation=0;
 async function fill(){
  const run=++generation, valid=()=>active()&&run===generation;
  draw(null,'loading');
  let retail=null,retailPending=true,retailError=false,copy=null,copyPending=true,detail=null,detailError=false,detailPending=false;
  const publishers=new Map(),pinned=catalogIsbn(book?.isbn)?book.isbn:'';
  function refresh(){
   if(!valid())return;
   const provisional=copy||(pinned&&book?.title?book:null);
   const isbn=retail?.isbn||pinned||provisional?.isbn;
   const alt=publishers.get(isbn), pub=alt?.data;
   const seed=retail||provisional||(pub?.title?{isbn,title:pub.title}:null);
   if(!seed){if(retailPending||copyPending||alt?.pending)return;draw(null,(retailError||alt?.error)?'error':'empty',fill);return}
   const merged={...seed,publisherSource:seed.source||'',fieldSources:{}};
   const sourceNotes=new Set(seed.sourceLabel?[seed.sourceLabel]:[]);
   if(detail?.isbn===isbn){
    for(const key of ['rating','reviewCount','year'])if(detail[key]!==undefined&&detail[key]!==null&&detail[key]!=='')merged[key]=detail[key];
    for(const key of ['intro','toc','authorNote','publisherNote','cover','side','sideLabel'])if(!merged[key]&&detail[key]){merged[key]=detail[key];if(detail.excerpts&&['intro','toc','authorNote','publisherNote'].includes(key))merged.fieldSources[key]='교보문고'}
   }
   if(pub?.isbn===isbn){
    for(const key of ['introSource','introSourceLabel','originalLabel','tocLabel','tocSourceLabel','authorSource'])if(!merged[key]&&pub[key])merged[key]=pub[key];
    for(const key of ['intro','toc','authorNote','cover','publisher','year','author','title'])if(!merged[key]&&pub[key]){merged[key]=pub[key];if(pub.excerpts&&!pub.reviewed&&['intro','toc','authorNote'].includes(key))merged.fieldSources[key]='KOBIC · 출판사 제공'}
    if(pub.sourceLabel)sourceNotes.add(pub.sourceLabel);merged.publisherSource||=pub.source;
   }
   if(sourceNotes.size)merged.sourceLabel=[...sourceNotes].join(' / ');
   const waiting=retailPending||detailPending||alt?.pending,state=waiting?'detail':(merged.intro&&merged.authorNote?'done':'partial');
   draw(merged,state,!waiting&&(retailError||detailError||alt?.error)?fill:undefined);
  }
  async function lookup(params){
   const raw=await fetch('/api/kyobo?'+new URLSearchParams(params),{signal});if(!raw.ok)throw Error('lookup');return (await raw.json()).item;
  }
  function startPublisher(isbn){
   if(!catalogIsbn(isbn)||publishers.has(isbn)||!valid())return;
   const job={pending:true};publishers.set(isbn,job);
   lookup({phase:'publisher',isbn}).then(item=>{if(item?.isbn===isbn)job.data=item},()=>{job.error=true}).finally(()=>{job.pending=false;refresh()});
  }
  if(pinned)startPublisher(pinned);
  Promise.resolve(libraryIdentity).then(item=>{if(!valid())return;copyPending=false;if(item&&(!pinned||item.isbn===pinned)){copy=item;if(!retail)startPublisher(item.isbn)}refresh()});
  try{const found=await readBasic();if(found&&(!pinned||found.isbn===pinned))retail=found}catch{retailError=true}
  retailPending=false;if(!valid())return;
  if(retail){
   startPublisher(retail.isbn);
   if(/^S\d{12}$/.test(retail.id||'')){
    detailPending=true;lookup({phase:'detail',id:retail.id,isbn:retail.isbn}).then(item=>{detail=item},()=>{detailError=true}).finally(()=>{detailPending=false;refresh()});
   }
  }
  refresh();
 }
 fill();return panel;
}
let kyRequest=null;
function openSearch(term,book){
 kyRequest?.abort();kyRequest=new AbortController();
 const n=++job;q.value=term;results.replaceChildren();$('chips').hidden=true;status.textContent='';
 const signal=kyRequest.signal,alias=catalogAliases.find(a=>catalogKey(a.title)===catalogKey(term));
 let basic=null;function readBasic(){if(!basic)basic=readKyobo(book?.isbn||alias?.title||term,signal).catch(e=>{basic=null;throw e});return basic}
 let resolveIdentity;
 const catalogIdentity=new Promise(resolve=>{resolveIdentity=resolve});
 const libraryShown=showCatalog(term,n,book,signal,readBasic,resolveIdentity);
 libraryShown.finally(()=>resolveIdentity(null));
 sources(term,book,n,signal,libraryShown,readBasic,catalogIdentity);
 return libraryShown;
}
function submitBookSearch(term,open=openSearch){
 term=term.trim();if(!term)return;
 const digits=term.replace(/[\s-]/g,'');
 if(/^97[89]\d{10}$/.test(digits)){
  if([...digits].reduce((sum,d,i)=>sum+Number(d)*(i%2?3:1),0)%10){status.textContent='ISBN-13 마지막 숫자를 확인해 주세요.';return}
  const known=examples.find(x=>x.isbn===digits);
  return open(term,known||{isbn:digits});
 }
 const verified=examples.find(x=>x.isbn==='9788939572591'&&x.title.replace(/\s+/g,'')===term.replace(/\s+/g,''));return open(term,verified);
}
$('search').onsubmit=e=>{e.preventDefault();submitBookSearch(q.value)};
if(typeof location!=='undefined'){const incoming=new URLSearchParams(location.hash.slice(1)).get('q');if(incoming){q.value=incoming.slice(0,120);$('search').requestSubmit()}}
</script></html>`.replace('__DISTRICTS__',JSON.stringify(districts)).replace('__EXAMPLES__',JSON.stringify(examples)).replace('__CATALOG__',JSON.stringify(catalog)).replace('__CATALOG_CODES__',JSON.stringify(catalogCodes)).replace('__CATALOG_ALIASES__',JSON.stringify(catalogAliases)).replace('__RECOMMENDATIONS__',JSON.stringify(recommendationPools.map(pool=>pool.map(({src,...meta})=>meta)))).replace('__RECO_SELECTOR__',()=>selectRecommendationBatch.toString());
const originalWorker={async fetch(request,env){
 const u=new URL(request.url); if(request.method!=='GET')return reply({error:'method'},405);
 if(u.pathname==='/'||u.pathname==='/library')return new Response(u.pathname==='/library'?libraryPage:html,{headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store','referrer-policy':'no-referrer'}});
 if(u.pathname==='/api/kyobo'){
  const phase=u.searchParams.get('phase')||'';
  if(phase==='publisher'){
   const isbn=u.searchParams.get('isbn')||'';if(!isbnOk(isbn))return reply({error:'input'},400);
   try{return reply({item:await publisherBook(isbn)})}catch{return reply({error:'publisher_details'},502)}
  }
  if(phase==='detail'){
   const id=u.searchParams.get('id')||'',isbn=u.searchParams.get('isbn')||'';
   if(!/^S\d{12}$/.test(id)||!isbnOk(isbn))return reply({error:'input'},400);
   try{return reply({item:await kyoboDetail(id,isbn)})}catch{return reply({error:'kyobo_detail'},502)}
  }
  const q=(u.searchParams.get('q')||'').trim();
  if(!q||q.length>120)return reply({error:'input'},400);
  try{const item=phase==='basic'?await kyoboBasic(q):await kyoboBook(q);return reply({item})}catch{return reply({error:'kyobo'},502)}
 }
 if(u.pathname==='/api/dongjak'){
  const q=(u.searchParams.get('q')||'').trim(),page=Number(u.searchParams.get('page')||1);
  const branch=u.searchParams.get('branch')||'';
  if(!q||q.length>120||!Number.isInteger(page)||page<1||page>10||(branch&&!Object.hasOwn(pilotBranchCodes,branch)))return reply({error:'input'},400);
  const codes=branch?[pilotBranchCodes[branch]]:catalogCodes;
  try{return reply(await getCatalog(q,page,codes,eligible))}catch(e){const detail=/^catalog (shape|rows|timeout|redirect_mode|tls|dns|connection|network_policy|request_failed|content_type|read_failed|HTTP [0-9]{3})$/.test(e?.message||'')?e.message:(e?.name||'unknown');console.warn('dongjak catalog:',detail);return reply({error:'catalog',reason:detail},502)}
 }
 if(!['/api/books','/api/holdings'].includes(u.pathname))return reply({error:'not_found'},404);
 const key=env?.DATA4LIBRARY_KEY;if(!key)return reply({error:'key'},503);
 try{
  if(u.pathname==='/api/books'){
   const q=(u.searchParams.get('q')||'').trim();
   if(!q||q.length>120)return reply({error:'input'},400);
   const y=await naru(key,'srchBooks',{keyword:q,pageNo:'1',pageSize:'15'}),seen=new Set();
   if(!Array.isArray(y.docs)&&Number(y.numFound??y.resultNum)!==0)throw Error();
   const items=(y.docs||[]).map(x=>x.doc).filter(b=>b&&isbnOk(String(b.isbn13))&&b.bookname&&!seen.has(String(b.isbn13))&&seen.add(String(b.isbn13))).map(b=>({title:b.bookname,author:b.authors,publisher:b.publisher,isbn:String(b.isbn13)}));
   return reply({items});
  }
  const isbn=u.searchParams.get('isbn')||'',area=u.searchParams.get('area')||'';
  if(!isbnOk(isbn)||!Object.hasOwn(districts,area))return reply({error:'input'},400);
  const y=await naru(key,'libSrchByBook',{isbn,region:'11',dtl_region:'11590',pageNo:'1',pageSize:'30'});
  if(!Array.isArray(y.libs)&&Number(y.numFound??y.resultNum)!==0)throw Error();
  const libs=(y.libs||[]).map(x=>x.lib).filter(x=>x&&x.libCode&&x.libName&&eligible(x.libName));
  const items=[];for(let i=0;i<libs.length;i+=6){items.push(...await Promise.all(libs.slice(i,i+6).map(async l=>{
   let state='소장 · 상태 미확인';try{const t=(await naru(key,'bookExist',{isbn13:isbn,libCode:l.libCode})).result;if(t?.hasBook==='N')state='소장 여부 불일치';else if(t?.loanAvailable==='Y'&&t.hasBook==='Y')state='대출 가능';else if(t?.loanAvailable==='N'&&t.hasBook==='Y')state='소장 · 대출 불가'}catch{}
   return {name:l.libName,address:l.address,homepage:l.homepage,state};
  })))}
  items.sort((a,b)=>Number(b.state==='대출 가능')-Number(a.state==='대출 가능')||a.name.localeCompare(b.name,'ko'));
  return reply({items,checked:new Date().toISOString()});
 }catch{return reply({error:'upstream'},502)}
}};

// Allow credential-free reads from the GitHub Pages frontend for only these public lookups.
const pagesOrigin='https://jaybleee.github.io';
const pagesLookups=new Set(['/api/dongjak','/api/kyobo']);
export default {async fetch(request,env){
 const url=new URL(request.url);
 const res=await originalWorker.fetch(request,env);
 if(request.method!=='GET'||request.headers.get('Origin')!==pagesOrigin||!pagesLookups.has(url.pathname))return res;
 const headers=new Headers(res.headers);
 headers.set('Access-Control-Allow-Origin',pagesOrigin);
 headers.append('Vary','Origin');
 return new Response(res.body,{status:res.status,headers});
}};
