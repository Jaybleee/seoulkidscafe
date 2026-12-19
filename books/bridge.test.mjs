import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {libraries,selectedLibrary,branchMatch,borrowable,weekLink} from './bridge.mjs';
import {PILOT_LIBRARIES,bookHref} from '../week/library-bridge.mjs';

test('every pilot library has the same identifier and reciprocal routes',()=>{
 for(const {slug,id,name} of PILOT_LIBRARIES){
  assert.deepEqual([selectedLibrary(slug).place,selectedLibrary(slug).name],[id,name]);
  assert.equal(bookHref(id),'../books/?library='+slug+'&from=week');
  assert.equal(weekLink(slug),'../week/#week?library='+slug);
 }
 assert.equal(selectedLibrary('__proto__'),null);
 assert.equal(weekLink('https://untrusted.test/'),'../week/');
 assert.equal(weekLink('kys',true),'../week/?bookReturn=1');
});

test('recommendations only show matching available copies, never unknown or another branch',()=>{
 const title='채식주의자',isbn='9788936434595';
 const data=[
  {name:'구립 까망돌도서관',title,isbn,direct:'unknown'},
  {name:'동작구립 김영삼도서관',title,isbn,direct:'yes'},
  {name:'까망돌도서관',title,isbn:'123',direct:'yes'}
 ];
 const branch=libraries.kkamangdol;
 assert.equal(borrowable(data,branch,{title,isbn}),undefined);
 assert.equal(borrowable(data,branch,{title,isbn:'123'}),data[2]);
 assert.equal(borrowable(data,libraries.kys,{title}),data[1]);
 assert.equal(branchMatch('동작구립 영어마루도서관',libraries['english-maru']),false);
 assert.equal(branchMatch('동작영어마루도서관',libraries['english-maru']),true);
});

test('generated Pages documents retain static routes and parse their scripts',()=>{
 const finder=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 const shelf=readFileSync(new URL('./library/index.html',import.meta.url),'utf8');
 assert.match(finder,/href="\.\.\/week\//);
 assert.match(finder,/href="\.\/library\//);
 assert.match(finder,/https:\/\/nearby-books\.jeongbeomlee\.chatgpt\.site/);
 assert.match(shelf,/'\.\.\/#'/);
 assert.match(shelf,/id="export-records"/);
 assert.match(shelf,/id="import-records"/);
 new vm.Script(finder.match(/<script type="module">([\s\S]*?)<\/script>/)[1].replace(/^import .*;$/m,''));
 new vm.Script(shelf.match(/<script>([\s\S]*?)<\/script>/)[1]);
});

test('public API restricts branch codes and cross-origin reads to the new Pages origin',async()=>{
 const {default:app}=await import('./src/index.js');
 const native=globalThis.fetch, calls=[];
 try{
  globalThis.fetch=async u=>{calls.push(new URL(u));return new Response('<div class="search-info">총 0건</div>',{headers:{'content-type':'text/html'}})};
  for(const [slug,code] of [['kys','lib_MK'],['kkamangdol','lib_ML'],['english-maru','lib_MC']]){
   const res=await app.fetch(new Request('https://fake.test/api/dongjak?q=sample&branch='+slug,{headers:{Origin:'https://jaybleee.github.io'}}),{});
   assert.equal(res.status,200);
   assert.equal(res.headers.get('Access-Control-Allow-Origin'),'https://jaybleee.github.io');
   assert.deepEqual(calls.at(-1).searchParams.getAll('libraryCodes'),[code]);
  }
  const invalid=await app.fetch(new Request('https://fake.test/api/dongjak?q=sample&branch=constructor',{headers:{Origin:'https://other.test'}}),{});
  assert.equal(invalid.status,400);
  assert.equal(invalid.headers.get('Access-Control-Allow-Origin'),null);
  assert.equal(calls.length,3);
  const legacy=await app.fetch(new Request('https://fake.test/api/dongjak?q=sample'),{});
  assert.equal(legacy.status,200);
  assert(calls.at(-1).searchParams.getAll('libraryCodes').includes('ALL'));
 }finally{globalThis.fetch=native}
});
