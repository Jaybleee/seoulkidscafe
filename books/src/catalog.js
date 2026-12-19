const searchOrigin='https://lib.dongjak.go.kr/dj/intro/search/';
export function plain(v){return String(v||'').replace(/<!--[\s\S]*?-->/g,'').replace(/<[^>]*>/g,' ').replace(/&(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi,m=>{const v=m.slice(1,-1);if(v[0]==='#'){const n=v[1].toLowerCase()==='x'?parseInt(v.slice(2),16):Number(v.slice(1));return n>0&&n<=0x10ffff?String.fromCodePoint(n):' '}return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '}[v.toLowerCase()]||m}).replace(/\s+/g,' ').trim()}
export function attr(tag,key){return tag.match(new RegExp('(?:^|\\s)'+key+'\\s*=\\s*["\']([^"\']*)["\']','i'))?.[1]||''}
function parseCatalog(markup,page,eligible){
 const info=markup.match(/<div[^>]*class="search-info"[^>]*>([\s\S]*?)<\/div>/i);
 const total=Number(plain(info?.[1]).match(/총\s*([\d,]+)\s*건/)?.[1]?.replaceAll(',',''));
 if(!Number.isFinite(total))throw Error('catalog shape');
 const books=[], chunks=markup.split(/<div\s+class="row"\s*>/i).slice(1);
 let recognized=0;
 for(const block of chunks){
  const a=[...block.matchAll(/(<a\b[^>]*>)([\s\S]*?)<\/a>/gi)].find(x=>attr(x[1],'class').split(/\s+/).includes('name')&&attr(x[1],'class').includes('goDetail'));
  if(!a)continue;
  const name=plain(block.match(/<p\b[^>]*>\s*<font[^>]*>\s*소장도서관[\s\S]*?<\/font>\s*:\s*([\s\S]*?)<\/p>/i)?.[1]);
  const tbl=block.match(/<table\b[^>]*class="statusBox"[^>]*>[\s\S]*?<tbody[^>]*>([\s\S]*?)<\/tbody>/i)?.[1]||'';
  const cells=[...tbl.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m=>m[1]);
  if(!name||cells.length<4)continue;
  recognized++;
  if(!eligible(name))continue;
  const title=plain(a[2]), author=plain(block.match(/<font[^>]*>저자<\/font>\s*:\s*([\s\S]*?)<\/p>/i)?.[1]).replace(/^(?:지은이|글쓴이|저자)\s*[:：]\s*/,'').replace(/\s+(?:지음|글)$/,'');
  const isbnText=attr(a[1],'isbn');
  // The official link may contain both a set ISBN and the individual book ISBN.
  const isbnTokens=[...isbnText.matchAll(/(?:^|[^0-9])(97[89][0-9]{10}|[0-9]{10})(?![0-9])/g)];
  const isbn=(isbnTokens.find(m=>!/^\s*[(（]?\s*세트/.test(isbnText.slice(m.index+m[0].length)))||isbnTokens[0])?.[1]||'';
  const directText=plain(cells[0]).replace(/\s+/g,'');
  const direct=directText==='대출가능'?'yes':/대출중|대출불가|대출정지|관내열람/.test(directText)?'no':'unknown';
  function action(tag){
   if(!tag)return null;
   const raw=attr(tag,'isbn'),manageCode=attr(tag,'manageCode'),regNo=attr(tag,'regNo');
   if(!/^[A-Z0-9]{2,8}$/i.test(manageCode)||!/^[A-Z0-9]{4,30}$/i.test(regNo)||!/^(?=.{0,96}$)[\d (),;·:ㆍ/\-（）：세트전권낱개본.ISBN]+$|^$/.test(raw))return null;
   return {menu_idx:'111',isbn:raw,manageCode,regNo,booktype:'BOOK'};
  }
  const sanghoTag=[...cells[3].matchAll(/<a\b[^>]*>/gi)].find(m=>attr(m[0],'class').split(/\s+/).includes('sangho'))?.[0];
  const transferAction=action(sanghoTag);
  const reservationTag=[...String(cells[2]||'').matchAll(/<a\b[^>]*>/gi)].find(m=>attr(m[0],'class').split(/\s+/).some(c=>/^(?:resve|reserve)$/.test(c)))?.[0];
  const reservationText=plain(cells[2]).replace(/\s+/g,'');
  const reservation=reservationTag||/예약가능|예약신청/.test(reservationText)?'yes':/불가|마감|제한/.test(reservationText)?'no':'unknown';
  const transfer=transferAction?'yes':/불가|제외/.test(plain(cells[3]))?'no':'unknown';
  const unmannedTag=[...String(cells[4]||'').matchAll(/<a\b[^>]*>/gi)].find(m=>attr(m[0],'class').split(/\s+/).includes('unmannedloanreserve'))?.[0];
  const unmannedRaw=action(unmannedTag);
  const bookkey=attr(unmannedTag||'','bookkey');
  const unmannedAction=unmannedRaw&&/^\d{1,24}$/.test(bookkey)?{menu_idx:'111',booktype:'BOOK',manageCode:unmannedRaw.manageCode,regNo:unmannedRaw.regNo,bookkey}:null;
  books.push({name,title,author,isbn,direct,transfer,reservation,detail:action(a[1]),transferAction,unmannedAction});
 }
 if(total>0&&!recognized)throw Error('catalog rows');
 return {books,total,loaded:recognized,hasNext:page*10<total,checked:new Date().toISOString()};
}
export async function getCatalog(q,page,codes,eligible){
 const p=new URLSearchParams({menu_idx:'111',viewPage:String(page),search_type:'L_TITLE',search_type2:'L_TITLE',search_text:q,booktype:'BOOK',rowCount:'10'});
 for(const c of codes)p.append('libraryCodes',c);
 for(const key of ['allBookListStr','search_library','search_form_code','search_kdc','search_year','search_athor','search_publisher','manageCode'])p.set(key,'');
 p.append('_libraryCodes','on');
 // 'error' redirect mode depends on the hosting runtime's compatibility date.
 // Manual mode keeps this request on the official hostname on all worker versions.
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),18000);
 try{
  let r;
  try{r=await fetch(searchOrigin+'index.do?'+p,{headers:{accept:'text/html'},redirect:'manual',signal:controller.signal})}
  catch(e){
   const msg=String(e?.message||'');
   const category=controller.signal.aborted?'timeout':/redirect/i.test(msg)?'redirect_mode':/TLS|SSL|certificate/i.test(msg)?'tls':/DNS|resolve/i.test(msg)?'dns':/network connection|connect|socket/i.test(msg)?'connection':/blocked|forbidden|policy/i.test(msg)?'network_policy':'request_failed';
   throw Error('catalog '+category);
  }
  if(!r.ok)throw Error('catalog HTTP '+r.status);
  if(!r.headers.get('content-type')?.includes('text/html'))throw Error('catalog content_type');
  try{return parseCatalog(await r.text(),page,eligible)}
  catch(e){if(e?.message==='catalog shape'||e?.message==='catalog rows')throw e;throw Error('catalog read_failed')}
 }finally{clearTimeout(timer)}
}
