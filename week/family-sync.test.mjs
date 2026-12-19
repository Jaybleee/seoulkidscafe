import {test} from "node:test";
import assert from "node:assert/strict";
import {createFamilyClient,validInvite,isolateItems} from "./family-sync.mjs";
test("ordinary browsing never opens an anonymous account; invites use validated one-time format",async()=>{
 let session=null;const ops=[];let auth=0;
 const c=createFamilyClient({url:"https://mock.supabase.co",publishableKey:"mock"},async()=>({createClient:()=>({
  auth:{getSession:async()=>({data:{session}}),signInAnonymously:async()=>{auth++;session={};return {error:null}}},
  rpc:async(name,args)=>{ops.push([name,args]);return {data:{connected:true,items:[]}}}
 })}));
 assert.equal((await c.read()).connected,false);
 assert.equal(auth,0);
 await assert.rejects(c.join("not-a-token"),/invalid_invite/);
 assert.equal(auth,0);
 const synthetic="a".repeat(64);
 assert.equal(validInvite(synthetic),true);
 await c.join(synthetic);
 await c.set("place","library-1",true);
 assert.deepEqual(ops,[["week_family_join",{token:synthetic}],["week_family_set",{item_kind:"place",item_id:"library-1",is_saved:true}]]);
 assert.equal(auth,1);
});
test("only identifiers for places and events are carried to the import API",()=>{
 assert.deepEqual(isolateItems([{kind:"child",id:"x"},{kind:"place",id:1},{kind:"event",id:"program-1"}]),[{kind:"event",id:"program-1"}]);
});

test("invite routes surface an existing connection without consuming the invite",async()=>{
 const {inviteFromHash,familyInviteState}=await import("./family-sync.mjs");
 const token="b".repeat(64);
 assert.equal(inviteFromHash("#saved?family="+token),token);
 assert.equal(inviteFromHash("#week?family="+token),"");
 assert.equal(inviteFromHash("#saved?family=bogus"),"");
 assert.equal(familyInviteState(token,true),"conflict");
 assert.equal(familyInviteState(token,false,false),"checking");
 assert.equal(familyInviteState(token,false,true),"accept");
});
test("books reuse the signed-in device and explicitly whitelist fields; reading or adding does not initialize a new identity",async()=>{
 let session=null;let auth=0;const ops=[];
 const c=createFamilyClient({url:"https://mock.supabase.co",publishableKey:"mock"},async()=>({createClient:(_url,_key,options)=>{
  assert.equal(options.auth.storageKey,"kids-week-family-device-v1");
  return {auth:{getSession:async()=>({data:{session}}),signInAnonymously:async()=>{auth++;return {error:null}}},
    rpc:async(name,args)=>{ops.push([name,args]);return {data:{connected:true,devices:2,items:[{title:"공유용 그림책",note:"공유 메모",secret:"excluded"}]}}}};
 }}));
 assert.equal((await c.readBooks()).connected,false);assert.equal(auth,0);assert.equal(ops.length,0);
 session={};
 const book={title:"공유용 그림책",author:"작가",isbn:"978-8936434595",stage:"done",owned:true,finish:"2026-12-19",note:"공유 메모",id:"local only",personalProfile:"excluded"};
 const snap=await c.setBook(book,true);
 assert.deepEqual(ops[0],["week_family_books_set",{book_title:"공유용 그림책",book_author:"작가",book_isbn:"9788936434595",is_saved:true,book_meta:{stage:"done",owned:true,finish:"2026-12-19",note:"공유 메모"},replace_existing:false}]);
 assert.equal(snap.items[0].secret,undefined);
 await c.setBook(book,false,{replace:true});
 assert.deepEqual(ops[1][1].book_meta,{});assert.equal(ops[1][1].replace_existing,false);
 assert.equal((await c.readBooks()).devices,2);
 assert.equal(ops[2][0],"week_family_books_read");
 await c.setBook({title:"읽을 책",note:"첫 줄\r\n둘째\t줄"},true);
 assert.deepEqual(ops[3][1].book_meta,{stage:"want",owned:false,note:"첫 줄\n둘째 줄"});assert.equal(auth,0);
});
