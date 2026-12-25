"use client";
import Link from "next/link";
import { FormEvent,useEffect,useState } from "react";
import { setGradePlanCurrentTeacher } from "../../lib/grade-plan-local";
import "./teacher-entry.css";


type EntryIconName = "book" | "chart" | "check" | "note" | "user" | "lock" | "eye" | "eyeoff" | "arrow" | "home" | "clipboard" | "login";
function EntryIcon({name}:{name:EntryIconName}){
 const paths: Record<EntryIconName, React.ReactNode> = {
   book:<><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 1 2-2h13M8 7h7M8 11h5"/></>,
   chart:<><path d="M4 20h16M6 16v-5M12 16V4M18 16V8"/></>,
   check:<><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></>,
   note:<><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h5"/></>,
   user:<><circle cx="12" cy="8" r="3.2"/><path d="M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/></>,
   lock:<><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/></>,
   eye:<><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.7"/></>,
   eyeoff:<><path d="m3 3 18 18M10 6.2c.6-.1 1.3-.2 2-.2 6 0 9.5 6 9.5 6a17 17 0 0 1-3 3.4M6 6.7A18 18 0 0 0 2.5 12s3.4 6 9.5 6c1.5 0 2.8-.4 4-1"/></>,
   arrow:<><path d="M20 12H4m6-6-6 6 6 6"/></>,
   home:<><path d="m3 11 9-8 9 8M5 10v11h14V10M10 21v-6h4v6"/></>,
   clipboard:<><rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m8.5 14 2 2 4.8-4.8"/></>,
   login:<><path d="M13 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5M4 12h12m-5-5 5 5-5 5"/></>,
 };
 return <svg className="teacher-entry-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export default function TeacherLoginPage(){
 useEffect(()=>{try{const remembered=sessionStorage.getItem("lahooni:last-teacher-name");if(remembered)setName(remembered)}catch{}},[]);
 const[name,setName]=useState(""),[password,setPassword]=useState(""),[show,setShow]=useState(false),[error,setError]=useState(""),[loading,setLoading]=useState(false),[role,setRole]=useState<"subject"|"absence">("subject");
 async function submit(e:FormEvent){
   e.preventDefault();if(loading)return;const isSadiq=name.trim().includes("صادق")&&name.trim().includes("الخلف");if(role==="absence"&&!isSadiq){setError("معلم الغياب هو الأستاذ صادق الخلف فقط");return;}if(role==="subject"&&isSadiq){setError("الأستاذ صادق الخلف يدخل من خيار معلم غياب");return;}setError("");setLoading(true);
   try{
     const r=await fetch("/api/teacher-login",{method:"POST",credentials:"include",cache:"no-store",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({name:name.trim(),password})});
     const d=await r.json().catch(()=>null);
     if(!r.ok){setError(d?.message||"اسم المعلم أو الرقم السري غير صحيح");return;}
     if(d?.teacherId)setGradePlanCurrentTeacher(d.teacherId);
     try{sessionStorage.setItem("lahooni:last-teacher-name",name.trim())}catch{}
     try{sessionStorage.removeItem("lahooni:teacher-subject-picked");sessionStorage.setItem("lahooni:teacher-entry-complete","1");}catch{}
     const next=new URLSearchParams(window.location.search).get("next");
     window.location.replace(d?.isAbsenceOfficer ? "/daily-absence" : next&&next.startsWith("/teacher/")&&!next.startsWith("//")?next:"/teacher/dashboard");
   }catch{setError("تعذر تسجيل الدخول الآن. تحقق من الاتصال ثم حاول مرة أخرى.")}
   finally{setLoading(false)}
 }

 return <main className="teacher-entry-page" dir="rtl">
   <div className="teacher-entry-shell">
     <section className="teacher-entry-side-panel" aria-labelledby="teacher-entry-title">
       <div className="teacher-entry-brand">
         <div className="teacher-entry-logos">
           {/* eslint-disable-next-line @next/next/no-img-element */}
           <img src="/icons/altahtheeb-bait-almawhiba-logo.svg" alt="شعار مدارس التهذيب" />
           {/* eslint-disable-next-line @next/next/no-img-element */}
           <img src="/icons/ostadh-lahoni-logo.svg" alt="شعار منصة أستاذ لحوني التعليمية" />
         </div>
         <div className="teacher-entry-brand-text"><strong>مدارس التهذيب</strong><span>منصة أستاذ لحوني التعليمية</span></div>
       </div>
       <div className="teacher-entry-intro">
         <h1 id="teacher-entry-title">بوابة المعلم</h1>
         <p className="teacher-entry-tagline">مساحتك لإدارة المواد الدراسية والعمل الأكاديمي، لمتابعة تقدم طلابك.</p>
       </div>
       <ul className="teacher-entry-features" aria-label="خدمات بوابة المعلم">
         <li className="teacher-feature-prep"><i><EntryIcon name="book"/></i><span><b>الجدول الدراسي</b><small>تنظيم الحصص والفصول</small></span></li>
         <li className="teacher-feature-grades"><i><EntryIcon name="chart"/></i><span><b>التحصيل والدرجات</b><small>رصد الدرجات وفق خطتك</small></span></li>
         <li className="teacher-feature-attendance"><i><EntryIcon name="check"/></i><span><b>الحضور والغياب</b><small>متابعة الانضباط اليومي</small></span></li>
         <li className="teacher-feature-notes"><i><EntryIcon name="note"/></i><span><b>الملاحظات والتقارير</b><small>متابعة أداء الطلاب</small></span></li>
       </ul>
     </section>
     <section className="teacher-entry-login" aria-labelledby="teacher-login-title">
       <Link href="/" className="teacher-entry-home"><EntryIcon name="home"/> الرئيسية</Link>
       <div className="teacher-entry-login-heading">
         <span className="teacher-entry-login-symbol"><EntryIcon name="user"/></span>
         <div><h2 id="teacher-login-title">تسجيل الدخول</h2><p className="teacher-entry-sub">اختر نوع حسابك وأدخل بيانات الدخول.</p></div>
       </div>
       <fieldset className="teacher-entry-role-field">
         <legend>نوع الحساب</legend>
         <div className="teacher-role-tabs">
           <button type="button" aria-pressed={role==="subject"} className={role==="subject"?"active":""} disabled={loading} onClick={()=>{setRole("subject");setError("")}}>
             <i><EntryIcon name="book"/></i><span><b>معلم مادة</b><small>المواد والفصول</small></span>{role==="subject"&&<span className="teacher-role-check"><EntryIcon name="check"/></span>}
           </button>
           <button type="button" aria-pressed={role==="absence"} className={role==="absence"?"active gold":"gold"} disabled={loading} onClick={()=>{setRole("absence");setError("")}}>
             <i><EntryIcon name="clipboard"/></i><span><b>معلم الغياب</b><small>الغياب والانضباط</small></span>{role==="absence"&&<span className="teacher-role-check"><EntryIcon name="check"/></span>}
           </button>
         </div>
       </fieldset>
       <form className="teacher-entry-form" onSubmit={submit}>
         <div className="teacher-entry-form-group">
           <label htmlFor="teacher-login-name">اسم المعلم</label>
           <div className="teacher-entry-field"><EntryIcon name="user"/><input id="teacher-login-name" name="username" value={name} onChange={e=>{setName(e.target.value);setError("")}} autoComplete="username" required placeholder="اكتب اسم المعلم" disabled={loading}/></div>
         </div>
         <div className="teacher-entry-form-group">
           <label htmlFor="teacher-login-password">الرقم السري</label>
           <div className="teacher-entry-field teacher-entry-password"><EntryIcon name="lock"/><input id="teacher-login-password" name="password" type={show?"text":"password"} value={password} onChange={e=>{setPassword(e.target.value);setError("")}} autoComplete="current-password" required placeholder="اكتب الرقم السري" disabled={loading}/><button type="button" aria-label={show?"إخفاء الرقم السري":"إظهار الرقم السري"} aria-pressed={show} onClick={()=>setShow(!show)}><EntryIcon name={show?"eyeoff":"eye"}/><span>{show?"إخفاء":"إظهار"}</span></button></div>
         </div>
         {error&&<p className="teacher-entry-error" role="alert">{error}</p>}
         <button type="submit" className="teacher-entry-submit" disabled={loading||!name.trim()||!password}>{loading?<span className="teacher-entry-spinner" aria-hidden="true"/>:<EntryIcon name="login"/>}{loading?"جارٍ التحقق…":"دخول بوابة المعلم"}{!loading&&<span className="teacher-entry-submit-arrow"><EntryIcon name="arrow"/></span>}</button>
       </form>
       <p className="teacher-entry-note"><EntryIcon name="lock"/><span>يحدد مدير البوابة المواد والفصول وصلاحيات حسابك.</span></p>
     </section>
   </div>
 </main>;
}
