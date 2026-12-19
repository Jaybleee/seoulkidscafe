const apiRoot='https://nearby-books.jeongbeomlee.chatgpt.site';
const params=new URLSearchParams(location.search);
let branchSlug=params.get('library')||'';
const branchSelect=$('branch-choice'), branchPane=$('branch-picks'), branchPrograms=$('branch-programs');
const branchStatus=$('branch-status'), branchResults=$('branch-list');
let branchControl=null,branchWork=null;
for(const [slug,info] of Object.entries(libraries)){const option=el('option',info.name);option.value=slug;branchSelect.append(option)}
function branchAction(label,href){const a=el('a',label);a.href=href;return a}
function branchSetup(){
 const branch=selectedLibrary(branchSlug);if(!branch)branchSlug='';
 branchSelect.value=branchSlug;
 $('recs-title').textContent=branch?'전체 추천 · 대출 상태 미확인':'우리 집 추천책';
 branchPrograms.href=weekLink(branchSlug);
 branchPrograms.textContent=branch?'프로그램 보기':'이번 주 프로그램';
 branchPrograms.setAttribute('aria-label',branch?branch.name+' 프로그램 보기':'이번 주 아이랑 프로그램 보기');
 branchPane.hidden=!branch;
 $('branch-title').textContent=branch?branch.name+'에서 빌릴 책':'';
 $('return-week').hidden=params.get('from')!=='week';
 if(isFromWeek())$('return-week').href=weekLink('',true);
 branchControl?.abort();const button=$('check-picks');button.disabled=false;button.textContent='대출 가능한 추천책 확인';branchStatus.textContent='';branchResults.replaceChildren();
 branchWork=branch?{picks:branchCandidates(branchSlug),next:0,matched:0,seen:new Set(),errors:0}:null;
 if(branch)branchStatus.textContent='추천 후보 '+branchWork.picks.length+'권 중 이 도서관에서 대출 가능한 책을 찾아요.';
}
function isFromWeek(){return params.get('from')==='week'}
branchSelect.addEventListener('change',()=>{
 const next=new URL(location.href);branchSlug=branchSelect.value;
 if(branchSlug)next.searchParams.set('library',branchSlug);else next.searchParams.delete('library');
 history.replaceState(null,'',next);branchSetup();
 if(results.childElementCount&&q.value.trim())$('search').requestSubmit();
 else if(branchSlug)checkBranchPicks();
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
 const all=recoPools.flat();
 if(slug==='english-maru')return englishBranchPicks.slice();
 const starter=Object.entries(fallbackReasons).map(([title,reason])=>({...all.find(x=>x.title===title),title,reason}));
 const mixed=[], order=[3,4,0,2,1], max=Math.max(...recoPools.map(lane=>lane.length));
 for(let i=0;i<max;i++)for(const lane of order)if(recoPools[lane][i])mixed.push(recoPools[lane][i]);
 const seen=new Set();
 return [...starter,...mixed].filter(b=>{const key=catalogKey(b.title);if(!key||seen.has(key))return false;seen.add(key);return true});
}
function directLinkFor(row,preferred=''){
 const slug=preferred||Object.keys(libraries).find(key=>branchMatch(row.name,libraries[key]))||'';
 const target=directLoanLink(row,catalogCodes,slug);
 if(!target)return null;
 const explanation=target.kind==='detail'?'공식 소장 상세':'공식 도서관 검색 결과';
 return stateLink('대출 가능',target.href,[row.title,row.name,explanation].filter(Boolean).join(' '));
}
$('check-picks').addEventListener('click',checkBranchPicks);
async function checkBranchPicks(){
 const slug=branchSlug,branch=selectedLibrary(slug);if(!branch||!branchWork)return;
 if(branchWork.next>=branchWork.picks.length)branchSetup();
 const work=branchWork;branchControl?.abort();const ctrl=branchControl=new AbortController();
 const signal=ctrl.signal,btn=$('check-picks');
 const end=Math.min(work.next+(work.next===0?8:12),work.picks.length),initial=work.next;
 btn.disabled=true;btn.textContent='대출 확인 중…';
 const status=running=>{
  const lead=work.matched?'대출 가능 '+work.matched+'권':running?'대출 가능 여부 확인 중':'이번까지 확인한 후보에서 대출 가능한 책을 찾지 못했어요.';
  branchStatus.textContent=lead+' · 후보 '+work.next+'/'+work.picks.length+'권'+(work.errors?' · 일부 조회 실패':'')+(running?' · 더 확인 중':'');
 };
 const clicked=new Set();
 const tasks=Array.from({length:2},async()=>{while(work.next<end&&!signal.aborted){
  const book=work.picks[work.next++];
  try{
   const res=await fetch(apiRoot+'/api/dongjak?'+new URLSearchParams({q:book.query||book.title,branch:slug,page:1}),{signal,credentials:'omit'});
   if(!res.ok)throw Error('catalog');
   const data=await res.json(),hit=borrowable(data.books,branch,book);
   if(!hit||signal.aborted||work.seen.has(book.title))continue;
   work.seen.add(book.title);work.matched++;
   const li=el('li','','branch-book'),title=el('button',book.title);title.type='button';title.onclick=()=>openSearch(book.query||book.title,{...book,isbn:hit.isbn||book.isbn});
   const a=directLinkFor(hit,slug);
   li.append(title,a||el('span','대출 가능'),recommendationReason(book));branchResults.append(li);
  }catch{if(!signal.aborted)work.errors++}
  finally {if(!signal.aborted){clicked.add(book.title);status(clicked.size<end-initial)}}
 }});
 status(true);await Promise.all(tasks);
 if(signal.aborted)return;
 btn.disabled=false;btn.textContent=work.next<work.picks.length?'대출 가능한 책 더 찾기':'처음부터 다시 확인';
 status(false);
}
branchSetup();
const incoming=new URLSearchParams(location.hash.slice(1)).get('q');
if(incoming){q.value=incoming.slice(0,120);$('search').requestSubmit()}
else if(branchSlug)checkBranchPicks();
