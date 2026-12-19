import {placesExtra,snapshot} from "./config.mjs";
import {mountMap} from "./map.mjs?v=mobile-3";
import {FAVORITES_KEY,sources,convert,hasPin,filtered,naverLink,availableEvents} from "./model.mjs";
const root=document.querySelector("#main"), dlg=document.querySelector("#dialog"),detail=document.querySelector("#detail"),toast=document.querySelector("#toast");
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const read=key=>{try{const v=JSON.parse(localStorage.getItem(key)||"[]");return new Set(Array.isArray(v)?v.filter(x=>typeof x==="string"):[])}catch{return new Set()}};
const F=read(FAVORITES_KEY), E=read("kidsWeekEventFavorites");
const save=(k,set)=>{try{localStorage.setItem(k,JSON.stringify([...set]));return true}catch{return false}};
let places=[...placesExtra], loaded=false,failed=0,kind="전체",q="",only=false,tab="",pick="",map=null,mapEpoch=0,timer,listLimit=12,savedMode="장소";
const find=id=>places.find(x=>x.id===id), upcoming=()=>availableEvents(snapshot.events);
const link=(url,name)=>url?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+name+'</a>':'';
const chip=(d,x,on)=>'<button class="chip" data-'+d+'="'+esc(x)+'" aria-pressed="'+on+'">'+esc(x)+'</button>';
const fav=(id,name,set=F,action="fav")=>'<button class="iconbtn" data-'+action+'="'+esc(id)+'" aria-pressed="'+set.has(id)+'" aria-label="'+esc(name+' 즐겨찾기')+'">'+(set.has(id)?'♥':'♡')+'</button>';
const msg=s=>{toast.textContent=s;clearTimeout(timer);timer=setTimeout(()=>toast.textContent="",2100)};
const time=new Intl.DateTimeFormat("ko-KR",{month:"long",day:"numeric",weekday:"short",hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Asia/Seoul"});
function goto(hash){if(location.hash!=="#"+hash)location.hash=hash;else render();scrollTo(0,0)}
function art(){return '<svg class="art" viewBox="0 0 180 150" aria-hidden="true"><path d="M2 141Q28 109 72 123Q113 96 177 109V150H2Z" fill="#bfd6ab"/><circle cx="135" cy="40" r="22" fill="#f1ca70"/><path d="M45 117V56M48 96l-18-14m16 0 16-15" fill="none" stroke="#4a7356" stroke-width="5" stroke-linecap="round"/><path d="M29 85c-27-15-14-39 9-36C41 23 73 38 67 52c24 12 11 37-9 35" fill="#78a16f"/><path d="M65 119V88l29-25 35 25v34" fill="#fbefcd" stroke="#56745a" stroke-width="3"/><path d="m62 92 33-30 38 30" fill="none" stroke="#ae6047" stroke-width="8" stroke-linecap="round"/><rect x="91" y="97" width="14" height="24" rx="3" fill="#6c9771"/><path d="M138 124c12-21 26-10 22 3m-10-2c0-13 10-23 21-20" fill="none" stroke="#63906a" stroke-width="4" stroke-linecap="round"/><path d="M73 137c17 1 26 7 27 13" stroke="#f7e4b5" stroke-width="10" fill="none"/></svg>'}
function eventCard(e){const p=find(e.place);return '<article class="card"><div><span class="badge">공식 공지 · '+snapshot.checked+' 확인</span><h3><button class="title" data-event="'+esc(e.id)+'">'+esc(e.title)+'</button></h3><p class="meta">'+esc(p?.name)+' · '+esc(e.audience)+'</p><p class="when">'+esc(time.format(new Date(e.start)))+'</p></div>'+fav(e.id,e.title,E,"esave")+'</article>'}
function placeLinks(p){return '<div class="links">'+link(p.register,p.kind==="키즈카페"?"공식 회차 예약":"문화프로그램 신청")+link(p.url,"공식 안내")+link(p.blog,"네이버 블로그")+link(p.instagram,"인스타그램")+link(p.channel,"카카오톡 채널")+'</div>'}
function destination(p){return '<div class="links">'+link(naverLink(p),"네이버지도")+'</div>'}
function placeBox(p){return '<article class="place"><div class="between"><div><span class="badge">'+esc([p.kind,p.district].filter(Boolean).join(" · "))+'</span><h2>'+esc(p.name)+'</h2></div>'+fav(p.id,p.name)+'</div><p class="meta">'+esc(p.address||"공식 안내에서 위치 확인")+'</p>'+(p.info?'<p class="meta">'+esc(p.info)+'</p>':'')+(p.hours?'<p class="meta">운영 · '+esc(p.hours)+'</p>':'')+destination(p)+placeLinks(p)+(tab!=="map"?'<div class="links"><button class="quiet" data-jump="'+esc(p.id)+'">지도에서 보기</button></div>':'')+upcoming().filter(e=>e.place===p.id).map(eventCard).join("")+'</article>'}
function empty(t){return '<div class="empty">'+t+'</div>'}
function week(){const ps=places.filter(p=>F.has(p.id)), ev=upcoming().filter(e=>F.has(e.place));return '<div class="hero"><div class="hero-copy"><span class="overline">즐겨찾기한 기관의 소식</span><h1>이번 주, 아이랑<br>뭐 할까요?</h1><p>갈 곳부터 프로그램까지 한눈에</p></div>'+art()+'</div><section class="section"><div class="secthead"><h2>다가오는 프로그램</h2><span>'+ev.length+'개</span></div>'+(ev.length?'<div class="cards">'+ev.map(eventCard).join("")+'</div>':empty(ps.length?"저장한 기관에 등록된 일정이 아직 없어요. 아래 공식 출처에서 확인할 수 있어요.":"지도에서 관심 기관을 저장하면 여기에 소식이 모여요."))+'</section><section class="section"><div class="secthead"><h2>관심 기관</h2><span>'+ps.length+'곳</span></div>'+(ps.length?ps.map(placeBox).join(""):'<button class="cta" data-openmap>지도에서 기관 찾기</button><div class="links"><button class="quiet" data-jump="library-dongjak-english-maru">동작영어마루도서관 보기</button></div>')+'<p class="note">공식 페이지에서 확인한 일정만 표시합니다. 실시간 접수 현황과 자동 수집·알림은 아직 연결하지 않았습니다.</p></section>'}
function saved(){const ps=places.filter(p=>F.has(p.id)),ev=snapshot.events.filter(e=>E.has(e.id));return '<div class="pagehead"><h1>저장한 것</h1><p class="sub">이 브라우저의 기존 장소 즐겨찾기도 그대로 표시됩니다.</p></div><div class="row">'+["장소","프로그램"].map(x=>chip("savedtab",x,savedMode===x)).join("")+'</div><section class="section">'+(savedMode==="장소"?(ps.length?'<button class="quiet saved-map" data-openfavorites>즐겨찾기 지도 보기</button>'+ps.map(placeBox).join(""):empty("저장한 장소가 없어요.")):(ev.length?'<div class="cards">'+ev.map(eventCard).join("")+'</div>':empty("찜한 프로그램이 없어요.")))+'</section>'}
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
 (e?'<button class="selection-event" data-event="'+esc(e.id)+'"><span>다음 프로그램</span><strong>'+esc(e.title)+'</strong><small>'+esc(time.format(new Date(e.start)))+'</small></button>':'')+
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
 (p.info?'<p class="place-body">'+esc(p.info)+'</p>':'')+(p.hours?'<p class="place-body">운영 · '+esc(p.hours)+'</p>':'')+placeLinks(p));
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
function render(){root.classList.remove("has-selection");const wanted=location.hash.slice(1);tab=["week","map","saved"].includes(wanted)?wanted:"week";mapEpoch++;map?.destroy();map=null;document.querySelectorAll("nav a").forEach(a=>{if(a.dataset.tab===tab)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});if(tab==="map") mapPage();else root.innerHTML=tab==="saved"?saved():week();if(loaded&&failed)root.insertAdjacentHTML("beforeend",'<p class="note">일부 기관 목록을 불러오지 못했습니다. 나머지는 계속 이용할 수 있어요.</p>')}
function reselect(id){pick=id;q="";kind="전체";only=false;if(dlg.open)dlg.close();goto("map")}
function eventDialog(ev){const p=find(ev.place);showDialog('<div class="between"><div><h2 id="dialogtitle">'+esc(ev.title)+'</h2><p class="meta">'+esc(p?.name)+'</p></div><button class="close" data-close aria-label="닫기">×</button></div><p class="when">'+esc(time.format(new Date(ev.start)))+'</p><p>'+esc(ev.audience)+'</p><p class="note">공지 확인: '+snapshot.checked+' · 최신 접수 상태는 원문에서 확인해 주세요.</p><a class="cta" href="'+esc(ev.source)+'" target="_blank" rel="noopener">공식 접수 확인</a><div class="links"><button class="quiet" data-jump="'+esc(ev.place)+'">지도에서 기관 보기</button></div>')}
document.addEventListener("click",e=>{const d=e.target.closest("button")?.dataset;if(!d)return;
 if(d.fav||d.esave){const key=d.fav||d.esave,set=d.fav?F:E;const was=set.has(key);was?set.delete(key):set.add(key);const ok=save(d.fav?FAVORITES_KEY:"kidsWeekEventFavorites",set);msg(ok?(was?"저장을 해제했어요.":"저장했어요."):"이 브라우저는 저장을 허용하지 않아요.");if(tab==="map"){
   if(only){if(pick===key&&was)clearPlace();showMapList()}
   for(const b of document.querySelectorAll("[data-fav]"))if(b.dataset.fav===key){b.setAttribute("aria-pressed",String(!was));b.textContent=was?"♡":"♥"}
  }else render()}
 else if(d.kind||"only" in d){if(d.kind)kind=d.kind;else only=!only;listLimit=12;document.querySelectorAll("[data-kind]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.kind===kind)));document.querySelector("[data-only]").setAttribute("aria-pressed",String(only));clearPlace();showMapList(true,{fit:only||"only" in d})}
 else if(d.savedtab){savedMode=d.savedtab;render()}
 else if(d.select){document.querySelector("#query").blur();focusPlace(find(d.select),{fromSearch:true})}
 else if(d.placeDetail){const p=find(d.placeDetail);if(p)placeDialog(p)}
 else if("clear" in d){clearPlace();document.querySelector('nav a[data-tab="map"]').focus({preventScroll:true})}
 else if("more" in d){listLimit+=24;showMapList(false)}
 else if(d.jump)reselect(d.jump);
 else if("openfavorites" in d){q="";kind="전체";only=true;pick="";listLimit=12;goto("map")}
 else if("openmap" in d)goto("map");
 else if(d.event){const item=snapshot.events.find(x=>x.id===d.event);if(item)eventDialog(item)}
 else if("close" in d)dlg.close()});
window.addEventListener("hashchange",()=>{render();scrollTo(0,0)});
window.addEventListener("storage",ev=>{if(ev.key===FAVORITES_KEY){F.clear();for(const id of read(FAVORITES_KEY))F.add(id);if(tab==="map"){if(only&&pick&&!F.has(pick))clearPlace();showMapList(only);focusPlace(find(pick),{pan:false})}else render()}});
dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close()});
render();
const all=await Promise.allSettled(sources.map(async src=>{const r=await fetch("../data/"+src[2],{signal:AbortSignal.timeout(6000)});if(!r.ok)throw new Error(src[2]);const json=await r.json();if(!Array.isArray(json))throw new Error(src[2]);return json.map((x,i)=>convert(x,i,src)).filter(x=>x.name)}));
for(const res of all){if(res.status==="fulfilled")places.push(...res.value);else failed++}loaded=true;
if(tab==="map"){showMapList();focusPlace(find(pick))}else render();
