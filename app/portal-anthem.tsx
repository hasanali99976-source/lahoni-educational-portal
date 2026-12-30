"use client";

import { useEffect, useRef } from "react";

// A single quiet, versioned local audio asset for the shared portal layout.
// The file itself is attenuated, including on mobile browsers that limit
// JavaScript volume changes. No control overlay and no database requests.
const SOURCE="/audio/tahdheeb-anthem-v4.mp3";
const VOLUME=0.65;
const POSITION_KEY="lahooni:portal-anthem-position:v2";

export default function PortalAnthem(){
  const audioRef=useRef<HTMLAudioElement>(null);

  useEffect(()=>{
    const audio=audioRef.current;if(!audio)return;
    let pending=false,failed=false,disposed=false,restored=false;
    audio.volume=VOLUME;
    const foregroundPlaying=()=>Array.from(document.querySelectorAll<HTMLMediaElement>("audio,video")).some(media=>media!==audio&&!media.paused&&!media.ended);
    const savePosition=()=>{
      if(!Number.isFinite(audio.currentTime)||audio.currentTime<=0)return;
      try{sessionStorage.setItem(POSITION_KEY,String(audio.currentTime))}catch{}
    };
    const restorePosition=()=>{
      if(restored)return;restored=true;
      try{
        const saved=Number(sessionStorage.getItem(POSITION_KEY)||0);
        if(Number.isFinite(saved)&&saved>0&&Number.isFinite(audio.duration)&&saved<audio.duration-2)audio.currentTime=saved;
      }catch{}
    };
    const shouldPause=()=>document.hidden||foregroundPlaying();
    const start=()=>{
      if(disposed||failed||pending||shouldPause()||!audio.paused)return;
      pending=true;
      void audio.play().then(()=>{
        pending=false;if(disposed||shouldPause())audio.pause();
      }).catch((error:unknown)=>{
        pending=false;
        const name=error instanceof DOMException?error.name:"";
        // Browsers can require a trusted gesture for audible autoplay.
        // Wait for a real user interaction, not a timer or forced retry.
        if(name!=="NotAllowedError"&&name!=="AbortError")failed=true;
      });
    };
    const pause=()=>{savePosition();if(!audio.paused)audio.pause()};
    const gesture=(event:Event)=>{
      if(!event.isTrusted)return;
      if(event instanceof KeyboardEvent&&event.key!=="Enter"&&event.key!==" ")return;
      const target=event.target;
      if(target instanceof Element&&target.closest("audio,video"))return;
      start();
    };
    const visibility=()=>{if(document.hidden)pause();else start()};
    const mediaEvent=(event:Event)=>{
      const target=event.target;
      if(!(target instanceof HTMLMediaElement)||target===audio)return;
      if(shouldPause())pause();else start();
    };
    const playing=()=>{if(shouldPause())pause()};
    const mediaError=()=>{failed=true;pending=false};
    if(audio.readyState>=1)restorePosition();
    else audio.addEventListener("loadedmetadata",restorePosition,{once:true});
    audio.addEventListener("playing",playing);
    audio.addEventListener("error",mediaError);
    document.addEventListener("visibilitychange",visibility);
    document.addEventListener("play",mediaEvent,true);
    document.addEventListener("pause",mediaEvent,true);
    document.addEventListener("ended",mediaEvent,true);
    window.addEventListener("pagehide",savePosition);
    window.addEventListener("pointerup",gesture,true);
    window.addEventListener("click",gesture,true);
    window.addEventListener("keydown",gesture,true);
    // Try immediately on entry. If audible autoplay is blocked, the first
    // ordinary tap/click automatically starts playback without a visible UI.
    if(shouldPause())pause();else start();
    return()=>{
      disposed=true;savePosition();
      audio.removeEventListener("loadedmetadata",restorePosition);
      audio.removeEventListener("playing",playing);
      audio.removeEventListener("error",mediaError);
      document.removeEventListener("visibilitychange",visibility);
      document.removeEventListener("play",mediaEvent,true);
      document.removeEventListener("pause",mediaEvent,true);
      document.removeEventListener("ended",mediaEvent,true);
      window.removeEventListener("pagehide",savePosition);
      window.removeEventListener("pointerup",gesture,true);
      window.removeEventListener("click",gesture,true);
      window.removeEventListener("keydown",gesture,true);
    };
  },[]);

  return <audio ref={audioRef} src={SOURCE} autoPlay loop preload="none" hidden aria-hidden="true" style={{display:"none"}} />;
}
