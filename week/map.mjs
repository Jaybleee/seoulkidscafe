import {KAKAO_JS_KEY} from "./config.mjs";
function load(src){return new Promise((ok,no)=>{const s=document.createElement("script");const timer=setTimeout(fail,5000);function fail(){clearTimeout(timer);s.remove();no(new Error("지도 로드 실패"))}s.async=true;s.src=src;s.onload=()=>{clearTimeout(timer);ok()};s.onerror=fail;document.head.append(s)})}
const center=[37.54,126.98];
const coord=p=>[p.lat,p.lng];
const applyDot=(el,p)=>{el.type="button";el.className="poi";el.textContent=p.kind==="키즈카페"?"놀":p.kind==="도서관"?"책":"체";el.setAttribute("aria-label",p.name);el.title=p.name};
export async function mountMap(host,picked){
 if(KAKAO_JS_KEY){
  try{
   await load("https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&appkey="+encodeURIComponent(KAKAO_JS_KEY));
   const k=window.kakao.maps;
   await Promise.race([new Promise(ok=>k.load(ok)),new Promise((_,no)=>setTimeout(()=>no(new Error("카카오 인증 지연")),4500))]);
   const xy=([lat,lng])=>new k.LatLng(lat,lng), m=new k.Map(host,{center:xy(center),level:9});
   let layers=[];
   return {name:"카카오맵",clear:()=>host.replaceChildren(),refresh:()=>m.relayout(),
     focus:p=>{m.setLevel(4);m.panTo(xy(coord(p)))},
     draw:ps=>{layers.forEach(x=>x.setMap(null));layers=ps.map(p=>{const b=document.createElement("button");applyDot(b,p);b.onclick=()=>picked(p);return new k.CustomOverlay({map:m,position:xy(coord(p)),content:b,zIndex:3})})}};
  }catch(err){host.replaceChildren()}
 }
 await load("https://unpkg.com/leaflet@1.9.4/dist/leaflet.js");
 const L=window.L;
 const m=L.map(host,{scrollWheelZoom:false,tapHold:false}).setView(center,11);
 const tiles=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(m);
 let anyTile=false;
 tiles.on("tileload",()=>{anyTile=true;host.classList.remove("tile-failed")});
 tiles.on("tileerror",()=>{if(!anyTile)host.classList.add("tile-failed")});
 const layers=L.layerGroup().addTo(m);
 return {name:"OpenStreetMap",refresh:()=>m.invalidateSize(),focus:p=>m.setView(coord(p),15),
     draw:ps=>{layers.clearLayers();for(const p of ps){const b=document.createElement("button");applyDot(b,p);L.DomEvent.disableClickPropagation(b);L.DomEvent.on(b,"click",()=>picked(p));L.marker(coord(p),{keyboard:false,icon:L.divIcon({className:"point",html:b,iconSize:[38,38],iconAnchor:[19,19]})}).addTo(layers)}}};
}