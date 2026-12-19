import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {seoulDay,weekDays,validDay,dateBuckets} from "./calendar.mjs";
import {rankPrograms} from "./recommend.mjs";

test("Seoul dates and Sunday/Monday boundaries are stable across year transitions",()=>{
 assert.equal(seoulDay(Date.parse("2026-12-27T15:00:00Z")),"2026-12-28");
 assert.deepEqual(weekDays("2027-01-03"),["2026-12-28","2026-12-29","2026-12-30","2026-12-31","2027-01-01","2027-01-02","2027-01-03"]);
 assert.equal(validDay("2026-02-29"),false);
 assert.equal(validDay("2028-02-29"),true);
});

test("December 28 shows confirmed scheduled listings chronologically, not long date ranges",()=>{
 const raw=JSON.parse(readFileSync(new URL("./programs.json",import.meta.url)));
 const ranked=rankPrograms(raw.events,[],{sort:"가까운 날짜"},Date.parse("2026-12-19T14:30:00+09:00"));
 const {days,ranges}=dateBuckets(ranked),day=days.get("2026-12-28");
 assert.ok(day.some(r=>r.e.title.includes("트니트니 키즈챔프")));
 assert.ok(day.every(r=>r.e.start.startsWith("2026-12-28")));
 assert.deepEqual(day.map(r=>r.start),day.map(r=>r.start).sort((a,b)=>a-b));
 assert.ok(ranges.some(x=>x.a<"2026-12-28"&&x.b>"2026-12-28"));
 const filtered=dateBuckets(rankPrograms(raw.events,[],{topic:"신체놀이",sort:"가까운 날짜"},Date.parse("2026-12-19T14:30:00+09:00")));
 assert.ok(filtered.days.get("2026-12-28").every(r=>r.tags.includes("신체놀이")));
});
