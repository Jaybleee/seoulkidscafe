const apiRoot='https://nearby-books.jeongbeomlee.chatgpt.site';
const params=new URLSearchParams(location.search);
let branchSlug=params.get('library')||'';
const branchSelect=$('branch-choice'), branchPane=$('branch-picks'), branchPrograms=$('branch-programs');
const branchStatus=$('branch-status'), branchResults=$('branch-list'), branchDetail=$('branch-book-detail');
let closeBranchDetail=null;
let branchControl=null,branchWork=null;
const collectionUrl='https://raw.githubusercontent.com/Jaybleee/seoulkidscafe/program-feed/week/programs.json';
let discoveryFeed=null;
const getJson=(u,timeout)=>fetch(u,{credentials:'omit',signal:AbortSignal.timeout(timeout)}).then(r=>r.ok?r.json():null).catch(()=>null);
const discoveryReady=Promise.all([getJson('./discoveries-seed.json',3500),getJson(collectionUrl,4500)])
 .then(([seed,remote])=>{
   const live=remote?.bookRecommendations;
   const byLibrary={},sourceStatus={...seed?.sourceStatus,...live?.sourceStatus};
   for(const slug of Object.keys(libraries)){
    const found=new Map();
    for(const item of [...normalizeDiscoveries(seed,slug),...normalizeDiscoveries(live,slug)])
      found.set(recKey(item.title),item);
    byLibrary[slug]=[...found.values()];
   }
   discoveryFeed={version:1,byLibrary,sourceStatus};
 });

for(const [slug,info] of Object.entries(libraries)){const option=el('option',info.name);option.value=slug;branchSelect.append(option)}
function branchAction(label,href){const a=el('a',label);a.href=href;return a}
function branchSetup(){
 const branch=selectedLibrary(branchSlug);if(!branch)branchSlug='';
 const visit=$('branch-visit');visit.hidden=!branch;visit.open=false;
 if(branch){
  const place={...placesExtra.find(p=>p.id===branch.place),...placeCorrections[branch.place]};
  $('branch-address').textContent=place.address||'자세한 주소는 공식 안내에서 확인해 주세요.';
  $('branch-map').href='https://map.naver.com/p/search/'+encodeURIComponent(branch.name);
  $('branch-official').hidden=!place.url;if(place.url)$('branch-official').href=place.url;
 }
 branchSelect.value=branchSlug;
 $('recs-title').textContent=branch?'전체 추천 · 대출 상태 미확인':'우리 집 추천책';
 branchPrograms.hidden=!branch;branchPrograms.href=weekLink(branchSlug);
 branchPrograms.textContent=branch?'프로그램 보기':'이번 주 프로그램';
 branchPrograms.setAttribute('aria-label',branch?branch.name+' 프로그램 보기':'이번 주 아이랑 프로그램 보기');
 branchPane.hidden=!branch;
 $('branch-title').textContent=branch?branch.name+'에서 빌릴 책':'';
 const weekNav=document.querySelector('.suite-link--week');
 if(weekNav&&params.get('from')==='week')weekNav.href=weekLink('',true);
 branchControl?.abort();branchControl=null;const button=$('check-picks');button.disabled=false;setBranchButton('추천 확인','대출 가능한 추천책 확인');branchStatus.textContent='';closeBranchDetail?.();
 for(const frame of branchResults.querySelectorAll('.rec-cover'))recommendationCoverObserver?.unobserve(frame);
 branchResults.replaceChildren();branchResults.hidden=true;branchResults.scrollLeft=0;
 renderFresh(branchSlug);
 branchWork=branch?{picks:branchCandidates(branchSlug),next:0,target:0,seen:new Set(),errors:0}:null;
 if(branch){
  const fresh=normalizeDiscoveries(discoveryFeed,branchSlug);
  const update=discoveryFeed?.sourceStatus?.[branchSlug]?.checkedAt||discoveryFeed?.sourceStatus?.[branchSlug]?.checked||'';
  branchStatus.textContent='추천 후보 '+branchWork.picks.length+'권 중 대출 가능한 책을 찾아요.'+
    (fresh.length?' · 신착 누적 '+fresh.length+'권'+(/^\d{4}-\d{2}-\d{2}/.test(update)?' · '+update.slice(0,10)+' 확인':''):'');
 }

}

function compactBranchRow(book,availability=null){
 const row=el('li','','rec-entry compact-branch-row');
 const info=recommendationReason(book);
 info.classList.add('inline-reason');
 const label=info.querySelector('summary');
 label.textContent=book.title;
 label.setAttribute('aria-label',book.title+' 추천 이유');
 const search=el('button','책 정보','open-book');search.type='button';search.setAttribute('aria-label','책 정보 보기');
 search.onclick=()=>openSearch(book.query||book.title,book);
 info.querySelector('.known-actions')?.prepend(search);
 tagRecommendationRow(row,book);row.append(info);
 if(availability)row.append(availability);
 return row;
}
function branchCoverCard(book,availability,work){
 const row=el('li','','branch-cover-card');
 tagRecommendationRow(row,book);
 const tile=el('button','','rec-entry rec-trigger');tile.type='button';
 tile.setAttribute('aria-label',book.title+' 추천 이유');
 tile.setAttribute('aria-controls',branchDetail.id);
 tile.setAttribute('aria-expanded','false');
 const frame=recommendationCover(book);
 tile.append(frame,el('span',book.title,'item-label'));
 function close(){
  tile.setAttribute('aria-expanded','false');branchDetail.hidden=true;branchDetail.replaceChildren();closeBranchDetail=null;
 }
 tile.onclick=()=>{
  const wasOpen=tile.getAttribute('aria-expanded')==='true';closeBranchDetail?.();
  if(wasOpen)return;
  tile.setAttribute('aria-expanded','true');
  branchDetail.replaceChildren(el('h3',book.title,'rec-drawer-title'),recommendationBody(book,true));
  branchDetail.hidden=false;closeBranchDetail=close;
 };
 row.refillRecommendation=()=>{
  const focused=row.contains(document.activeElement)||tile.getAttribute('aria-expanded')==='true'&&branchDetail.contains(document.activeElement);
  const next=row.nextElementSibling||row.previousElementSibling;
  if(tile.getAttribute('aria-expanded')==='true')close();
  recommendationCoverObserver?.unobserve(frame);
  refillBranchRow(row,work);
  if(focused)(next?.querySelector('button')||$('check-picks')).focus({preventScroll:true});
 };
 availability.classList.add('branch-cover-availability');
 // The tile carries the recommendation identity so the existing hide/save flow can find it.
 tagRecommendationRow(tile,book);tile.refillRecommendation=row.refillRecommendation;
 row.append(tile,availability);
 return row;
}
function setBranchButton(short,accessible){
 const button=$('check-picks');button.textContent=short;button.setAttribute('aria-label',accessible);
}
function renderFresh(slug){
 const panel=$('fresh-panel'),list=$('fresh-list'),more=$('fresh-more');
 const fresh=mergeCandidates(normalizeDiscoveries(discoveryFeed,slug),[],knownIndex(localStorage));
 list.replaceChildren();let index=0,remaining=fresh.length;
 function refresh(){
  panel.hidden=!remaining;
  $('fresh-title').textContent='신착 후보 '+remaining+'권 보기';
  more.hidden=index>=fresh.length;
 }
 function nextRow(){
  while(index<fresh.length){
   const b=fresh[index++];if(recommendationHidden(b))continue;
   const row=compactBranchRow(b);
   row.refillRecommendation=()=>{
    remaining--;const next=nextRow();
    if(next)row.replaceWith(next);else row.remove();
    refresh();
   };
   return row;
  }
 }
 function append(){for(let i=0;i<6;i++){const row=nextRow();if(!row)break;list.append(row)}refresh()}
 more.onclick=append;append();
}

branchSelect.addEventListener('change',()=>{
 if(branchSelect.value===bookView.branch)return;
 visitBookView({...bookView,branch:branchSelect.value});
});
const fallbackReasons={
 '수박 수영장':'수박 한 통이 수영장이 되는 상상놀이. 그림 속에서 물놀이하는 모습을 찾아보며 읽기 좋아요.',
 '알사탕':'알사탕을 먹은 뒤 들려오는 속마음을 따라가요. 아이와 “이 친구는 어떤 마음일까?”를 나누기 좋아요.',
 '당근 유치원':'새 선생님이 낯선 아이가 조금씩 마음을 여는 이야기라, 새 학기 이야기를 꺼내기 좋아요.',
 '달 샤베트':'더운 밤에 달이 녹는 상상에서 시작해요. 아이와 달로 또 무엇을 만들지 이야기해 보세요.',
 '이파라파냐무냐무':'괴물의 말을 오해하면서 벌어지는 그림책. 같은 말도 다르게 들릴 수 있다는 걸 함께 이야기해 볼 수 있어요.',
 '사과가 쿵!':'한 개의 사과를 여러 동물이 나눠 먹어요. 반복되는 동물 이름과 먹는 소리를 아이와 따라 하기 좋아요.',
 '채식주의자':'한 사람의 선택을 세 인물의 시선으로 되짚는 소설이라 읽고 나서 토론할 지점이 많아요.',
 '불편한 편의점':'편의점을 오가는 사람들의 이야기가 짧은 장으로 이어져 틈틈이 읽기 좋아요.'
};
function branchCandidates(slug){
 const all=recoPools.flat(),fresh=normalizeDiscoveries(discoveryFeed,slug),index=knownIndex(localStorage);
 if(slug==='english-maru')return mergeCandidates(fresh,englishBranchPicks,index);
 const starter=Object.entries(fallbackReasons).map(([title,reason])=>({...all.find(x=>x.title===title),title,reason}));
 const mixed=[], order=[3,4,0,2,1,6,7], max=Math.max(...recoPools.map(lane=>lane.length));
 for(let i=0;i<max;i++)for(const lane of order)if(recoPools[lane]?.[i])mixed.push(recoPools[lane][i]);
 return mergeCandidates(fresh,[...starter,...mixed],index);
}
function directLinkFor(row,preferred='',label='대출 가능'){
 const slug=preferred||Object.keys(libraries).find(key=>branchMatch(row.name,libraries[key]))||'';
 const target=directLoanLink(row,catalogCodes,slug);
 if(!target)return null;
 const explanation=target.kind==='detail'?'공식 소장 상세':'공식 도서관 검색 결과';
 return stateLink(label,target.href,[row.title,row.name,explanation].filter(Boolean).join(' '));
}
$('check-picks').addEventListener('click',checkBranchPicks);
function refillBranchRow(row,work){
 work.target=Math.max(work.target,branchResults.children.length);
 row.remove();
 if(!$('check-picks').disabled&&work.next<work.picks.length)checkBranchPicks(null,true);
}
function writeBranchStatus(work,running){
 const count=branchResults.children.length;branchResults.hidden=!count;
 const lead=count?'대출 가능 '+count+'권':running?'대출 가능 여부 확인 중':'이번까지 확인한 후보에서 대출 가능한 책을 찾지 못했어요.';
 const fresh=normalizeDiscoveries(discoveryFeed,branchSlug).length;
 branchStatus.textContent=lead+' · 후보 '+work.next+'/'+work.picks.length+'권'+(fresh?' · 신착 누적 '+fresh+'권':'')+(work.errors?' · 일부 조회 실패':'')+(running?' · 더 확인 중':'');
}
async function checkBranchPicks(_event,refill=false){
 const slug=branchSlug,branch=selectedLibrary(slug);if(!branch||!branchWork||$('check-picks').disabled)return;
 if(branchWork.next>=branchWork.picks.length){if(refill)return;branchSetup()}
 const work=branchWork;
 const tried=new Set(work.picks.slice(0,work.next).map(b=>recKey(b.title)));
 work.picks=[...work.picks.slice(0,work.next),...branchCandidates(slug).filter(b=>!tried.has(recKey(b.title)))];
 if(!work.picks.length){branchStatus.textContent='이미 읽었거나 소장한 책을 제외하니 남은 추천 후보가 없어요.';return;}
 const ctrl=branchControl=new AbortController();
 const signal=ctrl.signal,btn=$('check-picks');
 const end=Math.min(work.next+(work.next===0?8:12),work.picks.length);
 btn.disabled=true;setBranchButton('확인 중…','대출 확인 중');
 const status=running=>writeBranchStatus(work,running);
 const tasks=Array.from({length:refill?1:2},async()=>{while(work.next<end&&!signal.aborted&&(!refill||branchResults.children.length<work.target)){
  const book=work.picks[work.next++];
  try{
   if(recommendationHidden(book))continue;
   const res=await fetch(apiRoot+'/api/dongjak?'+new URLSearchParams({q:book.query||book.title,branch:slug,page:1}),{signal,credentials:'omit'});
   if(!res.ok)throw Error('catalog');
   const data=await res.json(),hit=borrowable(data.books,branch,book);
   if(!hit||signal.aborted||work.seen.has(book.title)||recommendationHidden(book))continue;
   work.seen.add(book.title);
   const a=directLinkFor(hit,slug);
   const row=branchCoverCard({...book,isbn:hit.isbn||book.isbn},a||el('span','대출 가능','quiet'),work);
   branchResults.append(row);
  }catch{if(!signal.aborted)work.errors++}
  finally {if(!signal.aborted)status(true)}
 }});
 status(true);await Promise.all(tasks);
 if(signal.aborted)return;
 btn.disabled=false;
 if(work.next<work.picks.length)setBranchButton('더 찾기','대출 가능한 책 더 찾기');else setBranchButton('다시 확인','처음부터 다시 확인');
 if(!refill&&work.target>branchResults.children.length&&work.next<work.picks.length)return checkBranchPicks(null,true);
 work.target=0;status(false);
}
// A search is a browser history entry, even though it renders on this page.
const viewScroll=new Map();
const backButton=$('book-back');
function readBookView(){
 const url=new URL(location.href),linkSearch=new URLSearchParams(url.hash.slice(1));
 const term=(linkSearch.get('q')||'').trim().slice(0,120),branch=selectedLibrary(url.searchParams.get('library'))?url.searchParams.get('library'):'';
 const saved=history.state?.bookView;
 if(saved?.id&&saved.term===term&&saved.branch===branch)return saved;
 return {id:crypto.randomUUID(),term,branch,book:null,previous:false};
}
let bookView=readBookView(), viewRevision=0;
function visitBookView({term,branch,book}){
 if(term===bookView.term&&branch===bookView.branch){
  if(term){bookView={...bookView,book:book||bookView.book};history.replaceState({bookView},'');showBookView(bookView,true)}
  return;
 }
 viewScroll.set(bookView.id,window.scrollY);
 const url=new URL(location.href);
 if(branch)url.searchParams.set('library',branch);else url.searchParams.delete('library');
 url.hash=term?new URLSearchParams({q:term}).toString():'';
 bookView={id:crypto.randomUUID(),term,branch,book:book||null,previous:true};
 history.pushState({bookView},'',url);
 showBookView(bookView,true);
}
function openSearch(term,book){visitBookView({term,branch:bookView.branch,book})}
function showBookView(view,newEntry=false){
 const revision=++viewRevision;
 if(branchSlug!==view.branch){
  branchSlug=view.branch;branchSetup();
 }else if(!view.term){branchPane.hidden=!branchSlug}
 // Keep the recommendation list and its expanded sections when leaving search.
 backButton.hidden=!view.term;
 const admin=$('known-admin');
 q.value=view.term;
 const restore=()=>{if(revision===viewRevision)window.scrollTo(0,newEntry?0:viewScroll.get(view.id)||0)};
 if(view.term){
  branchPane.hidden=true;admin.hidden=true;
  const pending=view.book?displaySearch(view.term,view.book):submitBookSearch(view.term,displaySearch);
  restore();if(!newEntry&&viewScroll.get(view.id))Promise.resolve(pending).then(restore,restore);
 }else{
  kyRequest?.abort();job++;results.replaceChildren();status.textContent='';$('chips').hidden=false;
  updateKnownAdmin();
  const slug=branchSlug;
  if(slug)discoveryReady.then(()=>{if(revision===viewRevision&&!branchControl&&branchSlug===slug){branchSetup();checkBranchPicks()}});
  requestAnimationFrame(restore);
 }
}
window.addEventListener('popstate',()=>{
 viewScroll.set(bookView.id,window.scrollY);
 bookView=readBookView();showBookView(bookView);
});
backButton.onclick=()=>{
 if(bookView.previous){history.back();return}
 const url=new URL(location.href);url.hash='';
 bookView={...bookView,term:'',book:null};
 history.replaceState({bookView},'',url);showBookView(bookView,true);
};
if('scrollRestoration' in history)history.scrollRestoration='manual';
history.replaceState({bookView},'');
const recoLaneChoice=$('rec-lane-choice');
const allLanes=el('option','모든 분야');allLanes.value='all';recoLaneChoice.append(allLanes);
for(const lane of [0,6,7,1,2,3,4,5]){
 const option=el('option',recLaneLabels[lane]);option.value=lane;recoLaneChoice.append(option);
}
recoLaneChoice.onchange=()=>$('rec-list').dataset.activeLane=recoLaneChoice.value;
branchSetup();setUpKnown();showBookView(bookView);

discoveryReady.then(()=>{if(branchSlug)renderFresh(branchSlug)});

if(finderFamilyClient)finderFamilyClient.readBooks().then(snapshot=>{if(!snapshot.connected)return;rememberShared(snapshot);if(!$('chips').hidden)renderRecommendations()}).catch(()=>{});
