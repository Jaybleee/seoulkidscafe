let feedbackTimer;
function recommendationHidden(book){return isKnown(book,knownIndex(localStorage))||isKnown(book,familyKnown)}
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
function rememberShared(snapshot){
 familyKnown=new Set((snapshot?.items||[]).flatMap(b=>[recKey(b.title),b.isbn]).filter(Boolean));
}
async function saveToMyLibrary(book,stage){
 try{
  const shared=await finderFamilyClient?.readBooks();let saved;
  if(shared?.connected){
   const old=shared.items.find(b=>book.isbn&&b.isbn?book.isbn===b.isbn:
    recKey(b.title)===recKey(book.title)&&(!book.author||!b.author||recKey(b.author)===recKey(book.author)));
   const next={...old,title:old?.title||book.title,author:old?.author||book.author,isbn:old?.isbn||(old?"":book.isbn),
    stage:stage==='done'?'done':old?.stage||'want',owned:stage==='owned'||old?.owned===true};
   if(stage==='done'&&!old?.finish){
    const today=new Date();next.finish=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
   }
   const result=await finderFamilyClient.setBook(next,true,{replace:!!old});
   if(!result.connected)throw Error('not_connected');rememberShared(result);saved=next;
  }else{
   saved=libraryMark(localStorage,book,stage);if(!saved)return false;
  }
  withdrawRecommendation(book);
  const destination=shared?.connected?'가족 책장':'이 기기의 책장';
  recommendationFeedback(destination+'에 '+(stage==='owned'?'소장 도서로':saved.stage==='done'?'완독한 책으로':saved.stage==='reading'?'읽는 중으로':'관심책으로')+' 저장했어요.',
   {label:'목록 보기',href:'./library/'+(stage==='owned'?'?tab=shelf':'?stage='+saved.stage)});
  return true;
 }catch{recommendationFeedback('책장에 저장하지 못했어요. 연결을 확인한 뒤 다시 시도해 주세요.');return false}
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
