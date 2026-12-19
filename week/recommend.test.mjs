import {test} from "node:test";
import assert from "node:assert/strict";
import {ageFit,rankPrograms,tagsFor,distanceKm} from "./recommend.mjs";
const now=Date.parse("2026-12-19T09:00:00+09:00");
const row={id:"a",title:"겨울 그림책 읽어주기",audience:"전연령",start:"2026-12-20T10:00:00+09:00",end:"2026-12-20T11:00:00+09:00",place:"near"};
test("explicit age matches, boundaries and exceptions are not guessed",()=>{
 assert.deepEqual(ageFit({...row,audience:"만 3~4세"},[2023,2026],now),[[2023,"maybe"],[2026,"no"]]);
 assert.deepEqual(ageFit({...row,audience:"2023년생 ~ 2025년생"},[2023,2026],now),[[2023,"yes"],[2026,"no"]]);
 assert.deepEqual(ageFit({...row,audience:"연나이 0~3세"},[2023,2026],now),[[2023,"yes"],[2026,"yes"]]);
 assert.deepEqual(ageFit({...row,audience:"6개월 이상"},[2026],now),[[2026,"maybe"]]);
 assert.deepEqual(ageFit({...row,audience:"만 3~4세"},["2023-04","2026-08"],now),[["2023-04","yes"],["2026-08","no"]]);
 assert.deepEqual(ageFit({...row,audience:"성인"},[2023],now),[[2023,"no"]]);
});
test("ranking prioritizes explicit eligibility, then nearby, then soon",()=>{
 const places=[{id:"near",name:"도서관",district:"동작구"},{id:"far",district:"종로구"}];
 const events=[{...row,id:"far",place:"far"},{...row,id:"not",audience:"7세 이상"},row,{...row,id:"later",start:"2026-12-24T09:00:00+09:00",end:"2026-12-24T10:00:00+09:00"}];
 assert.deepEqual(rankPrograms(events,places,{birth:[2023,2026],district:"동작구",topic:"그림책·독서",query:"겨울 그림책"},now).map(x=>x.e.id),["a","later","far","not"]);
 assert.deepEqual(rankPrograms(events,places,{birth:[2023,2026],eligible:true},now).map(x=>x.e.id),["far","a","later"]);
 assert.deepEqual(tagsFor({title:"과학 체험 도자기 만들기"}),["미술·만들기","과학·체험"]);
 assert.equal(distanceKm({lat:37,lng:127},{lat:37,lng:127}),0);
});
