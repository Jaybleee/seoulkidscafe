import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PILOT_LIBRARIES,libraryBySlug,libraryByPlace,bookHref,weekHash} from "./library-bridge.mjs";
import {placesExtra,placeCorrections} from "./config.mjs";
import {convert,sources} from "./model.mjs";

test("book links resolve to exactly the three real public facility IDs",()=>{
 const places=[...placesExtra,...sources.filter(x=>x[0]==="library"||x[2]==="libraries.json").flatMap(src=>
  JSON.parse(readFileSync(new URL("../data/"+src[2],import.meta.url),"utf8")).map((p,i)=>convert(p,i,src)))];
 assert.equal(PILOT_LIBRARIES.length,3);
 for(const l of PILOT_LIBRARIES){
  assert.equal(places.find(p=>p.id===l.id)?.name,l.name);
  assert.equal(libraryBySlug(l.slug),l);
  assert.equal(libraryByPlace(l.id),l);
  const href=new URL(bookHref(l.id),"https://example.com/seoulkidscafe/week/#saved?family=do-not-copy");
  assert.equal(href.pathname,"/seoulkidscafe/books/");
  assert.deepEqual([...href.searchParams],[["library",l.slug],["from","week"]]);
  assert.equal(href.hash,"");
 }
 assert.ok(placeCorrections["library-dongjak-kkamangdol-lib"]);
 assert.equal(bookHref("kids-kc_062"),"");
});

test("library and calendar filters compose without leaking arbitrary hash parameters",()=>{
 assert.equal(weekHash({library:"kkamangdol",view:"calendar",date:"2026-12-28"}),"#week?view=calendar&date=2026-12-28&library=kkamangdol");
 assert.equal(weekHash({library:"english-maru"}),"#week?library=english-maru");
 assert.equal(weekHash({library:"kys&family=bad"}),"#week");
 assert.equal(weekHash({view:"calendar",date:"&family=bad"}),"#week?view=calendar");
});
