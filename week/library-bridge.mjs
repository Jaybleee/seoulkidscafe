// Public identifiers only. In particular, never forward week hashes (which may
// contain a family invitation), user preferences, or arbitrary redirect URLs.
export const PILOT_LIBRARIES = Object.freeze([
 Object.freeze({slug:"kys",id:"library-dongjak-ys",name:"김영삼도서관"}),
 Object.freeze({slug:"kkamangdol",id:"library-dongjak-kkamangdol-lib",name:"까망돌도서관"}),
 Object.freeze({slug:"english-maru",id:"library-dongjak-english-maru",name:"동작영어마루도서관"})
]);
export const libraryBySlug=slug=>PILOT_LIBRARIES.find(x=>x.slug===slug);
export const libraryByPlace=id=>PILOT_LIBRARIES.find(x=>x.id===id);
export function bookHref(id){
 const library=libraryByPlace(id);
 return library?"../books/?library="+library.slug+"&from=week":"";
}
export function weekHash({library="",view="list",date=""}={}){
 const query=new URLSearchParams();
 if(view==="calendar"){
  query.set("view","calendar");
  if(/^\d{4}-\d{2}-\d{2}$/.test(date))query.set("date",date);
 }
 if(libraryBySlug(library))query.set("library",library);
 return "#week"+(query.size?"?"+query:"");
}
export const BOOK_RETURN_KEY="kidsWeekBookReturn";
