export function searchPreferred(pins,query){
 const norm=s=>String(s||"").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu,"");
 const key=norm(query),exact=pins.filter(p=>norm(p.name)===key);
 if(exact.length===1)return exact[0];
 if(pins.length===1)return pins[0];
 const byName=key?pins.filter(p=>norm(p.name).includes(key)):[];
 return byName.length===1?byName[0]:null;
}
export function frameSearchMatches(map,pins,query,preferred=searchPreferred(pins,query)){
 if(preferred)map.focus(preferred);
 else if(pins.length>1)map.fit(pins);
}

import {NAVER_MAP_CLIENT_ID} from "./config.mjs";

const endpoint="https://oapi.map.naver.com/openapi/v3/maps.js";
const center=[37.54,126.98];
const failure=code=>Object.assign(new Error(code),{code});

export function createNaverLoader(win,doc,timeout=12000){
 const listeners=new Set();
 let ready,authError;
 return {
  watchAuthFailure(callback){listeners.add(callback);return ()=>listeners.delete(callback)},
  load(clientId){
   if(!clientId?.trim())return Promise.reject(failure("missing-client-id"));
   if(authError)return Promise.reject(authError);
   if(ready)return ready;
   ready=new Promise((resolve,reject)=>{
    const script=doc.createElement("script");
    let settled=false;
    const finish=(error,maps)=>{
     if(settled)return;
     settled=true;
     clearTimeout(timer);
     script.onerror=null;
     script.onload=null;
     if(error){script.remove();reject(error)}else resolve(maps);
    };
    const timer=setTimeout(()=>finish(failure("timeout")),timeout);
    const callback="kidsWeekNaverMapsReady";
    const inspect=()=>{
     const maps=win.naver?.maps;
     if(authError)finish(authError);
     else if(maps?.Map&&maps.LatLng&&maps.Marker&&maps.Event&&maps.Size)finish(null,maps);
    };
    // Some SDK builds invoke the callback while the SDK file is still executing.
    // Give the remaining exports a chance to attach before testing readiness.
    win[callback]=()=>queueMicrotask(inspect);
    script.onload=inspect;
    win.navermap_authFailure=()=>{
     if(authError)return;
     authError=failure("auth-failed");
     finish(authError);
     for(const notify of [...listeners])notify(authError);
    };
    const src=new URL(endpoint);
    src.searchParams.set("ncpKeyId",clientId.trim());
    src.searchParams.set("callback",callback);
    script.async=true;
    script.onerror=()=>finish(failure("network-error"));
    script.src=src.href;
    doc.head.append(script);
   });
   return ready;
  }
 };
}

export function createMapAdapter(maps,host,picked,viewport=host){
 const xy=(lat,lng)=>new maps.LatLng(lat,lng);
 const position=p=>xy(p.lat,p.lng);
 const map=new maps.Map(host,{center:xy(...center),zoom:11,minZoom:8,zoomControl:true,scrollWheel:false});
 const markers=new Map();
 const focus=p=>{map.setZoom(15);map.panTo(position(p))};
 function remove(entry){maps.Event.removeListener(entry.listener);entry.marker.setMap(null)}
 let previousSize="";
 function refresh(){
  // The SDK mutates its surface on setSize(); the observed CSS frame must be independent.
  const width=viewport.clientWidth,height=viewport.clientHeight,key=width+"x"+height;
  if(width&&height&&key!==previousSize){
   previousSize=key;
   map.setSize(new maps.Size(width,height));
  }
 }
 const resize=typeof ResizeObserver==="function"?new ResizeObserver(refresh):null;
 resize?.observe(viewport);
 return {
  name:"네이버지도",
  refresh,
  focus,
  fit(ps){
   if(!ps.length)return;
   if(ps.every(p=>p.lat===ps[0].lat&&p.lng===ps[0].lng)){focus(ps[0]);return}
   map.fitBounds(ps.map(position),{top:30,right:34,bottom:34,left:34,maxZoom:15});
  },
  draw(ps){
   const ids=new Set(ps.map(p=>p.id));
   for(const [id,entry] of markers)if(!ids.has(id)){remove(entry);markers.delete(id)}
   for(const p of ps){
    if(markers.has(p.id))continue;
    const marker=new maps.Marker({map,position:position(p),title:p.name,clickable:true});
    const listener=maps.Event.addListener(marker,"click",()=>picked(p));
    markers.set(p.id,{marker,listener});
   }
  },
  destroy(){resize?.disconnect();for(const entry of markers.values())remove(entry);markers.clear();map.destroy();host.replaceChildren()}
 };
}

let sdk;
export async function mountMap(host,picked,{onFailure=()=>{},isCurrent=()=>true,clientId=NAVER_MAP_CLIENT_ID,viewport=host}={}){
 sdk??=createNaverLoader(window,document);
 const maps=await sdk.load(clientId);
 if(!isCurrent())return null;
 viewport.hidden=false;
 host.hidden=false;
 const adapter=createMapAdapter(maps,host,picked,viewport);
 const unwatch=sdk.watchAuthFailure(onFailure);
 const destroy=adapter.destroy;
 return {...adapter,destroy(){unwatch();destroy()}};
}
