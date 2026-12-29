"use client";
import { useCallback, useEffect, useRef, useState } from "react";

const SOUND_KEY="lahooni:teacher-ui-sound";
type AudioWindow=Window & {webkitAudioContext?:typeof AudioContext};

export default function TeacherUiSound(){
 const [enabled,setEnabled]=useState(true);
 const context=useRef<AudioContext|null>(null);
 useEffect(()=>{try{setEnabled(localStorage.getItem(SOUND_KEY)!=="off")}catch{}},[]);
 const play=useCallback((kind:"nav"|"choice"|"click"="click")=>{
  try{
   const AudioCtor=window.AudioContext||(window as AudioWindow).webkitAudioContext;
   if(!AudioCtor)return;
   const ctx=context.current&&context.current.state!=="closed"?context.current:new AudioCtor();
   context.current=ctx;
   if(ctx.state==="suspended")void ctx.resume().catch(()=>{});
   const now=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain();
   osc.type="triangle";
   const start=kind==="nav"?660:kind==="choice"?780:570;
   osc.frequency.setValueAtTime(start,now);
   osc.frequency.exponentialRampToValueAtTime(start*.61,now+.045);
   gain.gain.setValueAtTime(.0001,now);
   gain.gain.exponentialRampToValueAtTime(.032,now+.007);
   gain.gain.exponentialRampToValueAtTime(.0001,now+.066);
   osc.connect(gain);gain.connect(ctx.destination);
   osc.onended=()=>{try{osc.disconnect();gain.disconnect()}catch{}};
   osc.start(now);osc.stop(now+.075);
  }catch{}
 },[]);
 useEffect(()=>{
  if(!enabled)return;
  const handle=(event:MouseEvent)=>{
   if(!event.isTrusted||event.button!==0||!(event.target instanceof Element))return;
   if(!event.target.closest(".teacher-student-shell.teacher-shell-compact"))return;
   const control=event.target.closest("button,a[href],summary,select,[role='button']");
   if(!control||control.closest("[data-ui-sound-toggle]")||control.matches(":disabled")||control.getAttribute("aria-disabled")==="true")return;
   play(control.closest(".tss-command-nav")?"nav":control.closest(".attendance-roster-actions,.register-choice")?"choice":"click");
  };
  document.addEventListener("click",handle,true);return()=>document.removeEventListener("click",handle,true);
 },[enabled,play]);
 useEffect(()=>()=>{const ctx=context.current;context.current=null;if(ctx&&ctx.state!=="closed")void ctx.close().catch(()=>{})},[]);
 function toggle(){const next=!enabled;setEnabled(next);try{localStorage.setItem(SOUND_KEY,next?"on":"off")}catch{}if(next)play()}
 return <button type="button" className="teacher-ui-sound-toggle" data-ui-sound-toggle="true" onClick={toggle} aria-pressed={enabled} aria-label={enabled?"كتم أصوات الأزرار":"تشغيل أصوات الأزرار"} title={enabled?"كتم أصوات الأزرار":"تشغيل أصوات الأزرار"}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/>{enabled?<><path d="M16 9c1.7 1.6 1.7 4.4 0 6M19 6c3.2 3.2 3.2 8.8 0 12"/></>:<path d="m16 9 5 6m0-6-5 6"/>}</svg></button>;
}
