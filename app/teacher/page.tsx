"use client";
import Link from "next/link";
import { preload } from "react-dom";
import { FormEvent,useEffect,useState } from "react";
import { setGradePlanCurrentTeacher } from "../../lib/grade-plan-local";
import "./teacher-entry.css";


export default function TeacherLoginPage(){
 preload("/api/teacher-entry-background",{as:"image",fetchPriority:"high"});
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
     sessionStorage.setItem("lahooni:teacher-entry-complete","1");
     const next=new URLSearchParams(window.location.search).get("next");
     window.location.replace(d?.isAbsenceOfficer ? "/daily-absence" : next&&next.startsWith("/teacher/")&&!next.startsWith("//")?next:"/teacher/dashboard");
   }catch{setError("تعذر تسجيل الدخول الآن. تحقق من الاتصال ثم حاول مرة أخرى.")}
   finally{setLoading(false)}
 }
 return <main className="teacher-entry-page" dir="rtl">
  <section className="teacher-entry-side-panel">
    <div className="teacher-entry-logos">
      <img src="/icons/altahtheeb-bait-almawhiba-logo.svg" alt="شعار مدارس التهذيب"/>
      <img src="/icons/ostadh-lahoni-logo.svg" alt="شعار منصة أستاذ لحوني التعليمية"/>
    </div>
    <span className="teacher-entry-kicker">مساحة العمل الأكاديمية</span>
    <h1>بوابة المعلم</h1>
    <p className="teacher-entry-tagline">منصة إدارة الأداء الأكاديمي والمتابعة اليومية</p>
    <ul className="teacher-entry-features">
      <li><i>✎</i><span><b>التحضير</b><small>إعداد وتحضير الدروس بسهولة ومرونة</small></span></li>
      <li><i>▥</i><span><b>الدرجات</b><small>رصد ومتابعة درجات الطلاب بدقة ووضوح</small></span></li>
      <li><i>✓</i><span><b>المتابعة</b><small>متابعة الحضور والغياب وتقدم الطلاب أولًا بأول</small></span></li>
    </ul>
    <p className="teacher-entry-safe">آمن وسري · سريع وسهل · متاح في أي وقت</p>
  </section>
  <section className="teacher-entry-login">
    <Link href="/" className="teacher-entry-home">العودة للرئيسية</Link>
    <small className="teacher-entry-welcome">أهلًا بعودتك</small>
    <h2>تسجيل الدخول</h2>
    <p className="teacher-entry-sub">يرجى إدخال بياناتك للوصول إلى بوابة المعلم</p>
    <div className="teacher-role-tabs" role="tablist" aria-label="نوع الدخول">
      <button type="button" className={role==="subject"?"active":""} onClick={()=>setRole("subject")}><i>📚</i><b>معلم مادة</b><small>للمواد الدراسية</small></button>
      <button type="button" className={role==="absence"?"active gold":"gold"} onClick={()=>setRole("absence")}><i>📋</i><b>معلم غياب</b><small>للحضور والغياب</small></button>
    </div>
    <form onSubmit={submit}>
      <label>اسم المعلم<input value={name} onChange={e=>{setName(e.target.value);setError("")}} autoComplete="username" autoFocus required placeholder="اكتب اسم المعلم"/></label>
      <label>الرقم السري<div className="teacher-entry-password"><input type={show?"text":"password"} value={password} onChange={e=>{setPassword(e.target.value);setError("")}} autoComplete="current-password" required placeholder="اكتب الرقم السري"/><button type="button" onClick={()=>setShow(!show)}>{show?"إخفاء":"إظهار"}</button></div></label>
      {error&&<p className="teacher-entry-error">{error}</p>}
      <button className="teacher-entry-submit" disabled={loading||!name.trim()||!password}>{loading?"جارٍ التحقق…":"تسجيل الدخول"}</button>
    </form>
    <p className="teacher-entry-note">المواد وصلاحيات الحساب يحددها مدير البوابة فقط.</p>
  </section>
 </main>;
}
