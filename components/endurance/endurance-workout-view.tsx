"use client";

import {activityLabel} from "@/components/endurance/endurance-session-sheet";
import {ActivityIcon} from "@/components/endurance/activity-icon";
import {CoachFeedbackCard} from "@/components/coaching/coach-feedback-card";
import {AthleteCheckinCard} from "@/components/workout/athlete-checkin";
import {ImportedActivityDetails} from "@/components/integrations/activity-result";
import {calculateStructuredTotals,childrenOf,formatStepTime,formatTrainingStep,stepDistanceUsesMetres} from "@/lib/setra/endurance-steps";
import type {EnduranceSession,TrainingSessionBlock} from "@/lib/setra/types";

type Props={session:EnduranceSession;onClose:()=>void;onEdit:()=>void;onEditTemplate?:()=>void;onComplete?:()=>void;onShare?:()=>void;onShareFriend?:()=>void;onMove?:()=>void;onToggleSkip?:()=>void;onDelete:()=>void;onSaveCheckin?:(value:NonNullable<EnduranceSession["athleteCheckin"]>)=>Promise<void>};
const formatDate=(value:string)=>new Intl.DateTimeFormat("en-AU",{weekday:"short",day:"numeric",month:"short"}).format(new Date(`${value}T12:00:00`));
const formatDistance=(metres:number,session:EnduranceSession)=>stepDistanceUsesMetres(session.activityType)?`${Number(metres.toFixed(0))} m`:`${Number((metres/1000).toFixed(2))} km`;

function StructureRows({session,parentId,depth=0}:{session:EnduranceSession;parentId?:string;depth?:number}){
  return <>{childrenOf(session.blocks,parentId).map((block:TrainingSessionBlock)=>block.type==="repeat_group"?<section className="prescription-repeat" style={{"--view-depth":depth} as React.CSSProperties} key={block.id}><header><span>↻</span><div><b>{block.title||"Repeat"}</b>{block.instructions&&<small>{block.instructions}</small>}</div><strong>×{block.repetitions||1}</strong></header><div><StructureRows session={session} parentId={block.id} depth={depth+1}/></div></section>:<div className="prescription-step" style={{"--view-depth":depth} as React.CSSProperties} key={block.id}><i className={`step-role role-${block.type}`}/><span><b>{block.title||block.type.replace("_"," ")}</b>{block.instructions&&<small>{block.instructions}</small>}</span><strong>{formatTrainingStep(block,session.activityType)}</strong></div>)}</>;
}

export function EnduranceStructureView({session}:{session:EnduranceSession}){return session.blocks.length?<div className="endurance-prescription"><StructureRows session={session}/></div>:<p className="simple-session-prescription">Simple session – follow the planned duration or distance above.</p>}

export function EnduranceWorkoutView({session,onClose,onEdit,onEditTemplate,onComplete,onShare,onShareFriend,onMove,onToggleSkip,onDelete,onSaveCheckin}:Props){
  const coachAssigned = session.status === "planned" && Boolean(session.coachAssignmentId);
  const totals=calculateStructuredTotals(session.blocks);const plannedDuration=session.plannedDurationMinutes||(totals.durationSeconds?totals.durationSeconds/60:undefined);const plannedDistanceMetres=session.plannedDistanceKm!=null?session.plannedDistanceKm*1000:totals.distanceMetres||undefined;const distanceCoverage=session.plannedDistanceKm!=null?"complete":totals.distanceCoverage;const durationCoverage=session.plannedDurationMinutes!=null?"complete":totals.durationCoverage;
  return <div className="overlay high-overlay" onMouseDown={event=>{if(event.target===event.currentTarget)onClose()}}><section className="sheet endurance-workout-view" onMouseDown={event=>event.stopPropagation()}><div className="sheet-handle"/><div className="sheet-title compact-endurance-title"><div><span>{activityLabel(session.activityType).toUpperCase()} · {session.status.toUpperCase()}</span><h2>{session.title}</h2></div><button onClick={onClose} aria-label="Close">×</button></div>
    <div className="workout-view-meta"><ActivityIcon type={session.activityType}/><p><b>{formatDate(session.date)}{session.plannedStartTime?` · ${session.plannedStartTime}`:""}</b><small>{[session.category?.replace("_"," "),session.environment&&session.environment!=="unspecified"?session.environment.replace("_"," "):""].filter(Boolean).join(" · ")}</small></p></div>
    {session.assignedByCoach&&<div className="coach-assignment-banner"><b>Assigned by {session.assignedByCoach}</b>{session.coachProgramName&&<small>{session.coachProgramName}{session.coachProgramWeek&&session.coachProgramDurationWeeks?` · Week ${session.coachProgramWeek} of ${session.coachProgramDurationWeeks}`:""}</small>}{session.coachInstruction&&<small>{session.coachInstruction}</small>}</div>}
    <div className="workout-view-totals">{plannedDistanceMetres!=null&&<p><span>{distanceCoverage==="partial"?"KNOWN DISTANCE":"PLANNED DISTANCE"}</span><b>{formatDistance(plannedDistanceMetres,session)}</b>{distanceCoverage==="partial"&&<small>plus open or time-based work</small>}</p>}{plannedDuration!=null&&<p><span>{durationCoverage==="partial"?"KNOWN TIME":"PLANNED TIME"}</span><b>{formatStepTime(Math.round(plannedDuration*60))}</b>{durationCoverage==="partial"&&<small>plus open or distance-based work</small>}</p>}{session.targetRpe!=null&&<p><span>TARGET RPE</span><b>{session.targetRpe}/10</b></p>}</div>
    <section className="workout-view-structure"><header><span>WORKOUT</span>{session.blocks.length>0&&<small>{session.blocks.length} structured {session.blocks.length===1?"item":"items"}</small>}</header><EnduranceStructureView session={session}/></section>
    {session.notes&&<section className="workout-view-notes"><span>NOTES</span><p>{session.notes}</p></section>}
    {session.status==="completed"&&session.source==="activity_file"&&<ImportedActivityDetails sessionId={session.id}/>}
    {session.status==="completed"&&onSaveCheckin&&<AthleteCheckinCard initial={session.athleteCheckin||{rpe:session.rpe}} onSave={onSaveCheckin}/>}
    {session.status==="completed"&&session.coachFeedback&&<CoachFeedbackCard feedback={session.coachFeedback}/>}
    {session.status==="planned"&&<div className="future-device-slot"><span>DEVICE SYNC</span><small>Watch syncing is not available yet.</small></div>}
    {coachAssigned&&<p className="coach-prescription-note">Your coach manages this plan. Complete the session to log what you actually did.</p>}
    <div className="endurance-detail-actions">{session.status==="planned"&&onComplete&&<button className="primary-button" onClick={onComplete}>Complete session <span>→</span></button>}{session.status==="completed"&&onShare&&<button className="share-completed-button" onClick={onShare}>Create share card <span>↗</span></button>}{session.status==="completed"&&onShareFriend&&<button className="share-completed-button" onClick={onShareFriend}>Share with Setra friend <span>›</span></button>}{!coachAssigned&&session.status==="planned"&&onMove&&<button onClick={onMove}>Move session</button>}{!coachAssigned&&<button onClick={onEdit}>Edit {session.status==="completed"?"recorded activity":"this occurrence"}</button>}{!coachAssigned&&session.status==="planned"&&onEditTemplate&&<button onClick={onEditTemplate}>Edit reusable template</button>}{!coachAssigned&&session.status==="planned"&&onToggleSkip&&<button onClick={onToggleSkip}>{session.skipped?"Restore this occurrence":"Skip this occurrence"}</button>}{!coachAssigned&&<button className="delete-workout-button" onClick={onDelete}>{session.status==="planned"?"Cancel this occurrence":"Delete recorded activity"}</button>}</div>
  </section></div>;
}
