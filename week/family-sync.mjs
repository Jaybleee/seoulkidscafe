import {familyConfig} from "./family-config.mjs?v=2";

export const familyEnabled=Boolean(/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(familyConfig.url)&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(familyConfig.publishableKey));
const sdkURL="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm";
export const validInvite=s=>typeof s==="string"&&/^[0-9a-f]{64}$/.test(s);
export function inviteFromHash(hash){
 const value=String(hash||"").replace(/^#/,""),i=value.indexOf("?");
 if(i<0||value.slice(0,i)!=="saved")return "";
 const token=new URLSearchParams(value.slice(i+1)).get("family");
 return validInvite(token)?token:"";
}
export const familyInviteState=(token,connected,ready=true)=>!validInvite(token)?"none":!ready?"checking":connected?"conflict":"accept";
export function familyDisplayName(value){
 return typeof value==="string"&&!/[\u0000-\u001f\u007f]/.test(value)&&[...value.trim()].length<=24?value.trim():null;
}
export const isolateItems=items=>Array.isArray(items)?items.filter(e=>e&&["event","place"].includes(e.kind)&&typeof e.id==="string"&&e.id.length>0&&e.id.length<=160).map(e=>({kind:e.kind,id:e.id})):[];
const bookStages=new Set(["want","reading","done"]);
const cleanBookText=(v,max)=>typeof v==="string"?[...v.trim().replace(/[\u0000-\u001f\u007f]/g," ")].slice(0,max).join(""):"";
export function familyBookFields(book){
 const isbn=cleanBookText(book?.isbn,40).replace(/[\s-]/g,"").toUpperCase();
 return {title:cleanBookText(book?.title,180),author:cleanBookText(book?.author,100),
  isbn:/^(?:[0-9]{13}|[0-9]{9}[0-9X])$/.test(isbn)?isbn:"",
  stage:bookStages.has(book?.stage)?book.stage:"want",owned:book?.owned===true,
  finish:book?.stage==="done"&&/^\d{4}-\d{2}-\d{2}$/.test(book?.finish||"")?book.finish:"",
  note:typeof book?.note==="string"?[...book.note.trim().replace(/\r\n?/g,"\n").replace(/\t/g," ").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g,"")].slice(0,1000).join(""):""};
}
function bookSnapshot(data){
 if(data?.connected!==true){if(data?.connected===false)return {connected:false,devices:0,items:[]};throw Error("invalid_response")}
 if(!Array.isArray(data.items))throw Error("invalid_response");
 return {connected:true,devices:Number.isInteger(data.devices)?data.devices:0,
  items:data.items.map(familyBookFields).filter(b=>b.title)};
}
const blank={connected:false,devices:0,items:[]};

export function createFamilyClient(config=familyConfig,getSDK=()=>import(sdkURL)){
 let pendingClient;
 async function client(){
  pendingClient??=getSDK().then(({createClient})=>createClient(config.url,config.publishableKey,{
   auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:"kids-week-family-device-v1"},
  })).catch(e=>{pendingClient=undefined;throw e});
  return pendingClient;
 }
 async function call(operation,args={},initialize=false){
  const c=await client();
  const {data:{session},error:sessionError}=await c.auth.getSession();
  if(sessionError)throw sessionError;
  if(!session){
   if(!initialize)return blank;
   const {error}=await c.auth.signInAnonymously();
   if(error)throw error;
  }
  const {data,error}=await c.rpc("week_family_"+operation,args);
  if(error)throw error;
  if(!data||typeof data!=="object")throw Error("invalid_response");
  return data;
 }
 return {
  read:()=>call("read"),
  readBooks:()=>call("books_read").then(bookSnapshot),
  setBook:(book,saved,{replace=false}={})=>{
   const {title,author,isbn,finish,...meta}=familyBookFields(book);
   if(finish)meta.finish=finish;
   if(!title||typeof saved!=="boolean")return Promise.reject(Error("invalid_book"));
   return call("books_set",{book_title:title,book_author:author,book_isbn:isbn,is_saved:saved,
    book_meta:saved?meta:{},replace_existing:saved&&replace===true}).then(bookSnapshot);
  },
  create:()=>call("create",{},true),
  join:(token)=>validInvite(token)?call("join",{token},true):Promise.reject(Error("invalid_invite")),
  invite:()=>call("invite"),
  rename:(value)=>{const name=familyDisplayName(value);return name===null?Promise.reject(Error("invalid_family_name")):call("rename",{new_name:name})},
  set:(kind,id,saved)=>call("set",{item_kind:kind,item_id:id,is_saved:saved}),
  import:(items)=>call("import",{items:isolateItems(items).slice(0,1000)}),
  leave:()=>call("leave"),
 };
}
