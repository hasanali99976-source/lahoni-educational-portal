"use client";

import {useState,type FormEvent,type ReactNode} from "react";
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
const paths = [
 {id:"grades",label:"التحصيل",name:"التحصيل والدرجات",description:"تعرّف على درجات الوحدات، ونسب التحصيل، وتفاصيل عناصر التقييم.",tone:"teal"},
 {id:"attendance",label:"الانضباط",name:"الحضور والانضباط",description:"راجع سجل حضورك وغيابك وتأخرك، ومؤشر الانضباط الدراسي.",tone:"gold"},
 {id:"notes",label:"المتابعة",name:"الملاحظات والتقارير",description:"اطّلع على ملاحظات معلميك وتوجيهاتهم ومتابعتك الأكاديمية.",tone:"blue"},
 {id:"certificates",label:"الإنجازات",name:"الشهادات والإنجازات",description:"استعرض شهادات التحصيل والإنجازات المتاحة لك بعد تسجيل الدخول.",tone:"violet"}
] as const;

export default function StudentEntry({code,loading,message,onCodeChange,onSubmit}:{code:string;loading:boolean;message:string;onCodeChange:(value:string)=>void;onSubmit:(event:FormEvent)=>void}){
 const [selectedPath,setSelectedPath]=useState<(typeof paths)[number]["id"]>("grades");
 const activePath=paths.find(path=>path.id===selectedPath)||paths[0];
 return <main className="gateway-entry" dir="rtl" data-path={activePath.tone}>
   <header className="gateway-brand">
     <div className="gateway-logo-pair">
       <span className="gateway-logo"><img src="/icons/altahdheeb-school-logo.svg" alt="شعار مدارس التهذيب"/></span>
       <span className="gateway-logo"><img src="/icons/bait-almawhiba-192.png" alt="شعار بوابة أستاذ لحوني التعليمية"/></span>
     </div>
     <div className="gateway-brand-copy"><strong>مدارس التهذيب</strong><span>منصة بيت الموهبة والإبداع</span><small>بوابة أستاذ لحوني التعليمية</small></div>
   </header>
   <div className="gateway-stage">
     <section className="gateway-welcome" aria-labelledby="student-entry-title">
       <h1 id="student-entry-title">بوابة الطالب <em>وولي الأمر</em></h1>
       <p>رحلتك نحو المعرفة والإنجاز تبدأ هنا.</p>
     </section>
     <section className="gateway-access" data-code-state={loading?"checking":message?"error":code.trim()?"entered":"idle"} aria-labelledby="student-login-title">
       <header className="gateway-access-head">
         <span className="gateway-avatar" aria-hidden="true"/>
         <div><h2 id="student-login-title">ابدأ رحلتك</h2><p>تسجيل الدخول بكود الطالب</p></div>
       </header>
       <form className="gateway-form" onSubmit={onSubmit}>
         <label htmlFor="student-access-code">كود الطالب</label>
         <div className="gateway-field"><span className="gateway-key"><EntryIcon name="key"/></span><input id="student-access-code" name="accessCode" value={code} onChange={e=>onCodeChange(e.target.value)} placeholder="TH1001" autoCapitalize="characters" autoComplete="off" inputMode="text" enterKeyHint="go" spellCheck={false} dir="ltr" disabled={loading} aria-invalid={!!message} aria-describedby={message?"student-entry-error":"student-entry-help"}/></div>
         <small className="gateway-help" id="student-entry-help">استخدم الكود المعتمد من إدارة المدرسة.</small>
         {message&&<p id="student-entry-error" className="gateway-error" role="alert">{message}</p>}
         <button type="submit" className="gateway-submit" disabled={loading} aria-busy={loading}>{loading?<span className="gateway-spinner" aria-hidden="true"/>:null}<span>{loading?"جارٍ التحقق…":"دخول بوابة الطالب"}</span>{!loading&&<span className="gateway-submit-arrow"><EntryIcon name="arrow"/></span>}</button>
       </form>
       <aside className="gateway-support"><EntryIcon name="note"/><p><b>ليس لديك كود الدخول؟</b><span>يرجى التواصل مع إدارة المدرسة.</span></p></aside>
     </section>
   </div>
   <section className="gateway-discovery" aria-label="استكشف خدمات البوابة">
     <div className="gateway-paths" role="group" aria-label="اختر قسمًا لاستكشافه">
       {paths.map(path=><button type="button" key={path.id} className={"gateway-path path-"+path.tone} aria-pressed={activePath.id===path.id} onClick={()=>setSelectedPath(path.id)}><span className="gateway-path-art" aria-hidden="true"/><b>{path.label}</b></button>)}
     </div>
     <div className={"gateway-path-info info-"+activePath.tone} aria-live="polite">
       <small>استكشف البوابة</small><h3>{activePath.name}</h3><p>{activePath.description}</p>
     </div>
   </section>
 </main>
}
