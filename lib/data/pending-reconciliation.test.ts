import test from "node:test";
import assert from "node:assert/strict";
import {overlayPendingStrength,projectStrengthCalendar,resumableStrengthDraft} from "./pending-reconciliation.ts";
import type {AppData,Workout} from "../setra/types.ts";
import type {PendingDiaryChange} from "./local-diary.ts";

const base:AppData={exercises:[],templates:[],scheduled:[],workouts:[]};
const workout=(name:string):Workout=>({id:"w",name,date:"2026-09-19",startedAt:"09:00",duration:10,note:"",exercises:[]});
const change=(operationId:string,revision:number,name:string):PendingDiaryChange=>({key:"workout:w",operationId,revision,expectedVersion:0,updatedAt:new Date(revision).toISOString(),kind:"save_workout",payload:{workout:workout(name),status:"completed"}});

test("cloud refresh retains the newest unacknowledged local revision",()=>{
  const result=overlayPendingStrength({...base,workouts:[workout("Cloud")]},[change("a",1,"Local A"),change("b",2,"Local B")]);
  assert.equal(result.workouts[0].name,"Local B");
});

test("a pending delete cannot be resurrected by cloud refresh",()=>{
  const deleted:PendingDiaryChange={key:"workout:w",operationId:"d",revision:3,expectedVersion:0,updatedAt:new Date().toISOString(),kind:"delete_workout",payload:{clientId:"w"}};
  assert.equal(overlayPendingStrength({...base,workouts:[workout("Cloud")]},[deleted]).workouts.length,0);
});

test("a competing planned completion stays in recovery while History shows the cloud completion",()=>{
  const stored={...workout("Cloud completion"),id:"cloud",templateId:"plan"};
  const pending=change("second",2,"Device completion");
  assert.equal(pending.kind,"save_workout");
  if(pending.kind!=="save_workout")return;
  pending.payload.workout.templateId="plan";
  assert.deepEqual(overlayPendingStrength({...base,workouts:[stored]},[pending]).workouts,[stored]);
  assert.equal(pending.payload.workout.name,"Device completion");
  pending.payload.workout.templateId=undefined;
  assert.equal(overlayPendingStrength({...base,workouts:[stored]},[pending]).workouts.length,2);
});

test("a finished occurrence excludes cached or cloud drafts even with a different workout ID",()=>{
  const draft={...workout("Draft"),templateId:"plan"};
  const remotelyComplete={...draft,id:"remote",completedAt:"2026-09-19T09:30:00Z"};
  assert.equal(resumableStrengthDraft(draft,[remotelyComplete],[]),null);
  assert.equal(resumableStrengthDraft(draft,[{...remotelyComplete,id:"w"}],[]),null);
  assert.equal(resumableStrengthDraft(draft,[],[change("queued",4,"Finished locally")]),null);
  assert.equal(resumableStrengthDraft(draft,[],[]),draft);
});

test("a failed older completion does not replace verified history or recreate a planned card",()=>{
  const cloud={...workout("Complete"),templateId:"plan"};
  const outdated={...change("old",2,"Outdated"),failure:{kind:"conflict" as const,message:"Old revision",attempts:1}};
  const schedule=[{date:cloud.date,templateId:"plan"},{date:"2026-09-20",templateId:"plan"}];
  const projected=projectStrengthCalendar(overlayPendingStrength({...base,workouts:[cloud],scheduled:schedule},[outdated]));
  assert.deepEqual(projected.workouts,[cloud]);
  assert.deepEqual(projected.scheduled,[schedule[1]]);
});
