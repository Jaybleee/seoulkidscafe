import {test} from "node:test";
import assert from "node:assert/strict";
import {createNaverLoader,createMapAdapter} from "./map.mjs";
const mockDoc=()=>{
 const scripts=[];
 const doc={createElement:()=>({remove(){this.removed=true}}),head:{append:s=>scripts.push(s)}};
 return {doc,scripts};
};
test("blank client ID loads no SDK",async()=>{
 const {doc,scripts}=mockDoc();
 await assert.rejects(createNaverLoader({},doc).load("  "),{code:"missing-client-id"});
 assert.equal(scripts.length,0);
});
test("official SDK waits for callback, loads once, and reports late authorization errors",async()=>{
 const win={}, {doc,scripts}=mockDoc(), loader=createNaverLoader(win,doc);
 const p=loader.load("mock-id-only-no-network");
 assert.equal(loader.load("mock-id-only-no-network"),p);
 const url=new URL(scripts[0].src);
 assert.equal(url.origin+url.pathname,"https://oapi.map.naver.com/openapi/v3/maps.js");
 assert.equal(url.searchParams.get("ncpKeyId"),"mock-id-only-no-network");
 const maps={Map:class{},LatLng:class{},Marker:class{},Size:class{},Event:{}};
 win.naver={maps};
 win[url.searchParams.get("callback")]();
 assert.equal(await p,maps);
 const errors=[],stop=loader.watchAuthFailure(e=>errors.push(e.code));
 win.navermap_authFailure();stop();
 assert.deepEqual(errors,["auth-failed"]);
 await assert.rejects(loader.load("mock-id-only-no-network"),{code:"auth-failed"});
});
test("auth rejection, network error and timeout are distinct",async()=>{
 for(const code of ["auth-failed","network-error","timeout"]){
  const {doc,scripts}=mockDoc(),win={};
  const p=createNaverLoader(win,doc,15).load("mock-id-only-no-network");
  if(code==="auth-failed")win.navermap_authFailure();
  if(code==="network-error")scripts[0].onerror();
  await assert.rejects(p,{code});
  assert.ok(scripts[0].removed);
 }
});
test("adapter renders and reuses pins, returns chosen place and cleans up",()=>{
 const all=[], picks=[], removed=[];
 let map;
 const maps={
  Map:class {constructor(host,opts){this.state=opts;map=this}setSize(size){this.size=size}setZoom(z){this.zoom=z}panTo(pos){this.pos=pos}fitBounds(points,options){this.fit={points,options}}destroy(){this.destroyed=true}},
  LatLng:class {constructor(lat,lng){Object.assign(this,{lat,lng})}},
  Size:class {constructor(w,h){Object.assign(this,{w,h})}},
  Marker:class {constructor(opts){this.opts=opts;all.push(this)}setMap(m){this.map=m}},
  Event:{addListener(marker,type,action){marker.action=action;return marker},removeListener(marker){removed.push(marker)}}
 };
 const host={clientWidth:360,clientHeight:260,replaceChildren(){this.cleared=true}};
 const a={id:"a",name:"장소A",lat:37,lng:127},b={...a,id:"b",name:"장소B"};
 const adapter=createMapAdapter(maps,host,p=>picks.push(p));
 adapter.refresh();assert.equal(map.size.w,360);
 adapter.draw([a,b]);assert.equal(all.length,2);
 adapter.draw([a]);assert.equal(all.length,2);
 all[0].action();assert.deepEqual(picks,[a]);
 assert.equal(all[1].map,null);
 adapter.focus(a);assert.equal(map.zoom,15);assert.equal(map.pos.lng,127);
 adapter.fit([]);assert.equal(map.fit,undefined);
 adapter.fit([a]);assert.equal(map.zoom,15);
 adapter.fit([a,{...b,lat:37.6}]);assert.deepEqual(map.fit.points.map(p=>p.lat),[37,37.6]);assert.equal(map.fit.options.maxZoom,15);
 adapter.destroy();assert.equal(removed.length,2);assert.ok(map.destroyed&&host.cleared);
});

test("Naver callback can fire before the final constructors are exported",async()=>{
 const {doc,scripts}=mockDoc(),win={};
 const pending=createNaverLoader(win,doc).load("mock-id-only-no-network");
 const callback=new URL(scripts[0].src).searchParams.get("callback");
 win.naver={maps:{Event:{}}};
 win[callback]();
 const maps=Object.assign(win.naver.maps,{Map:class{},LatLng:class{},Marker:class{},Size:class{}});
 scripts[0].onload();
 assert.equal(await pending,maps);
});

test("map resize reads independent frame, not the SDK-mutated surface",()=>{
 const sizes=[];
 let observer, refresh;
 const original=globalThis.ResizeObserver;
 globalThis.ResizeObserver=class {constructor(fn){refresh=fn}observe(node){observer=node}disconnect(){}};
 try{
  const frame={clientWidth:356,clientHeight:360};
  const host={clientWidth:356,clientHeight:360,replaceChildren(){}};
  const maps={
   Map:class {setSize(s){sizes.push([s.w,s.h]);host.clientWidth=s.w-2;host.clientHeight=s.h-2}destroy(){}},
   Size:class {constructor(w,h){Object.assign(this,{w,h})}},
   LatLng:class {}, Event:{}
  };
  const adapter=createMapAdapter(maps,host,()=>{},frame);
  assert.equal(observer,frame);
  adapter.refresh();refresh();refresh();
  assert.deepEqual(sizes,[[356,360]]);
  frame.clientWidth=326;refresh();refresh();
  assert.deepEqual(sizes,[[356,360],[326,360]]);
  adapter.destroy();
 } finally {globalThis.ResizeObserver=original}
});

test("map search centers one or an exact venue, and frames multiple matches",async()=>{
 const {frameSearchMatches}=await import("./map.mjs");
 const log=[],map={focus:p=>log.push(p.name),fit:ps=>log.push(ps.length)};
 const a={name:"동작영어마루도서관"},b={name:"영어마루 작은도서관"};
 frameSearchMatches(map,[a],"영어마루");
 frameSearchMatches(map,[b,a],"동작 영어마루도서관");
 frameSearchMatches(map,[b,a],"영어마루");
 frameSearchMatches(map,[{name:"흑석동점",address:"까망돌도서관"},a],"동작영어");
 frameSearchMatches(map,[],"없음");
 assert.deepEqual(log,[a.name,a.name,2,a.name]);
});
