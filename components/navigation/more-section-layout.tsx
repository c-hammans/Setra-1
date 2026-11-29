"use client";

import {useEffect,useState,type ReactNode} from "react";
import {usePathname} from "next/navigation";
import {useAuth} from "@/components/auth/auth-provider";
import {DiaryService} from "@/lib/data/diary-service";
import {usePremiumAccess} from "@/lib/premium/use-premium-access";
import {createSetraTheme,useResolvedAppearance,type AppearanceMode,type TextScale} from "@/lib/setra/appearance";
import {isMoreSection} from "@/lib/navigation/more-destinations";
import {MainNavigation} from "./main-navigation";

function SectionNavigation(){
  const {user}=useAuth();
  const accountId=user?.id;
  const {access,loading}=usePremiumAccess();
  const [preferences,setPreferences]=useState<{accountId:string;colour:string;appearance:AppearanceMode;scale:TextScale;showPbs:boolean}|null>(null);
  useEffect(()=>{
    if(!accountId)return;
    let current=true;
    void new DiaryService(accountId).loadProfile().then(profile=>{
      if(current)setPreferences({accountId,colour:profile.appColour,appearance:profile.appearanceMode,scale:profile.textScale,showPbs:profile.trainingPreference!=="endurance"});
    }).catch(()=>{});
    return()=>{current=false};
  },[accountId]);
  const profile=preferences?.accountId===accountId?preferences:null;
  const appearance=useResolvedAppearance(profile?.appearance??"system");
  return <MainNavigation accountId={loading?undefined:accountId} approvedCoach={!loading&&access.roles.includes("coach")}
    showPbs={profile?.showPbs??true} style={createSetraTheme(profile?.colour??"#409ECE",appearance,profile?.scale??1)}/>;
}

export function MoreSectionLayout({children}:{children:ReactNode}){
  const pathname=usePathname();
  if(!isMoreSection(pathname))return children;
  return <div className="more-section-layout">{children}<SectionNavigation/></div>;
}
