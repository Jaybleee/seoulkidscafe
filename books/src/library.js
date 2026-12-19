import {themeCss} from './theme.js';
export const libraryPage=String.raw`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>가족 책장</title><style>
${themeCss}
body{background:var(--paper);color:var(--ink);line-height:1.43}
h2,h3,p,form{margin:0}h2{font-size:1.125rem;line-height:1.25;letter-spacing:-.04em}h3{font-size:.9375rem}
a,button,input,textarea,select{font:inherit}button,a{touch-action:manipulation}a{color:var(--green);text-underline-offset:2px}
button,.button{display:inline-flex;align-items:center;justify-content:center;min-height:34px;gap:4px;padding:4px 8px;border:1px solid var(--control);border-radius:7px;background:var(--soft);color:var(--green);font-size:.8125rem;font-weight:700;cursor:pointer;text-decoration:none;white-space:nowrap}
.primary{min-height:40px;background:#18476a;border-color:#18476a;color:#fff;font-size:.875rem;padding:0 12px}
.tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:8px 0 10px}
.tabs button{min-width:0;min-height:40px;padding:4px 2px;letter-spacing:-.03em;border-color:var(--line);font-size:clamp(.72rem,3.3vw,.86rem)}
.tabs button[aria-selected=true]{background:#18476a;border-color:#18476a;color:#fff}
.panel{border-top:1px solid var(--line);padding:8px 0 0;min-width:0}
.toolbar,.filters,.controls{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.toolbar{justify-content:space-between;margin-bottom:6px}.filters{padding:1px 0 5px}
.filters button{min-height:32px;border-color:var(--line);border-radius:9px;padding:3px 8px}
.filters button[aria-pressed=true]{background:#e9f1f6;border-color:var(--green);font-weight:760}
.sub,.notice{color:var(--dim);font-size:.8125rem;line-height:1.45}
.list{margin-top:5px}.entry{padding:9px 0 6px;border-bottom:1px solid var(--line);overflow-wrap:anywhere}
.entry h3{line-height:1.3;letter-spacing:-.02em}.entry .sub{margin-top:2px}.entry .controls{margin-top:2px}
.list .button,.entry button{min-height:34px;padding:2px 3px;border:0;background:none;color:var(--green);text-decoration:underline;text-underline-offset:2px;border-radius:0}
.placeholder{padding:8px 0 1px;color:var(--dim);font-size:.85rem}
footer{border-top:1px solid var(--line);margin-top:11px;padding-top:7px}
form{display:grid;gap:7px}label{display:block;font-size:.8125rem;font-weight:680}
input,textarea,select{width:100%;min-width:0;color:var(--ink);background:var(--paper);border:1px solid var(--control);padding:6px 8px;border-radius:8px}input,select{min-height:40px}
input[type=checkbox]{min-height:0}input[type=number]{max-width:210px}#panel form button{justify-self:start}
[hidden]{display:none!important}dialog{width:min(100% - 24px,450px);max-height:calc(100% - 32px);padding:12px;background:var(--paper);color:var(--ink);border:1px solid var(--control);border-radius:11px}
.family-help{margin:6px 0;line-height:1.45}.family-tools{display:flex;gap:6px;flex-wrap:wrap;margin:5px 0}.family-tools button,.family-tools a{min-height:44px}.tabs button{font-size:clamp(.72rem,3vw,.87rem);padding-inline:3px;white-space:nowrap}dialog::backdrop{background:#12233377}progress{width:100%;accent-color:var(--green)}
.shelf-tools{display:grid;grid-template-columns:minmax(0,1fr) minmax(6.8rem,auto);gap:5px;margin-top:5px}.shelf-tools input,.shelf-tools select{min-height:38px;font-size:.87rem}.entry .controls{display:flex;gap:6px;flex-wrap:wrap}.entry .controls button,.entry .controls a{min-height:40px}.score{font-size:1.55rem;font-weight:750;margin:2px 0 6px}.notice{margin-top:5px;white-space:pre-line}
</style><body><main>
<header><h1><a href="/" class="home-link" aria-label="동네책찾기 첫 화면">동네책찾기</a></h1><span class="plain-nav" aria-current="page">가족 책장</span></header>
<nav class="tabs" role="tablist" aria-label="가족 책장 메뉴"><button id="t-family" role="tab" aria-controls="panel">가족 책장</button><button id="t-log" role="tab" aria-controls="panel">독서록</button><button id="t-shelf" role="tab" aria-controls="panel">소장 도서</button><button id="t-goal" role="tab" aria-controls="panel">독파 챌린지</button></nav>
<section id="panel" class="panel" role="tabpanel"></section><p id="msg" class="notice" role="status"></p><footer class="sub">가족 연결 중에는 독서록·소장 도서·메모가 공유됩니다. 독파 목표 권수는 이 기기에서 따로 설정할 수 있어요.</footer>
<dialog id="edit" aria-labelledby="editorTitle"><div class="toolbar"><h2 id="editorTitle">책 기록</h2><button id="cancel" type="button">닫기</button></div><form id="bookform"><p id="editor-sharing" class="sub" hidden>이 기록은 연결된 가족 기기에 보여요.</p><label>제목 <input id="title" maxlength="180" required></label><label>저자 <input id="author" maxlength="100"></label><label>ISBN <input id="isbn" maxlength="13" inputmode="numeric" pattern="[0-9]{10}|[0-9]{13}"></label><label>독서 상태 <select id="stage"><option value="want">읽고 싶어요</option><option value="reading">읽는 중</option><option value="done">완독</option></select></label><label>완독일 <input type="date" id="finish"></label><label>메모 <textarea id="note" rows="3" maxlength="3000"></textarea></label><label><input style="width:auto" id="owned" type="checkbox"> 소장 도서에 표시</label><button class="primary" type="submit">저장</button></form></dialog></main>
<script>
const $=id=>document.getElementById(id), keys=['family','log','shelf','goal'], stages={want:'읽고 싶어요',reading:'읽는 중',done:'완독'}, storeKey='my-library-v1';
let db;try{db=JSON.parse(localStorage.getItem(storeKey))||{}}catch{db={}}if(!Array.isArray(db.books))db.books=[];if(!db.goals||typeof db.goals!=='object')db.goals={};
const pane=$('panel'), dlg=$('edit');let current='family',filter='all',editing=null,shelfQuery='',shelfSort='recent',editFamily=null;
const shelfParams=new URLSearchParams(location.search||'');if(shelfParams.get('tab')==='shelf')current='shelf';
const stageFromLink=shelfParams.get('stage');if(Object.hasOwn(stages,stageFromLink)){current='log';filter=stageFromLink}
const tidy=s=>String(s||'').normalize('NFKC').trim().replace(/\s+/g,' ');
function el(t,s,c){const e=document.createElement(t);e.textContent=s||'';if(c)e.className=c;return e}
function button(s,f,c){const b=el('button',s,c);b.type='button';b.onclick=f;return b}
function anchor(s,h){const a=el('a',s,'button');a.href=h;return a}
function save(){try{localStorage.setItem(storeKey,JSON.stringify(db));return true}catch{$('msg').textContent='이 브라우저에서 저장이 막혀 있어요.';return false}}
function day(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function change(k){current=k;filter='all';render()}
keys.forEach((k,i)=>{const t=$('t-'+k);t.onclick=()=>change(k);t.onkeydown=e=>{let n=e.key==='ArrowRight'?(i+1)%keys.length:e.key==='ArrowLeft'?(i+keys.length-1)%keys.length:e.key==='Home'?0:e.key==='End'?keys.length-1:-1;if(n>=0){e.preventDefault();change(keys[n]);$('t-'+keys[n]).focus()}}});
function openBook(book={},owned=false,familyMode=null){editFamily=familyMode;$('editor-sharing').hidden=!familyMode;$('note').maxLength=familyMode?1000:3000;for(const k of ['title','author','isbn'])$(k).readOnly=familyMode==='edit';editing=book.id||null;$('editorTitle').textContent=familyMode==='edit'?'가족 책 기록 수정':familyMode==='add'?'가족 책장에 담기':editing?'책 기록 수정':'책 담기';for(const k of ['title','author','isbn','note'])$(k).value=book[k]||'';$('stage').value=book.stage||'want';$('finish').value=book.finish||'';$('owned').checked=book.owned??owned;$('finish').disabled=$('stage').value!=='done';dlg.showModal();$('title').focus()}
$('stage').onchange=()=>{$('finish').disabled=$('stage').value!=='done';if(!$('finish').disabled&&!$('finish').value)$('finish').value=day()};
$('cancel').onclick=()=>dlg.close();
$('bookform').onsubmit=e=>{e.preventDefault();const title=tidy($('title').value);if(!title)return;const isbn=$('isbn').value.trim(), books=db.books;
 if(!editFamily&&familyState.connected){dlg.close();setFamilyMessage('가족 연결 상태가 바뀌었어요. 책을 다시 열어 주세요.');return}
 if(editFamily){
  if(familyPhase!=='connected'||familyBusy)return;
  const stage=$('stage').value,book={title,author:tidy($('author').value),isbn,stage,finish:stage==='done'?$('finish').value||day():'',note:$('note').value.trim(),owned:$('owned').checked};
  const replace=editFamily==='edit';
  if(!replace&&familyState.items.some(b=>sharedMatch(b,book))){setFamilyMessage('이미 가족 책장에 있는 책이에요.');dlg.close();return}
  dlg.close();void shareChange(book,true,replace);return;
 }
 const same=books.find(b=>b.id!==editing&&(isbn&&b.isbn?b.isbn===isbn:tidy(b.title)===title&&(!b.author||!tidy($('author').value)||tidy(b.author)===tidy($('author').value))));
 if(same){$('msg').textContent='이미 담은 책이라 기존 기록을 열었어요.';dlg.close();openBook(same);return}
 const idx=books.findIndex(b=>b.id===editing), stage=$('stage').value;
 const item={...(idx>=0?books[idx]:{}),id:editing||crypto.randomUUID(),title,author:tidy($('author').value),isbn,stage,finish:stage==='done'?$('finish').value||day():'',note:$('note').value.trim(),owned:$('owned').checked};
 if(idx<0)books.unshift(item);else books[idx]=item;
 if(!save()){if(idx<0)books.shift();return}dlg.close();$('msg').textContent='저장했어요.';if(current==='shelf'&&!item.owned)change('log');else{filter='all';render()}
};
function shelfTools(list){
 const tools=el('div','','shelf-tools'),search=el('input'),sort=el('select');
 search.type='search';search.placeholder='내 책 제목·저자';search.setAttribute('aria-label','내 책 제목 또는 저자 검색');search.value=shelfQuery;
 sort.setAttribute('aria-label','책장 정렬');
 for(const [value,label] of [['recent','최근 담은 순'],['title','제목순'],['done','최근 완독순']]){const option=el('option',label);option.value=value;sort.append(option)}
 sort.value=shelfSort;
 search.oninput=()=>{shelfQuery=search.value;renderShelfList(list)};
 sort.onchange=()=>{shelfSort=sort.value;renderShelfList(list)};
 tools.append(search,sort);return tools;
}
function moveShelfBook(book,stage,list){
 const i=db.books.findIndex(b=>b.id===book.id);if(i<0||!Object.hasOwn(stages,stage)||stage===book.stage)return;
 const next={...book,stage,finish:stage==='done'?(book.finish||day()):''};
 db.books[i]=next;if(!save()){db.books[i]=book;return}
 renderShelfList(list);
 const msg=$('msg');msg.replaceChildren(document.createTextNode((stage==='done'?'오늘 완독':stages[stage])+'으로 변경했어요. '));
 msg.append(button('되돌리기',()=>{
  const index=db.books.findIndex(b=>b.id===book.id);if(index<0||db.books[index]!==next)return;
  db.books[index]=book;if(!save()){db.books[index]=next;return}
  msg.textContent='이전 독서 상태로 돌렸어요.';render();
 },'quiet-action'));
}
function ownershipToggle(b){
 const own=button(b.owned?'소장 해제':'소장 표시',()=>{
  if(familyWritesBlocked())return;
  const next={...b,owned:!b.owned};
  if(familyState.connected){void shareChange(next,true,true);return}
  const i=db.books.findIndex(row=>row.id===b.id);if(i<0)return;
  db.books[i]=next;if(!save()){db.books[i]=b;return}
  setFamilyMessage(next.owned?'소장 도서로 표시했어요.':'소장 표시만 해제했어요. 독서 기록은 남아 있어요.');render();
 });
 own.disabled=familyWritesBlocked();own.setAttribute('aria-pressed',String(b.owned===true));
 own.setAttribute('aria-label',b.title+(b.owned?' 소장 해제':' 소장 표시'));return own;
}
function activeBooks(){return familyState.connected?familyState.items:db.books}
function familyWritesBlocked(){return familyConnection&&(familyPhase==='loading'||familyBusy||familyPhase==='offline'||familyPhase==='pending')}
function renderShelfList(list){
 list.replaceChildren();
 const query=tidy(shelfQuery).toLocaleLowerCase('ko');
 const books=activeBooks().filter(b=>(current==='shelf'?b.owned:filter==='all'||b.stage===filter)&&
   (!query||[b.title,b.author,b.isbn].some(value=>tidy(value).toLocaleLowerCase('ko').includes(query))));
 if(shelfSort==='title')books.sort((a,b)=>a.title.localeCompare(b.title,'ko'));
 if(shelfSort==='done')books.sort((a,b)=>String(b.finish||'').localeCompare(String(a.finish||'')));
 if(!books.length){
  if(query){list.append(el('p','검색에 맞는 책이 없어요.','placeholder'),button('검색 지우기',()=>{shelfQuery='';render();pane.querySelector('input[type="search"]')?.focus()}));return}
  list.append(el('p',current==='shelf'?'소장한 책을 아직 담지 않았어요.':'표시할 독서 기록이 없어요.','placeholder'),anchor('동네책찾기에서 책 찾기','/'));return;
 }
 for(const b of books){
  const box=el('article','','entry'),ct=el('div','','controls'),loan=anchor('빌릴 곳 찾기','/#'+new URLSearchParams({q:/^97[89][0-9]{10}$/.test(b.isbn||'')?b.isbn:b.title}));
  box.append(el('h3',b.title),el('p',[b.author,stages[b.stage],b.finish,b.owned?'소장':''].filter(Boolean).join(' · '),'sub'));
  if(b.note)box.append(el('p',b.note,'notice'));
  const move=stage=>familyState.connected?void shareChange({...b,stage,finish:stage==='done'?day():''},true,true):moveShelfBook(b,stage,list);
  if(b.stage!=='done'){const action=button('오늘 완독',()=>move('done'));action.disabled=familyWritesBlocked();action.setAttribute('aria-label',b.title+' 오늘 완독으로 표시');ct.append(action)}
  if(b.stage==='want'){const action=button('읽기 시작',()=>move('reading'));action.disabled=familyWritesBlocked();action.setAttribute('aria-label',b.title+' 읽기 시작');ct.append(action)}
  const edit=button('수정',()=>familyState.connected?openBook(b,false,'edit'):openBook(b));edit.disabled=familyWritesBlocked();ct.append(ownershipToggle(b),loan,edit);
  box.append(ct);list.append(box);
 }
}
function render(){
 for(const k of keys){const t=$('t-'+k);t.setAttribute('aria-selected',String(k===current));t.tabIndex=k===current?0:-1}pane.setAttribute('aria-labelledby','t-'+current);pane.replaceChildren();
 const head=el('div','','toolbar');pane.append(head);
 if(current==='family'){renderFamilyBooks(head);return}
 if(current==='goal'){
  const year=new Date().getFullYear();head.append(el('h2','올해의 독파 목표'));
  const done=activeBooks().filter(b=>b.stage==='done'&&String(b.finish).startsWith(year+'-')).length, goal=Number(db.goals[year])||0;
  pane.append(el('div',done+'권'+(goal?' / '+goal+'권':''),'score'));if(goal){const bar=el('progress');bar.max=goal;bar.value=Math.min(done,goal);bar.setAttribute('aria-label','올해 독서 목표 진행률');pane.append(bar)}
  const f=el('form'),lbl=el('label',year+'년 목표 권수'),i=el('input'),b=el('button','목표 저장','primary');i.type='number';i.min=1;i.max=999;i.required=true;i.value=goal||'';lbl.append(i);b.type='submit';f.append(lbl,b);f.onsubmit=e=>{e.preventDefault();db.goals[year]=Number(i.value);if(save()){render();$('msg').textContent='목표를 저장했어요.'}};pane.append(f,el('p','독서록에 올해 완독한 책을 기록하면 자동으로 반영돼요.','notice'));return
 }
 head.append(el('h2',current==='log'?'독서 기록':'소장한 책'));
 const add=button(current==='shelf'?'+ 소장 도서':'+ 책 담기',()=>openBook({},current==='shelf',familyState.connected?'add':null),'primary');
 add.disabled=familyWritesBlocked();head.append(add);
 if(familyPhase==='loading'||familyPhase==='pending'||familyPhase==='offline'){
  const info=el('p','공유 책장 연결을 확인해야 변경할 수 있어요.','sub family-help');pane.append(info);
  if(familyPhase==='offline'||familyPhase==='pending')pane.append(button('다시 확인',()=>void refreshFamilyBooks()));
  if(familyPhase==='loading'||!familyState.connected)return;
 }else pane.append(el('p',familyState.connected?'연결된 가족과 같은 기록을 보고 있어요.':'가족 연결 전에는 이 기기에만 저장돼요.','sub family-help'));
 if(current==='log'){const fs=el('div','','filters');for(const [key,label] of Object.entries({all:'전체',...stages})){const b=button(label,()=>{filter=key;render();pane.querySelector('[data-filter="'+key+'"]').focus()});b.dataset.filter=key;b.setAttribute('aria-pressed',String(key===filter));fs.append(b)}pane.append(fs)}
 const list=el('div','','list');
 if(activeBooks().length)pane.append(shelfTools(list));
 pane.append(list);renderShelfList(list);
}
const familyConnection=typeof shelfFamilyClient==='undefined'?null:shelfFamilyClient;
let familyState={connected:false,devices:0,items:[]},familyPhase=familyConnection?'loading':'unavailable',familyBusy=false;
const familySettings='../../week/#saved';
function setFamilyMessage(value){$('msg').textContent=value}
function rerenderFamily(){render()}
async function refreshFamilyBooks(){
 if(!familyConnection||familyBusy)return;
 familyBusy=true;familyPhase='loading';rerenderFamily();
 try{familyState=await familyConnection.readBooks();familyPhase=familyState.connected?'connected':'unconnected'}
 catch(error){familyPhase=error?.code==='PGRST202'?'pending':'offline'}
 finally{familyBusy=false;rerenderFamily()}
}
function sharedFields(b){
 return {title:tidy(b.title).slice(0,180),author:tidy(b.author).slice(0,100),
  isbn:/^\d{10}(?:\d{3})?$/.test(b.isbn||'')?b.isbn:'',
  stage:Object.hasOwn(stages,b.stage)?b.stage:'want',owned:b.owned===true,
  finish:/^\d{4}-\d{2}-\d{2}$/.test(b.finish||'')?b.finish:'',
  note:[...String(b.note||'').trim()].slice(0,1000).join('')}
}
function sharedMatch(a,b){
 if(a.isbn&&b.isbn)return a.isbn===b.isbn;
 return tidy(a.title).toLowerCase()===tidy(b.title).toLowerCase()&&tidy(a.author).toLowerCase()===tidy(b.author).toLowerCase()
}
async function shareChange(book,saved,replace=false){
 if(!familyConnection||familyBusy||!familyState.connected)return;
 familyBusy=true;rerenderFamily();
 try{
  familyState=await familyConnection.setBook(sharedFields(book),saved,{replace});
  familyPhase=familyState.connected?'connected':'unconnected';
  setFamilyMessage(!familyState.connected?'가족 연결이 끊겨 변경하지 못했어요.':saved?(replace?'가족 책장의 기록을 업데이트했어요.':'가족 책장에 공유했어요.'):'가족 책장에서만 뺐어요. 개인 기록은 그대로예요.');
 }catch{familyPhase='offline';setFamilyMessage('변경을 확인하지 못했어요. 다시 확인해 주세요.')}
 finally{familyBusy=false;rerenderFamily()}
}
async function importFamilyBooks(){
 if(!familyConnection||familyBusy||familyPhase!=='connected')return;
 const existing=familyState.items||[], seen=new Set(), rows=db.books.map(sharedFields).filter(b=>{
  const key=b.isbn||tidy(b.title).toLowerCase()+'|'+tidy(b.author).toLowerCase();
  if(!b.title||seen.has(key)||existing.some(it=>sharedMatch(it,b)))return false;
  seen.add(key);return true;
 });
 if(!rows.length){setFamilyMessage('가족 책장에 새로 가져올 책이 없어요.');return}
 if(!confirm('이 브라우저의 책 '+rows.length+'권을 가족 책장에 복사할까요? 연결된 모든 가족 기기에서 독서 상태·소장 여부·완독일·메모(최대 1,000자)도 볼 수 있어요. 기존 공유 기록은 덮어쓰지 않아요.'))return;
 familyBusy=true;rerenderFamily();let done=0;
 try{
  for(const book of rows){
   const received=await familyConnection.setBook(book,true);
   if(!received.connected)throw Error('not_connected');familyState=received;
   done++;setFamilyMessage('가족 책장으로 가져오는 중 · '+done+'/'+rows.length+'권');
  }
  setFamilyMessage(done+'권을 가족 책장에 가져왔어요. 이 기기의 기록은 그대로예요.');
 }catch{familyPhase='offline';setFamilyMessage(done+'/'+rows.length+'권까지 확인했어요. 연결을 다시 확인한 뒤 남은 책을 가져올 수 있어요.')}
 finally{familyBusy=false;rerenderFamily()}
}
function renderFamilyBooks(head){
 head.append(el('h2','가족 책장'));
 if(familyPhase==='connected'){
  const add=button('+ 가족 책 담기',()=>openBook({},false,'add'),'primary');add.disabled=familyBusy;head.append(add);
 }
 const tools=el('div','','family-tools');pane.append(tools);
 if(familyConnection){
  const refresh=button(familyBusy?'확인 중…':'다시 확인',()=>void refreshFamilyBooks());refresh.disabled=familyBusy;tools.append(refresh);
 }
 const status=el('p','','sub family-help');status.setAttribute('role','status');pane.append(status);
 if(familyPhase==='loading'){status.textContent='이 기기의 가족 연결과 공유 목록을 확인 중이에요.';return}
 if(familyPhase==='unconnected'||familyPhase==='unavailable'){
  status.textContent=familyPhase==='unconnected'?'이 브라우저는 가족 목록에 연결되지 않았어요.':'이 화면에서는 가족 연결을 사용할 수 없어요.';
  tools.append(anchor('가족 연결 설정',familySettings));return
 }
 if(familyPhase==='pending'){status.textContent='공유 책장 서버를 준비 중이에요. 내 독서록은 그대로 사용할 수 있어요.';return}
 if(familyPhase==='connected'&&db.books.length){const move=button('가족 책장으로 가져오기',()=>void importFamilyBooks());move.disabled=familyBusy;tools.append(move)}
 if(familyPhase==='offline'){
  status.textContent='연결이 지연되거나 오프라인이에요. 아래 목록은 마지막으로 확인한 내용이며 변경할 수 없어요.';
 }else{
  status.textContent='가족 '+familyState.devices+'대 연결 · 공유한 책 '+(familyState.items?.length||0)+'권';
 }
 pane.append(el('p','가족 책장, 독서록, 소장 도서는 같은 기록을 사용해요. 한 사람이 추가하거나 바꾼 독서 상태·완독일·메모를 연결된 가족이 함께 봅니다.','sub family-help'));
 const list=el('div','','list');pane.append(list);
 const items=Array.isArray(familyState.items)?familyState.items:[];
 if(!items.length){list.append(el('p',familyPhase==='offline'?'이 화면에서 확인된 목록이 아직 없어요.':'공유한 책이 아직 없어요.','placeholder'));if(familyPhase==='connected')tools.append(anchor('동네책찾기에서 책 찾기','../'));return}
 for(const b of items){
  const box=el('article','','entry'),controls=el('div','','controls'),loan=anchor('빌릴 곳 찾기','../#'+new URLSearchParams({q:/^97[89]\d{10}$/.test(b.isbn||'')?b.isbn:b.title}));
  box.append(el('h3',b.title),el('p',[b.author,stages[b.stage],b.finish,b.owned?'소장':''].filter(Boolean).join(' · '),'sub'));
  if(b.note)box.append(el('p',b.note,'notice'));
  const remove=button('가족 책장에서 빼기',()=>{if(confirm('가족 모두의 책장에서 「'+b.title+'」을(를) 뺄까요? 개인 기록은 그대로 남아요.'))void shareChange(b,false)});
  remove.disabled=familyBusy||familyPhase!=='connected';remove.setAttribute('aria-label',b.title+' 가족 책장에서 빼기');
  const sharedEdit=button('공유 기록 수정',()=>openBook(b,false,'edit'));sharedEdit.disabled=familyBusy||familyPhase!=='connected';controls.append(ownershipToggle(b),loan,sharedEdit,remove);box.append(controls);list.append(box)
 }
}
render();
if(familyConnection)void refreshFamilyBooks();
window.addEventListener('focus',()=>{if(!familyBusy&&familyConnection&&!dlg.open)void refreshFamilyBooks()});
const seed=new URLSearchParams(location.hash.slice(1));if(seed.get('title')){change('log');const title=tidy(seed.get('title')).slice(0,180),author=tidy(seed.get('author')).slice(0,100),isbn=/^\d{10}(\d{3})?$/.test(seed.get('isbn')||'')?seed.get('isbn'):'';history.replaceState(null,'','/library');const existing=db.books.find(b=>isbn&&b.isbn?b.isbn===isbn:tidy(b.title)===title&&(!b.author||!author||tidy(b.author)===author));openBook(existing||{title,author,isbn})}
</script></body></html>`;
