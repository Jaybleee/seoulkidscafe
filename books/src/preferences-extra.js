function recommendationHidden(book){return isKnown(book,knownIndex(localStorage))}
function recordKnown(book,reason){
 const title=String(book.title||'').trim().slice(0,200);if(!recKey(title))return false;
 const old=exclusions(localStorage).filter(r=>recKey(r.title)!==recKey(title));
 try{localStorage.setItem(EXCLUSIONS_KEY,JSON.stringify([{title,isbn:book.isbn||'',reason},...old]))}
 catch{$('known-status').textContent='이 브라우저에는 저장하지 못했어요.';return false}
 for(const row of [...document.querySelectorAll('.branch-book,.rec-entry')]){
  if(row.dataset.recKey===recKey(title)||book.isbn&&row.dataset.recIsbn===book.isbn)row.remove();
 }
 $('known-status').textContent='‘'+title+'’을 추천에서 뺐어요.';
 updateKnownAdmin();if(branchWork)writeBranchStatus(branchWork,$('check-picks').disabled);
 return true;
}
function tagRecommendationRow(row,book){row.dataset.recKey=recKey(book.title);row.dataset.recIsbn=book.isbn||'';}
function updateKnownAdmin(){
 const root=$('known-list');root.replaceChildren();
 for(const item of exclusions(localStorage)){
  const row=el('li',item.title+' · '+({read:'이미 읽음',owned:'소장',uninterested:'관심 없음'}[item.reason])),restore=el('button','다시 추천');
  restore.type='button';
  restore.onclick=()=>{
   try{localStorage.setItem(EXCLUSIONS_KEY,JSON.stringify(exclusions(localStorage).filter(r=>recKey(r.title)!==recKey(item.title))))}
   catch{return}
   $('known-status').textContent='제외 표시를 해제했어요. 나의 도서관에 완독·소장 기록이 있으면 계속 제외됩니다.';
   updateKnownAdmin();renderRecommendations();if(branchSlug){branchSetup();checkBranchPicks()}
  };row.append(restore);root.append(row);
 }
}
function setUpKnown(){
 $('known-form').addEventListener('submit',event=>{
  event.preventDefault();
  const box=$('known-title');
  if(recordKnown({title:box.value},$('known-reason').value))box.value='';
 });
 updateKnownAdmin();
 window.addEventListener('storage',event=>{
  if(![SHELF_KEY,EXCLUSIONS_KEY].includes(event.key))return;
  updateKnownAdmin();renderRecommendations();if(branchSlug){branchSetup();checkBranchPicks()}
 });
}
