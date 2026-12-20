import test from "node:test";
import assert from "node:assert/strict";
import {eventStatus,rankActionable} from "./availability.mjs";
const at=Date.parse("2026-12-20T22:30:00+09:00");
const future={start:"2026-12-21T16:00:00+09:00",end:"2026-12-21T17:00:00+09:00"};
test("접수 중, 방문, 예정, 마감, 미확인 분리",()=>{
 for(const [status,want] of [["접수 중","open"],["별도 예약 없음","walkin"],["12/22 09:00 접수 시작","soon"],["접수 전","soon"],["공식 시설 공지 · 접수 상태는 원문 확인","check"],["접수 마감","closed"],["접수 중인지 확인 필요","check"],["취소","ended"]])
  assert.equal(eventStatus({...future,status},at).kind,want);
});
test("현지 시각으로 종료와 종료시각 미확인 분리",()=>{
 const start="2026-12-20T16:00:00+09:00";
 assert.equal(eventStatus({start,end:"2026-12-20T17:00:00+09:00"},at).kind,"ended");
 assert.equal(eventStatus({start,end:"2026-12-20T23:59:00+09:00",endUnspecified:true},at).kind,"started");
 assert.equal(eventStatus({start,end:"2026-12-20T23:59:00+09:00",allDay:true,endUnspecified:true},at).kind,"check");
 assert.equal(eventStatus({start,end:"2026-12-21T13:00:00+09:00",status:"자유 관람"},at).kind,"walkin");
});
test("신청 가능, 신청 예정, 원문 확인, 마감 순",()=>{
 const rows=["마감","접수 전","접수중","", "별도 예약 없음"].map((status,start)=>({e:{...future,status},start,ageRank:0,nearRank:0,timing:0}));
 assert.deepEqual(rankActionable(rows,at).map(x=>x.availability.kind),["open","walkin","soon","check","closed"]);
});
