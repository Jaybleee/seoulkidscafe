const apiRoot='https://nearby-books.jeongbeomlee.chatgpt.site';
const params=new URLSearchParams(location.search);
let branchSlug=params.get('library')||'';
const branchSelect=$('branch-choice'), branchPane=$('branch-picks'), branchPrograms=$('branch-programs');
const branchStatus=$('branch-status'), branchResults=$('branch-list');
let branchControl=null;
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
 branchControl?.abort();$('check-picks').disabled=false;branchStatus.textContent='';branchResults.replaceChildren();
 if(branch)branchStatus.textContent='추천 후보 중 이 도서관에서 현재 대출 가능한 책만 보여드려요.';
}
function isFromWeek(){return params.get('from')==='week'}
branchSelect.addEventListener('change',()=>{
 const next=new URL(location.href);branchSlug=branchSelect.value;
 if(branchSlug)next.searchParams.set('library',branchSlug);else next.searchParams.delete('library');
 history.replaceState(null,'',next);branchSetup();
 if(results.childElementCount&&q.value.trim())$('search').requestSubmit();
 else if(branchSlug)checkBranchPicks();
});
const englishPicks=['The Very Hungry Caterpillar','Brown Bear, Brown Bear, What Do You See?','Dear Zoo',"Where’s Spot?",'Goodnight Moon','We’re Going on a Bear Hunt','The Gruffalo','From Head to Toe'];
const starterPicks=['수박 수영장','알사탕','당근 유치원','달 샤베트','이파라파냐무냐무','사과가 쿵!','채식주의자','불편한 편의점'];
$('check-picks').addEventListener('click',checkBranchPicks);
async function checkBranchPicks(){
 const branch=selectedLibrary(branchSlug);if(!branch)return;
 branchControl?.abort(); const ctrl=branchControl=new AbortController();
 const signal=ctrl.signal, btn=$('check-picks');
 btn.disabled=true;branchResults.replaceChildren();branchStatus.textContent='공식 도서관 목록에서 지금 빌릴 수 있는지 확인 중…';
 let errors=0, matched=0, counter=0;
 const seen=new Set(), picks=(branchSlug==='english-maru'?englishPicks:starterPicks).map(title=>recoPools.flat().find(x=>x.title===title)||{title});
 const tasks=Array.from({length:2},async()=>{while(counter<picks.length&&!signal.aborted&&matched<4){
  const book=picks[counter++];
  try{
   const res=await fetch(apiRoot+'/api/dongjak?'+new URLSearchParams({q:book.title,branch:branchSlug,page:1}),{signal,credentials:'omit'});
   if(!res.ok)throw Error('catalog');
   const data=await res.json(),hit=borrowable(data.books,branch,book);
   if(!hit||signal.aborted||matched>=4||seen.has(book.title))continue;
   seen.add(book.title);matched++;
   const li=el('li'),title=el('button',book.title);title.type='button';title.onclick=()=>openSearch(book.title,{...book,isbn:hit.isbn||book.isbn});
   const a=hit.detail?stateLink('대출 가능',url(new URL('detail.do',catalog),hit.detail),book.title+' 공식 소장정보'):el('span','대출 가능');
   li.append(title,a);branchResults.append(li);
  }catch{if(!signal.aborted)errors++}
 }});
 await Promise.all(tasks);
 if(signal.aborted)return;
 btn.disabled=false;
 branchStatus.textContent=matched?(errors?'대출 가능 '+matched+'권 확인 · 일부 조회 실패':'대출 가능 '+matched+'권 · 도서관 상태는 변동될 수 있어요.'):
 (errors?'대출 상태를 확인하지 못했어요. 다시 확인하거나 제목을 검색해 주세요.':'이번에 확인한 추천 후보에서 대출 가능한 책을 찾지 못했어요. 제목으로도 검색할 수 있어요.');
}
branchSetup();
const incoming=new URLSearchParams(location.hash.slice(1)).get('q');
if(incoming){q.value=incoming.slice(0,120);$('search').requestSubmit()}
else if(branchSlug)checkBranchPicks();
