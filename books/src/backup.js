$('export-records').onclick=()=>{
 const blob=new Blob([JSON.stringify({version:1,books:db.books,goals:db.goals},null,2)],{type:'application/json'});
 const href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download='동네책찾기-독서기록.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);
};
$('import-records').onclick=()=>$('record-file').click();
$('record-file').onchange=async()=>{
 const input=$('record-file'), file=input.files?.[0];if(!file)return;
 try{
  if(file.size>5000000)throw Error();
  const x=JSON.parse(await file.text());
  if(x?.version!==1||!Array.isArray(x.books)||!x.goals||typeof x.goals!=='object'||Array.isArray(x.goals)||x.books.length>10000)throw Error();
  const trimmed=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
  const books=x.books.map(b=>{
   if(!b||typeof b!=='object'||!trimmed(b.title,180))throw Error();
   const isbn=trimmed(b.isbn,13),finish=trimmed(b.finish,10);
   return {id:crypto.randomUUID(),title:trimmed(b.title,180),author:trimmed(b.author,100),isbn:/^\d{10}(?:\d{3})?$/.test(isbn)?isbn:'',stage:Object.hasOwn(stages,b.stage)?b.stage:'want',finish:/^\d{4}-\d{2}-\d{2}$/.test(finish)?finish:'',note:trimmed(b.note,3000),owned:b.owned===true};
  });
  const imported={books:db.books.slice(),goals:{...db.goals}};
  for(const b of books){if(!imported.books.some(q=>b.isbn&&q.isbn?b.isbn===q.isbn:tidy(b.title)===tidy(q.title)&&(!b.author||!q.author||tidy(b.author)===tidy(q.author))))imported.books.push(b)}
  for(const [year,n] of Object.entries(x.goals))if(/^\d{4}$/.test(year)&&Number.isInteger(n)&&n>=1&&n<=999&&!Object.hasOwn(imported.goals,year))imported.goals[year]=n;
  const count=imported.books.length-db.books.length;
  localStorage.setItem(storeKey,JSON.stringify(imported));db=imported;render();$('msg').textContent='책 '+count+'권을 가져왔어요. 이미 있던 기록은 그대로 두었습니다.';
 }catch{$('msg').textContent='독서기록 파일을 가져오지 못했어요. 내보낸 JSON 파일을 선택해 주세요.'}
 finally{input.value=''}
};
