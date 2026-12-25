"use client";

import Link from "next/link";
import CreativeExperience from "./CreativeExperience";
import TeacherThemeStudio from "./TeacherThemeStudio";
import { preload } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useRef, useState } from "react";
import "./workspace-shell.css";
import { signOut } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { getSubjectConfig, type SubjectKey } from "../../lib/subject-config";
import { readLocalGradePlan, setGradePlanCurrentTeacher } from "../../lib/grade-plan-local";
import { TeacherClientContext, type TeacherClientAssignment, type TeacherClientSubject } from "../../lib/teacher-client";

type TeacherTab = { href: string; key: string; label: string; note: string; badge?: string };
type TeacherSession = { teacherId?: string; teacherName?: string; subjectKey?: SubjectKey; workspaceKey?: string; activeGrade?: number | null; activeGradeLabel?: string; subject?: string; subjects?: TeacherClientSubject[]; assignments?: TeacherClientAssignment[]; };

const primaryTabs: TeacherTab[] = [
  { href: "/teacher/dashboard", key: "dashboard", label: "الرئيسية", note: "مركز العمل اليومي" },
  { href: "/teacher/timetable", key: "timetable", label: "الجدول الدراسي", note: "جدول الحصص الأسبوعي" },
  { href: "/teacher/attendance", key: "attendance", label: "سجل المتابعة", note: "الحضور والمتابعة" },
  { href: "/teacher/grades", key: "grades", label: "التحصيل العلمي", note: "الرصد والحفظ" },
  { href: "/teacher/certificates", key: "certificate", label: "تقرير الطلاب", note: "التحصيل والمتابعة والانضباط" },
  { href: "/teacher/students", key: "students", label: "إدارة الطلاب", note: "الفصول وبيانات الدخول" },
];
const moreTabs: TeacherTab[] = [
  { href: "/teacher/diagnostics", key: "diagnostics", label: "الخطة العلاجية", note: "النتائج والخطط العلاجية" },
  { href: "/teacher/follow-up", key: "follow", label: "الإتقان والمتابعة", note: "تحليل طلاب المعلم" },
  { href: "/teacher/discipline", key: "discipline", label: "الانضباط", note: "التأخر والاستئذان" },
  { href: "/teacher/notes", key: "notes", label: "الملاحظات", note: "الملاحظات التربوية" },
  { href: "/teacher/reports", key: "reports", label: "مركز التقارير", note: "التقارير والطباعة" },
  { href: "/teacher/teacher-book", key: "teacherbook", label: "كراسة المعلم", note: "كراسة الحصص اليومية" },
  { href: "/teacher/daily-report", key: "dailyreport", label: "التقرير اليومي", note: "تقارير الحضور والانضباط" },
  { href: "/teacher/portfolio", key: "portfolio", label: "ملف الإنجاز", note: "الشواهد والطباعة" },
  { href: "/teacher/grade-plan", key: "gradeplan", label: "خطة رصد المعلم", note: "توزيع الدرجات والرصد" },
  { href: "/teacher/ai", key: "ai", label: "المساعد الذكي", note: "تحليل وخطط مقترحة", badge: "AI" },
];
const allTabs=[...primaryTabs,...moreTabs];
const shortcutKeys=["dashboard","timetable","attendance","grades","notes","certificate","diagnostics","gradeplan"];
const subjectPickedKey="lahooni:teacher-subject-picked";
const tabByHref=(href:string)=>allTabs.find(tab=>tab.href===href)!;
const navGroups=[
  { title:"مساحة العمل", tabs:[tabByHref("/teacher/dashboard"),tabByHref("/teacher/timetable")] },
  { title:"التدريس والمتابعة", tabs:[tabByHref("/teacher/attendance"),tabByHref("/teacher/grades"),tabByHref("/teacher/follow-up"),tabByHref("/teacher/diagnostics"),tabByHref("/teacher/grade-plan")] },
  { title:"الطلاب والتواصل", tabs:[tabByHref("/teacher/students"),tabByHref("/teacher/discipline"),tabByHref("/teacher/notes")] },
  { title:"التقارير والإنجاز", tabs:[tabByHref("/teacher/certificates"),tabByHref("/teacher/reports"),tabByHref("/teacher/daily-report"),tabByHref("/teacher/teacher-book"),tabByHref("/teacher/portfolio"),tabByHref("/teacher/ai")] },
];

function TabIcon({ type }: { type: string }) {
  const common = { width: 23, height: 23, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (type === "dashboard") return <svg {...common}><path d="M4 13h6V4H4zM14 20h6V11h-6zM4 20h6v-3H4zM14 7h6V4h-6z"/></svg>;
  if (type === "certificate") return <svg {...common}><path d="M6 3.5h12v17H6z"/><path d="M9 8h6M9 12h6"/><circle cx="12" cy="16" r="2"/><path d="m10.7 17.5-.5 3 1.8-1 1.8 1-.5-3"/></svg>;
  if (type === "grades") return <svg {...common}><path d="M4 19.5h16M6.5 16V9.5M11.8 16V5M17.1 16v-3.8"/><path d="m5.8 6.8 3-2.3 3 1.8 5.4-3"/></svg>;
  if (type === "attendance") return <svg {...common}><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.2 2"/></svg>;
  if (type === "timetable") return <svg {...common}><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M8 3v4M16 3v4M3.5 9.5h17M8 13h2M14 13h2M8 17h2M14 17h2"/></svg>;
  if (type === "diagnostics") return <svg {...common}><path d="M9 3h6l1 2h3v16H5V5h3z"/><path d="m8 11 2 2 4-4M8 17h8"/></svg>;
  if (type === "discipline") return <svg {...common}><path d="M12 3.5 20 7v5.5c0 4.8-3.3 7.6-8 8.8-4.7-1.2-8-4-8-8.8V7z"/><path d="M9 12h6"/></svg>;
  if (type === "notes") return <svg {...common}><path d="M5 4h14v16H5z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>;
  if (type === "reports") return <svg {...common}><path d="M5 20V10M10 20V5M15 20v-7M20 20V8"/><path d="M3 20h19"/></svg>;
  if (type === "portfolio") return <svg {...common}><path d="M8 4h8l1 3h3v13H4V7h3zM9 11h6M9 15h6"/></svg>;
  if (type === "gradeplan") return <svg {...common}><rect x="4" y="4.5" width="16" height="16" rx="2"/><path d="M8 2.8v3.4M16 2.8v3.4M7.5 10h9M8 14h3M14 14h2M8 17h3"/></svg>;
  if (type === "follow") return <svg {...common}><path d="M12 3.5 20 7v5.5c0 4.8-3.3 7.6-8 8.8-4.7-1.2-8-4-8-8.8V7z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg>;
  if (type === "journey") return <svg {...common}><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2M3 12h3M18 12h3"/></svg>;
  if (type === "ai") return <svg {...common}><circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/></svg>;
  return <svg {...common}><path d="M16 20v-1.8a4.2 4.2 0 0 0-4.2-4.2H7.2A4.2 4.2 0 0 0 3 18.2V20"/><circle cx="9.5" cy="7" r="3.5"/><path d="M17 10.5a3.3 3.3 0 0 0 0-6.4M20.5 20v-1.8a4.2 4.2 0 0 0-3.1-4"/></svg>;
}

export default function TeacherLayout({ children }: { children: ReactNode }) {
  preload("/teacher-dashboard-bg.png.png", { as: "image", fetchPriority: "high" });
  const pathname=usePathname(); const router=useRouter(); const isLoginPage=pathname==="/teacher"; const entryRedirectKey="lahooni:teacher-entry-complete";
  const [ready,setReady]=useState(false); const [menuOpen,setMenuOpen]=useState(false); const [entryChecking,setEntryChecking]=useState(true);
  const [awaitingChoice,setAwaitingChoice]=useState(false); const [subjectError,setSubjectError]=useState(""); const [sessionError,setSessionError]=useState(""); const [sessionRetry,setSessionRetry]=useState(0); const chosenTeacher=useRef(""); const switchingRef=useRef(false);
  const [teacherId,setTeacherId]=useState<string>(); const [teacherName,setTeacherName]=useState("المعلم"); const [subjectKey,setSubjectKey]=useState<SubjectKey>("history"); const [workspaceKey,setWorkspaceKey]=useState("history"); const [activeGrade,setActiveGrade]=useState<number|null>(null); const [activeGradeLabel,setActiveGradeLabel]=useState(""); const [subjectName,setSubjectName]=useState("التاريخ"); const [subjects,setSubjects]=useState<TeacherClientSubject[]>([]); const [assignments,setAssignments]=useState<TeacherClientAssignment[]>([]); const [switchingSubject,setSwitchingSubject]=useState(false); const [todayLabel,setTodayLabel]=useState("");
  function applySession(session:TeacherSession){const next=session.subjectKey||"history";if(session.teacherId)setGradePlanCurrentTeacher(session.teacherId);setTeacherId(session.teacherId);setTeacherName(session.teacherName||"المعلم");setSubjectKey(next);setWorkspaceKey(session.workspaceKey||next);setActiveGrade(session.activeGrade||null);setActiveGradeLabel(session.activeGradeLabel||"");setSubjectName(session.subject||getSubjectConfig(next).label);const available=Array.isArray(session.subjects)?session.subjects:[];setSubjects(available);setAssignments(Array.isArray(session.assignments)?session.assignments:[]);
    let picked=chosenTeacher.current===session.teacherId;try{picked=picked||sessionStorage.getItem(subjectPickedKey)===session.teacherId;}catch{}setAwaitingChoice(available.length>1&&!picked);}
  function clearSessionState(){setTeacherId(undefined);setTeacherName("المعلم");setSubjectKey("history");setWorkspaceKey("history");setActiveGrade(null);setActiveGradeLabel("");setSubjectName("التاريخ");setSubjects([]);setAssignments([]);setMenuOpen(false);setAwaitingChoice(false);setSubjectError("");chosenTeacher.current="";}
  async function logout(){try{await Promise.all([fetch("/api/teacher-logout",{method:"POST",cache:"no-store"}),signOut(auth)]);}finally{try{sessionStorage.removeItem(entryRedirectKey);sessionStorage.removeItem(subjectPickedKey);}catch{}window.location.replace("/teacher");}}
  useEffect(()=>{setMenuOpen(false);},[pathname]);
  useEffect(()=>{setTodayLabel(new Intl.DateTimeFormat("ar-SA",{timeZone:"Asia/Riyadh",calendar:"gregory",weekday:"long",day:"numeric",month:"long"}).format(new Date()));},[]);
  useEffect(()=>{if(!isLoginPage){setEntryChecking(false);return;}setEntryChecking(true);let shouldRedirect=false;try{shouldRedirect=sessionStorage.getItem(entryRedirectKey)==="1";}catch{}if(shouldRedirect){const next=new URLSearchParams(window.location.search).get("next");window.location.replace(next&&next.startsWith("/teacher/")&&!next.startsWith("//")?next:"/teacher/dashboard");return;}setEntryChecking(false);},[isLoginPage]);
  useEffect(()=>{
    if(isLoginPage){setReady(false);clearSessionState();setSessionError("");return;}
    setReady(false);setSessionError("");const controller=new AbortController();
    const redirectToLogin=()=>{try{sessionStorage.removeItem(entryRedirectKey);}catch{}const next=window.location.pathname+window.location.search;window.location.replace("/teacher?next="+encodeURIComponent(next));};
    fetch("/api/teacher-session",{cache:"no-store",credentials:"same-origin",signal:controller.signal}).then(async response=>{
      if(controller.signal.aborted)return;
      if(response.status===401||response.status===403){redirectToLogin();return;}
      if(!response.ok)throw new Error("تعذر الاتصال بخدمات البوابة. أعد المحاولة دون تسجيل الخروج.");
      const session:TeacherSession=await response.json();if(controller.signal.aborted)return;if(!session.teacherId){redirectToLogin();return;}
      applySession(session);setReady(true);
    }).catch(error=>{if(!controller.signal.aborted)setSessionError(error instanceof Error&&error.message.startsWith("تعذر")?error.message:"تعذر تجهيز البوابة. تحقق من الاتصال ثم أعد المحاولة.");});
    return()=>controller.abort();
  },[isLoginPage,sessionRetry]);
  function markSubjectPicked(){if(teacherId){chosenTeacher.current=teacherId;try{sessionStorage.setItem(subjectPickedKey,teacherId);}catch{}}setAwaitingChoice(false);}
  async function changeSubject(next:string){
    if(switchingRef.current)return;setSubjectError("");
    if(next===workspaceKey){markSubjectPicked();return;}
    switchingRef.current=true;setSwitchingSubject(true);
    try{
      const response=await fetch("/api/teacher-session",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({workspaceKey:next}),cache:"no-store",credentials:"same-origin"});
      if(!response.ok)throw new Error(response.status===403?"هذه المادة غير متاحة لحسابك.":"تعذر تغيير المادة. حاول مرة أخرى.");
      const switched=await response.json();setSubjectKey(switched.subjectId as SubjectKey);setWorkspaceKey(switched.workspaceKey||next);setActiveGrade(switched.activeGrade||null);setActiveGradeLabel(switched.activeGradeLabel||"");setSubjectName(getSubjectConfig(switched.subjectId).label);markSubjectPicked();setMenuOpen(false);router.refresh();
    }catch(error){setSubjectError(error instanceof Error?error.message:"تعذر تغيير المادة. حاول مرة أخرى.");throw error;}
    finally{switchingRef.current=false;setSwitchingSubject(false);}
  }
  function selectSubject(next:string){void changeSubject(next).catch(()=>{});}
  if(isLoginPage){if(entryChecking)return <main className="teacher-shell-loading">جارٍ فتح بوابة المعلم…</main>;return <>{children}</>;}
  if(!ready)return <main className="teacher-shell-loading teacher-session-state" dir="rtl">{sessionError?<section role="alert"><h2>تعذر فتح البوابة</h2><p>{sessionError}</p><button type="button" onClick={()=>setSessionRetry(value=>value+1)}>إعادة المحاولة</button></section>:"جارٍ تجهيز بوابة المعلم…"}</main>;
  const contextValue={authenticated:true,teacherId,teacherName,subjectKey,workspaceKey,activeGrade,activeGradeLabel,subject:subjectName,subjects,assignments,setSubject:changeSubject,refresh:async()=>{const response=await fetch("/api/teacher-session",{cache:"no-store",credentials:"same-origin"});if(response.ok)applySession(await response.json());}};
  const cleanTeacherName=teacherName.replace(/^أ\.?\s*/,"");
  return <TeacherClientContext.Provider key={`${teacherId||"teacher"}:${workspaceKey}`} value={contextValue}>
    <div className="teacher-student-shell teacher-shell-compact" dir="rtl" data-subject={subjectKey} data-stage={(activeGradeLabel||"").includes("المتوسط")?"middle":"secondary"}>
      <main className="tss-main">
        <header className="tss-hero-header" aria-label="هوية بوابة المعلم">
          <div className="tss-hero-top">
            <div className="tss-hero-identity"><img src="/icons/teacher-avatar.png.png" alt="صورة المعلم" width="66" height="66"/><div><strong>أ. {cleanTeacherName}</strong><span>معلم {subjectName}</span><small>{activeGradeLabel||"بوابة المعلم التعليمية"}</small></div></div>
            <span className="tss-hero-date">{todayLabel}</span><div className="tss-hero-intro"><h1>بوابة المعلم <em>التعليمية</em></h1><p>{todayLabel || "مدارس التهذيب"}</p></div>
            <div className="tss-subject-switch">{subjects.map(sub=><button type="button" key={sub.workspaceKey} disabled={switchingSubject} aria-pressed={sub.workspaceKey===workspaceKey} className={sub.workspaceKey===workspaceKey?"active":""} onClick={()=>selectSubject(sub.workspaceKey)}>{sub.subjectName}{sub.gradeLabel?` · ${sub.gradeLabel}`:""}</button>)}</div><div className="tss-hero-appearance"><TeacherThemeStudio teacherId={teacherId||"teacher"}/><button type="button" className="tss-hero-signout" onClick={logout} title="تسجيل الخروج">↪ خروج</button></div>
          </div>
          <div className="tss-hilal-fan-banner" aria-label="هوية نادي الهلال السعودي"><div className="tss-hilal-team-photo" role="img" aria-label="صورة حديثة للاعبي الهلال من تدريبات أكتوبر 2026"></div><div className="tss-hilal-brand"><img src="https://commons.wikimedia.org/wiki/Special:FilePath/Al_Hilal_SFC_Logo.svg" alt="شعار نادي الهلال السعودي" loading="lazy" referrerPolicy="no-referrer"/><span>الهلال <small>AL HILAL</small></span></div><div className="tss-hilal-motto"><strong>الهلال.. عشق لا ينتهي</strong><span>بروح الزعيم نواصل صناعة الإنجاز</span></div><div className="tss-hilal-stadium" aria-hidden="true"><span>★ ★ ★</span><b>الزعيم</b></div></div>
          {!awaitingChoice&&<><nav className="tss-hero-shortcuts" aria-label="التنقل في بوابة المعلم">{shortcutKeys.map(key=>allTabs.find(tab=>tab.key===key)!).map(tab=><Link prefetch={false} key={tab.key} href={tab.href} className={pathname.startsWith(tab.href)?"active":""} aria-current={pathname.startsWith(tab.href)?"page":undefined}><span className="tss-hero-shortcut-icon"><TabIcon type={tab.key}/></span><b>{tab.label}</b></Link>)}</nav>
          <div className="teacher-tools-row"><span>{allTabs.find(tab=>pathname.startsWith(tab.href))?.label||"بوابة المعلم"}</span><button type="button" onClick={()=>setMenuOpen(value=>!value)} aria-expanded={menuOpen} aria-controls="teacher-all-tools"><TabIcon type="dashboard"/> {menuOpen?"إغلاق الأدوات":"جميع الأدوات"} <span aria-hidden="true">{menuOpen?"−":"+"}</span></button></div>
          {menuOpen&&<section className="teacher-all-tools" id="teacher-all-tools" aria-label="دليل الأدوات">{navGroups.map(group=><div key={group.title}><h2>{group.title}</h2>{group.tabs.map(tab=><Link key={tab.href} href={tab.href} prefetch={false} onClick={()=>setMenuOpen(false)} aria-current={pathname.startsWith(tab.href)?"page":undefined}><TabIcon type={tab.key}/><span><b>{tab.label}</b><small>{tab.note}</small></span></Link>)}</div>)}</section>}</>}
          {!awaitingChoice&&subjectError&&<p className="teacher-subject-error" role="alert">{subjectError}</p>}
        </header>
        {awaitingChoice?<section className="teacher-choose-subject" aria-labelledby="teacher-choice-title"><h2 id="teacher-choice-title">اختر المادة للبدء</h2><p>حدد المادة والصف، ويمكنك التغيير لاحقًا من أعلى الصفحة.</p><div>{subjects.map(sub=><button type="button" key={sub.workspaceKey} disabled={switchingSubject} onClick={()=>selectSubject(sub.workspaceKey)}><span className="teacher-choice-icon"><TabIcon type="gradeplan"/></span><span><b>{sub.subjectName}</b><small>{sub.gradeLabel||"المادة الدراسية"}</small></span><span aria-hidden="true">←</span></button>)}</div>{switchingSubject&&<p role="status">جارٍ فتح المادة…</p>}{subjectError&&<p className="teacher-subject-error" role="alert">{subjectError}</p>}</section>:<div className="tss-content">{children}</div>}
        {!awaitingChoice&&<CreativeExperience name={cleanTeacherName}/>}
      </main>
    </div>
  </TeacherClientContext.Provider>;
}
