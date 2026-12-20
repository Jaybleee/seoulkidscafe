const keyName='dongne-cover-links-v1';
const coverHosts=new Set(['contents.kyobobook.co.kr','image.yes24.com','covers.openlibrary.org','kobic.net','www.kobic.net','image.aladin.co.kr','image.kyobobook.co.kr']);
const key=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'').slice(0,220);
export function coverIsbn(value){
 let n=String(value||'').normalize('NFKC').trim().replace(/^ISBN(?:-1[03])?\s*[:：]?\s*/i,'').replace(/[\s‐‑‒–—−-]/g,'').toUpperCase();
 const check=s=>s.reduce((sum,c,i)=>sum+Number(c)*(i%2?3:1),0)%10;
 if(/^\d{9}[\dX]$/.test(n)){
  if([...n].reduce((sum,c,i)=>sum+(c==='X'?10:Number(c))*(10-i),0)%11)return '';
  n='978'+n.slice(0,9);return n+(10-check([...n]))%10;
 }
 return /^97[89]\d{10}$/.test(n)&&check([...n])===0?n:'';
}
export function validCover(value){
 try{
  const u=new URL(value);
  return u.protocol==='https:'&&coverHosts.has(u.hostname)&&!u.username&&!u.password&&!u.port&&u.href.length<700?u.href:'';
 }catch{return ''}
}
const storeRead=storage=>{
 try{const x=JSON.parse(storage.getItem(keyName));return Array.isArray(x)?x:[]}catch{return [];}
};
const workKey=b=>key(b.title)+'|'+key(b.author);
export function rememberedCover(storage,b){
 const isbn=coverIsbn(b.isbn),work=workKey(b);
 const record=storeRead(storage).find(x=>validCover(x?.url)&&coverIsbn(x.isbn)&&(isbn?x.isbn===isbn:x.work===work&&work!=='|'));
 return record?{isbn:record.isbn,url:validCover(record.url)}:null;
}
export function rememberCover(storage,b,isbn,url){
 isbn=coverIsbn(isbn);url=validCover(url);if(!isbn||!url)return;
 try{
  const work=workKey(b);
  const rows=storeRead(storage).filter(x=>x&&!(x.isbn===isbn&&x.work===work));
  storage.setItem(keyName,JSON.stringify([{work,isbn,url},...rows].slice(0,120)));
 }catch{}
}
const api='https://nearby-books.jeongbeomlee.chatgpt.site/api/';
async function read(route,params){
 try{const r=await fetch(api+route+'?'+new URLSearchParams(params),{signal:AbortSignal.timeout(6800),credentials:'omit',referrerPolicy:'no-referrer'});return r.ok?await r.json():null}catch{return null}
}
export async function resolveShelfCover(b){
 const isbn=coverIsbn(b.isbn),title=String(b.title||'').trim().slice(0,150);
 if(isbn){
  const item=(await read('kyobo',{isbn,phase:'publisher'}))?.item;
  return coverIsbn(item?.isbn)===isbn?{isbn,url:validCover(item?.cover)}:null;
 }
 if(!title||/^\d+$/.test(title))return null;
 const matches=item=>{
  const candidate=String(item?.title||'').replace(/\s*\([^()]*(?:에디션|개정판|일반판|보급판|양장)[^()]*\)\s*$/i,'').split(/\s+[:：]\s+/)[0];
  const author=key(b.author),candidateAuthor=key(item?.author),isbn=coverIsbn(item?.isbn);
  return !!isbn&&key(candidate)===key(title)&&(!author||!!candidateAuthor&&(candidateAuthor.includes(author)||author.includes(candidateAuthor)));
 };
 const item=(await read('kyobo',{q:title,phase:'basic'}))?.item;
 if(matches(item))return {isbn:coverIsbn(item.isbn),url:validCover(item.cover)};
 const data=await read('dongjak',{q:title,page:'1'});
 const result=Array.isArray(data?.books)?data.books.filter(matches):[];
 const editions=new Set(result.map(x=>coverIsbn(x.isbn)));
 if(editions.size!==1||data.hasNext)return null;
 return {isbn:[...editions][0],url:validCover(result[0].cover)};
}
