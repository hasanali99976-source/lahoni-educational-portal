"use client";

import type {FormEvent,ReactNode} from "react";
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
 return <svg className="campus-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}
const features:{name:string;description:string;icon:IconName;tone:string}[]=[
 {name:"التحصيل والدرجات",description:"متابعة نتائج المواد",icon:"chart",tone:"teal"},
 {name:"الحضور والانضباط",description:"مراجعة سجل الحضور",icon:"check",tone:"gold"},
 {name:"الملاحظات والتقارير",description:"متابعة تقدمك الدراسي",icon:"note",tone:"blue"},
 {name:"الشهادات والإنجازات",description:"استعراض شهاداتك",icon:"award",tone:"violet"}
];

export default function StudentEntry({code,loading,message,onCodeChange,onSubmit}:{code:string;loading:boolean;message:string;onCodeChange:(value:string)=>void;onSubmit:(event:FormEvent)=>void}){
 return <main className="campus-entry" dir="rtl">
   <div className="campus-entry-frame">
     <header className="campus-masthead">
       <span className="campus-brand-logo"><img src="/icons/altahdheeb-school-logo.svg" alt="شعار مدارس التهذيب"/></span>
       <div className="campus-brand-copy"><strong>مدارس التهذيب <span>·</span> منصة بيت الموهبة والإبداع</strong><small>بوابة أستاذ لحوني التعليمية</small></div>
       <span className="campus-brand-logo"><img src="/icons/bait-almawhiba-192.png" alt="شعار بوابة أستاذ لحوني التعليمية"/></span>
     </header>

     <div className="campus-stage">
       <section className="campus-welcome" aria-labelledby="student-entry-title">
         <div className="campus-welcome-copy">
           <h1 id="student-entry-title">بوابة الطالب <em>وولي الأمر</em></h1>
           <p>تابع درجاتك وحضورك، واكتشف إنجازاتك في رحلتك التعليمية.</p>
         </div>
         <div className="campus-illustration" aria-hidden="true">
           <span className="campus-orbit campus-orbit-one"/><span className="campus-orbit campus-orbit-two"/><span className="campus-mascot"/>
         </div>
       </section>

       <section className="campus-login" aria-labelledby="student-login-title">
         <header className="campus-login-head">
           <span className="campus-login-art" aria-hidden="true"/>
           <div><h2 id="student-login-title">تسجيل الدخول</h2><p>أهلًا بك في رحلتك التعليمية!</p></div>
         </header>
         <form className="campus-form" onSubmit={onSubmit}>
           <label htmlFor="student-access-code">كود الطالب</label>
           <div className="campus-field"><span className="campus-key"><EntryIcon name="key"/></span><input id="student-access-code" name="accessCode" value={code} onChange={e=>onCodeChange(e.target.value)} placeholder="TH1001" autoCapitalize="characters" autoComplete="off" inputMode="text" enterKeyHint="go" spellCheck={false} dir="ltr" disabled={loading} aria-invalid={!!message} aria-describedby={message?"student-entry-error":"student-entry-help"}/></div>
           <small id="student-entry-help" className="campus-help">استخدم كود الطالب المعتمد من إدارة المدرسة.</small>
           {message&&<p id="student-entry-error" className="campus-error" role="alert">{message}</p>}
           <button type="submit" className="campus-submit" disabled={loading} aria-busy={loading}>{loading?<span className="campus-spinner" aria-hidden="true"/>:null}<span>{loading?"جارٍ التحقق…":"دخول بوابة الطالب"}</span>{!loading&&<span className="campus-submit-arrow"><EntryIcon name="arrow"/></span>}</button>
         </form>
         <aside className="campus-support"><span className="campus-support-icon"><EntryIcon name="note"/></span><p><b>ليس لديك كود الدخول؟</b><span>يرجى التواصل مع إدارة المدرسة.</span></p></aside>
       </section>
     </div>

     <ul className="campus-features" aria-label="خدمات بوابة الطالب">
       {features.map(feature=><li key={feature.name} className={"campus-feature campus-feature-"+feature.tone}><span className="campus-feature-art" aria-hidden="true"/><div><b>{feature.name}</b><small>{feature.description}</small></div></li>)}
     </ul>
   </div>
 </main>
}
