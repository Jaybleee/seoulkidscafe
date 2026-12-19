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
