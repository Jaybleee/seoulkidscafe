import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

test('saved place shows programs without their sort dropdown and retains the more control',()=>{
 const app=readFileSync(new URL('./app.mjs',import.meta.url),'utf8');
 const section=app.slice(app.indexOf('function programSection(p){'),app.indexOf('\n}',app.indexOf('function programSection(p){'))+2);
 const events=Array.from({length:4},(_,i)=>({place:'x',title:'Program '+i}));
 const context={tab:'saved',localProgramSorts:new Map([['x','가나다순']]),programSort:'랜덤',VENUE_PREVIEW:3,PROGRAM_ORDERS:[],
  sortedPrograms:(input,sort)=>(context.sort=sort,input.map(e=>({e}))),upcoming:()=>events,coverage:()=>null,verifiedNoticeLinks:()=>[],
  sortSelect:()=>'<select></select>',programRows:list=>list.map(e=>e.title).join(' '),esc:x=>x,openProgramLists:new Set()};
 const show=runInNewContext(section+'\nprogramSection',context);
 const saved=show({id:'x'});assert.doesNotMatch(saved,/<select>/);assert.match(saved,/프로그램 더 보기/);assert.equal(context.sort,'가까운 날짜');
 // Same card outside Saved keeps its local control.
 context.tab='week';
 assert.match(show({id:'x'}),/<select>/);assert.equal(context.sort,'가나다순');
});
