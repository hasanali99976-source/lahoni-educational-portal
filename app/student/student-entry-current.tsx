"use client";

import {useRef,type FormEvent,type ReactNode} from "react";
import "./student-entry-current.css";

type IconName="student"|"user"|"key"|"arrow"|"chart"|"check"|"note"|"award";
function EntryIcon({name}:{name:IconName}){
 const paths:Record<IconName,ReactNode>={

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
export type EntryDestination = "home"|"grades"|"discipline"|"notes"|"certificate";
const sections = [
 {id:"grades",name:"التحصيل والدرجات",description:"نتائج الوحدات وعناصر التقييم",tone:"teal"},
 {id:"discipline",name:"الحضور والانضباط",description:"سجل الحضور والغياب",tone:"gold"},
 {id:"notes",name:"الملاحظات والتقارير",description:"توجيهات المعلم والمرشد",tone:"blue"},
 {id:"certificate",name:"الشهادات والإنجازات",description:"عرض الشهادات وتحميلها",tone:"violet"}
] as const;

export default function StudentEntry({code,loading,message,destination,motionEnabled,onMotionToggle,onDestinationChange,onCodeChange,onSubmit}:{code:string;loading:boolean;message:string;destination:EntryDestination;motionEnabled:boolean;onMotionToggle:()=>void;onDestinationChange:(value:EntryDestination)=>void;onCodeChange:(value:string)=>void;onSubmit:(event:FormEvent)=>void}){
 const inputRef=useRef<HTMLInputElement>(null);
 const active=sections.find(section=>section.id===destination);
 function selectDestination(id:EntryDestination){
   if(loading)return;
   const next=destination===id?"home":id;
   onDestinationChange(next);
   if(next!=="home")inputRef.current?.focus({preventScroll:false});
 }
 return <main className="gateway-entry" data-motion={motionEnabled?"on":"off"} dir="rtl">
   <div className="gateway-shell">
     <header className="gateway-masthead">
       <div className="gateway-brand">
         <span className="student-entry-logos gateway-logo-pair"><span className="gateway-logo"><img src="/icons/altahdheeb-school-logo.svg" alt="شعار مدارس التهذيب"/></span><span className="gateway-logo"><img src="/icons/bait-almawhiba-192.png" alt="شعار بوابة أستاذ لحوني التعليمية"/></span></span>
         <div className="gateway-brand-copy"><strong>مدارس التهذيب</strong><span>منصة بيت الموهبة والإبداع <small>· بوابة أستاذ لحوني التعليمية</small></span></div>
       </div>
       <div className="gateway-title"><span className="gateway-title-icon"><EntryIcon name="student"/></span><h1>بوابة الطالب وولي الأمر</h1><button type="button" className="gateway-motion-toggle" aria-pressed={motionEnabled} aria-label={motionEnabled?"إيقاف الحركة":"تشغيل الحركة"} title={motionEnabled?"إيقاف الحركة":"تشغيل الحركة"} onClick={onMotionToggle}><span aria-hidden="true">{motionEnabled?"✦":"◌"}</span><small>الحركة</small></button></div>
     </header>
     <div className="gateway-stage">
       <section className="gateway-welcome" aria-label="رحلتك التعليمية">
          <div className="gateway-hero-image" aria-hidden="true"/>
          <div className="gateway-ambient" aria-hidden="true"><i className="gateway-spark spark-a">✦</i><i className="gateway-spark spark-b">✧</i><i className="gateway-spark spark-c">✦</i><i className="gateway-spark spark-d">✧</i><i className="gateway-spark spark-e">✦</i></div>
          <div className="gateway-hero-copy">
            <span className="gateway-hero-rule"/>
            <h2>رحلتك نحو<br/>التفوق تبدأ هنا</h2>
            <p>تابع تقدمك الدراسي واطّلع على إنجازاتك مع أسرتك.</p>
          </div>
       </section>
       <section className="gateway-access" data-code-state={loading?"checking":message?"error":code.trim()?"entered":"idle"} aria-labelledby="student-login-title">
         <div className="gateway-access-head">
           <span className="gateway-avatar" aria-hidden="true"/>
           <div><h2 id="student-login-title">تسجيل الدخول</h2><p>للطالب وولي الأمر</p></div>
         </div>
         <form className="gateway-form" onSubmit={onSubmit}>
           <label htmlFor="student-access-code">كود الطالب</label>
           <div className="gateway-field"><span className="gateway-key"><EntryIcon name="key"/></span><input ref={inputRef} id="student-access-code" name="accessCode" value={code} onChange={e=>onCodeChange(e.target.value)} placeholder="TH1001" autoCapitalize="characters" autoComplete="off" inputMode="text" enterKeyHint="go" spellCheck={false} dir="ltr" disabled={loading} aria-invalid={!!message} aria-describedby={message?"student-entry-error":"student-entry-help"}/></div>
           <small className="gateway-help" id="student-entry-help">استخدم الكود المعتمد من إدارة المدرسة.</small>
           {message&&<p id="student-entry-error" className="gateway-error" role="alert">{message}</p>}
           {active&&<div className={"gateway-selected path-"+active.tone} role="status"><span><EntryIcon name="check"/> <b>وجهتك: {active.name}</b></span><button type="button" disabled={loading} onClick={()=>onDestinationChange("home")} aria-label="إلغاء اختيار القسم">إلغاء</button></div>}
           <button type="submit" className="gateway-submit" disabled={loading} aria-busy={loading}>{loading?<span className="gateway-spinner" aria-hidden="true"/>:null}<span>{loading?"جارٍ التحقق…":active?"دخول إلى القسم المختار":"دخول البوابة"}</span>{!loading&&<EntryIcon name="arrow"/>}</button>
         </form>
         <aside className="gateway-support"><EntryIcon name="note"/><p><b>ليس لديك كود؟</b><span>تواصل مع إدارة المدرسة.</span></p></aside>
       </section>
     </div>
     <section className="gateway-discovery" aria-labelledby="gateway-services-title">
       <div className="gateway-service-head"><h2 id="gateway-services-title">الخدمات الأكاديمية</h2><span>اختر خدمتك ثم سجّل الدخول</span></div>
       <div className="gateway-paths">
         {sections.map(section=><button type="button" key={section.id} className={"gateway-path path-"+section.tone} aria-pressed={destination===section.id} disabled={loading} onClick={()=>selectDestination(section.id)}>
           <span className="gateway-path-art" aria-hidden="true"/><span className="gateway-path-copy"><strong>{section.name}</strong><small>{section.description}</small></span><span className="gateway-path-arrow"><EntryIcon name={destination===section.id?"check":"arrow"}/></span>
         </button>)}
       </div>
     </section>
   </div>
 </main>
}
