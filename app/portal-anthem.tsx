"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import "./portal-anthem.css";

const SOURCE="/audio/tahdheeb-anthem-v1.mp3";
const SETTINGS="lahooni:portal-anthem:v1";
const SESSION="lahooni:portal-anthem-position:v1";
const DEFAULT_VOLUME=60;
type PlayerState="idle"|"loading"|"playing"|"paused"|"waiting"|"error";
type Preference={enabled:boolean;volume:number};
type Position={position:number;activated:boolean};
const clamp=(value:number)=>Math.max(0,Math.min(100,Math.round(value)));
function readPreference():Preference{try{const raw=JSON.parse(localStorage.getItem(SETTINGS)||"{}");return{enabled:raw.enabled!==false,volume:typeof raw.volume==="number"&&Number.isFinite(raw.volume)?clamp(raw.volume):DEFAULT_VOLUME}}catch{return{enabled:true,volume:DEFAULT_VOLUME}}}
function savePreference(p:Preference){try{localStorage.setItem(SETTINGS,JSON.stringify(p))}catch{}}
function readPosition():Position{try{const raw=JSON.parse(sessionStorage.getItem(SESSION)||"{}");return{position:typeof raw.position==="number"&&Number.isFinite(raw.position)?Math.max(0,raw.position):0,activated:raw.activated===true}}catch{return{position:0,activated:false}}}

function PlayerIcon({kind}:{kind:"play"|"pause"|"volume"|"muted"|"close"|"music"}){
  const props={viewBox:"0 0 24 24",width:20,height:20,fill:"none",stroke:"currentColor",strokeWidth:1.9,strokeLinecap:"round" as const,strokeLinejoin:"round" as const,"aria-hidden":true as const};
  return <svg {...props}>{kind==="play"?<path d="m9 5 12 7-12 7z" fill="currentColor" stroke="none"/>:kind==="pause"?<><rect x="7" y="5" width="3.5" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="3.5" height="14" rx="1" fill="currentColor" stroke="none"/></>:kind==="volume"||kind==="muted"?<><path d="M4 9h4l5-4v14l-5-4H4z"/>{kind==="volume"?<><path d="M16 9a4 4 0 0 1 0 6M18.5 6a8 8 0 0 1 0 12"/></>:<path d="m16 9 5 6m0-6-5 6"/>}</>:kind==="close"?<path d="m6 6 12 12M18 6 6 18"/>:<><path d="M9 18V5l11-2v13M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="17" cy="16" rx="3" ry="2.5"/></>}</svg>
}

export default function PortalAnthem(){
  const audio=useRef<HTMLAudioElement>(null);
  const holder=useRef<HTMLDivElement>(null);
  const prefs=useRef<Preference>({enabled:true,volume:DEFAULT_VOLUME});
  const position=useRef<Position>({position:0,activated:false});
  const started=useRef(false);
  const requested=useRef(false);
  const inFlight=useRef(false);
  const failed=useRef(false);
  const [state,setState]=useState<PlayerState>("idle");
  const [volume,setVolume]=useState(DEFAULT_VOLUME);
  const [open,setOpen]=useState(false);
  const [enabled,setEnabled]=useState(true);
  const [ready,setReady]=useState(false);

  const foregroundPlaying=useCallback(()=>Array.from(document.querySelectorAll<HTMLMediaElement>("audio,video")).some(media=>media!==audio.current&&!media.paused&&!media.ended),[]);
  const checkpoint=useCallback(()=>{
    const el=audio.current;if(!el||!started.current)return;
    position.current={position:Number.isFinite(el.currentTime)?el.currentTime:0,activated:true};
    try{sessionStorage.setItem(SESSION,JSON.stringify(position.current))}catch{}
  },[]);
  const start=useCallback((manual=false)=>{
    const el=audio.current;
    if(!el||!prefs.current.enabled||inFlight.current||!el.paused)return;
    if(document.hidden||foregroundPlaying()){if(requested.current)setState("waiting");return}
    if(failed.current&&!manual)return;
    if(manual&&failed.current){failed.current=false;el.removeAttribute("src");el.load()}
    if(!el.getAttribute("src")){el.src=SOURCE;el.volume=prefs.current.volume/100}
    inFlight.current=true;setState("loading");
    void el.play().then(()=>{
      inFlight.current=false;
      if(!prefs.current.enabled||document.hidden||foregroundPlaying()){el.pause();setState(prefs.current.enabled?"waiting":"paused");return}
      started.current=true;checkpoint();setState("playing");
    }).catch((error:unknown)=>{
      inFlight.current=false;
      const name=error instanceof DOMException?error.name:"";
      if(!prefs.current.enabled){setState("paused");return}
      if(name==="NotAllowedError"||name==="AbortError"){setState(started.current?"waiting":"idle");return}
      failed.current=true;setState("error");
    });
  },[checkpoint,foregroundPlaying]);

  useEffect(()=>{
    prefs.current=readPreference();position.current=readPosition();setVolume(prefs.current.volume);setEnabled(prefs.current.enabled);
    setState(prefs.current.enabled?"idle":"paused");setReady(true);if(audio.current)audio.current.volume=prefs.current.volume/100;
    // Normal app navigation retains the single player. After a hard reload,
    // resume only if this tab had previously activated the track.
    if(position.current.activated&&prefs.current.enabled){requested.current=true;start()}
    const onGesture=(event:Event)=>{
      if(!event.isTrusted||!prefs.current.enabled||failed.current)return;
      const target=event.target;if(target instanceof Element&&(target.closest("[data-portal-anthem]")||target.closest("audio,video")))return;
      if(event instanceof KeyboardEvent&&event.key!=="Enter"&&event.key!==" ")return;
      requested.current=true;start();
    };
    const onVisibility=()=>{
      const el=audio.current;if(!el)return;
      if(document.hidden){checkpoint();el.pause();if(prefs.current.enabled&&started.current)setState("waiting")}
      else if(prefs.current.enabled&&requested.current)start();
    };
    const onMedia=(event:Event)=>{
      const target=event.target;if(!(target instanceof HTMLMediaElement)||target===audio.current)return;
      const el=audio.current;if(!el||!requested.current||!prefs.current.enabled)return;
      if(foregroundPlaying()){checkpoint();el.pause();setState("waiting")}
      else if(!document.hidden)start();
    };
    const onStorage=(event:StorageEvent)=>{
      if(event.key!==SETTINGS)return;
      prefs.current=readPreference();setEnabled(prefs.current.enabled);setVolume(prefs.current.volume);
      const el=audio.current;if(el)el.volume=prefs.current.volume/100;
      if(!prefs.current.enabled){requested.current=false;checkpoint();el?.pause();setState("paused")}
      else if(requested.current&&!document.hidden)start();
      else setState("idle");
    };
    window.addEventListener("pointerup",onGesture,true);window.addEventListener("keydown",onGesture,true);
    document.addEventListener("visibilitychange",onVisibility);document.addEventListener("play",onMedia,true);document.addEventListener("pause",onMedia,true);document.addEventListener("ended",onMedia,true);
    window.addEventListener("pagehide",checkpoint);window.addEventListener("storage",onStorage);
    return()=>{window.removeEventListener("pointerup",onGesture,true);window.removeEventListener("keydown",onGesture,true);document.removeEventListener("visibilitychange",onVisibility);document.removeEventListener("play",onMedia,true);document.removeEventListener("pause",onMedia,true);document.removeEventListener("ended",onMedia,true);window.removeEventListener("pagehide",checkpoint);window.removeEventListener("storage",onStorage)};
  },[start,checkpoint,foregroundPlaying]);

  useEffect(()=>{
    if(!open)return;
    const closeOutside=(event:PointerEvent)=>{if(event.target instanceof Node&&!holder.current?.contains(event.target))setOpen(false)};
    const escape=(event:KeyboardEvent)=>{if(event.key==="Escape")setOpen(false)};
    document.addEventListener("pointerdown",closeOutside,true);document.addEventListener("keydown",escape);
    return()=>{document.removeEventListener("pointerdown",closeOutside,true);document.removeEventListener("keydown",escape)};
  },[open]);

  function toggle(){
    const el=audio.current;
    const active=prefs.current.enabled&&(state==="playing"||state==="loading"||(requested.current&&state==="waiting"));
    if(active){
      requested.current=false;prefs.current={...prefs.current,enabled:false};setEnabled(false);savePreference(prefs.current);checkpoint();el?.pause();setState("paused");
    }else{
      requested.current=true;prefs.current={...prefs.current,enabled:true};setEnabled(true);savePreference(prefs.current);start(true);
    }
  }
  function adjust(value:number){
    const next=clamp(value);prefs.current={...prefs.current,volume:next};setVolume(next);savePreference(prefs.current);if(audio.current)audio.current.volume=next/100;
  }
  const active=enabled&&(state==="playing"||state==="loading"||(requested.current&&state==="waiting"));
  const message=state==="playing"?"تعمل في الخلفية":state==="loading"?"جارٍ التشغيل…":state==="waiting"?"متوقفة مؤقتًا":state==="error"?"تعذر التشغيل، اضغط لإعادة المحاولة":state==="paused"?"متوقفة":"اضغط للتشغيل";
  return <div className="portal-anthem" data-portal-anthem="true" data-playing={state==="playing"} data-state={state} dir="rtl" ref={holder}>
    <audio ref={audio} preload="none" loop aria-hidden="true"
      onLoadedMetadata={()=>{const el=audio.current;const saved=position.current.position;if(el&&saved>0&&Number.isFinite(el.duration)&&saved<el.duration-2){try{el.currentTime=saved}catch{}}position.current.position=0}}
      onPlaying={()=>{if(prefs.current.enabled&&!document.hidden&&!foregroundPlaying()){started.current=true;setState("playing")}else audio.current?.pause()}}
      onError={()=>{if(audio.current?.getAttribute("src")){failed.current=true;inFlight.current=false;setState("error")}}}/>
    {ready&&<div className="portal-anthem__dock">
      <button type="button" className="portal-anthem__play" onClick={toggle} aria-label={active?"إيقاف أنشودة التهذيب":"تشغيل أنشودة التهذيب"} title={active?"إيقاف الأنشودة":"تشغيل الأنشودة"} aria-pressed={active}><PlayerIcon kind={active?"pause":"play"}/></button>
      <button type="button" className="portal-anthem__label" onClick={()=>setOpen(v=>!v)} aria-expanded={open} aria-controls="portal-anthem-controls" title="إعدادات أنشودة التهذيب"><span className="portal-anthem__equalizer" aria-hidden="true"><i/><i/><i/><i/></span><span>أنشودة التهذيب</span></button>
      <button type="button" className="portal-anthem__sound" onClick={()=>setOpen(v=>!v)} aria-label="مستوى صوت الأنشودة" aria-expanded={open} aria-controls="portal-anthem-controls" title="مستوى الصوت"><PlayerIcon kind={volume===0?"muted":"volume"}/></button>
    </div>}
    {ready&&open&&<section id="portal-anthem-controls" className="portal-anthem__panel" aria-label="إعدادات أنشودة التهذيب">
      <div className="portal-anthem__panel-title"><span className="portal-anthem__note"><PlayerIcon kind="music"/></span><div><strong>أنشودة التهذيب</strong><small role="status">{message}</small></div><button type="button" className="portal-anthem__close" onClick={()=>setOpen(false)} aria-label="إغلاق إعدادات الأنشودة"><PlayerIcon kind="close"/></button></div>
      <label className="portal-anthem__volume" htmlFor="portal-anthem-volume"><span>مستوى الصوت</span><b>{volume}%</b></label>
      <input id="portal-anthem-volume" type="range" min="0" max="100" step="5" value={volume} onChange={e=>adjust(Number(e.target.value))} aria-label="مستوى صوت أنشودة التهذيب"/>
      <button type="button" onClick={toggle} className="portal-anthem__toggle"><PlayerIcon kind={active?"pause":"play"}/>{active?"إيقاف الأنشودة":"تشغيل الأنشودة"}</button>
    </section>}
  </div>
}
