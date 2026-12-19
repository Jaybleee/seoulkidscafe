const shift=9*60*60*1000,dayMs=86400000;
export const seoulDay=(ts=Date.now())=>new Date(+ts+shift).toISOString().slice(0,10);
export function validDay(value){
 if(typeof value!=="string"||!/^20\d{2}-\d{2}-\d{2}$/.test(value))return false;
 const n=Date.parse(value+"T00:00:00Z");
 return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===value;
}
export const addDays=(value,days)=>new Date(Date.parse(value+"T00:00:00Z")+days*dayMs).toISOString().slice(0,10);
export function weekDays(value){
 const weekday=new Date(value+"T00:00:00Z").getUTCDay();
 const monday=addDays(value,-((weekday+6)%7));
 return Array.from({length:7},(_,i)=>addDays(monday,i));
}
export function dateBuckets(ranked){
 const days=new Map(),ranges=[];
 for(const rank of ranked){
  const {e}=rank,start=Date.parse(e.start),end=Date.parse(e.end);
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)continue;
  const a=seoulDay(start),b=seoulDay(Math.max(start,end-1));
  // A listing with only a broad date range is not a confirmed daily session.
  if(a!==b){ranges.push({rank,a,b});continue}
  if(!days.has(a))days.set(a,[]);
  days.get(a).push(rank);
 }
 return {days,ranges};
}
