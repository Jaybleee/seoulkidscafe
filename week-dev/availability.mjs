import {seoulDay} from "../week/calendar.mjs";

export const ACTION_ORDER="신청 가능 먼저";
const normalize=x=>String(x??"").normalize("NFKC").replace(/\s+/gu,"");
const early=(e,at)=>!e.allDay&&(e.endUnspecified||e.start===e.end)&&Date.parse(e.start)<=at&&seoulDay(Date.parse(e.start))===seoulDay(at);
export function eventStatus(e,at=Date.now()){
 const end=Date.parse(e.end), status=normalize(e.status);
 const hide={kind:"ended",label:"종료",rank:5};
 if(!Number.isFinite(end)||end<=at||/^(종료|행사종료|운영종료|취소|행사취소|프로그램취소|취소됨)$/.test(status))return hide;
 if(early(e,at))return {kind:"started",label:"시작 시간 지남 · 종료 원문 확인",rank:4};
 if(/^(접수마감|마감|신청마감|정원마감|프로그램마감|모집마감|예약마감|접수종료)$/.test(status))return {kind:"closed",label:"접수 마감",rank:3};
 if(/^(접수전|접수예정|신청예정|모집예정|예약예정)$/.test(status)||/^[0-9./:()]+접수시작$/.test(status))return {kind:"soon",label:"접수 예정",rank:1};
 if(/^(접수중|신청가능|예약가능|모집중|접수가능|신청중)$/.test(status))return {kind:"open",label:"접수 중",rank:0};
 if(/^(별도예약없음|자유관람|예약불필요)$/.test(status))return {kind:"walkin",label:"예약 없이 참여",rank:0};
 return {kind:"check",label:"접수 상태 원문 확인",rank:2};
}
export function rankActionable(list,at=Date.now()){
 return list.map(r=>({...r,availability:eventStatus(r.e,at)}))
  .sort((a,b)=>a.availability.rank-b.availability.rank||a.ageRank-b.ageRank||a.nearRank-b.nearRank||a.timing-b.timing||a.start-b.start);
}
