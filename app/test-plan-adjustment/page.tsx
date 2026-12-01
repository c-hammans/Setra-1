"use client";

import {notFound,useSearchParams} from "next/navigation";
import {Suspense,useEffect,useRef,useState} from "react";
import {PlanAdjustments,ProposePlanChange} from "@/components/adaptive/plan-adjustments";
import {IntegrationsPage} from "@/components/integrations/activity-integration";
import {PlusFeatureHub} from "@/components/premium/plus-feature-hub";
import {ShareStudio} from "@/components/share/share-studio";
import {MainNavigation} from "@/components/navigation/main-navigation";
import {NotificationCentre} from "@/components/notifications/notification-centre";
import {AdvancedAnalytics} from "@/components/history/advanced-analytics";
import {AdaptiveWeeklyReview} from "@/components/adaptive/adaptive-weekly-review";
import {ProactiveRecommendations} from "@/components/adaptive/proactive-recommendations";
import {AskSetra} from "@/components/adaptive/ask-setra";
import {addCalendarDays} from "@/lib/setra/week";
import type {EnduranceSession,Exercise,Workout} from "@/lib/setra/types";
import {defaultNotificationPreferences,type SetraNotification} from "@/lib/notifications/types";
import type {MoreRelationship} from "@/lib/navigation/more-destinations";
import type {ShareCardData} from "@/lib/share/share-types";
import type {IndividualPlan} from "@/lib/premium/access";
import "../plan-adjustments.css";
import "../share.css";
import "../integrations/integrations.css";
import "../advanced-analytics.css";
import "../adaptive-weekly-review.css";
import "../proactive-recommendations.css";
import "../ask-setra.css";
import "../plus-progress.css";

const shareWorkout:ShareCardData={id:"audit-workout",kind:"workout",sport:"strength",label:"Strength",title:"Long Wednesday Strength Session",result:"6 sets",metrics:[{label:"Sets",value:"6"},{label:"Reps",value:"26"},{label:"Duration",value:"48m"},{label:"Volume",value:"1,220 kg"}]};
const sharePb:ShareCardData={id:"audit-pb",kind:"pb",sport:"strength",label:"Strength",title:"Single Arm Dumbbell Overhead Press",result:"20 kg",secondary:"× 5",improvement:"↑ 2 kg",metrics:[]};
const fixtureNotification:SetraNotification={id:"audit-notice",category:"coaching",type:"coach_feedback",title:"Your coach left feedback",body:"Open your profile to review.",createdAt:"2026-11-30T00:00:00Z",updatedAt:"2026-11-30T00:00:00Z",targetPath:"/profile"};
const analyticsToday="2026-11-30";
const analyticsExercise:Exercise={id:"fixture-exercise",name:"LongCablePulldownWithSlowEccentricAndFullRangeOfMotion",group:"Back",equipment:"Cable"};
const analyticsWorkouts:Workout[]=Array.from({length:50},(_,index)=>({
  id:`analytics-strength-${index}`,name:"Fixture strength",date:addCalendarDays(analyticsToday,-index*7),startedAt:"08:00",duration:58,note:"",
  exercises:[{exerciseId:analyticsExercise.id,note:"",loadMode:"kg",sets:[{weight:"180",reps:"12",rpe:"8",done:true}]}],
}));
const analyticsEndurance:EnduranceSession[]=Array.from({length:50},(_,index)=>({
  id:`analytics-ride-${index}`,activityType:"bike",status:"completed",title:"Fixture ride",date:addCalendarDays(analyticsToday,-index*7),
  durationMinutes:189,distanceKm:123,averageSpeedKph:39,averageHeartRate:143,elevationGainMetres:1774,notes:"",blocks:[],
}));

function NotificationFixture({feedFails}:{feedFails:boolean}){
  const restored=useRef(false);
  const [service]=useState(()=>({
    async list(){if(feedFails&&!restored.current)throw new Error("Fixture feed failure");return [fixtureNotification]},
    async preferences(){if(!feedFails&&!restored.current)throw new Error("Fixture settings failure");return {...defaultNotificationPreferences,inApp:{...defaultNotificationPreferences.inApp,coaching:false}}},
    markRead:()=>new Promise<void>(()=>{}),
    dismiss:async()=>{},
    markAllRead:async()=>{},
    savePreferences:async()=>{},
  }));
  return <><button onClick={()=>{restored.current=true}}>Restore fixture connection</button><NotificationCentre service={service}/></>;
}

function Harness(){
  const params=useSearchParams();
  const plan=(params.get("plan")??"adaptive") as IndividualPlan;
  const access={plan,roles:["athlete" as const]};
  const [refreshes,setRefreshes]=useState(0);
  const [shareOpen,setShareOpen]=useState(false);
  const [mounted,setMounted]=useState(false);
  useEffect(()=>{setMounted(true)},[]);
  if(params.has("notificationCentre"))return <NotificationFixture feedFails={params.get("notificationCentre")==="feed"}/>;
  if(params.has("plusProgress"))return mounted?<main className="app-shell"><section className="content content-history">
    <div id="advanced-analytics" className="plus-progress-target"><AdvancedAnalytics access={access} workouts={analyticsWorkouts} enduranceSessions={analyticsEndurance}
      exercises={[analyticsExercise]} showStrength showEndurance preferredUnit="kg" today={analyticsToday} weekStartsOn={1} onExercise={()=>{}}/></div>
    <AdaptiveWeeklyReview access={access}/>
    <ProactiveRecommendations access={access}/>
    <div id="adaptive-plan-adjustments" className="plus-progress-target"><PlanAdjustments access={access} canChange={()=>true} onChanged={()=>{}}/></div>
    <AskSetra access={access}/>
  </section></main>:null;
  if(params.has("moreNav")){
    const role=params.get("role");
    const relationships:MoreRelationship[]=role==="pending"?[{viewerRole:"client",status:"pending"}]:
      role==="dual"||role==="client"?[{viewerRole:"client",status:"active"}]:[];
    return <main><h1>More navigation fixture</h1><MainNavigation showPbs accountId="fixture-user"
      approvedCoach={role==="coach"||role==="dual"} loadRelationships={()=>Promise.resolve(relationships)}/></main>;
  }
  if(params.has("shareStudio"))return <main><button onClick={()=>setShareOpen(true)}>Open share card</button>{shareOpen&&<ShareStudio items={[shareWorkout,sharePb]} accent="#409ECE" onClose={()=>setShareOpen(false)}/>}</main>;
  if(params.has("plusHub"))return <main><PlusFeatureHub access={access}/></main>;
  if(params.has("activityImport"))return <IntegrationsPage/>;
  return <main><ProposePlanChange access={access} source={{kind:"review",id:"00000000-0000-4000-8000-000000000001"}}/>
    <PlanAdjustments access={access} canChange={()=>true} onChanged={()=>setRefreshes(value=>value+1)}/>
    <output aria-label="Plan refresh calls">{refreshes}</output>
  </main>;
}
export default function TestPlanAdjustment(){
  if(process.env.NODE_ENV==="production")notFound();
  return <Suspense><Harness/></Suspense>;
}
