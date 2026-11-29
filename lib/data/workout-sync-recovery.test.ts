import assert from "node:assert/strict";
import test from "node:test";
import type {Workout} from "../setra/types.ts";
import type {PendingDiaryChange} from "./local-diary.ts";
import {canRetryStrengthFinish,completedCloudContainsDraft,completedCloudSupersedesDraft,recoveryCopyClientId} from "./workout-sync-recovery.ts";

const workout=(done:boolean,weight="60"):Workout=>({id:"workout-a",templateId:"template-a",name:"Session",date:"2026-09-21",startedAt:"08:00",duration:40,note:"",updatedAt:"2026-09-21T09:00:00Z",exercises:[{exerciseId:"squat",loadMode:"kg",note:"",sets:[{weight,reps:"5",rpe:"8",done}]}]});
const pending=(value:Workout):PendingDiaryChange=>({key:"workout:workout-a",operationId:"device-op",revision:1,expectedVersion:1,protocolVersion:2,updatedAt:"2026-09-21T09:00:00Z",kind:"save_workout",payload:{workout:value,status:"in_progress"}});

test("a newer completed cloud workout retires its contained device draft",()=>{
  const cloud={...workout(true),completedAt:"2026-09-21T09:30:00Z",updatedAt:"2026-09-21T09:30:00Z"};
  assert.equal(completedCloudSupersedesDraft(pending(workout(false)),cloud,2),true);
  assert.equal(completedCloudContainsDraft(workout(false),cloud),true);
});

test("divergent local edits remain a real conflict",()=>{
  const cloud={...workout(true,"70"),completedAt:"2026-09-21T09:30:00Z",updatedAt:"2026-09-21T09:30:00Z"};
  assert.equal(completedCloudSupersedesDraft(pending(workout(false,"65")),cloud,2),false);
});

test("a rebased stale draft can be retired at the completed version, never against an older read",()=>{
  const cloud={...workout(true),completedAt:"2026-09-21T09:30:00Z"};
  assert.equal(completedCloudSupersedesDraft(pending(workout(false)),cloud,1),true);
  assert.equal(completedCloudSupersedesDraft(pending(workout(false)),cloud,0),false);
});

test("recovery copy identity is stable across repeated actions",()=>{
  assert.equal(recoveryCopyClientId("workout-a","device-op"),recoveryCopyClientId("workout-a","device-op"));
});

test("a saved Finish can retry once against a compatible, newer cloud draft",()=>{
  const finished={...workout(true),completedAt:"2026-09-21T09:30:00Z"};
  const change:PendingDiaryChange={...pending(workout(false)),kind:"save_workout",payload:{workout:finished,status:"completed"}};
  assert.equal(canRetryStrengthFinish(change,workout(false),2),true);
  assert.equal(canRetryStrengthFinish({...change,autoRebased:true},workout(false),3),false);
  assert.equal(canRetryStrengthFinish(change,workout(false),1),false);
  assert.equal(canRetryStrengthFinish(change,workout(false,"65"),2),false);
  assert.equal(canRetryStrengthFinish(change,{...workout(false),id:"workout-b"},2),false);
  assert.equal(canRetryStrengthFinish(change,null,2),false);
  assert.equal(canRetryStrengthFinish(change,finished,2),false);
});

test("finishing a partial session never invents sets and cannot erase newer checked sets",()=>{
  const partial={...workout(false),completedAt:"2026-09-21T09:30:00Z"};
  const change:PendingDiaryChange={...pending(workout(false)),kind:"save_workout",payload:{workout:partial,status:"completed"}};
  assert.equal(canRetryStrengthFinish(change,workout(false),2),true);
  assert.equal(change.payload.workout.exercises[0].sets[0].done,false);
  assert.equal(canRetryStrengthFinish(change,workout(true),2),false);
  assert.equal(canRetryStrengthFinish(pending(workout(false)),workout(false),2),false);
});
