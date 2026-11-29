import type {Workout} from "@/lib/setra/types";
import type {PendingDiaryChange} from "./local-diary";

const sameOptionalText=(device:unknown,cloud:unknown)=>{
  const local=String(device??"").trim();
  return local===""||local===String(cloud??"").trim();
};

const setIsPreserved=(device:Workout["exercises"][number]["sets"][number],cloud:Workout["exercises"][number]["sets"][number]|undefined)=>{
  if(!cloud)return false;
  if(device.done&&!cloud.done)return false;
  return sameOptionalText(device.weight,cloud.weight)&&sameOptionalText(device.reps,cloud.reps)&&sameOptionalText(device.rpe,cloud.rpe)&&sameOptionalText(device.note,cloud.note);
};

const loadIdentity=(load:Workout["exercises"][number]["plannedLoad"])=>[load?.mode||"",load?.value||"",load?.sourceUnit||""].join(":");
const loadMode=(mode:Workout["exercises"][number]["loadMode"])=>mode==="text"?"band":mode||"kg";

/**
 * A completed cloud workout safely supersedes a device draft only when it has
 * the same stable identity and contains every meaningful value already present
 * in the draft. Divergent local values remain a real conflict for the user.
 */
export function completedCloudContainsDraft(device:Workout,cloud:Workout|null|undefined){
  if(!cloud?.completedAt||device.id!==cloud.id)return false;
  if(device.name!==cloud.name||device.date!==cloud.date||device.templateId!==cloud.templateId)return false;
  if(!sameOptionalText(device.note,cloud.note))return false;
  if(Object.entries(device.supersetNames||{}).some(([key,name])=>!sameOptionalText(name,cloud.supersetNames?.[key])))return false;
  if((device.warmup||[]).some((item,index)=>{
    const remote=(cloud.warmup||[])[index];
    return !remote||item.id!==remote.id||item.kind!==remote.kind||item.exerciseId!==remote.exerciseId||(item.done&&!remote.done)||!sameOptionalText(item.title,remote.title)||!sameOptionalText(item.instructions,remote.instructions);
  }))return false;
  if(device.exercises.length>cloud.exercises.length)return false;
  return device.exercises.every((exercise,index)=>{
    const remote=cloud.exercises[index];
    if(!remote||exercise.exerciseId!==remote.exerciseId)return false;
    if(exercise.skipped&&!remote.skipped)return false;
    if((exercise.group||"")!==(remote.group||"")||loadMode(exercise.loadMode)!==loadMode(remote.loadMode)||
      !sameOptionalText(exercise.repTarget,remote.repTarget)||loadIdentity(exercise.plannedLoad)!==loadIdentity(remote.plannedLoad))return false;
    if(!sameOptionalText(exercise.note,remote.note)||!sameOptionalText(exercise.planNote,remote.planNote))return false;
    return exercise.sets.every((set,setIndex)=>setIsPreserved(set,remote.sets[setIndex]));
  });
}

export function completedCloudSupersedesDraft(change:PendingDiaryChange,cloud:Workout|null|undefined,serverVersion?:number){
  if(change.kind!=="save_workout"||change.payload.status!=="in_progress")return false;
  // Older recovery attempts may already have rebased the draft onto the
  // completed version. A verified cloud copy that contains it still wins.
  if(serverVersion!=null&&serverVersion<change.expectedVersion)return false;
  return completedCloudContainsDraft(change.payload.workout,cloud);
}

/** Retry Finish against a newer autosave only if it is still the same draft
 * and finishing keeps its logged values and workout structure. The server
 * still checks the exact version, so a write during this comparison conflicts. */
export function canRetryStrengthFinish(change:PendingDiaryChange,cloud:Workout|null,serverVersion:number|undefined){
  if(change.kind!=="save_workout"||change.payload.status!=="completed"||change.autoRebased||
    !cloud||cloud.completedAt||serverVersion==null||serverVersion<=change.expectedVersion)return false;
  const device=change.payload.workout;
  if(!device.completedAt||device.id!==cloud.id||device.exercises.length!==cloud.exercises.length||
    (device.warmup?.length||0)!==(cloud.warmup?.length||0))return false;
  if(cloud.endedAt&&device.endedAt!==cloud.endedAt)return false;
  if(cloud.startedAt&&device.startedAt!==cloud.startedAt)return false;
  if(!cloud.exercises.every((item,index)=>{
    const next=device.exercises[index];
    // Don't turn a checked set into a skipped exercise.
    return item.sets.length===next.sets.length&&Boolean(item.skipped)===Boolean(next.skipped);
  }))return false;
  return completedCloudContainsDraft(cloud,device);
}

export function recoveryCopyClientId(clientId:string,operationId:string){
  return `${clientId}-recovered-${operationId}`;
}
