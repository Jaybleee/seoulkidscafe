import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=readFileSync(new URL('./src/index.js',import.meta.url),'utf8');
const snippet=src.slice(src.indexOf('const nearbyLoanNames='),src.indexOf('function stateLink('));
function choose(branches,{requested='',preferred=''}={}){
 const f=runInNewContext(snippet+'\nloanDecision;',{
  catalogMatch:(a,b)=>a===b,branchSlug:preferred,selectedLibrary:x=>x,branchMatch:(a,b)=>a===b,
 });
 return f([{title:'채식주의자',branches:new Map(branches.map(x=>[x.name,x]))}],requested);
}
test('loan decision prefers direct at chosen branch, then transfer, without inventing pickup',()=>{
 const a={name:'A',direct:'yes',detail:{x:1}};
 const b={name:'B',transfer:'yes',transferAction:{x:2}};
 assert.equal(choose([a,b]).type,'transfer');
 assert.equal(choose([a,b],{preferred:'A'}).branch,a);
});
test('loan decision requires exact title or verified edition and an actionable official link',()=>{
 const a={name:'A',direct:'yes'};
 assert.equal(choose([a]),null);
 assert.equal(choose([{...a,detail:{x:1}}],{requested:'다른 책'}),null);
 assert.equal(choose([{...a,reservation:'yes',reservationDetail:{x:1}}]).type,'reservation');
});
