let feedbackTimer;
function recommendationHidden(book){return isKnown(book,knownIndex(localStorage))}
function tagRecommendationRow(row,book){row.dataset.recKey=recKey(book.title);row.dataset.recIsbn=book.isbn||'';}
function withdrawRecommendation(book){
 for(const row of [...document.querySelectorAll('.branch-book,.rec-entry')]){
  if(row.dataset.recKey!==recKey(book.title)&&!(book.isbn&&row.dataset.recIsbn===book.isbn))continue;
  if(row.refillRecommendation)row.refillRecommendation();
  else row.remove();
 }
 if(branchWork)writeBranchStatus(branchWork,$('check-picks').disabled);
}
function recommendationFeedback(message,action){
 const box=$('rec-feedback'), controls=$('feedback-action');
 $('known-status').textContent=message;controls.replaceChildren();
 if(action){const item=action.href?el('a',action.label):el('button',action.label);
  if(action.href)item.href=action.href;else {item.type='button';item.onclick=action.click}
  controls.append(item);
 }
 box.hidden=false;clearTimeout(feedbackTimer);feedbackTimer=setTimeout(()=>{if(!box.contains(document.activeElement))box.hidden=true;},8500);
}
function undoHidden(book){
 try{localStorage.setItem(EXCLUSIONS_KEY,JSON.stringify(exclusions(localStorage).filter(r=>recKey(r.title)!==recKey(book.title))))}
 catch{recommendationFeedback('이 브라우저에서 변경을 저장하지 못했어요.');return}
 recommendationFeedback('다시 추천에 포함했어요.');
 updateKnownAdmin();renderRecommendations();if(branchSlug){branchSetup();checkBranchPicks()}
}
function recordKnown(book,reason){
 const title=String(book.title||'').trim().slice(0,200);if(!recKey(title))return false;
 const old=exclusions(localStorage).filter(r=>recKey(r.title)!==recKey(title));
 try{localStorage.setItem(EXCLUSIONS_KEY,JSON.stringify([{title,isbn:book.isbn||'',reason},...old]))}
 catch{recommendationFeedback('이 브라우저에는 저장하지 못했어요.');return false}
 withdrawRecommendation(book);updateKnownAdmin();
 recommendationFeedback('추천에서 뺐어요.',{label:'되돌리기',click:()=>undoHidden(book)});
 return true;
}
function saveToMyLibrary(book,stage){
 try{
  const saved=libraryMark(localStorage,book,stage);if(!saved)return false;
  withdrawRecommendation(book);
  recommendationFeedback(saved.stage==='done'?'나의 도서관에 읽은 책으로 저장했어요.':saved.stage==='reading'?'읽는 중 목록에 있어요.':'나의 도서관에 관심책으로 담았어요.',
   {label:'목록 보기',href:'./library/?stage='+saved.stage});
  return true;
 }catch{recommendationFeedback('나의 도서관에 저장하지 못했어요.');return false}
}
function updateKnownAdmin(){
 const panel=$('known-admin'),root=$('known-list');root.replaceChildren();
 const hidden=exclusions(localStorage);panel.hidden=!hidden.length;
 panel.querySelector('summary').textContent='숨긴 추천 '+hidden.length+'권';
 for(const item of hidden){
  const row=el('li',item.title),restore=el('button','되돌리기');restore.type='button';
  restore.onclick=()=>undoHidden(item);row.append(restore);root.append(row);
 }
}
function setUpKnown(){
 updateKnownAdmin();
 window.addEventListener('storage',event=>{
  if(![SHELF_KEY,EXCLUSIONS_KEY].includes(event.key))return;
  updateKnownAdmin();renderRecommendations();if(branchSlug){branchSetup();checkBranchPicks()}
 });
}
