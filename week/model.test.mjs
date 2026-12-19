import {test} from "node:test";import assert from "node:assert/strict";import {convert,sources,hasPin,filtered,availableEvents,naverLink,https,FAVORITES_KEY} from "./model.mjs";
const p=convert({id:"kc_058",name:"서울형 키즈카페 상도2동점",district:"동작구",lat:37.50,lng:126.95},0,sources[0]);
test("기존 즐겨찾기 ID와 키 보존",()=>{assert.equal(p.id,"kids-kc_058");assert.equal(FAVORITES_KEY,"seoulKidsMapFavorites")});
test("서울 전역과 즐겨찾기 필터",()=>{const v={...p,id:"library-x",district:"용산구",kind:"도서관"};assert.deepEqual(filtered([p,v],{query:"용산 구"}),[v]);assert.deepEqual(filtered([p,v],{saved:true},new Set([p.id])),[p]);assert.deepEqual(filtered([p,v],{kind:"도서관"}),[v])});
test("좌표 검증 및 국내 지도 링크",()=>{assert.ok(hasPin(p));assert.ok(!hasPin({...p,lng:0}));assert.match(naverLink(p),/^https:\/\/map\.naver\.com\/p\/search\//)});
test("외부 링크는 HTTPS만",()=>{assert.equal(https("javascript:alert(1)"),"");assert.equal(https("https://www.example.com"),"https://www.example.com/")});
test("끝난 행사는 첫 화면에서 제외",()=>{const start="2026-12-26T14:00:00+09:00",end="2026-12-26T15:30:00+09:00";assert.equal(availableEvents([{start,end}],Date.parse(start)).length,1);assert.equal(availableEvents([{start,end}],Date.parse(end)).length,0)});

test("remove highlighted generic cafe details without losing branch-specific requirements",async()=>{
 const {placeSummary}=await import("./model.mjs");
 assert.equal(placeSummary({kind:"키즈카페",info:"현장 계좌이체 결제 · 보호자 동반 이용 · 회차별 예약 운영"}),"");
 assert.equal(placeSummary({kind:"키즈카페",info:"현장 계좌이체 결제 · 미끄럼방지 양말 필수 · 회차별 예약 운영"}),"미끄럼방지 양말 필수");
 assert.equal(placeSummary({kind:"도서관",info:"가족자료실 · 창작공작실"}),"가족자료실 · 창작공작실");
});
