import assert from "node:assert/strict";
import test from "node:test";
import {coachingView,coachingNotificationDestination,isMoreSection,moreDestinations,type MoreRelationship} from "./more-destinations.ts";

const client:MoreRelationship={viewerRole:"client",status:"active"};
const pending:MoreRelationship={viewerRole:"client",status:"pending"};
const coachingClient:MoreRelationship={viewerRole:"coach",status:"active"};
const labels=(coach:boolean,relationships:MoreRelationship[],signedIn=true)=>moreDestinations(coach,signedIn,relationships).map(item=>item.label);

test("approved role and accepted client relationships show their own destinations independently",()=>{
  assert.deepEqual(labels(false,[]),["Setra Plus","Friends","Apply to coach"]);
  assert.deepEqual(labels(false,[pending]),["Coaching invitations (1)","Setra Plus","Friends","Apply to coach"]);
  assert.deepEqual(labels(false,[client]),["My Coaching","Setra Plus","Friends","Apply to coach"]);
  assert.deepEqual(labels(true,[coachingClient]),["Coach Portal","Setra Plus","Friends"]);
  assert.deepEqual(labels(true,[coachingClient,client,pending]),["Coaching invitations (1)","Coach Portal","My Coaching","Setra Plus","Friends"]);
  assert.deepEqual(labels(false,[{...client,status:"ended"}],false),["Setra Plus","Friends"]);
});

test("More's shared bar spans coaching descendants and old coaching links map to the right area",()=>{
  for(const path of ["/premium","/friends","/coaching","/coaching/apply","/coaching/library","/coaching/progress"])assert.equal(isMoreSection(path),true);
  for(const path of ["/","/profile","/coaching-other","/auth"])assert.equal(isMoreSection(path),false);
  assert.equal(coachingView("client","#coach-portal",true),"client");
  assert.equal(coachingView(null,"#my-coaching",true),"client");
  assert.equal(coachingView(null,"#coaching-invitations",true),"invitations");
  assert.equal(coachingNotificationDestination("coach_invite","/coaching"),"/coaching?view=invitations");
  assert.equal(coachingNotificationDestination("coach_relationship_accepted","/coaching"),"/coaching?view=coach");
});
