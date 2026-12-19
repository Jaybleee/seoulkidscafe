import {test} from "node:test";
import assert from "node:assert/strict";
import {tabScrollState,stepTabScroll} from "./scroll-tabs.mjs";

test("tabs yield on sustained downward scroll and return on a short upward scroll",()=>{
 let s=tabScrollState();
 s=stepTabScroll(s,40);assert.equal(s.hidden,false);
 s=stepTabScroll(s,59);assert.equal(s.hidden,false);
 s=stepTabScroll(s,75);assert.equal(s.hidden,true);
 s=stepTabScroll(s,73);assert.equal(s.hidden,true);
 s=stepTabScroll(s,66);assert.equal(s.hidden,false);
});
test("overscroll, top of page, and keyboard focus keep navigation usable",()=>{
 const hidden=stepTabScroll(tabScrollState(20),132);
 assert.equal(hidden.hidden,true);
 assert.equal(stepTabScroll(hidden,-8).hidden,false);
 assert.equal(stepTabScroll(hidden,200,{locked:true}).hidden,false);
 assert.equal(stepTabScroll(hidden,196,{limit:132}).y,132);
 assert.equal(stepTabScroll(hidden,126).hidden,true);
});
