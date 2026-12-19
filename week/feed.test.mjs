import {test} from "node:test";
import assert from "node:assert/strict";
import {combineFeeds,normalizeFeed} from "./feed.mjs";
const record={id:"1",title:"책 읽기",place:"library-x",provider:"dongjak",source:"https://lib.dongjak.go.kr/event",start:"2027-01-05T10:00:00+09:00",end:"2027-01-05T12:00:00+09:00"};
const feed=(checked,events,stale=false)=>({version:1,sources:{dongjak:{checked,places:["library-x"],stale}},events});
test("only validated official links are surfaced",()=>{
 assert.deepEqual(normalizeFeed(feed("2026-12-19",[record,{...record,source:"https://other.example/fake"},{...record,start:"yesterday"}])).events,[record]);
});
test("a newer official empty result removes obsolete events; failure retains seed",()=>{
 const seed=feed("2026-12-19",[record]);
 assert.equal(combineFeeds(seed,feed("2026-12-18",[])).events.length,1);
 assert.equal(combineFeeds(seed,feed("2026-12-19",[],true)).events.length,1);
 assert.equal(combineFeeds(seed,feed("2026-12-20",[])).events.length,0);
});

test("a failed refresh never drops bundled data and marks it as stale",()=>{
 const bundled=feed("2026-12-19",[record]);
 bundled.sources.dongjak.checkedAt="2026-12-19T12:30:00+09:00";
 const remote=feed("2026-12-18",[],true);
 remote.sources.dongjak.attemptedAt="2026-12-19T18:17:00+09:00";
 assert.deepEqual(combineFeeds(bundled,remote).events,[record]);
 assert.equal(combineFeeds(bundled,remote).sources.dongjak.stale,true);
});
