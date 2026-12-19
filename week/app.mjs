import {nearbyDistricts,sourceNames,officialChannels,dongjakChannels} from "./regional-sources.mjs";
import {topics,cleanYears,cleanDistrict,rankPrograms,yearOf} from "./recommend.mjs?v=2";
import {combineFeeds,trustedNotice} from "./feed.mjs?v=4";
import {placesExtra,snapshot} from "./config.mjs";
import {mountMap} from "./map.mjs?v=mobile-3";
import {FAVORITES_KEY,sources,convert,hasPin,filtered,naverLink,availableEvents} from "./model.mjs";
const root=document.querySelector("#main"), dlg=document.querySelector("#dialog"),detail=document.querySelector("#detail"),toast=document.querySelector("#toast");
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const read=key=>{try{const v=JSON.parse(localStorage.getItem(key)||"[]");return new Set(Array.isArray(v)?v.filter(x=>typeof x==="string"):[])}catch{return new Set()}};
const F=read(FAVORITES_KEY), E=read("kidsWeekEventFavorites");
const save=(k,set)=>{try{localStorage.setItem(k,JSON.stringify([...set]));return true}catch{return false}};
let places=[...placesExtra], loaded=false,failed=0,kind="전체",q="",only=false,tab="",pick="",map=null,mapEpoch=0,timer,listLimit=12,savedMode="장소",eventMode="",eventLimit=8;
let programData={sources:{},events:[]},programReady=false;
const prefKey="kidsWeekRecommendation";
function readPref(){
 try {const p=JSON.parse(localStorage.getItem(prefKey)||"{}");return {birth:cleanYears(p.birth),district:cleanDistrict(p.district)}}catch{return {birth:[],district:""}}
}
let pref=readPref(), nearbyOnly=false, here=null, chosenTopic="전체", programQuery="", programSort="추천", eligibleOnly=false;
function persistPref(){try{localStorage.setItem(prefKey,JSON.stringify(pref))}catch{/* Use in-memory preference when unavailable. */}}
function applyPreset(){
 const parts=location.hash.slice(1).split("?");if(parts[0]!=="week"||!parts[1])return;
 const qp=new URLSearchParams(parts[1]);
 if(qp.has("birth"))pref.birth=cleanYears(qp.get("birth").split(","));
 if(qp.has("district"))pref.district=cleanDistrict(qp.get("district"));
 if(qp.has("nearby"))nearbyOnly=qp.get("nearby")==="1";
 if(qp.has("birth")||qp.has("district")||qp.has("nearby")){persistPref();history.replaceState(history.state,"","#week")}
}

const find=id=>places.find(x=>x.id===id);
const allEvents=()=>programData.sources.dongjak?programData.events:[...snapshot.events,...programData.events];
const upcoming=()=>availableEvents(allEvents());
const coverage=(p)=>Object.values(programData.sources).find(src=>src.places.includes(p.id));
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
 const a=new Date(e.start),b=new Date(e.end),da=dayFmt.format(a),db=dayFmt.format(b);
 const crossYear=yearOf(a)!==yearOf(b);
 return crossYear||da!==db?(crossYear?yearDayFmt.format(a)+" ~ "+yearDayFmt.format(b):da+" ~ "+db)+" · 회차는 원문 확인":e.allDay?da:time.format(a)+(e.start===e.end||e.endUnspecified?"":"–"+endTime.format(b));
}
const asOf=e=>programData.sources[e.provider]?.checked||snapshot.checked;
function eventCard(e,rank=null){
 const p=find(e.place);
 let hints="";
 if(rank){
  const age=!rank.fit.length?"":rank.yes===rank.fit.length?(rank.fit.length>1?"두 아이 대상":"대상 연령 맞음"):rank.yes?"한 아이 대상":rank.possible?"연령 확인 필요":"대상 연령 다름";
  const distance=rank.km!==null?(rank.km<1?Math.round(rank.km*1000)+"m":rank.km.toFixed(1)+"km")+" · 직선거리":rank.local?(p?.district||e.district):"";
  hints='<p class="event-tags">'+[...rank.tags,age,distance,e.status].filter(Boolean).map(v=>'<span>'+esc(v)+'</span>').join("")+'</p>';
 }
 return '<article class="card"><div><h3><button class="title" data-event="'+esc(e.id)+'">'+esc(e.title)+'</button></h3><p class="meta">'+esc([p?.name||e.venue,e.audience].filter(Boolean).join(" · "))+'</p><p class="when">'+esc(eventWhen(e))+'</p>'+hints+'</div>'+fav(e.id,e.title,E,"esave")+'</article>';
}
function programSection(p){
 const events=upcoming().filter(e=>e.place===p.id),src=coverage(p);
 const title='<h3 class="program-heading">이 장소의 프로그램</h3>';
 if(events.length)return title+'<div class="program-rows">'+events.map(e=>'<button class="program-row" data-event="'+esc(e.id)+'"><strong>'+esc(e.title)+'</strong><small>'+esc(eventWhen(e))+'</small></button>').join("")+'</div>';
 return title+'<p class="meta">'+(src&&!src.stale?"수집한 예정 프로그램이 없어요. 공식 안내도 확인해 보세요.":"이 장소의 프로그램은 자동으로 확인하지 못했어요. 공식 안내를 확인해 주세요.")+'</p>';
}
function regionalNotices(){
 const raw=Object.values(programData.sources).flatMap(s=>Array.isArray(s.notices)?s.notices:[]);
 const items=[...new Map(raw.filter(n=>n&&trustedNotice(n.source)&&(!nearbyOnly||nearbyDistricts.includes(n.district))).map(n=>[n.source,n])).values()]
  .sort((a,b)=>String(b.published).localeCompare(String(a.published)));
 if(!items.length)return "";
 return '<details class="region-notices"><summary>공식 공지 원문 <small>'+items.length+'건</small></summary><p class="meta">게시일 기준입니다. 행사 날짜를 확인하지 못한 공지도 있어요.</p><div class="notice-items">'+
 items.map(n=>link(n.source,esc(n.title)+'<small>'+esc([n.venue,n.published].filter(Boolean).join(" · "))+'</small>')).join("")+'</div><details><summary>기관별 공식 채널과 수집 범위</summary><p class="meta">'+esc(Object.entries(programData.sources).map(([k,v])=>(sourceNames[k]||k)+(v.stale?" (이전 결과)":"")).join(" · "))+'</p><div class="links">'+officialChannels.map(([name,url])=>link(url,name)).join("")+'</div></details></details>';
}
function placeLinks(p){const [blog,ig]=dongjakChannels[p.id]||[];return '<div class="links">'+link(p.register,p.kind==="키즈카페"?"공식 회차 예약":"문화프로그램 신청")+link(p.url,"공식 안내")+link(p.blog||(blog&&"https://blog.naver.com/"+blog),"네이버 블로그")+link(p.instagram||(ig&&"https://www.instagram.com/"+ig+"/"),"인스타그램")+link(p.channel,"카카오톡 채널")+'</div>'}
function destination(p){return '<div class="links">'+link(naverLink(p),"네이버지도")+'</div>'}
function placeBox(p){return '<article class="place"><div class="between"><div><span class="badge">'+esc([p.kind,p.district].filter(Boolean).join(" · "))+'</span><h2>'+esc(p.name)+'</h2></div>'+fav(p.id,p.name)+'</div><p class="meta">'+esc(p.address||"공식 안내에서 위치 확인")+'</p>'+(p.info?'<p class="meta">'+esc(p.info)+'</p>':'')+(p.hours?'<p class="meta">운영 · '+esc(p.hours)+'</p>':'')+destination(p)+placeLinks(p)+(tab!=="map"?'<div class="links"><button class="quiet" data-jump="'+esc(p.id)+'">지도에서 보기</button></div>':'')+programSection(p)+'</article>'}
function empty(t){return '<div class="empty">'+t+'</div>'}
const seoulDistricts=["강남구","강동구","강북구","강서구","관악구","광진구","구로구","금천구","노원구","도봉구","동대문구","동작구","마포구","서대문구","서초구","성동구","성북구","송파구","양천구","영등포구","용산구","은평구","종로구","중구","중랑구"];
const option=(value,current)=>'<option value="'+esc(value)+'"'+(value===current?' selected':'')+'>'+esc(value)+'</option>';
function rankingSettings(){
 const label=[pref.birth.map(x=>String(x).slice(0,4)).join("·")+(pref.birth.length?"년생":""),here?"현재 위치":pref.district].filter(Boolean).join(" · ");
 return '<details id="rank-settings"><summary>추천 기준'+(label?' <small>'+esc(label)+'</small>':' 설정')+'</summary><form id="prefs-form"><label>아이 출생연도(월 선택 입력)<input name="birth" inputmode="text" placeholder="예: 2022-05, 2025" value="'+esc(pref.birth.join(", "))+'"></label><label>가까운 자치구<select name="district">'+['',...seoulDistricts].map(x=>x?option(x,pref.district):'<option value="">선택 안 함</option>').join("")+'</select></label><div class="rank-actions"><button type="button" class="quiet" data-getlocation>'+(here?'현재 위치 해제':'현재 위치 사용')+'</button><button class="quiet" type="submit">적용</button></div><p class="note">출생연도·월과 자치구는 이 브라우저에만 저장해요. 현재 위치는 저장하지 않아요. 나이 기준이 모호한 공지는 원문 확인이 필요해요.</p></form></details>';
}
function programResults(){
 if(!programReady)return {count:"불러오는 중…",html:empty("공식 프로그램을 불러오는 중이에요.")};
 const districtOf=e=>find(e.place)?.district||e.district;
 const ev=allEvents().filter(e=>(eventMode!=="관심 기관"||F.has(e.place))&&(!nearbyOnly||nearbyDistricts.includes(districtOf(e))));
 const ranked=rankPrograms(ev,places,{...pref,here,topic:chosenTopic,query:programQuery,sort:programSort,eligible:eligibleOnly});
 const html=ranked.length?'<div class="cards">'+ranked.slice(0,eventLimit).map(r=>eventCard(r.e,r)).join("")+'</div>'+
 (ranked.length>eventLimit?'<button class="quiet event-more" data-eventmore>프로그램 더 보기</button>':''):empty("조건에 맞는 프로그램이 없어요.");
 return {count:ranked.length+"개",html};
}
function updateProgramResults(){
 const list=document.querySelector("#week-results");if(!list)return;
 const result=programResults();
 document.querySelector("#week-count").textContent=result.count;list.innerHTML=result.html;
}
function week(){
 const ps=places.filter(p=>F.has(p.id)),result=programResults();
 return '<h1 class="visually-hidden">이번 주</h1><section class="section"><div class="secthead"><h2>다가오는 프로그램</h2><span id="week-count" role="status">'+result.count+'</span></div>'+
 '<div class="program-toolbar"><input type="search" class="searchfield" id="program-query" aria-label="프로그램 키워드 검색" placeholder="예: 그림책, 만들기" value="'+esc(programQuery)+'"><select id="program-sort" aria-label="프로그램 정렬">'+["추천","가까운 날짜","가까운 장소"].map(x=>option(x,programSort)).join("")+'</select></div>'+
 '<div class="program-topics" role="group" aria-label="프로그램 키워드">'+topics.map(x=>chip("topic",x,chosenTopic===x)).join("")+'</div>'+
 '<div class="program-ranking">'+rankingSettings()+'<div class="program-picks" role="group" aria-label="추천 필터">'+chip("nearby","동작·인접 지역",nearbyOnly)+chip("eventfilter","관심 기관",eventMode==="관심 기관")+(pref.birth.length?chip("eligible","연령 맞는 것만",eligibleOnly):"")+'</div></div>'+
 '<div id="week-results">'+result.html+'</div><div id="regional-notices">'+regionalNotices()+'</div></section><section class="section"><div class="secthead"><h2>관심 기관</h2><span>'+ps.length+'곳</span></div>'+
 (ps.length?ps.map(placeBox).join(""):'<div class="links"><button class="quiet" data-openmap>지도에서 찾기</button><button class="quiet" data-jump="library-dongjak-english-maru">동작영어마루도서관</button></div>')+
 '<p class="note">연결된 공식 목록 기준입니다. 연령과 접수 상태는 신청 전에 원문에서 확인해 주세요.</p></section>';
}
function saved(){
 const ps=places.filter(p=>F.has(p.id)),ev=allEvents().filter(e=>E.has(e.id)),isPlace=savedMode==="장소";
 return '<h1 class="visually-hidden">저장</h1><div class="saved-toolbar"><div class="row" role="group" aria-label="저장 항목 종류">'+
 ["장소","프로그램"].map(x=>chip("savedtab",x,savedMode===x)).join("")+'</div>'+
 (isPlace&&ps.length?'<button class="quiet saved-map" data-openfavorites>지도에서 보기</button>':'')+
 '</div><section class="section saved-content">'+(isPlace?(ps.length?ps.map(placeBox).join(""):empty("저장한 장소가 없어요.")):(ev.length?'<div class="cards">'+ev.map(eventCard).join("")+'</div>':empty("찜한 프로그램이 없어요.")))+
 (isPlace&&ps.length?'<p class="note">이 브라우저에 저장한 장소예요.</p>':'')+'</section>';
}
function getFiltered(){return filtered(places,{kind,query:q,saved:only},F)}
function showMapList(draw=true,{fit=only}={}){
 const ps=getFiltered(),searching=Boolean(q.trim()),list=document.querySelector("#map-list");
 const target=document.querySelector(searching?"#before-map":"#after-map");
 if(list.parentElement!==target)target.append(list);
 list.classList.toggle("search-results",searching);
 document.querySelector("#list-label").textContent=searching?"검색 결과":only?"즐겨찾기 장소":"장소 목록";
 document.querySelector("#results-count").textContent=loaded||ps.length?ps.length+"곳":"불러오는 중…";
 const limit=searching&&listLimit===12?3:listLimit;
 document.querySelector("#results").innerHTML=ps.slice(0,limit).map(p=>'<div class="resultline"><button class="namebtn" data-select="'+esc(p.id)+'">'+esc(p.name)+'<small class="meta">'+esc([p.district,p.kind].filter(Boolean).join(" · "))+'</small></button>'+fav(p.id,p.name)+'</div>').join("")||(loaded?empty(only&&!F.size?"아직 저장한 장소가 없어요. 전체 지도에서 ♡를 눌러 저장해 보세요.":"조건에 맞는 장소가 없어요."):"");
 const more=document.querySelector("#more");more.hidden=ps.length<=limit;
 more.textContent="더 보기 ("+(ps.length-limit)+"곳)";
 if(draw&&map){const pins=ps.filter(hasPin);map.draw(pins);if(fit)map.fit(pins)}
}
function selectedPlace(p){
 const e=upcoming().find(e=>e.place===p.id);
 return '<div class="selection-head"><div><h2 id="selection-title">'+esc(p.name)+'</h2><p class="meta">'+esc([p.district,p.kind].filter(Boolean).join(" · "))+'</p></div>'+fav(p.id,p.name)+'<button class="selection-close" data-clear aria-label="장소 선택 닫기">×</button></div>'+
 (e?'<button class="selection-event" data-event="'+esc(e.id)+'"><span>다음 프로그램</span><strong>'+esc(e.title)+'</strong><small>'+esc(eventWhen(e))+'</small></button>':'')+
 '<div class="selection-actions">'+link(naverLink(p),"네이버지도 열기")+'<button data-place-detail="'+esc(p.id)+'">상세 보기</button></div>';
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
 showDialog('<div class="between"><h2 id="dialogtitle">'+esc(p.name)+'</h2><button class="close" data-close aria-label="닫기">×</button></div><p class="meta">'+esc([p.district,p.kind].filter(Boolean).join(" · "))+'</p><p class="place-body">'+esc(p.address||"공식 안내에서 위치 확인")+'</p>'+
 (p.info?'<p class="place-body">'+esc(p.info)+'</p>':'')+(p.hours?'<p class="place-body">운영 · '+esc(p.hours)+'</p>':'')+programSection(p)+placeLinks(p));
}
async function mapPage(){
 root.innerHTML='<h1 class="visually-hidden">지도에서 찾기</h1><div class="filterbox"><div class="map-searchbar"><input class="searchfield" id="query" type="search" aria-label="장소 이름이나 자치구 검색" placeholder="예: 영어마루, 용산구">'+chip("only","즐겨찾기만",only)+'</div><div class="row">'+["전체","키즈카페","도서관","박물관·체험"].map(x=>chip("kind",x,kind===x)).join("")+'</div></div><div id="before-map"></div><div id="map-frame" class="mapbox" hidden role="region" aria-label="기관 위치 지도"><div id="actual-map" class="map-surface"></div></div><p class="mapstate" id="map-status" role="status">네이버지도를 불러오는 중…</p><div id="after-map"><section id="map-list" aria-labelledby="list-label"><div class="listhead"><h2 id="list-label">장소 목록</h2><span class="meta" id="results-count" role="status"></span></div><div id="results" class="resultlist"></div><button class="quiet" id="more" data-more hidden>더 보기</button></section></div><section id="selected" class="selection" aria-labelledby="selection-title" hidden></section>';
 const input=document.querySelector("#query"),host=document.querySelector("#actual-map"),frame=document.querySelector("#map-frame"),status=document.querySelector("#map-status"),epoch=++mapEpoch;
 input.value=q;input.addEventListener("input",()=>{q=input.value;listLimit=12;clearPlace();showMapList()});
 map=null;showMapList(false);focusPlace(find(pick),{pan:false});
 const isCurrent=()=>epoch===mapEpoch;
 const fallback=err=>{
  if(!isCurrent())return;
  map?.destroy();map=null;frame.hidden=true;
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
function render(){applyPreset();root.classList.remove("has-selection");const wanted=location.hash.slice(1);tab=["week","map","saved"].includes(wanted)?wanted:"week";root.dataset.view=tab;mapEpoch++;map?.destroy();map=null;document.querySelectorAll("nav a").forEach(a=>{if(a.dataset.tab===tab)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});if(tab==="map") mapPage();else root.innerHTML=tab==="saved"?saved():week();if(loaded&&failed)root.insertAdjacentHTML("beforeend",'<p class="note">일부 기관 목록을 불러오지 못했습니다. 나머지는 계속 이용할 수 있어요.</p>')}
function reselect(id){pick=id;q="";kind="전체";only=false;if(dlg.open)dlg.close();goto("map")}
function eventDialog(ev){const p=find(ev.place);showDialog('<div class="between"><div><h2 id="dialogtitle">'+esc(ev.title)+'</h2><p class="meta">'+esc(p?.name||ev.venue)+'</p></div><button class="close" data-close aria-label="닫기">×</button></div><p class="when">'+esc(eventWhen(ev))+'</p><p>'+esc(ev.audience)+'</p><p class="note">공지 확인: '+asOf(ev)+' · 최신 접수 상태는 원문에서 확인해 주세요.</p><a class="cta" href="'+esc(ev.source)+'" target="_blank" rel="noopener">공식 접수 확인</a>'+ (p?'<div class="links"><button class="quiet" data-jump="'+esc(ev.place)+'">지도에서 기관 보기</button></div>':''))}
document.addEventListener("click",e=>{const d=e.target.closest("button")?.dataset;if(!d)return;
 if(d.fav||d.esave){const key=d.fav||d.esave,set=d.fav?F:E;const was=set.has(key);was?set.delete(key):set.add(key);const ok=save(d.fav?FAVORITES_KEY:"kidsWeekEventFavorites",set);msg(ok?(was?"저장을 해제했어요.":"저장했어요."):"이 브라우저는 저장을 허용하지 않아요.");if(tab==="map"){
   if(only){if(pick===key&&was)clearPlace();showMapList()}
   for(const b of document.querySelectorAll("[data-fav]"))if(b.dataset.fav===key){b.setAttribute("aria-pressed",String(!was));b.textContent=was?"♡":"♥"}
  }else render()}
 else if(d.kind||"only" in d){if(d.kind)kind=d.kind;else only=!only;listLimit=12;document.querySelectorAll("[data-kind]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.kind===kind)));document.querySelector("[data-only]").setAttribute("aria-pressed",String(only));clearPlace();showMapList(true,{fit:only||"only" in d})}
 else if("nearby" in d){nearbyOnly=!nearbyOnly;eventLimit=8;e.target.closest("button").setAttribute("aria-pressed",String(nearbyOnly));updateProgramResults();document.querySelector("#regional-notices").innerHTML=regionalNotices()}
 else if(d.eventfilter){eventMode=eventMode===d.eventfilter?"":d.eventfilter;eventLimit=8;e.target.closest("button").setAttribute("aria-pressed",String(Boolean(eventMode)));updateProgramResults()}
 else if(d.topic){chosenTopic=d.topic;eventLimit=8;document.querySelectorAll("[data-topic]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.topic===chosenTopic)));updateProgramResults()}
 else if("eligible" in d){eligibleOnly=!eligibleOnly;eventLimit=8;e.target.closest("button").setAttribute("aria-pressed",String(eligibleOnly));updateProgramResults()}
 else if("getlocation" in d){
  if(here){here=null;render();return}
  if(!navigator.geolocation){msg("이 브라우저에서는 현재 위치를 쓸 수 없어요. 자치구를 선택해 주세요.");return}
  navigator.geolocation.getCurrentPosition(pos=>{here={lat:pos.coords.latitude,lng:pos.coords.longitude};eventLimit=8;if(tab==="week")render()},()=>msg("현재 위치를 확인할 수 없어요. 자치구를 선택해 주세요."),{maximumAge:300000,timeout:10000});
 }
 else if("eventmore" in d){eventLimit+=12;updateProgramResults()}
 else if(d.savedtab){savedMode=d.savedtab;render()}
 else if(d.select){document.querySelector("#query").blur();focusPlace(find(d.select),{fromSearch:true})}
 else if(d.placeDetail){const p=find(d.placeDetail);if(p)placeDialog(p)}
 else if("clear" in d){clearPlace();document.querySelector('nav a[data-tab="map"]').focus({preventScroll:true})}
 else if("more" in d){listLimit+=24;showMapList(false)}
 else if(d.jump)reselect(d.jump);
 else if("openfavorites" in d){q="";kind="전체";only=true;pick="";listLimit=12;goto("map")}
 else if("openmap" in d)goto("map");
 else if(d.event){const item=allEvents().find(x=>x.id===d.event);if(item)eventDialog(item)}
 else if("close" in d)dlg.close()});
document.addEventListener("input",e=>{if(e.target.id==="program-query"){programQuery=e.target.value;eventLimit=8;updateProgramResults()}});
document.addEventListener("change",e=>{if(e.target.id==="program-sort"){programSort=e.target.value;eventLimit=8;updateProgramResults()}});
document.addEventListener("submit",e=>{
 if(e.target.id!=="prefs-form")return;
 e.preventDefault();
 const f=new FormData(e.target);
 pref={birth:cleanYears(String(f.get("birth")).split(/[ ,·]+/)),district:cleanDistrict(f.get("district"))};
 persistPref();if(!pref.birth.length)eligibleOnly=false;
 eventLimit=8;render();
});
window.addEventListener("hashchange",()=>{render();scrollTo(0,0)});
window.addEventListener("storage",ev=>{if(ev.key===FAVORITES_KEY){F.clear();for(const id of read(FAVORITES_KEY))F.add(id);if(tab==="map"){if(only&&pick&&!F.has(pick))clearPlace();showMapList(only);focusPlace(find(pick),{pan:false})}else render()}});
dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close()});
render();
const fetchJson=async (url,timeout=6000)=>{
 const r=await fetch(url,{signal:AbortSignal.timeout(timeout)});if(!r.ok)throw new Error("unavailable");return r.json();
};
const promises=Promise.allSettled(sources.map(async src=>{const json=await fetchJson("../data/"+src[2]);if(!Array.isArray(json))throw new Error(src[2]);return json.map((x,i)=>convert(x,i,src)).filter(x=>x.name)}));
const seed=fetchJson("./programs.json?v=3").catch(()=>null);
const published=location.hostname==="jaybleee.github.io"?fetchJson("https://raw.githubusercontent.com/Jaybleee/seoulkidscafe/program-feed/week/programs.json",3500).catch(()=>null):Promise.resolve(null);
function refreshPrograms(data){
 programReady=true;programData=data;
 if(tab==="map"){if(!dlg.open)focusPlace(find(pick),{pan:false})}else if(tab==="week"&&!dlg.open){updateProgramResults();document.querySelector("#regional-notices").innerHTML=regionalNotices()}else if(!dlg.open)render();
}
seed.then(data=>refreshPrograms(combineFeeds(data,null)));
Promise.all([seed,published]).then(([local,remote])=>{if(remote)refreshPrograms(combineFeeds(local,remote))});
const all=await promises;
for(const res of all){if(res.status==="fulfilled")places.push(...res.value);else failed++}loaded=true;
if(tab==="map"){showMapList();focusPlace(find(pick))}else if(tab==="week"&&!dlg.open){if(F.size)render();else updateProgramResults()}else if(!dlg.open)render();
