export const topics=["전체","영어","그림책·독서","미술·만들기","공연·영화","신체놀이","과학·체험","전시","기타"];
const topicRules=[/영어(?!\s*(?:마루|도서관|자료실|키즈카페))|파닉스|\b(?:english|phonics)\b/i,/그림책|책 읽|독서|동화|낭독|도서관.*책|독서교실|책놀이|읽어주/,/미술|만들기|공예|색칠|그리기|그림 그|드로잉|클레이|원데이|색종이|리스|케이크/,/공연|극장|영화|뮤지컬|음악회|마술|매직|버블쇼|벌룬쇼|뮤직|인형극|콘서트|오케스트라/,/신체|체육|짐짐|댄스|운동|트램펄린|놀이체육|발레|태권/,/과학|체험|실험|로봇|관찰|생태|탐험|오감|감각|코딩/,/전시|갤러리|기획전|특별전/];
// Only apply venue context to the official class feed, not general venue announcements.
const confirmedEnglishPrograms=new Set([
 "yongsan-libraries-52556" // Official description: Biscuit 시리즈 10권 완독 영어독서 캠프.
]);
function hasVerifiedEnglishContext(e){
 // YDP childcare center's official Yeouido facility guide lists these as native-speaker English classes:
 // https://www.ydpccic.or.kr/s3_9_2_3.php
 const yeouidoClass=e.provider==="seoul-kids"&&e.place==="kids-kc_107"
  &&!/휴관|운영\s*안내|시설\s*점검|설문/.test(e.title||"");
 return yeouidoClass||confirmedEnglishPrograms.has(e.id);
}
export function tagsFor(e){
 const title=(e.title||"").normalize("NFKC");
 const tags=[...new Set([...topicRules.flatMap((re,i)=>re.test(title)?[topics[i+1]]:[]),...(Array.isArray(e.detailTags)?e.detailTags.filter(t=>topics.slice(1,-1).includes(t)):[])])];
 if(!tags.includes("영어")&&hasVerifiedEnglishContext(e))tags.unshift("영어");
 if(e.id==="yongsan-libraries-52556"&&!tags.includes("그림책·독서"))tags.push("그림책·독서");
 return tags.length?tags:["기타"];
}
const yearFmt=new Intl.DateTimeFormat("en",{year:"numeric",timeZone:"Asia/Seoul"});
export const yearOf=at=>Number(yearFmt.format(at));
const dateParts=new Intl.DateTimeFormat("en",{year:"numeric",month:"numeric",timeZone:"Asia/Seoul"});
const monthOf=at=>Number(dateParts.formatToParts(at).find(p=>p.type==="month").value);
export const cleanYears=(input,current=yearOf(Date.now()))=>Array.from(new Map((Array.isArray(input)?input:[]).flatMap(v=>{
 const m=String(v).trim().match(/^(20\d{2})(?:[-.](0?[1-9]|1[0-2]))?$/);
 if(!m||+m[1]<current-15||+m[1]>current+1)return [];
 return [[+m[1],m[2]?m[1]+"-"+m[2].padStart(2,"0"):+m[1]]];
 })).values()).slice(0,4);
export const cleanDistrict=value=>/^[가-힣]{1,7}구$/.test(value||"")?value:"";
function band(text,unit){
 const suffix=unit==="세"?"\s*세":"\s*개월";
 const joined=new RegExp("(\\d{1,2})(?:"+suffix+")?\\s*(?:~|∼|～|–|부터|에서|-)+\\s*(?:만\\s*)?(\\d{1,2})"+suffix);
 const ranged=text.match(joined);
 if(ranged)return [+ranged[1],+ranged[2]];
 const upper=text.match(new RegExp("(\\d{1,2})"+suffix+"\\s*(이하|미만)"));
 if(upper)return [0,+upper[1]-(upper[2]==="미만"?1:0)];
 const lower=text.match(new RegExp("(\\d{1,2})"+suffix+"\\s*(이상|초과)"));
 if(lower)return [+lower[1]+(lower[2]==="초과"?1:0),Infinity];
 const single=[...text.matchAll(new RegExp("(\\d{1,2})"+suffix,"g"))].map(x=>+x[1]);
 return single.length===1?[single[0],single[0]]:null;
}
export function ageFit(e,birth,at=Date.now()){
 if(!birth.length)return [];
 const aud=(e.audience||"").normalize("NFKC");
 const text=(aud+" "+(e.title||"").normalize("NFKC"));
 const eventAt=Math.max(at,Date.parse(e.start)||at),y=yearOf(eventAt),m=monthOf(eventAt);
 if(/전\s*연령|모든\s*연령|나이\s*제한\s*없|^\s*누구나(?:\s|$)/.test(aud)) return birth.map(b=>[b,"yes"]);
 const exactYear=text.match(/(20\d{2})\s*(?:년생|년\s*(?:~|∼|～|-))\s*(?:[~∼～-]\s*)?(20\d{2})\s*년생/);
 const monthDated=/20\d{2}\s*[.년]\s*\d{1,2}\s*월?\s*(?:생|~|-)|\d{2}[.]\s*\d{1,2}월생/.test(text);
 const givenYear=exactYear?[]:[...text.matchAll(/(20\d{2})\s*년생/g)].map(x=>+x[1]);
 const months=band(text,"개월"),years=band(text,"세");
 const ageUnknown=/영아|영유아|유아|가족|보호자와|어린이/.test(aud);
 const onlyAdult=/성인|학부모|초등\s*[1-6]?\s*학년|초등학교|중학생|청소년/.test(aud);
 return birth.map(b=>{
  const [by,bm]=String(b).split("-").map(Number),age=y-by;
  if(age<0)return [b,"maybe"];
  if(exactYear&&!monthDated)return [b,by>=Math.min(+exactYear[1],+exactYear[2])&&by<=Math.max(+exactYear[1],+exactYear[2])?"yes":"no"];
  if(givenYear.length&&!monthDated)return [b,givenYear.includes(by)?"yes":"no"];
  if(monthDated)return [b,"maybe"];
  const limits=months||years;
  if(limits){
   const exact=!months&&/연나이|연령\s*\(연\)/.test(text)&&!/만\s*\d/.test(text);
   const actualMonths=bm?(age*12+m-bm):null;
   const lo=months?Math.max(0,actualMonths===null?age*12+m-13:actualMonths-1):Math.max(0,age-(exact||bm&&m>bm?0:1));
   const hi=months?Math.max(0,actualMonths===null?age*12+m-1:actualMonths):Math.max(0,age-(!exact&&bm&&m<bm?1:0));
   return [b,lo>=limits[0]&&hi<=limits[1]?"yes":hi<limits[0]||lo>limits[1]?"no":"maybe"];
  }
  return [b,onlyAdult&&!ageUnknown&&age<7?"no":"maybe"];
 });
}
export function distanceKm(a,b){
 if(!a||!b||![a.lat,a.lng,b.lat,b.lng].every(Number.isFinite))return null;
 const r=Math.PI/180,dx=(b.lat-a.lat)*r,dy=(b.lng-a.lng)*r;
 const h=Math.sin(dx/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dy/2)**2;
 return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));
}
export const PROGRAM_ORDERS=["랜덤","추천","가까운 날짜","가까운 장소","가나다순"];
export const PLACE_ORDERS=["랜덤","가나다순","가까운 장소"];
const koNames=new Intl.Collator("ko",{numeric:true});
const compact=s=>String(s||"").normalize("NFKC").replace(/\s+/g,"");
function shuffleKey(id,seed){
 let x=(2166136261^seed)>>>0;
 for(const c of String(id)){x=Math.imul(x^c.codePointAt(0),16777619)}
 x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);
 return (x^(x>>>16))>>>0;
}
export function orderPlaces(places,{sort="랜덤",seed=0,here=null,district="",query=""}={}){
 const target=compact(query);
 return places.map(p=>({p,km:distanceKm(here,p)??Infinity,local:Boolean(district&&p.district===district),random:shuffleKey(p.id,seed),exact:Boolean(target&&compact(p.name)===target)}))
  .sort((a,b)=>Number(b.exact)-Number(a.exact)||(
    sort==="가까운 장소"?(a.km-b.km||Number(b.local)-Number(a.local)||koNames.compare(a.p.name,b.p.name)):
    sort==="가나다순"?koNames.compare(a.p.name,b.p.name):a.random-b.random
  )||koNames.compare(a.p.id,b.p.id)).map(x=>x.p);
}
export function matchesProgramQuery(entry,query,place,tags=tagsFor(entry)){
 const norm=s=>String(s||"").normalize("NFKC").toLowerCase().replace(/\s+/g,"").replace(/여의도동점/g,"여의동점");
 const tokens=query.trim().split(/\s+/).filter(Boolean).map(norm);
 const keywords=Array.isArray(entry.detailKeywords)?entry.detailKeywords:[];
 const corpus=norm([entry.title,entry.audience,entry.venue,place?.name,entry.district,place?.district,...tags,...keywords].filter(Boolean).join(" "));
 return tokens.every(t=>corpus.includes(t));
}
export function rankPrograms(events,places,{birth=[],district="",here=null,topic="전체",query="",sort="추천",eligible=false,seed=0}={},at=Date.now()){
 const index=new Map(places.map(p=>[p.id,p]));
 return events.flatMap(e=>{
  const start=Date.parse(e.start),end=Date.parse(e.end);
  if(!(end>at))return [];
  const place=index.get(e.place),tags=tagsFor(e);
  if(topic!=="전체"&&!tags.includes(topic))return [];
  if(!matchesProgramQuery(e,query,place,tags))return [];
  const fit=ageFit(e,birth,at),yes=fit.filter(([,q])=>q==="yes").length;
  const possible=fit.some(([,q])=>q==="maybe");
  if(eligible&&!yes)return [];
  const ageRank=fit.length?(yes===fit.length?0:yes?1:possible?2:3):0;
  const km=distanceKm(here,place),local=Boolean(district&&district===(place?.district||e.district));
  const closed=/접수마감|프로그램\s*마감|정원\s*마감|종료|취소|신청마감/.test(e.status||"");
  const nearRank=km===null?(here?4:district?(local?0:1):0):km<=2?0:km<=5?1:km<=10?2:3;
  const long=end-start>2*864e5;
  const timing=Math.floor((Math.max(start,at)-at)/864e5)+(long&&start<at?10:0);
  return [{e,tags,fit,yes,possible,km,local,ageRank,nearRank,timing,start,long,closed,random:sort==="랜덤"?shuffleKey(e.id,seed):0}];
 }).sort((a,b)=>{
  if(sort==="랜덤")return a.random-b.random||koNames.compare(a.e.id,b.e.id);
  if(sort==="가나다순")return koNames.compare(a.e.title,b.e.title)||a.start-b.start;
  if(sort==="가까운 날짜")return a.start-b.start||a.ageRank-b.ageRank;
  if(sort==="가까운 장소")return a.nearRank-b.nearRank||(a.km??Infinity)-(b.km??Infinity)||a.timing-b.timing||a.ageRank-b.ageRank;
  return Number(a.closed)-Number(b.closed)||a.ageRank-b.ageRank||a.nearRank-b.nearRank||a.timing-b.timing||a.start-b.start;
 });
}
