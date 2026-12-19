import {https} from "./model.mjs";
const official={
 "seoul-kids":["umppa.seoul.go.kr"],"kids-notices":["umppa.seoul.go.kr"],"dongjak":["lib.dongjak.go.kr"],"dongjak-notices":["lib.dongjak.go.kr"],"seoul-culture":["culture.seoul.go.kr"],
 "gwanak-libraries":["lib.gwanak.go.kr"],"ydp-libraries":["www.ydplib.or.kr"],"yongsan-libraries":["www.yslibrary.or.kr"],
 "seocho-libraries":["www.seocholib.or.kr","forest.seocholib.or.kr","seoi.seocholib.or.kr","jamwon.seocholib.or.kr","picturebook.seocholib.or.kr","naegok.seocholib.or.kr","yangjae.seocholib.or.kr","seocho.seocholib.or.kr"],
 "regional-verified":["lib.dongjak.go.kr","picturebook.seocholib.or.kr","blog.naver.com","m.blog.naver.com","www.yslibrary.or.kr","lib.gwanak.go.kr","www.ydplib.or.kr","forest.seocholib.or.kr","yangjae.seocholib.or.kr","www.scscc.or.kr"]
};
export const trustedNotice=url=>Boolean(https(url)&&Object.values(official).some(hosts=>hosts.includes(new URL(url).hostname)));
export function validFeed(data){
 return Boolean(data?.version===1&&data.sources&&typeof data.sources==="object"&&Array.isArray(data.events));
}
export function normalizeFeed(data){
 if(!validFeed(data))return {sources:{},events:[]};
 const sources=Object.fromEntries(Object.entries(data.sources).filter(([k,v])=>Object.hasOwn(official,k)&&Array.isArray(v?.places)&&/^\d{4}-\d{2}-\d{2}$/.test(v.checked)));
 const events=data.events.filter(e=>{
  return e&&typeof e.id==="string"&&typeof e.place==="string"&&typeof e.title==="string"&&Object.hasOwn(sources,e.provider)&&
    https(e.source)&&official[e.provider].includes(new URL(e.source).hostname)&&Number.isFinite(Date.parse(e.start))&&Date.parse(e.end)>=Date.parse(e.start);
 });
 return {sources,events};
}
const posterFields=["detailTags","detailKeywords","detailChecked","detailBasis"];
function carryPosterTags(row,older){
 if(!older?.detailTags||row.detailChecked&&(!older.detailChecked||row.detailChecked>=older.detailChecked))return row;
 return {...row,...Object.fromEntries(posterFields.filter(key=>Object.hasOwn(older,key)).map(key=>[key,older[key]]))};
}
export function combineFeeds(seed,remote){
 const base=normalizeFeed(seed), newer=normalizeFeed(remote);
 for(const [provider,source] of Object.entries(newer.sources)){
  const old=base.sources[provider];
  if(old&&((old.checkedAt||old.checked||"")>(source.checkedAt||source.checked||"")||source.unavailable)){
   if(source.stale&&source.attemptedAt&&(old.checkedAt||old.checked||"")<source.attemptedAt){
    base.sources[provider]={...old,stale:true,attemptedAt:source.attemptedAt};
   }
   continue;
  }
  if(source.stale&&base.sources[provider]?.checked===source.checked&&!base.sources[provider].stale&&!source.attemptedAt)continue;
  const oldEvents=base.events.filter(e=>e.provider===provider);
  const oldRows=new Map(oldEvents.map(row=>[row.source,row]));
  const oldNotices=new Map((Array.isArray(old?.notices)?old.notices:[]).filter(Boolean).map(row=>[row.source,row]));
  base.sources[provider]={...source,notices:(Array.isArray(source.notices)?source.notices:[]).filter(Boolean).map(row=>carryPosterTags(row,oldNotices.get(row.source)))};
  base.events=base.events.filter(e=>e.provider!==provider).concat(newer.events.filter(e=>e.provider===provider).map(row=>carryPosterTags(row,oldRows.get(row.source))));
 }
 return base;
}
