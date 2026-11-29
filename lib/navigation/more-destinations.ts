import type {CoachingRelationship} from "../coaching/types";
export type MoreRelationship=Pick<CoachingRelationship,"viewerRole"|"status">;

export const coachPortal="/coaching?view=coach";
export const myCoaching="/coaching?view=client";
export const coachingInvitations="/coaching?view=invitations";

export function moreDestinations(approvedCoach:boolean,signedIn:boolean,relationships:MoreRelationship[]){
  const destinations:{href:string;label:string}[]=[];
  const incoming=signedIn?relationships.filter(item=>item.viewerRole==="client"&&item.status==="pending").length:0;
  if(incoming)destinations.push({href:coachingInvitations,label:`Coaching invitations (${incoming})`});
  if(signedIn&&approvedCoach)destinations.push({href:coachPortal,label:"Coach Portal"});
  if(signedIn&&relationships.some(item=>item.viewerRole==="client"&&item.status==="active"))
    destinations.push({href:myCoaching,label:"My Coaching"});
  destinations.push({href:"/premium",label:"Setra Plus"},{href:"/friends",label:"Friends"});
  if(signedIn&&!approvedCoach)destinations.push({href:"/coaching/apply",label:"Apply to coach"});
  return destinations;
}

export function coachingView(view:string|null,hash:string,approvedCoach:boolean){
  if(view==="client"||view==="invitations"||view==="coach")return view;
  if(hash==="#my-coaching")return "client";
  if(hash==="#coaching-invitations")return "invitations";
  if(hash==="#coach-portal")return "coach";
  return approvedCoach?"coach":"client";
}

export const isMoreSection=(path:string)=>path==="/premium"||path==="/friends"||path==="/coaching"||path.startsWith("/coaching/");

export function coachingNotificationDestination(type:string,target?:string|null){
  if(target!=="/coaching")return target;
  if(type==="coach_invite")return coachingInvitations;
  if(type==="coach_relationship_accepted")return coachPortal;
  return target;
}
