export const EXCLUSIONS_KEY='nb-book-exclusions-v1';
export const SHELF_KEY='my-library-v1';
export const recKey=x=>String(x||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
export function readStored(storage,key,fallback){
  try{return JSON.parse(storage.getItem(key))??fallback}catch{return fallback}
}
export function exclusions(storage){
  const data=readStored(storage,EXCLUSIONS_KEY,[]);
  return Array.isArray(data)?data.filter(x=>x&&typeof x.title==='string'&&recKey(x.title)&&['read','owned','uninterested'].includes(x.reason)):[];
}
export function knownIndex(storage){
  const data=readStored(storage,SHELF_KEY,{});
  const marked=exclusions(storage);
  return new Set([...marked,...(Array.isArray(data.books)?data.books.filter(b=>b?.owned===true||b?.stage==='done'):[])].flatMap(b=>[
    recKey(b.title), /^97[89]\d{10}$/.test(b.isbn||'')?b.isbn:''
  ]).filter(Boolean));
}
export function isKnown(book,index){return index.has(recKey(book?.title))||!!(book?.isbn&&index.has(String(book.isbn)))}
export function normalizeDiscoveries(raw,slug){
 if(!['kys','kkamangdol','english-maru'].includes(slug)||raw?.version!==1||!Array.isArray(raw.byLibrary?.[slug]))return [];
 const seen=new Set();
 return raw.byLibrary[slug].flatMap(row=>{
   const title=typeof row?.title==='string'?row.title.trim().slice(0,200):'',key=recKey(title);
   if(!key||seen.has(key))return [];
   seen.add(key);
   const isbn=/^97[89]\d{10}$/.test(row?.isbn||'')?row.isbn:'';
   const reason=typeof row.reason==='string'?row.reason.trim().slice(0,240):'';
   const query=typeof row.query==='string'?row.query.trim().slice(0,120):title.split(/[:：=＝]/)[0].trim().slice(0,120);
   return [{title, isbn, query, reason:reason||'이 도서관의 공식 신착 목록에 올라온 책이에요.',
     label:'도서관 신착', addedAt:typeof row.addedAt==='string'?row.addedAt.slice(0,10):'',author:typeof row.author==='string'?row.author.trim().slice(0,120):''}];
 });
}
export function mergeCandidates(fresh,familiar,index){
 const freshNew=fresh.filter(b=>!isKnown(b,index)).sort((a,b)=>String(b.addedAt||'').localeCompare(String(a.addedAt||''))), classic=familiar.filter(b=>!isKnown(b,index));
 const merged=[],seen=new Set();
 const len=Math.max(freshNew.length,classic.length);
 for(let i=0;i<len;i++){
  for(const b of [freshNew[i],classic[i]]){
   if(!b)continue;
   const key=recKey(b.title);
   if(!key||seen.has(key))continue;
   seen.add(key);merged.push(b);
  }
 }
 return merged;
}
