import {ACTION_ORDER,eventStatus,rankActionable} from "./availability.mjs?v=1";
const familyEnabled=false;
import {libraryBySlug,libraryByPlace,bookHref,weekHash,BOOK_RETURN_KEY} from "../week/library-bridge.mjs";
import {seoulDay,validDay,addDays,weekDays,dateBuckets} from "../week/calendar.mjs";
import {swipeMotion} from "../week/swipe-motion.mjs";
import {enableSwipeTabs} from "../week/swipe-tabs.mjs?v=2";
import {autoHideTabs} from "../week/scroll-tabs.mjs";
import {createFamilyClient,isolateItems,validInvite,inviteFromHash,familyInviteState,familyDisplayName} from "../week/family-sync.mjs?v=4";
import {nearbyDistricts,sourceNames,officialChannels,dongjakChannels} from "../week/regional-sources.mjs?v=2";
import {topics,tagsFor,matchesProgramQuery,cleanYears,cleanDistrict,rankPrograms,yearOf,orderPlaces,PROGRAM_ORDERS as LIVE_PROGRAM_ORDERS,PLACE_ORDERS} from "../week/recommend.mjs?v=6";
import {combineFeeds,trustedNotice} from "../week/feed.mjs?v=6";
import {placesExtra,snapshot,placeCorrections} from "../week/config.mjs?v=2";
import {mountMap,frameSearchMatches,searchPreferred} from "../week/map.mjs?v=mobile-5";
import {FAVORITES_KEY,sources,convert,placeSummary,hasPin,filtered,naverLink,availableEvents} from "../week/model.mjs?v=2";
const PROGRAM_ORDERS=[ACTION_ORDER,...LIVE_PROGRAM_ORDERS];
const previewStorage={getItem:k=>localStorage.getItem("week-dev:"+k),setItem:(k,v)=>localStorage.setItem("week-dev:"+k,v),removeItem:k=>localStorage.removeItem("week-dev:"+k)};
const root=document.querySelector("#main"), dlg=document.querySelector("#dialog"),detail=document.querySelector("#detail"),toast=document.querySelector("#toast");
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const read=key=>{try{const v=JSON.parse(previewStorage.getItem(key)||"[]");return new Set(Array.isArray(v)?v.filter(x=>typeof x==="string"):[])}catch{return new Set()}};
const F=read(FAVORITES_KEY), E=read("kidsWeekEventFavorites");
const save=(k,set)=>{try{previewStorage.setItem(k,JSON.stringify([...set]));return true}catch{return false}};
const sync=familyEnabled?createFamilyClient():null;
let family={connected:false,items:[],devices:0,name:"",canName:false},familyBusy=false,inviteCode="",createdInvite="",syncHadError=false,familyManageOpen=false;
const familyMarker="kidsWeekFamilyLinked";
function rememberFamily(on){try{if(on)previewStorage.setItem(familyMarker,"1");else previewStorage.removeItem(familyMarker)}catch{}}
function wasLinked(){try{return previewStorage.getItem(familyMarker)==="1"}catch{return false}}
let familyStatusReady=!wasLinked();
function loadFamilyInvite(){
 const code=inviteFromHash(location.hash);
 if(code)inviteCode=code;
}
function clearFamilyInvite(){
 inviteCode="";
 if(inviteFromHash(location.hash))history.replaceState(history.state,"","#saved");
}
const normalizeFamily=data=>({connected:data?.connected===true,items:isolateItems(data?.items),devices:Number(data?.devices)||0,name:familyDisplayName(data?.name)||"",canName:Boolean(data&&Object.hasOwn(data,"name"))});
function renderFamilyBadge(){
 const badge=document.querySelector("#family-badge");
 if(!badge)return;
 if(!familyEnabled){badge.textContent="개발판";badge.title="운영판·가족 공유 데이터와 분리된 미리보기";return}
 const pending=wasLinked()&&!familyStatusReady;
 badge.textContent=family.connected?(family.name||"가족 연결됨")+(syncHadError?" · 확인 필요":""):pending?"가족 연결 확인 중":"가족 미연결";
 badge.dataset.connected=String(family.connected&&!syncHadError);
 badge.title=family.connected?badge.textContent+" · "+family.devices+"대":badge.textContent;
}
function setFamily(data){
 family=normalizeFamily(data);familyStatusReady=true;
 rememberFamily(family.connected);
 const fs=family.connected?family.items.filter(x=>x.kind==="place").map(x=>x.id):read(FAVORITES_KEY);
 const es=family.connected?family.items.filter(x=>x.kind==="event").map(x=>x.id):read("kidsWeekEventFavorites");
 F.clear();E.clear();for(const x of fs)F.add(x);for(const x of es)E.add(x);
}
function familyPanel(){
 if(!sync)return "";
 const section='<section class="family-panel" aria-label="가족 즐겨찾기">';
 const head='<div class="family-bar"><div class="family-label"><strong>가족 즐겨찾기</strong>';
 const disabled=familyBusy?" disabled":"";
 const invitation=familyInviteState(inviteCode,family.connected,familyStatusReady);
 const action=(key,label,full=label,attrs="")=>'<button type="button" class="family-text-action" data-family-action="'+key+'" aria-label="'+esc(full)+'"'+attrs+disabled+'>'+esc(label)+'</button>';
 if(!family.connected){
  const existing=wasLinked();
  return section+head+(inviteCode?'<span class="family-state">초대 도착</span>':existing&&!syncHadError?'<span class="family-state">연결 확인 중</span>':"")+'</div><div class="family-controls">'+
   (invitation==="accept"?action("join","초대 수락"):existing?action("retry","다시 확인","연결 다시 확인"):action("create","가족 목록 만들기"))+'</div></div>'+
   (syncHadError?'<p class="meta family-note">서버에 연결하지 못했어요. 기존 목록은 이 기기에 남아 있어요.</p>':"")+'</section>';
 }
 return section+head+'<span class="family-state" aria-label="연결된 기기 '+family.devices+'대">'+family.devices+'대</span></div><div class="family-controls">'+
 '<a class="family-text-action" href="../books/library/">가족 책장</a>'+(invitation!=="conflict"?action("invite","초대","초대 링크 만들기"):"")+action("toggle-manage","관리","관리",' aria-expanded="'+familyManageOpen+'" aria-controls="family-management"')+'</div></div>'+
 (syncHadError?'<p class="meta family-note">갱신을 확인하지 못했어요. 관리에서 새로고침할 수 있어요.</p>':"")+
 (invitation==="conflict"?'<div class="family-options"><p class="meta family-note">이 브라우저는 이미 다른 가족 목록에 연결돼 있어 새 초대를 바로 수락할 수 없어요.</p><div class="links"><button class="quiet" data-family-action="confirm-leave"'+disabled+'>기존 연결 확인</button><button class="quiet" data-family-action="discard-incoming"'+disabled+'>초대 닫기</button></div></div>':"")+
 (createdInvite?'<div class="family-invite"><p class="meta">24시간 안에 한 브라우저에서만 수락할 수 있어요. 가족에게만 보내 주세요.</p><input type="text" aria-label="가족 초대 링크" readonly value="'+esc(createdInvite)+'">'+
 action("copy","복사")+action("dismiss-invite","닫기","초대 링크 표시 닫기")+'</div>':'')+
 '<div id="family-management" class="family-options"'+(familyManageOpen?'':' hidden')+'>'+
 (family.canName?'<form id="family-name-form" class="family-name-form"><label for="family-name">가족 이름</label><input type="text" id="family-name" name="name" maxlength="24" value="'+esc(family.name)+'" placeholder="예: 우리 가족"'+disabled+'><button class="quiet" type="submit"'+disabled+'>저장</button></form>':"")+
 '<div class="links"><button class="quiet" data-family-action="import"'+disabled+'>이 기기의 기존 즐겨찾기 합치기</button><button class="quiet" data-family-action="retry"'+disabled+'>새로고침</button><button class="quiet" data-family-action="confirm-leave"'+disabled+'>연결 끊기</button></div></div></section>';
}
function repaintFamilyPanel(focusKey){
 const panel=root.querySelector(".family-panel");if(!panel)return;
 panel.outerHTML=familyPanel();
 root.querySelector('.family-panel [data-family-action="'+focusKey+'"]')?.focus({preventScroll:true});
}
function repaintFamily(){
 renderFamilyBadge();
 if(tab==="map"){showMapList(only);focusPlace(find(pick),{pan:false})}else if(!dlg.open)render();
}
async function refreshFamily(showError=false){
 if(!sync||familyBusy||(!wasLinked()&&!showError))return;
 familyBusy=true;let changed=false;
 try{
  const fresh=normalizeFamily(await sync.read());changed=JSON.stringify(fresh)!==JSON.stringify(family)||syncHadError||!familyStatusReady;
  if(changed){setFamily(fresh);syncHadError=false;}
 }catch{if(showError)msg("가족 목록을 불러오지 못했어요. 다시 시도해 주세요.");changed=!syncHadError;syncHadError=true;}
 finally{familyBusy=false;if(changed)repaintFamily();}
}
function familyError(error){
 const message=String(error?.message||"");
 if(message.includes("invalid_family_name"))return "가족 이름은 24자 이내로 입력해 주세요.";
 if(message.includes("invalid_invite"))return "초대가 만료됐거나 이미 사용됐어요. 새 링크를 받아 주세요.";
 if(message.includes("too_many_devices"))return "연결 가능한 기기 수를 넘었어요.";
 if(message.includes("already_connected"))return "이 기기는 이미 다른 가족 목록에 연결돼 있어요.";
 return "가족 목록을 갱신하지 못했어요. 기존 목록은 그대로예요.";
}
async function familyAction(action){
 if(!sync)return;
 if(action==="toggle-manage"){familyManageOpen=!familyManageOpen;repaintFamilyPanel("toggle-manage");return}
 if(action==="discard-incoming"){clearFamilyInvite();repaintFamilyPanel("toggle-manage");return}
 if(action==="dismiss-invite"){createdInvite="";repaintFamilyPanel("invite");return}
 if(action==="copy"){
  try{await navigator.clipboard.writeText(createdInvite);msg("초대 링크를 복사했어요.")}
  catch{document.querySelector(".family-invite input")?.select();msg("선택된 링크를 복사해 주세요.")}
  return;
 }
 if(action==="retry"){await refreshFamily(true);return}
 if(action==="confirm-leave"){
  showDialog('<h2 id="dialogtitle">이 기기 연결을 끊을까요?</h2><p>이 기기에 원래 저장한 즐겨찾기는 남아요. 마지막 기기라면 서버의 가족 즐겨찾기와 가족 책장이 삭제됩니다.</p><button class="cta" data-family-action="leave">연결 끊기</button><button class="quiet" data-close>취소</button>');
  return;
 }
 if(familyBusy)return;
 familyBusy=true;
 try{
  if(action==="create"){setFamily(await sync.create());msg("비공개 가족 목록을 만들었어요.")}
  if(action==="join"){if(familyInviteState(inviteCode,family.connected,familyStatusReady)!=="accept")return;setFamily(await sync.join(inviteCode));clearFamilyInvite();msg("가족 목록에 연결했어요.")}
  if(action==="invite"){
   const r=await sync.invite();if(!validInvite(r.token))throw Error("invalid_invite");
   const href=new URL(location.href);href.search="";href.hash="saved?family="+r.token;createdInvite=href.href;
  }
  if(action==="import"){
   const items=[...Array.from(read(FAVORITES_KEY),id=>({kind:"place",id})),...Array.from(read("kidsWeekEventFavorites"),id=>({kind:"event",id}))];
   if(!items.length){msg("이 기기에 합칠 즐겨찾기가 없어요.");return}
   setFamily(await sync.import(items));msg("내 즐겨찾기를 가족 목록에 합쳤어요.");
  }
  if(action==="leave"){setFamily(await sync.leave());createdInvite="";familyManageOpen=false;if(dlg.open)dlg.close();msg("이 기기 연결을 끊었어요.")}
  syncHadError=false;
 }catch(error){msg(familyError(error))}
 finally{familyBusy=false;repaintFamily()}
}
async function familySave(d){
 if(familyBusy){msg("가족 목록을 동기화하고 있어요. 잠시 뒤 다시 눌러 주세요.");return}
 familyBusy=true;
 const key=d.fav||d.esave,kind=d.fav?"place":"event",active=d.fav?F:E,on=!active.has(key);
 try{setFamily(await sync.set(kind,key,on));syncHadError=false;msg(on?"가족 목록에 저장했어요.":"가족 목록에서 지웠어요.")}
 catch(error){syncHadError=true;msg(familyError(error))}
 finally{familyBusy=false;repaintFamily()}
}
let places=[...placesExtra], loaded=false,failed=0,kind="전체",q="",only=false,tab="",pick="",map=null,mapEpoch=0,timer,listLimit=12,savedMode="프로그램",eventMode="",eventLimit=8;
let programData={sources:{},events:[]},programReady=false;
const prefKey="kidsWeekRecommendation";
let programView="list",calendarDay=seoulDay(),pilotLibrary="";
function readPref(){
 try {const p=JSON.parse(previewStorage.getItem(prefKey)||"{}");return {birth:cleanYears(p.birth),district:cleanDistrict(p.district)}}catch{return {birth:[],district:""}}
}
const orderKey="kidsWeekOrdering";
const pageSeed=Math.floor(Math.random()*2**32);
const localProgramSorts=new Map(),openProgramLists=new Set();
const validateOrder=(value,valid)=>valid.includes(value)?value:"랜덤";
function loadOrder(){
 try{return JSON.parse(previewStorage.getItem(orderKey)||"{}")||{}}catch{return {}}
}
const savedOrder=loadOrder();
let pref=readPref(), nearbyOnly=false, here=null, chosenTopic="전체", programQuery="",
 programSort=validateOrder(savedOrder.program??ACTION_ORDER,PROGRAM_ORDERS),placeSort=validateOrder(savedOrder.place,PLACE_ORDERS),eligibleOnly=false;
function persistOrder(){try{previewStorage.setItem(orderKey,JSON.stringify({program:programSort,place:placeSort}))}catch{}}
const recommendedPlaces=(list,query="")=>orderPlaces(list,{sort:placeSort,seed:pageSeed,here,district:pref.district,query});
const sortedPrograms=(events,sort=programSort)=>{const now=Date.now(),r=rankPrograms(events.filter(e=>eventStatus(e,now).kind!=="ended"),places,{...pref,here,sort,seed:pageSeed},now);return sort===ACTION_ORDER?rankActionable(r,now):r};

function persistPref(){try{previewStorage.setItem(prefKey,JSON.stringify(pref))}catch{/* Use in-memory preference when unavailable. */}}
function applyPreset(){
 const parts=location.hash.slice(1).split("?");if(parts[0]!=="week")return;
 const qp=new URLSearchParams(parts[1]);
 pilotLibrary=libraryBySlug(qp.get("library"))?.slug||"";
 if(qp.get("view")==="calendar"){
  programView="calendar";
  if(validDay(qp.get("date"))&&qp.get("date")>=seoulDay())calendarDay=qp.get("date");
 }

 if(qp.has("birth"))pref.birth=cleanYears(qp.get("birth").split(","));
 if(qp.has("district"))pref.district=cleanDistrict(qp.get("district"));
 if(qp.has("nearby"))nearbyOnly=qp.get("nearby")==="1";
 if(qp.has("birth")||qp.has("district")||qp.has("nearby")){persistPref();history.replaceState(history.state,"",weekHash({library:pilotLibrary,view:programView,date:calendarDay}))}
}

const find=id=>places.find(x=>x.id===id);
const allEvents=()=>programData.sources.dongjak?programData.events:[...snapshot.events,...programData.events];
const upcoming=()=>availableEvents(allEvents()).filter(e=>eventStatus(e).kind!=="ended");
const coverage=(p)=>Object.values(programData.sources).find(src=>src.places.includes(p.id));
const booksLink=(id,cls="",label="여기서 빌릴 책")=>{
 const href=bookHref(id);
 return href?'<a class="'+cls+'" href="'+href+'" data-books-link>'+esc(label)+'</a>':"";
};
function saveBookReturn(){
 try{
  sessionStorage.setItem("week-dev:"+BOOK_RETURN_KEY,JSON.stringify({tab,pick,q,kind,only,savedMode,eventMode,
   eventLimit,listLimit,programView,calendarDay,pilotLibrary,nearbyOnly,chosenTopic,programQuery,eligibleOnly}));
 }catch{}
}
function restoreBookReturn(){
 const url=new URL(location.href);
 if(url.searchParams.get("bookReturn")!=="1")return;
 url.searchParams.delete("bookReturn");
 try{
  const previous=JSON.parse(sessionStorage.getItem("week-dev:"+BOOK_RETURN_KEY)||"null");
  sessionStorage.removeItem("week-dev:"+BOOK_RETURN_KEY);
  if(previous&&["week","map","saved"].includes(previous.tab)){
   q=String(previous.q||"").slice(0,160);pick=String(previous.pick||"").slice(0,160);
   kind=["전체","키즈카페","도서관","박물관·체험"].includes(previous.kind)?previous.kind:"전체";
   only=previous.only===true;savedMode=previous.savedMode==="프로그램"?"프로그램":"장소";
   eventMode=previous.eventMode==="관심 기관"?previous.eventMode:"";
   eventLimit=Math.max(8,Math.min(500,Number(previous.eventLimit)||8));
   listLimit=Math.max(12,Math.min(500,Number(previous.listLimit)||12));
   programView=previous.programView==="calendar"?"calendar":"list";
   calendarDay=validDay(previous.calendarDay)&&previous.calendarDay>=seoulDay()?previous.calendarDay:seoulDay();
   pilotLibrary=libraryBySlug(previous.pilotLibrary)?.slug||"";
   nearbyOnly=previous.nearbyOnly===true;eligibleOnly=pref.birth.length>0&&previous.eligibleOnly===true;
   chosenTopic=topics.includes(previous.chosenTopic)?previous.chosenTopic:"전체";
   programQuery=String(previous.programQuery||"").slice(0,160);
   url.hash=previous.tab==="week"?weekHash({library:pilotLibrary,view:programView,date:calendarDay}):previous.tab;
  }
 }catch{}
 history.replaceState(history.state,"",url);
}
const link=(url,name)=>url?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+name+'</a>':'';
const chip=(d,x,on)=>'<button class="chip" data-'+d+'="'+esc(x)+'" aria-pressed="'+on+'">'+esc(x)+'</button>';
const fav=(id,name,set=F,action="fav")=>'<button class="iconbtn" data-'+action+'="'+esc(id)+'" aria-pressed="'+set.has(id)+'" aria-label="'+esc(name+' 즐겨찾기')+'">'+(set.has(id)?'♥':'♡')+'</button>';
const msg=s=>{toast.textContent=s;clearTimeout(timer);timer=setTimeout(()=>toast.textContent="",2100)};
const time=new Intl.DateTimeFormat("ko-KR",{month:"long",day:"numeric",weekday:"short",hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Asia/Seoul"});
function goto(hash){if(location.hash!=="#"+hash)location.hash=hash;else render();scrollTo(0,0)}
const dayFmt=new Intl.DateTimeFormat("ko-KR",{month:"long",day:"numeric",weekday:"short",timeZone:"Asia/Seoul"});
const yearDayFmt=new Intl.DateTimeFormat("ko-KR",{year:"numeric",month:"short",day:"numeric",timeZone:"Asia/Seoul"});
const endTime=new Intl.DateTimeFormat("ko-KR",{hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Asia/Seoul"});
function eventWhen(e){
 // An explicit time in a notice title can be a different field from the feed's start.
 const titleTime=String(e.title||"").match(/\(\s*\d{1,2}[/.]\d{1,2}\s+(\d{1,2})시(?:(\d{1,2})분)?\s*~/u);
 const startMs=Date.parse(e.start),korean=new Date(startMs+9*3600000);
 if(titleTime&&Number(titleTime[1])<24&&(Number(titleTime[1])!==korean.getUTCHours()||(titleTime[2]&&Number(titleTime[2])!==korean.getUTCMinutes())))
  return calendarLabel(seoulDay(startMs))+" · 회차 시간 원문 확인";
 const a=new Date(e.start),b=new Date(e.end),da=dayFmt.format(a),db=dayFmt.format(b);
 const crossYear=yearOf(a)!==yearOf(b);
 return crossYear||da!==db?(crossYear?yearDayFmt.format(a)+" ~ "+yearDayFmt.format(b):da+" ~ "+db)+" · 회차는 원문 확인":e.allDay?da:time.format(a)+(e.start===e.end||e.endUnspecified||endTime.format(b)==='23:59'?"":"–"+endTime.format(b));
}
const asOf=e=>programData.sources[e.provider]?.checked||snapshot.checked;
function eventAction(e){
 const {kind}=eventStatus(e);
 if(kind==="walkin")return "공식 방문 안내";
 if(kind==="open")return "공식 신청 화면";
 return "공식 공지 보기";
}
function eventCard(e,rank=null){
 const p=find(e.place);
 let hints="";
 if(rank){
  const age=!rank.fit.length?"":rank.yes===rank.fit.length?(rank.fit.length>1?"두 아이 대상":"대상 연령 맞음"):rank.yes?"한 아이 대상":rank.possible?"연령 확인 필요":"대상 연령 다름";
  const distance=rank.km!==null?(rank.km<1?Math.round(rank.km*1000)+"m":rank.km.toFixed(1)+"km")+" · 직선거리":rank.local?(p?.district||e.district):"";
  hints='<p class="event-tags">'+[...rank.tags.map(v=>[v,"topic"]),[age,"fit"],[distance,"distance"],[eventStatus(e).label,"status"]].filter(([v])=>Boolean(v)).map(([v,kind])=>'<span class="hint-'+kind+'">'+esc(v)+'</span>').join("")+'</p>';
 }
 return '<article class="card"><div><h3><button class="title" data-event="'+esc(e.id)+'">'+esc(e.title)+'</button></h3><p class="meta">'+esc([p?.name||e.venue,e.audience].filter(Boolean).join(" · "))+'</p><p class="when">'+esc(eventWhen(e))+'</p>'+hints+'</div>'+fav(e.id,e.title,E,"esave")+'</article>';
}
function verifiedNoticeLinks(){
 const raw=Object.values(programData.sources).flatMap(s=>Array.isArray(s.notices)?s.notices:[]);
 return [...new Map(raw.filter(n=>n&&trustedNotice(n.source)&&(!n.candidateOnly||Array.isArray(n.detailTags)&&n.detailTags.length>0)).map(n=>[n.source,n])).values()]
  .sort((a,b)=>String(b.published).localeCompare(String(a.published)));
}
function noticeLinks(items){
 return '<div class="notice-items">'+items.map(n=>link(n.source,esc(n.title)+'<small>'+esc([n.venue,n.published,...(n.detailBasis==="poster"?tagsFor(n).filter(t=>t!=="기타").slice(0,3):[])].filter(Boolean).join(" · "))+'</small>')).join("")+'</div>';
}
const VENUE_PREVIEW=3;
const programRows=events=>'<div class="program-rows">'+events.map(e=>'<button class="program-row" data-event="'+esc(e.id)+'"><strong>'+esc(e.title)+'</strong><small>'+esc(eventWhen(e))+'</small></button>').join("")+'</div>';
function programSection(p){
 const showSort=tab!=="saved";
 const localSort=showSort?(localProgramSorts.get(p.id)||programSort):"가까운 날짜";
 const events=sortedPrograms(upcoming().filter(e=>e.place===p.id),localSort).map(x=>x.e),src=coverage(p);
 const notices=verifiedNoticeLinks().filter(n=>n.place===p.id);
 const showMore=events.length>VENUE_PREVIEW;
 const title='<div class="venue-program-head"><h3 class="program-heading">이 장소의 프로그램</h3>'+(showSort&&showMore?sortSelect("이 장소의 프로그램 정렬",PROGRAM_ORDERS,localSort,'data-venue-sort="'+esc(p.id)+'"'):'')+'</div>';
 const dates=events.length?programRows(events.slice(0,VENUE_PREVIEW))+(showMore?
  '<details class="venue-more" data-venue-more="'+esc(p.id)+'"'+(openProgramLists.has(p.id)?' open':'')+'><summary><span class="venue-more-expand">프로그램 더 보기 <small>+'+(events.length-VENUE_PREVIEW)+'회</small></span><span class="venue-more-collapse">프로그램 접기</span></summary>'+programRows(events.slice(VENUE_PREVIEW))+'</details>':''):
  '<p class="meta">'+(src&&!src.stale?"확인된 예정 일정이 없어요.":"예정 일정을 자동으로 확인하지 못했어요.")+'</p>';
 return '<div data-venue-programs="'+esc(p.id)+'">'+title+dates+(notices.length?'<details class="region-notices"><summary>이 장소의 공지 <small>'+notices.length+'건</small></summary>'+noticeLinks(notices)+'</details>':'')+'</div>';
}
function regionalNotices(){
 const filtered=chosenTopic!=="전체"||Boolean(programQuery.trim())||eventMode==="관심 기관"||eligibleOnly;
 const items=eligibleOnly?[]:verifiedNoticeLinks().filter(n=>
  (!pilotLibrary||libraryByPlace(n.place)?.slug===pilotLibrary)&&(!nearbyOnly||nearbyDistricts.includes(n.district))&&(eventMode!=="관심 기관"||F.has(n.place))&&
  (chosenTopic==="전체"||tagsFor(n).includes(chosenTopic))&&matchesProgramQuery(n,programQuery,find(n.place)));

 const status='<details><summary>기관별 공식 채널과 수집 범위</summary><p class="meta">'+esc(Object.entries(programData.sources).map(([k,v])=>(sourceNames[k]||k)+(v.unavailable?" (확인 실패)":v.stale?" (이전 결과)":"")).join(" · "))+'</p><div class="links">'+officialChannels.map(([name,url])=>link(url,name)).join("")+'</div></details>';
 if(!items.length)return programReady?status:"";
 return '<details class="region-notices"'+(filtered?' open':'')+'><summary>공식 공지 원문 <small>'+items.length+'건</small></summary><p class="meta">게시일 기준입니다. 행사 일정과 참여 대상은 원문에서 확인해 주세요.</p>'+noticeLinks(items)+status+'</details>';
}
const actionIcons={
 apply:'<path d="M6 18 18 6M8 6h10v10"/>',
 map:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
 more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
};
const actionIcon=type=>'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+actionIcons[type]+'</svg>';
function placeActions(p,{useExternalMap=false}={}){
 const [blog,ig]=dongjakChannels[p.id]||[];
 const mapLink=naverLink(p);
 const secondary=link(!useExternalMap&&mapLink,"네이버지도")+link(p.url,"공식 안내")+
  link(p.blog||(blog&&"https://blog.naver.com/"+blog),"네이버 블로그")+
  link(p.instagram||(ig&&"https://www.instagram.com/"+ig+"/"),"인스타그램")+link(p.channel,"카카오톡 채널");
 const apply=p.register?'<a class="place-action" href="'+esc(p.register)+'" target="_blank" rel="noopener noreferrer" aria-label="'+(p.kind==="키즈카페"?"공식 회차 예약":"문화프로그램 신청")+'">'+actionIcon("apply")+'<span>'+(p.kind==="키즈카페"?"회차 예약":"프로그램 신청")+'</span></a>':'';
 const map=useExternalMap?(mapLink?'<a class="place-action" href="'+esc(mapLink)+'" target="_blank" rel="noopener noreferrer" aria-label="네이버지도 열기">'+actionIcon("map")+'<span>지도</span></a>':''):
  '<button type="button" class="place-action" data-jump="'+esc(p.id)+'" aria-label="지도에서 보기">'+actionIcon("map")+'<span>지도</span></button>';
 const more=secondary?'<details class="place-more"><summary class="place-action">'+actionIcon("more")+'<span>더 보기</span></summary><div class="place-more-links">'+secondary+'</div></details>':'';
 return '<div class="place-actions" role="group" aria-label="장소 바로가기">'+apply+map+booksLink(p.id,"place-action books-accent","책 보기")+more+'</div>';
}
function placeBox(p){
 const info=placeSummary(p);
 return '<article class="place"><div class="between"><div><span class="badge">'+esc([p.kind,p.district].filter(Boolean).join(" · "))+'</span><h2>'+esc(p.name)+'</h2></div>'+fav(p.id,p.name)+'</div><p class="meta">'+esc(p.address||"공식 안내에서 위치 확인")+'</p>'+
 (info?'<p class="meta">'+esc(info)+'</p>':'')+(p.hours?'<p class="meta">운영 · '+esc(p.hours)+'</p>':'')+placeActions(p)+programSection(p)+'</article>';
}
function empty(t){return '<div class="empty">'+t+'</div>'}
const seoulDistricts=["강남구","강동구","강북구","강서구","관악구","광진구","구로구","금천구","노원구","도봉구","동대문구","동작구","마포구","서대문구","서초구","성동구","성북구","송파구","양천구","영등포구","용산구","은평구","종로구","중구","중랑구"];
const option=(value,current)=>'<option value="'+esc(value)+'"'+(value===current?' selected':'')+'>'+esc(value)+'</option>';
const sortSelect=(label,values,selected,attrs="")=>'<span class="sort-wrap"><select class="compact-sort" aria-label="'+esc(label)+'" '+attrs+'>'+values.map(x=>option(x,selected)).join("")+'</select></span>';
function locationControl(sort){
 if(sort!=="가까운 장소")return "";
 const label=here?"내 위치":pref.district?pref.district+" 기준":"위치 사용";
 return '<button type="button" class="quiet sort-location" data-location-refresh aria-label="'+esc(here?"현재 위치 새로 확인":(pref.district?label+", 현재 위치 사용":"현재 위치 사용"))+'">'+esc(label)+'</button>';
}
const sortLocationSlot=(sort)=>'<span data-sort-location>'+locationControl(sort)+'</span>';
const placeSortSelect=()=>sortSelect("기관 정렬",PLACE_ORDERS,placeSort,"data-place-sort")+sortLocationSlot(placeSort);
function refreshLocationControls(){
 for(const slot of root.querySelectorAll("[data-sort-location]")){
  const select=slot.previousElementSibling?.querySelector("select");
  slot.innerHTML=locationControl(select?.value);
 }
}
function applyLocation(){
 eventLimit=8;
 if(tab==="map"){
  listLimit=12;showMapList(false);focusPlace(find(pick),{pan:false});
 }else{
  const wasOpen=Boolean(root.querySelector("#rank-settings")?.open);
  render();
  if(wasOpen){const settings=root.querySelector("#rank-settings");if(settings)settings.open=true}
 }
 refreshLocationControls();
}
let locating=false;
function requestLocation(){
 if(locating)return;
 if(!navigator.geolocation){msg("이 브라우저에서는 현재 위치를 쓸 수 없어요.");return}
 locating=true;msg("현재 위치를 확인하고 있어요.");
 navigator.geolocation.getCurrentPosition(pos=>{
  locating=false;here={lat:pos.coords.latitude,lng:pos.coords.longitude};
  applyLocation();msg("현재 위치 기준으로 정렬해요.");
 },()=>{
  locating=false;
  msg(here?"현재 위치를 다시 확인하지 못했어요. 이전 위치를 사용해요.":pref.district?pref.district+" 기준으로 보여드려요.": "위치를 확인하지 못했어요. 위치를 허용하거나 자치구를 선택해 주세요.");
 },{maximumAge:60000,timeout:10000});
}
function rankingSettings(){
 const label=[pref.birth.map(x=>String(x).slice(0,4)).join("·")+(pref.birth.length?"년생":""),here?"현재 위치":pref.district].filter(Boolean).join(" · ");
 return '<details id="rank-settings"><summary>추천 기준'+(label?' <small>'+esc(label)+'</small>':' 설정')+'</summary><form id="prefs-form"><label><span>아이 출생연도</span><input name="birth" aria-describedby="prefs-help" inputmode="text" placeholder="예: 2022-05, 2025" value="'+esc(pref.birth.join(", "))+'"></label><label><span>가까운 자치구</span><select name="district">'+['',...seoulDistricts].map(x=>x?option(x,pref.district):'<option value="">선택 안 함</option>').join("")+'</select></label><div class="rank-actions"><button type="button" class="quiet" data-getlocation>'+(here?'현재 위치 해제':'현재 위치 사용')+'</button><button class="quiet" type="submit">적용</button></div><p class="note" id="prefs-help">월은 선택 입력이에요. 출생연도·월과 자치구는 이 브라우저에만 저장해요. 현재 위치는 저장하지 않아요. 나이 기준이 모호한 공지는 원문 확인이 필요해요.</p></form></details>';
}
function rankWeek(sort,ignoreFilters=false){
 const now=Date.now();
 const districtOf=e=>find(e.place)?.district||e.district;
 const ev=allEvents().filter(e=>eventStatus(e,now).kind!=="ended"&&!(/성인|청년|중장년|어르신/.test(e.audience||"")&&!/아동|유아|가족|부모|어린이|전연령|초등|청소년/.test(e.audience||""))&&(!pilotLibrary||libraryByPlace(e.place)?.slug===pilotLibrary)&&(ignoreFilters||eventMode!=="관심 기관"||F.has(e.place))&&(ignoreFilters||!nearbyOnly||nearbyDistricts.includes(districtOf(e))));
 const rows=rankPrograms(ev,places,{...pref,here,topic:ignoreFilters?"전체":chosenTopic,query:ignoreFilters?"":programQuery,sort,seed:pageSeed,eligible:!ignoreFilters&&eligibleOnly},now);
 return sort===ACTION_ORDER?rankActionable(rows,now):rows;
}
const calendarLabel=d=>dayFmt.format(new Date(d+"T12:00:00+09:00"));
const activeFilterCount=()=>[chosenTopic!=="전체",nearbyOnly,eventMode==="관심 기관",eligibleOnly].filter(Boolean).length;
function programEmpty(calendar,next){
 const filtered=activeFilterCount()||programQuery.trim();
 const labels=[chosenTopic!=="전체"?chosenTopic:"",nearbyOnly?"동작·인접 지역":"",eventMode,eligibleOnly?"연령":"",programQuery.trim()?"검색어":""].filter(Boolean);
 const message=calendar?(filtered?labels.join(" · ")+" 필터 결과 0건":"이 날짜에 확인된 회차가 없어요."):"조건에 맞는 프로그램이 없어요.";
 return '<div class="empty agenda-empty"><p>'+esc(message)+'</p><div class="links">'+
 (filtered?'<button type="button" class="quiet" data-reset-agenda>'+(calendar?"이 날짜 전체 보기":"필터 초기화")+'</button>':'')+
 (next?'<button type="button" class="quiet" data-next-event="'+next+'">다음 행사일 · '+smallDate(next)+'</button>':'')+
 (!filtered&&!next&&calendar?'<button type="button" class="quiet" data-program-view="list">전체 일정 보기</button>':'')+'</div></div>';
}
const smallDate=d=>Number(d.slice(5,7))+"/"+Number(d.slice(8,10));
function calendarPicker(days){
 const dates=weekDays(calendarDay),today=seoulDay(),last=dates[6],prev=dates[0]>today;
 const change=(n,label,icon,disabled=false)=>'<button class="quiet calendar-arrow" type="button" data-cal-step="'+n+'" aria-label="'+label+'"'+(disabled?' disabled':'')+'>'+icon+'</button>';
 return '<div class="calendar-head">'+change(-1,"이전 주","‹",!prev)+
 '<strong class="calendar-span">'+esc(smallDate(dates[0])+"–"+smallDate(last))+'</strong>'+change(1,"다음 주","›")+
 '<button class="quiet calendar-today" type="button" data-cal-today>오늘</button><label class="calendar-jump"><span class="visually-hidden">날짜 선택</span><input type="date" aria-label="날짜 선택" min="'+today+'" max="2099-12-31" value="'+calendarDay+'"></label></div>'+
 '<div class="calendar-days" role="group" aria-label="주간 달력">'+dates.map((d,i)=>{
  const count=(days.get(d)||[]).filter(r=>eventStatus(r.e).kind!=="started").length,disabled=d<today;
  return '<button type="button" class="calendar-day" data-cal-day="'+d+'" aria-pressed="'+(d===calendarDay)+'"'+(disabled?' disabled':'')+' aria-label="'+esc(calendarLabel(d)+", "+(programReady?count+"개":"일정 불러오는 중"))+'"><small>'+["월","화","수","목","금","토","일"][i]+'</small><strong>'+Number(d.slice(8,10))+'</strong><small>'+(disabled?'':programReady?(count||"–"):"·")+'</small></button>';
 }).join("")+'</div>';
}
function programResults(){
 const calendar=programView==="calendar";
 if(calendarDay<seoulDay())calendarDay=seoulDay();
 if(!programReady)return {count:"불러오는 중…",picker:calendar?calendarPicker(new Map()):"",html:empty("공식 프로그램을 불러오는 중이에요.")};
 const ranked=rankWeek(calendar?"가까운 날짜":programSort);
 let entries=ranked,picker="",extras="",heading="",next="";
 if(calendar){
  const {days,ranges}=dateBuckets(ranked);
  const selected=days.get(calendarDay)||[];
  const started=selected.filter(r=>eventStatus(r.e).kind==="started");
  entries=selected.filter(r=>eventStatus(r.e).kind!=="started");
  next=[...days.keys()].filter(d=>d>calendarDay&&days.get(d).some(r=>eventStatus(r.e).kind!=="started")).sort()[0];
  picker=calendarPicker(days);
  const covering=ranges.filter(x=>x.a<=calendarDay&&calendarDay<=x.b).map(x=>x.rank);
  heading='<div class="calendar-results-heading"><h3>'+esc(calendarLabel(calendarDay))+'</h3><span>시간순</span></div>';
  if(started.length)extras='<details class="region-notices calendar-ranges"><summary>시작 시간 지남 · 종료 원문 확인 <small>'+started.length+'개</small></summary><div class="cards">'+started.map(r=>eventCard(r.e,r)).join("")+'</div></details>';
  if(covering.length)extras+='<details class="region-notices calendar-ranges"><summary>이 기간의 전시·프로그램 <small>'+covering.length+'개</small></summary><p class="meta">기간만 공개된 행사예요. 선택한 날의 운영 여부와 회차는 원문에서 확인해 주세요.</p><div class="cards">'+covering.map(r=>eventCard(r.e,r)).join("")+'</div></details>';
 }
 const html=heading+(entries.length?'<div class="cards">'+entries.slice(0,eventLimit).map(r=>eventCard(r.e,r)).join("")+'</div>'+
 (entries.length>eventLimit?'<button class="quiet event-more" data-eventmore>프로그램 더 보기</button>':''):programEmpty(calendar,next))+extras;
 return {count:entries.length+"개",html,picker};
}
function updateProgramResults(){
 const list=document.querySelector("#week-results");if(!list)return;
 const focused=document.activeElement?.closest?.("#week-calendar");
 const focusKey=focused?document.activeElement.dataset:{};
 const result=programResults();
 document.querySelector("#week-count").textContent=result.count;list.innerHTML=result.html;
 const calendar=document.querySelector("#week-calendar");if(calendar)calendar.innerHTML=result.picker;
 if(focused){
  const selector=focusKey.calStep?'[data-cal-step="'+focusKey.calStep+'"]:not(:disabled)':"calToday" in focusKey?"[data-cal-today]":"[data-cal-day][aria-pressed=true]";
  calendar?.querySelector(selector)?.focus({preventScroll:true});
 }
 const notices=document.querySelector("#regional-notices");if(notices)notices.innerHTML=programView==="list"?regionalNotices():"";
}
function syncCalendarURL(){
 if(tab!=="week")return;
 const hash=weekHash({library:pilotLibrary,view:programView,date:calendarDay});
 if(location.hash!==hash)history.replaceState(history.state,"",hash);
}
function selectCalendar(value){
 if(validDay(value)&&value>=seoulDay()){calendarDay=value;eventLimit=8;syncCalendarURL();updateProgramResults()}
}
function week(){
 const ps=recommendedPlaces(places.filter(p=>F.has(p.id))),result=programResults(),calendar=programView==="calendar",library=libraryBySlug(pilotLibrary);
 return '<h1 class="visually-hidden">이번 주</h1><section class="section"><div class="secthead week-heading"><h2>다가오는 프로그램</h2><div class="week-heading-tools"><span id="week-count" role="status">'+result.count+'</span><div class="view-switch" role="group" aria-label="프로그램 보기">'+
 '<button type="button" data-program-view="list" aria-pressed="'+(!calendar)+'">목록</button><button type="button" data-program-view="calendar" aria-pressed="'+calendar+'">달력</button></div></div></div>'+
 (library?'<div class="library-scope"><strong>'+esc(library.name)+'</strong>'+booksLink(library.id,"quiet books-accent","책 보기")+'<button type="button" class="quiet" data-clear-library>전체 기관</button></div>':'')+
 '<div class="program-toolbar"><input type="search" class="searchfield" id="program-query" aria-label="프로그램 키워드 검색" placeholder="예: 영어, 그림책, 만들기" value="'+esc(programQuery)+'">'+(calendar?'':sortSelect("프로그램 정렬",PROGRAM_ORDERS,programSort,'id="program-sort"')+sortLocationSlot(programSort))+'</div>'+
 '<section class="agenda-filters" aria-label="프로그램 필터"><div class="program-topics" role="group" aria-label="프로그램 키워드">'+topics.map(x=>chip("topic",x,chosenTopic===x)).join("")+'</div>'+
 '<div class="program-ranking">'+rankingSettings()+'<div class="program-picks" role="group" aria-label="추천 필터">'+chip("nearby","동작·인접 지역",nearbyOnly)+chip("eventfilter","관심 기관",eventMode==="관심 기관")+(pref.birth.length?chip("eligible","연령 맞는 것만",eligibleOnly):"")+'</div></div>'+
 '</section><div id="week-calendar">'+result.picker+'</div><div id="week-results">'+result.html+'</div><div id="regional-notices">'+(calendar?'':regionalNotices())+'</div></section><section class="section"><div class="secthead"><h2>관심 기관</h2><div class="list-tools"><span>'+ps.length+'곳</span>'+(ps.length>1?placeSortSelect():"")+'</div></div>'+
 (ps.length?ps.map(placeBox).join(""):'<div class="links"><button class="quiet" data-openmap>지도에서 찾기</button><button class="quiet" data-jump="library-dongjak-english-maru">동작영어마루도서관</button></div>')+
 '<p class="note">연결된 공식 목록 기준입니다. 연령과 접수 상태는 신청 전에 원문에서 확인해 주세요.</p></section>';
}
function saved(){
 const ps=recommendedPlaces(places.filter(p=>F.has(p.id))),ev=sortedPrograms(upcoming().filter(e=>E.has(e.id))),isPlace=savedMode==="장소";
 return '<h1 class="visually-hidden">저장</h1>'+'<div class="saved-toolbar"><div class="row" role="group" aria-label="저장 항목 종류">'+
 ["장소","프로그램"].map(x=>chip("savedtab",x,savedMode===x)).join("")+'</div>'+
 '<div class="list-tools">'+(isPlace?(ps.length?placeSortSelect():""):sortSelect("프로그램 정렬",PROGRAM_ORDERS,programSort,"data-saved-program-sort")+sortLocationSlot(programSort))+'</div>'+
 '</div><section class="section saved-content">'+(isPlace?(ps.length?ps.map(placeBox).join(""):'<div class="empty agenda-empty"><p>저장한 장소가 없어요.</p><button type="button" class="quiet" data-openmap>지도에서 장소 찾기</button></div>'):(ev.length?'<div class="cards">'+ev.map(r=>eventCard(r.e,r)).join("")+'</div>':'<div class="empty agenda-empty"><p>저장한 예정 프로그램이 없어요.</p><button type="button" class="quiet" data-openagenda>프로그램 둘러보기</button></div>'))+
 (isPlace&&ps.length?'<p class="note">'+(family.connected?'가족과 공유하는 장소예요.':'이 브라우저에 저장한 장소예요.')+'</p>':'')+'</section>'+familyPanel();
}
function getFiltered(){return recommendedPlaces(filtered(places,{kind,query:q,saved:only},F),q)}
function showMapList(draw=true,{fit=only}={}){
 const ps=getFiltered(),searching=Boolean(q.trim()),list=document.querySelector("#map-list");
 list.classList.toggle("search-results",searching);
 document.querySelector("#list-label").textContent=searching?"검색 결과":only?"즐겨찾기 장소":"장소 목록";
 document.querySelector("#results-count").textContent=loaded||ps.length?ps.length+"곳":"불러오는 중…";
 const limit=listLimit;
 document.querySelector("#results").innerHTML=ps.slice(0,limit).map(p=>'<div class="resultline"><button class="namebtn" data-select="'+esc(p.id)+'">'+esc(p.name)+'<small class="meta">'+esc([p.district,p.kind].filter(Boolean).join(" · "))+'</small></button>'+fav(p.id,p.name)+'</div>').join("")||(loaded?empty(only&&!F.size?"아직 저장한 장소가 없어요. 전체 지도에서 ♡를 눌러 저장해 보세요.":"조건에 맞는 장소가 없어요."):"");
 const more=document.querySelector("#more");more.hidden=ps.length<=limit;
 more.textContent="더 보기 ("+(ps.length-limit)+"곳)";
 if(draw&&map){
  const pins=ps.filter(hasPin), preferred=searching?searchPreferred(pins,q):null;
  // Keep both rows for facilities sharing a building, but give the searched
  // name the interactive pin instead of hiding it beneath the other pin.
  map.draw(preferred?pins.filter(p=>p.id===preferred.id||p.lat!==preferred.lat||p.lng!==preferred.lng):pins);
  if(searching&&!pick)frameSearchMatches(map,pins,q,preferred);else if(fit)map.fit(pins)
 }
}
function selectedPlace(p){
 const e=upcoming().find(e=>e.place===p.id);
 return '<div class="selection-head"><div><h2 id="selection-title">'+esc(p.name)+'</h2><p class="meta">'+esc([p.district,p.kind].filter(Boolean).join(" · "))+'</p></div>'+fav(p.id,p.name)+'<button class="selection-close" data-clear aria-label="장소 선택 닫기">×</button></div>'+
 (e?'<button class="selection-event" data-event="'+esc(e.id)+'"><span>다음 프로그램</span><strong>'+esc(e.title)+'</strong><small>'+esc(eventWhen(e))+'</small></button>':'')+
 '<div class="selection-actions">'+link(naverLink(p),"네이버지도 열기")+'<button data-place-detail="'+esc(p.id)+'">상세 보기</button>'+booksLink(p.id,"books-accent","책 보기")+'</div>';
}
function focusPlace(p,{pan=true,fromSearch=false}={}){
 if(!p)return;
 const box=document.querySelector("#selected");if(!box)return;
 pick=p.id;box.innerHTML=selectedPlace(p);box.hidden=false;root.classList.add("has-selection");
 if(pan&&hasPin(p))map?.focus(p);
 if(fromSearch&&map)document.querySelector("#map-frame").scrollIntoView({block:"nearest"});
}
function clearPlace(){
 pick="";const box=document.querySelector("#selected");if(!box)return;box.hidden=true;box.replaceChildren();root.classList.remove("has-selection");
}
function showDialog(html){detail.innerHTML=html;if(!dlg.open)dlg.showModal();dlg.scrollTop=0;detail.querySelector("[data-close]")?.focus({preventScroll:true})}
function placeDialog(p){
 const info=placeSummary(p);
 showDialog('<div class="between"><h2 id="dialogtitle">'+esc(p.name)+'</h2><button class="close" data-close aria-label="닫기">×</button></div><p class="meta">'+esc([p.district,p.kind].filter(Boolean).join(" · "))+'</p><p class="place-body">'+esc(p.address||"공식 안내에서 위치 확인")+'</p>'+
 (info?'<p class="place-body">'+esc(info)+'</p>':'')+(p.hours?'<p class="place-body">운영 · '+esc(p.hours)+'</p>':'')+placeActions(p,{useExternalMap:true})+programSection(p));
}
function releaseMap(){const previous=map;map=null;try{previous?.destroy()}catch(err){console.warn("네이버지도 닫기:",err?.message)}}
async function mapPage(){
 root.innerHTML='<h1 class="visually-hidden">지도에서 찾기</h1><div class="filterbox"><div class="map-searchbar"><input class="searchfield" id="query" type="search" aria-label="장소 이름이나 자치구 검색" placeholder="예: 영어마루, 용산구">'+chip("only","즐겨찾기만",only)+'</div><div class="row">'+["전체","키즈카페","도서관","박물관·체험"].map(x=>chip("kind",x,kind===x)).join("")+'</div></div><div id="map-frame" class="mapbox" hidden role="region" aria-label="기관 위치 지도"><div id="actual-map" class="map-surface"></div></div><p class="mapstate" id="map-status" role="status">네이버지도를 불러오는 중…</p><section id="map-list" aria-labelledby="list-label"><div class="listhead"><h2 id="list-label">장소 목록</h2><div class="list-tools"><span class="meta" id="results-count" role="status"></span>'+placeSortSelect()+'</div></div><div id="results" class="resultlist"></div><button class="quiet" id="more" data-more hidden>더 보기</button></section><section id="selected" class="selection" aria-labelledby="selection-title" hidden></section>';
 const input=document.querySelector("#query"),host=document.querySelector("#actual-map"),frame=document.querySelector("#map-frame"),status=document.querySelector("#map-status"),epoch=++mapEpoch;
 input.value=q;input.addEventListener("input",()=>{q=input.value;listLimit=12;clearPlace();showMapList()});
 map=null;showMapList(false);focusPlace(find(pick),{pan:false});
 const isCurrent=()=>epoch===mapEpoch;
 const fallback=err=>{
  if(!isCurrent())return;
  releaseMap();frame.hidden=true;
  status.dataset.mapState=err?.code||"initialization-error";
  if(!err?.code) console.warn("네이버지도 초기화 오류:",err?.message);
  status.textContent=err?.code==="missing-client-id"
   ?"내장 네이버지도는 아직 연결되지 않았어요. 장소를 검색한 뒤 상세의 네이버지도를 열 수 있어요."
   :"내장 네이버지도를 불러오지 못했어요. 장소를 검색한 뒤 상세의 네이버지도를 열 수 있어요.";
 };
 try{
  const m=await mountMap(host,p=>{if(isCurrent())focusPlace(p,{pan:false})},{onFailure:fallback,isCurrent,viewport:frame});
  if(!m)return;
  map=m;host.hidden=false;status.textContent="";map.refresh();showMapList();focusPlace(find(pick));
 }catch(err){fallback(err)}
}
function render(){loadFamilyInvite();applyPreset();root.classList.remove("has-selection");const wanted=location.hash.slice(1).split("?")[0];tab=["week","map","saved"].includes(wanted)?wanted:"week";root.dataset.view=tab;mapEpoch++;releaseMap();document.querySelectorAll("nav a").forEach(a=>{if(a.dataset.tab===tab)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});if(tab==="map") mapPage();else root.innerHTML=tab==="saved"?saved():week();if(loaded&&failed)root.insertAdjacentHTML("beforeend",'<p class="note">일부 기관 목록을 불러오지 못했습니다. 나머지는 계속 이용할 수 있어요.</p>')}
function reselect(id){pick=id;q="";kind="전체";only=false;if(dlg.open)dlg.close();goto("map")}
function eventDialog(ev){const p=find(ev.place);showDialog('<div class="between"><div><h2 id="dialogtitle">'+esc(ev.title)+'</h2><p class="meta">'+esc(p?.name||ev.venue)+'</p></div><button class="close" data-close aria-label="닫기">×</button></div><p class="when">'+esc(eventWhen(ev))+'</p><p>'+esc(ev.audience)+'</p><p class="note">공지 확인: '+asOf(ev)+' · 최신 접수 상태는 원문에서 확인해 주세요.</p><a class="cta" href="'+esc(ev.source)+'" target="_blank" rel="noopener">'+eventAction(ev)+'</a>'+ (p||libraryByPlace(ev.place)?'<div class="links">'+(p?'<button class="quiet" data-jump="'+esc(ev.place)+'">지도에서 기관 보기</button>':'')+booksLink(ev.place,"books-accent")+'</div>':''))}
document.addEventListener("click",e=>{if(e.target.closest("[data-books-link]")&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey)saveBookReturn();const d=e.target.closest("button")?.dataset;if(!d)return;
 if("clearLibrary" in d){pilotLibrary="";eventLimit=8;syncCalendarURL();render();return}
 if(d.programView){programView=d.programView==="calendar"?"calendar":"list";eventLimit=8;syncCalendarURL();render();root.querySelector("[data-program-view][aria-pressed=true]")?.focus({preventScroll:true});return}
 if("resetAgenda" in d){chosenTopic="전체";programQuery="";eventMode="";nearbyOnly=false;eligibleOnly=false;eventLimit=8;syncCalendarURL();render();(programView==="calendar"?root.querySelector('[data-cal-day][aria-pressed="true"]'):root.querySelector("#program-query"))?.focus({preventScroll:true});return}
 if(d.nextEvent){selectCalendar(d.nextEvent);root.querySelector('[data-cal-day][aria-pressed="true"]')?.focus();return}
 if("openagenda" in d){programView="list";goto("week");return}
 if(d.calDay){selectCalendar(d.calDay);return}
 if("calToday" in d){selectCalendar(seoulDay());return}
 if(d.calStep){const next=addDays(calendarDay,7*Number(d.calStep));selectCalendar(next<seoulDay()?seoulDay():next);return}
 if(d.familyAction){void familyAction(d.familyAction);return}
 if((d.fav||d.esave)&&family.connected){void familySave(d);return}
 if((d.fav||d.esave)&&familyEnabled&&wasLinked()){msg("가족 목록의 연결을 확인하고 있어요.");return}
 if(d.fav||d.esave){const key=d.fav||d.esave,set=d.fav?F:E;const was=set.has(key);was?set.delete(key):set.add(key);const ok=save(d.fav?FAVORITES_KEY:"kidsWeekEventFavorites",set);msg(ok?(was?"저장을 해제했어요.":"저장했어요."):"이 브라우저는 저장을 허용하지 않아요.");if(tab==="map"){
   if(only){if(pick===key&&was)clearPlace();showMapList()}
   for(const b of document.querySelectorAll("[data-fav]"))if(b.dataset.fav===key){b.setAttribute("aria-pressed",String(!was));b.textContent=was?"♡":"♥"}
  }else render()}
 else if(d.kind||"only" in d){if(d.kind)kind=d.kind;else only=!only;listLimit=12;document.querySelectorAll("[data-kind]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.kind===kind)));document.querySelector("[data-only]").setAttribute("aria-pressed",String(only));clearPlace();showMapList(true,{fit:only||"only" in d})}
 else if("nearby" in d){nearbyOnly=!nearbyOnly;eventLimit=8;e.target.closest("button").setAttribute("aria-pressed",String(nearbyOnly));updateProgramResults()}
 else if(d.eventfilter){eventMode=eventMode===d.eventfilter?"":d.eventfilter;eventLimit=8;e.target.closest("button").setAttribute("aria-pressed",String(Boolean(eventMode)));updateProgramResults()}
 else if(d.topic){chosenTopic=d.topic;eventLimit=8;document.querySelectorAll("[data-topic]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.topic===chosenTopic)));updateProgramResults()}
 else if("eligible" in d){eligibleOnly=!eligibleOnly;eventLimit=8;e.target.closest("button").setAttribute("aria-pressed",String(eligibleOnly));updateProgramResults()}
 else if("getlocation" in d){if(here){here=null;applyLocation()}else requestLocation()}
 else if("locationRefresh" in d)requestLocation();
 else if("eventmore" in d){eventLimit+=12;updateProgramResults()}
 else if(d.savedtab){savedMode=d.savedtab;render()}
 else if(d.select){document.querySelector("#query").blur();focusPlace(find(d.select),{fromSearch:true})}
 else if(d.placeDetail){const p=find(d.placeDetail);if(p)placeDialog(p)}
 else if("clear" in d){clearPlace();document.querySelector('nav a[data-tab="map"]').focus({preventScroll:true})}
 else if("more" in d){listLimit+=24;showMapList(false)}
 else if(d.jump)reselect(d.jump);
 else if("openmap" in d)goto("map");
 else if(d.event){const item=upcoming().find(x=>x.id===d.event);if(item)eventDialog(item)}
 else if("close" in d)dlg.close()});
document.addEventListener("input",e=>{if(e.target.id==="program-query"){programQuery=e.target.value;eventLimit=8;updateProgramResults()}});
document.addEventListener("toggle",e=>{
 if(e.target.matches?.("details[data-venue-more]")){
  const key=e.target.dataset.venueMore;if(e.target.open)openProgramLists.add(key);else openProgramLists.delete(key);
 }
},true);
document.addEventListener("change",e=>{
 const select=e.target;
 if(select.matches?.(".calendar-jump input")){selectCalendar(select.value);return}
 if(select.id==="program-sort"||select.hasAttribute("data-saved-program-sort")){
  programSort=validateOrder(select.value,PROGRAM_ORDERS);persistOrder();eventLimit=8;
  if(tab==="week"){updateProgramResults();refreshVenueLists();refreshLocationControls()}
  else {render();root.querySelector("[data-saved-program-sort]")?.focus({preventScroll:true})}
 }else if(select.hasAttribute("data-place-sort")){
  placeSort=validateOrder(select.value,PLACE_ORDERS);persistOrder();
  if(tab==="map"){listLimit=12;showMapList(false);refreshLocationControls()}
  else {render();root.querySelector("[data-place-sort]")?.focus({preventScroll:true})}
 }else if(select.dataset.venueSort){
  const p=find(select.dataset.venueSort);if(!p)return;
  localProgramSorts.set(p.id,validateOrder(select.value,PROGRAM_ORDERS));
  const holder=select.closest("[data-venue-programs]"),restore=holder.querySelector("details[data-venue-more]")?.open;
  if(restore)openProgramLists.add(p.id);
  holder.outerHTML=programSection(p);
  (dlg.open?detail:root).querySelector('[data-venue-sort="'+CSS.escape(p.id)+'"]')?.focus({preventScroll:true});
 }
});
function refreshVenueLists(){
 for(const holder of (dlg.open?detail:root).querySelectorAll("[data-venue-programs]")){
  const p=find(holder.dataset.venuePrograms);
  if(p)holder.outerHTML=programSection(p);
 }
}
let expiryChecked=Date.now();
function refreshExpired(){
 const now=Date.now(),last=expiryChecked;expiryChecked=now;
 if(!allEvents().some(e=>eventStatus(e,last).kind!==eventStatus(e,now).kind))return;
 if(tab==="week")updateProgramResults();
 if(tab==="saved"&&savedMode==="프로그램"&&!dlg.open)render();
 else if(tab==="map"&&!dlg.open)focusPlace(find(pick),{pan:false});
 refreshVenueLists();
}
setInterval(()=>{if(!document.hidden)refreshExpired()},30000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshExpired()});
document.addEventListener("submit",async e=>{
 if(e.target.id==="family-name-form"){
  e.preventDefault();
  if(!sync||!family.connected||!family.canName||familyBusy)return;
  familyBusy=true;
  try{setFamily(await sync.rename(String(new FormData(e.target).get("name")??"")));syncHadError=false;msg("가족 이름을 저장했어요.")}
  catch(error){msg(familyError(error))}
  finally{familyBusy=false;repaintFamily()}
  return
 }
 if(e.target.id!=="prefs-form")return;
 e.preventDefault();
 const f=new FormData(e.target);
 pref={birth:cleanYears(String(f.get("birth")).split(/[ ,·]+/)),district:cleanDistrict(f.get("district"))};
 persistPref();if(!pref.birth.length)eligibleOnly=false;
 eventLimit=8;render();
});
window.addEventListener("hashchange",()=>{render();scrollTo(0,0)});
window.addEventListener("storage",ev=>{if(ev.key==="week-dev:"+FAVORITES_KEY&&!family.connected){F.clear();for(const id of read(FAVORITES_KEY))F.add(id);if(tab==="map"){if(only&&pick&&!F.has(pick))clearPlace();showMapList(only);focusPlace(find(pick),{pan:false})}else render()}});
dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close()});
restoreBookReturn();render();renderFamilyBadge();
const mainNav=document.querySelector("nav");
autoHideTabs(mainNav);
enableSwipeTabs(root.closest(".shell"),mainNav,{current:()=>tab,navigate:goto,modalOpen:()=>dlg.open,motion:swipeMotion(root)});
if(sync){
 void refreshFamily();
 window.addEventListener("focus",()=>void refreshFamily());
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)void refreshFamily()});
 setInterval(()=>{if(!document.hidden)void refreshFamily()},20000);
}
const fetchJson=async (url,timeout=6000)=>{
 const r=await fetch(url,{signal:AbortSignal.timeout(timeout)});if(!r.ok)throw new Error("unavailable");return r.json();
};
const promises=Promise.allSettled(sources.map(async src=>{const json=await fetchJson("../data/"+src[2]);if(!Array.isArray(json))throw new Error(src[2]);return json.map((x,i)=>convert(x,i,src)).filter(x=>x.name).map(p=>({...p,...placeCorrections[p.id]}))}));
const seed=fetchJson("../week/programs.json?v=6").catch(()=>null);
const published=location.hostname==="jaybleee.github.io"?fetchJson("https://raw.githubusercontent.com/Jaybleee/seoulkidscafe/program-feed/week/programs.json?b="+Math.floor(Date.now()/300000),4500).catch(()=>null):Promise.resolve(null);
function refreshPrograms(data){
 programReady=true;programData=data;
 if(tab==="map"){if(!dlg.open)focusPlace(find(pick),{pan:false})}else if(tab==="week"&&!dlg.open){updateProgramResults()}else if(!dlg.open)render();
}
seed.then(data=>refreshPrograms(combineFeeds(data,null)));
Promise.all([seed,published]).then(([local,remote])=>{if(remote)refreshPrograms(combineFeeds(local,remote))});
const all=await promises;
for(const res of all){if(res.status==="fulfilled")places.push(...res.value);else failed++}loaded=true;
if(tab==="map"){showMapList();focusPlace(find(pick))}else if(tab==="week"&&!dlg.open){if(F.size)render();else updateProgramResults()}else if(!dlg.open)render();
