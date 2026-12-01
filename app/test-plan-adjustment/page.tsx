"use client";

import {notFound,useSearchParams} from "next/navigation";
import {Suspense,useRef,useState} from "react";
import {PlanAdjustments,ProposePlanChange} from "@/components/adaptive/plan-adjustments";
import {IntegrationsPage} from "@/components/integrations/activity-integration";
import {PlusFeatureHub} from "@/components/premium/plus-feature-hub";
import {ShareStudio} from "@/components/share/share-studio";
import {MainNavigation} from "@/components/navigation/main-navigation";
import {NotificationCentre} from "@/components/notifications/notification-centre";
import {defaultNotificationPreferences,type SetraNotification} from "@/lib/notifications/types";
import type {MoreRelationship} from "@/lib/navigation/more-destinations";
import type {ShareCardData} from "@/lib/share/share-types";
import type {IndividualPlan} from "@/lib/premium/access";
import "../plan-adjustments.css";
import "../share.css";
import "../integrations/integrations.css";

const shareWorkout:ShareCardData={id:"audit-workout",kind:"workout",sport:"strength",label:"Strength",title:"Long Wednesday Strength Session",result:"6 sets",metrics:[{label:"Sets",value:"6"},{label:"Reps",value:"26"},{label:"Duration",value:"48m"},{label:"Volume",value:"1,220 kg"}]};
const sharePb:ShareCardData={id:"audit-pb",kind:"pb",sport:"strength",label:"Strength",title:"Single Arm Dumbbell Overhead Press",result:"20 kg",secondary:"× 5",improvement:"↑ 2 kg",metrics:[]};
const fixtureNotification:SetraNotification={id:"audit-notice",category:"coaching",type:"coach_feedback",title:"Your coach left feedback",body:"Open your profile to review.",createdAt:"2026-11-30T00:00:00Z",updatedAt:"2026-11-30T00:00:00Z",targetPath:"/profile"};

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
  if(params.has("notificationCentre"))return <NotificationFixture feedFails={params.get("notificationCentre")==="feed"}/>;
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
