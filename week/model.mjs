export const FAVORITES_KEY="seoulKidsMapFavorites";
export const sources=[["kids","키즈카페","kids_cafes.json"],["library","도서관","libraries.json"],["museum","박물관·체험","museums.json"]];
const s=x=>typeof x==="string"?x.trim():"";
export function https(raw){try{const v=new URL(raw);return v.protocol==="https:"?v.href:""}catch{return ""}}
export function convert(record,index,[key,kind]){
 const lat=Number(record.lat),lng=Number(record.lng);
 return {id:key+"-"+(s(record.id)||String(index+1)),name:s(record.name),district:s(record.district),kind,address:s(record.address),lat,lng,
   info:s(record.feature_summary||record.summary||record.keyword),hours:Array.isArray(record.operating_days)?record.operating_days.join("·"):s(record.operation_days),
   url:https(record.detail_url||record.website_url||record.source_url),register:https(record.reserve_url)};
}
const hiddenCafeDetails=new Set(["현장 계좌이체 결제","보호자 동반 이용","회차별 예약 운영"]);
export function placeSummary(place){
 const info=s(place.info);
 if(place.kind!=="키즈카페")return info;
 return info.split("·").map(s).filter(part=>part&&!hiddenCafeDetails.has(part)).join(" · ");
}
export const hasPin=p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&p.lat>=37.2&&p.lat<=38&&p.lng>=126.5&&p.lng<=127.5;
export function filtered(places,{kind="전체",query="",saved=false}={},favs=new Set()){
 const clean=x=>String(x??"").toLowerCase().replace(/\s/g,"");
 return places.filter(p=>(kind==="전체"||kind===p.kind)&&(!saved||favs.has(p.id))&&clean(p.name+p.address+p.district).includes(clean(query)));
}
export const naverLink=p=>"https://map.naver.com/p/search/"+encodeURIComponent(p.name+" "+p.district);
export const availableEvents=(events,at=Date.now())=>events.filter(e=>Date.parse(e.end)>at).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
