import {https} from "./model.mjs";
const official={"seoul-kids":"umppa.seoul.go.kr","dongjak":"lib.dongjak.go.kr","seoul-culture":"culture.seoul.go.kr"};
export function validFeed(data){
 return Boolean(data?.version===1&&data.sources&&typeof data.sources==="object"&&Array.isArray(data.events));
}
export function normalizeFeed(data){
 if(!validFeed(data))return {sources:{},events:[]};
 const sources=Object.fromEntries(Object.entries(data.sources).filter(([k,v])=>Object.hasOwn(official,k)&&Array.isArray(v?.places)&&/^\d{4}-\d{2}-\d{2}$/.test(v.checked)));
 const events=data.events.filter(e=>{
  return e&&typeof e.id==="string"&&typeof e.place==="string"&&typeof e.title==="string"&&Object.hasOwn(sources,e.provider)&&
    https(e.source)&&new URL(e.source).hostname===official[e.provider]&&Number.isFinite(Date.parse(e.start))&&Date.parse(e.end)>=Date.parse(e.start);
 });
 return {sources,events};
}
export function combineFeeds(seed,remote){
 const base=normalizeFeed(seed), newer=normalizeFeed(remote);
 for(const [provider,source] of Object.entries(newer.sources)){
  if((base.sources[provider]?.checked||"")>source.checked)continue;
  if(source.stale&&base.sources[provider]?.checked===source.checked&&!base.sources[provider].stale)continue;
  base.sources[provider]=source;
  base.events=base.events.filter(e=>e.provider!==provider).concat(newer.events.filter(e=>e.provider===provider));
 }
 return base;
}
