export const libraries = Object.freeze({
  kys: {name:'김영삼도서관',place:'library-dongjak-ys',match:'김영삼'},
  kkamangdol: {name:'까망돌도서관',place:'library-dongjak-kkamangdol-lib',match:'까망돌'},
  'english-maru': {name:'동작영어마루도서관',place:'library-dongjak-english-maru',match:'동작영어마루'}
});
export function selectedLibrary(slug){return Object.hasOwn(libraries,slug)?libraries[slug]:null}
export function branchMatch(name,branch){
  return String(name||'').normalize('NFKC').replace(/[^가-힣0-9]/g,'')
  .replace(/^(?:서울특별시)?(?:동작구립|구립|동작구)/,'').replace(/도서관$/,'')===branch.match;
}
export function bookMatch(title,bookTitle){
  const normalize=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  return normalize(String(title||'').split(/[:：=＝]/)[0])===normalize(bookTitle);
}
export function borrowable(books,branch,book){
  return books.find(row=>row.direct==='yes'&&branchMatch(row.name,branch)&&
    (book.isbn?row.isbn===book.isbn:bookMatch(row.title,book.title)));
}
export function weekLink(slug,fromWeek=false){
  return fromWeek?'../week/?bookReturn=1':selectedLibrary(slug)?'../week/#week?library='+slug:'../week/';
}
