"use client";

import {useState,type FormEvent,type ReactNode} from "react";
import "./student-entry-current.css";

type IconName="student"|"user"|"key"|"arrow"|"chart"|"check"|"note"|"award"|"home";
function EntryIcon({name}:{name:IconName}){
 const paths:Record<IconName,ReactNode>={

  home:<><path d="m3 10 9-7 9 7M5 9v12h14V9M9 21v-7h6v7"/></>,
  student:<><path d="m2 9 10-5 10 5-10 5-10-5ZM6 11v5c3 3 9 3 12 0v-5M22 9v6"/></>,
  user:<><circle cx="12" cy="8" r="3.2"/><path d="M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/></>,
  key:<><rect x="4" y="9" width="16" height="12" rx="2.5"/><path d="M8 9V7a4 4 0 1 1 8 0v2M12 14v3"/></>,
  arrow:<><path d="M20 12H4m6-6-6 6 6 6"/></>,
  chart:<><path d="M4 20h16M6 16v-5M12 16V4M18 16V8"/></>,
  check:<><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></>,
  note:<><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h5"/></>,
  award:<><circle cx="12" cy="9" r="5"/><path d="m9 13-2 8 5-3 5 3-2-8"/></>
 };
 return <svg className="gateway-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}
const paths = [
 {id:"grades",label:"التحصيل",name:"التحصيل والدرجات",description:"درجات الوحدات وتفاصيل الرصد",tone:"teal"},
 {id:"attendance",label:"الانضباط",name:"الحضور والانضباط",description:"سجل الحضور والغياب والتأخر",tone:"gold"},
 {id:"notes",label:"المتابعة",name:"الملاحظات والتقارير",description:"ملاحظات المعلمين والتوجيهات",tone:"blue"},
 {id:"certificates",label:"الإنجازات",name:"الشهادات والإنجازات",description:"الشهادات والإنجازات الدراسية",tone:"violet"}
] as const;

export default function StudentEntry({code,loading,message,onCodeChange,onSubmit}:{code:string;loading:boolean;message:string;onCodeChange:(value:string)=>void;onSubmit:(event:FormEvent)=>void}){
 const [selectedPath,setSelectedPath]=useState<(typeof paths)[number]["id"]|null>(null);
 const activePath=paths.find(path=>path.id===selectedPath);
 return <main className="gateway-entry" dir="rtl" data-path={activePath?.tone||"gold"}>
   <div className="gateway-stage">
     <section className="gateway-welcome" aria-labelledby="student-entry-title">
       <h1 id="student-entry-title">بوابة الطالب <em>وولي الأمر</em></h1>
     </section>
     <section className="gateway-access" data-code-state={loading?"checking":message?"error":code.trim()?"entered":"idle"} aria-labelledby="student-login-title">
       <header className="gateway-brand gateway-card-brand">
         <span className="gateway-logo"><img src="/icons/altahdheeb-school-logo.svg" alt="شعار مدارس التهذيب"/></span>
         <div className="gateway-brand-copy"><strong>مدارس التهذيب</strong><span>منصة بيت الموهبة والإبداع</span><small>بوابة أستاذ لحوني التعليمية</small></div>
         <span className="gateway-logo"><img src="/icons/bait-almawhiba-192.png" alt="شعار بوابة أستاذ لحوني التعليمية"/></span>
       </header>
       <div className="gateway-access-head">
         <div><h2 id="student-login-title">تسجيل الدخول</h2></div>
         <span className="gateway-avatar" aria-hidden="true"/>
       </div>
       <form className="gateway-form" onSubmit={onSubmit}>
         <div className="gateway-form-caption"><label htmlFor="student-access-code">كود الطالب</label><small className="gateway-help" id="student-entry-help">الكود المعتمد من المدرسة</small></div>
         <div className="gateway-field"><span className="gateway-key"><EntryIcon name="key"/></span><input id="student-access-code" name="accessCode" value={code} onChange={e=>onCodeChange(e.target.value)} placeholder="TH1001" autoCapitalize="characters" autoComplete="off" inputMode="text" enterKeyHint="go" spellCheck={false} dir="ltr" disabled={loading} aria-invalid={!!message} aria-describedby={message?"student-entry-error":"student-entry-help"}/></div>
         {message&&<p id="student-entry-error" className="gateway-error" role="alert">{message}</p>}
         <button type="submit" className="gateway-submit" disabled={loading} aria-busy={loading}>{loading?<span className="gateway-spinner" aria-hidden="true"/>:null}<span>{loading?"جارٍ التحقق…":"دخول البوابة"}</span>{!loading&&<span className="gateway-submit-arrow"><EntryIcon name="arrow"/></span>}</button>
       </form>
       <aside className="gateway-support"><EntryIcon name="note"/><p><b>ليس لديك كود؟</b><span>تواصل مع إدارة المدرسة.</span></p></aside>
     </section>
   </div>
   <nav className="gateway-discovery gateway-discovery-compact" aria-label="أقسام البوابة">
     {activePath&&<div className="gateway-path-hint" role="status"><b>{activePath.name}</b><span>{activePath.description} بعد الدخول</span></div>}
     <div className="gateway-paths">
       <button type="button" className="gateway-path path-home" aria-label="الرئيسية — بوابة الطالب" aria-pressed={!activePath} onClick={()=>setSelectedPath(null)}><span className="gateway-path-art gateway-home-art"><EntryIcon name="home"/></span><b>الرئيسية</b></button>
       {paths.map(path=><button type="button" key={path.id} className={"gateway-path path-"+path.tone} aria-pressed={activePath?.id===path.id} onClick={()=>setSelectedPath(current=>current===path.id?null:path.id)}><span className="gateway-path-art" aria-hidden="true"/><b>{path.label}</b></button>)}
     </div>
   </nav>
 </main>
}
