"use client";

import Link from "next/link";
import {useEffect,useId,useRef,useState,type CSSProperties} from "react";
import {NavIcon} from "./nav-icon";
import {CoachingService} from "@/lib/coaching/coaching-service";
import {moreDestinations,type MoreRelationship} from "@/lib/navigation/more-destinations";
import "./main-navigation.css";

const tabs=[["today","Today"],["plan","Plan"],["history","History"],["pbs","PBs"]] as const;
export type MainTab=(typeof tabs)[number][0];

export function MainNavigation({activeTab,onTab,showPbs,approvedCoach,accountId,style,loadRelationships}:{
  activeTab?:MainTab;
  onTab?:(tab:MainTab)=>void;
  showPbs:boolean;
  approvedCoach:boolean;
  accountId?:string;
  style?:CSSProperties;
  loadRelationships?:()=>Promise<MoreRelationship[]>;
}){
  const [open,setOpen]=useState(false);
  const [loaded,setLoaded]=useState<{accountId:string;items:MoreRelationship[]}|null>(null);
  const nav=useRef<HTMLElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const panelId=useId();
  useEffect(()=>{
    if(!open||!accountId)return;
    let current=true;
    const fetchRelationships=loadRelationships??(()=>new CoachingService().list());
    void fetchRelationships().then(items=>{if(current)setLoaded({accountId,items})}).catch(()=>{if(current)setLoaded(null)});
    return()=>{current=false};
  },[accountId,open,loadRelationships]);
  useEffect(()=>{
    if(!open)return;
    const outside=(event:PointerEvent)=>{if(!nav.current?.contains(event.target as Node))setOpen(false)};
    const escape=(event:KeyboardEvent)=>{
      if(event.key!=="Escape"||event.defaultPrevented)return;
      event.preventDefault();setOpen(false);trigger.current?.focus();
    };
    document.addEventListener("pointerdown",outside);
    document.addEventListener("keydown",escape);
    return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape)};
  },[open]);
  const destinations=moreDestinations(approvedCoach,Boolean(accountId),loaded&&loaded.accountId===accountId?loaded.items:[]);
  return <nav ref={nav} className="bottom-nav setra-main-navigation" aria-label="Main navigation" data-more-open={open}
    style={{...style,gridTemplateColumns:`repeat(${showPbs?5:4},minmax(0,1fr))`}}
    onBlur={event=>{if(event.relatedTarget&&!event.currentTarget.contains(event.relatedTarget))setOpen(false)}}>
    {tabs.filter(([id])=>showPbs||id!=="pbs").map(([id,label])=>{
      const icon=<><NavIcon name={id}/><small>{label}</small></>;
      const current=activeTab===id?"page":undefined;
      return onTab?<button key={id} type="button" aria-current={current} className={current?"selected":undefined}
        onClick={()=>{setOpen(false);onTab(id)}}>{icon}</button>:
        <Link key={id} href={`/?tab=${id}`} onClick={()=>setOpen(false)}>{icon}</Link>;
    })}
    <button ref={trigger} type="button" className={open?"selected":undefined} aria-expanded={open} aria-controls={panelId}
      onClick={()=>{if(!open)setLoaded(null);setOpen(current=>!current)}}><NavIcon name="more"/><small>More</small></button>
    {open&&<div className="setra-more-panel" id={panelId} role="group" aria-label="More destinations">
      {destinations.map(({href,label})=><Link key={href} href={href} onClick={()=>setOpen(false)}>{label}<span aria-hidden="true">›</span></Link>)}
    </div>}
  </nav>;
}
