import assert from "node:assert/strict";
import test, {type TestContext} from "node:test";
import {archivePendingStrengthSaves,loadLocalDraftSnapshot,loadPendingDiaryChanges,loadRecoveryBackups,type PendingDiaryChange} from "./local-diary.ts";

type WorkoutSave=Extract<PendingDiaryChange,{kind:"save_workout"}>;
const account="athlete";
const timestamp="2026-11-29T04:00:00.000Z";
const save=(operationId:string,id="wednesday",supersedesOperationId?:string):WorkoutSave=>({
  key:`workout:${id}`,kind:"save_workout",operationId,supersedesOperationId,protocolVersion:2,
  revision:1,expectedVersion:1,updatedAt:timestamp,
  failure:{kind:"conflict",message:"Conflict",attempts:1},
  payload:{status:"in_progress",workout:{id,name:id,date:"2026-11-25",startedAt:"08:00",duration:30,note:operationId,exercises:[]}},
});

function storage(t:TestContext){
  const values=new Map<string,string>();
  const previous=Object.getOwnPropertyDescriptor(globalThis,"window");
  const localStorage={
    get length(){return values.size},
    key:(index:number)=>[...values.keys()][index]??null,
    getItem:(key:string)=>values.get(key)??null,
    setItem:(key:string,value:string)=>{values.set(key,value)},
    removeItem:(key:string)=>{values.delete(key)},
  };
  Object.defineProperty(globalThis,"window",{configurable:true,value:{localStorage}});
  t.after(()=>previous?Object.defineProperty(globalThis,"window",previous):Reflect.deleteProperty(globalThis,"window"));
  const put=(operation:PendingDiaryChange,user=account)=>localStorage.setItem(
    `form-pending-diary-operation:${user}:${operation.operationId}`,JSON.stringify(operation),
  );
  return {localStorage,put};
}

test("keeping the cloud workout retires every queued save branch, but preserves each branch's last copy",t=>{
  const {localStorage,put}=storage(t);
  const one=save("first-tab","wednesday","ancestor");
  const two=save("second-tab","wednesday","ancestor");
  const newerDraft={...one.payload.workout,note:"a newer local draft"};
  put(save("ancestor"));
  put(one);
  put(two);
  put(save("monday-tab","monday"));
  put(save("other-account"),"different-athlete");
  localStorage.setItem(`form-active-workout:${account}`,JSON.stringify({workout:newerDraft,updatedAt:"2026-11-29T04:01:00.000Z"}));

  assert.deepEqual(loadPendingDiaryChanges(account).map(item=>item.operationId),["first-tab","monday-tab","second-tab"]);
  assert.equal(archivePendingStrengthSaves(one,account).ok,true);
  assert.deepEqual(loadPendingDiaryChanges(account).map(item=>item.operationId),["monday-tab"]);
  assert.deepEqual(loadPendingDiaryChanges("different-athlete").map(item=>item.operationId),["other-account"]);
  assert.equal(loadLocalDraftSnapshot(account),null);
  assert.equal(localStorage.getItem(`form-pending-diary-operation:${account}:ancestor`),null);
  assert.deepEqual(loadRecoveryBackups(account).map(item=>item.operationId),["first-tab","second-tab","first-tab:local-draft"]);
});

test("a full recovery store leaves all queued saves and the matching draft intact",t=>{
  const {localStorage,put}=storage(t);
  const one=save("one"),two=save("two");
  put(one);put(two);
  localStorage.setItem(`form-active-workout:${account}`,JSON.stringify(one.payload.workout));
  t.mock.method(localStorage,"setItem",()=>{throw new Error("QuotaExceededError")});
  assert.equal(archivePendingStrengthSaves(one,account).ok,false);
  assert.deepEqual(loadPendingDiaryChanges(account).map(item=>item.operationId),["one","two"]);
  assert.equal(loadLocalDraftSnapshot(account)?.workout.id,"wednesday");
});
