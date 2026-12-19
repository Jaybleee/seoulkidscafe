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
test("English filter finds English activities, not any Roman title or an English-named venue",()=>{
 const events=[
  {...row,id:"english",title:"원어민 영어 그림책 읽기"},
  {...row,id:"phonics",title:"Ｐｈｏｎｉｃｓ 놀이"},
  {...row,id:"robot",title:"Mini’s Robot"},
  {...row,id:"venue",title:"동작영어마루도서관 겨울 그림책"},
  {...row,id:"craft",title:"영어미술 트리 만들기"},
  {...row,id:"expired",title:"Hello English",end:"2026-12-18T10:00:00+09:00"}
 ];
 const places=[{id:"near",name:"동작영어마루도서관",district:"동작구"}];
 assert.deepEqual(rankPrograms(events,places,{topic:"영어"},now).map(x=>x.e.id),["english","phonics","craft"]);
 assert.deepEqual(rankPrograms(events,places,{topic:"영어",query:"그림책",eligible:true,birth:["2023-04"]},now).map(x=>x.e.id),["english"]);
 assert.deepEqual(tagsFor(events[4]),["영어","미술·만들기"]);
});
test("official English classes are found even when their titles omit the language",()=>{
 const yeouido={...row,provider:"seoul-kids",place:"kids-kc_107",venue:"서울형 키즈카페 여의동점(영등포구 영어키즈카페)",district:"영등포구"};
 const events=[
  {...yeouido,id:"kids-program-12317",title:"영등포구민(1타임) - Worms in Dirt"},
  {...yeouido,id:"kids-program-12338",title:"Treasure Hunting with Santa Claus(루돌프의 빨간 코를 찾아라!)"},
  {...yeouido,id:"closure",title:"12월 휴관 안내"},
  {...yeouido,id:"notice",provider:"kids-notices",title:"새 장난감 안내"},
  {...row,id:"other",title:"Dance Party"},
  {...row,id:"yongsan-libraries-52556",title:"[방학특강] Biscuit Reading Camp"}
 ];
 assert.deepEqual(rankPrograms(events,[],{topic:"영어",query:"여의도동점"},now).map(x=>x.e.id),["kids-program-12317","kids-program-12338"]);
 assert.deepEqual(rankPrograms(events,[],{topic:"영어"},now).map(x=>x.e.id),["kids-program-12317","kids-program-12338","yongsan-libraries-52556"]);
 assert.deepEqual(tagsFor(events[5]),["영어","그림책·독서"]);
});
