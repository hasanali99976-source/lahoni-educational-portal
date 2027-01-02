"use client";

import TeacherUiSound from "./TeacherUiSound";
import Link from "next/link";
import { Noto_Sans_Arabic } from "next/font/google";
import CreativeExperience from "./CreativeExperience";
import { defaultSettings, readTeacherAppearance, type ThemeSettings } from "./TeacherThemeStudio";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useRef, useState } from "react";
import "./workspace-shell.css";
import "./teacher-header-current.css";
import "./teacher-dialogs.css";
import "./teacher-command-navigation.css";
import "./grade-remediation.css";
import "./teacher-visual-final.css";
import "./academic-glass.css";
import { remediationScope, useRemediationSnapshot, setRemediationSnapshot } from "../../lib/grade-remediation-client";
import { signOut } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { getSubjectConfig, type SubjectKey } from "../../lib/subject-config";
import { readLocalGradePlan, setGradePlanCurrentTeacher } from "../../lib/grade-plan-local";
import { TeacherClientContext, type TeacherClientAssignment, type TeacherClientSubject } from "../../lib/teacher-client";

const teacherHeaderFont = Noto_Sans_Arabic({subsets:["arabic"],weight:["400","500","600","700"],display:"swap",preload:true,variable:"--teacher-header-arabic"});

type TeacherTab = { href: string; key: string; label: string; note: string; badge?: string };
type TeacherSession = { teacherId?: string; teacherName?: string; subjectKey?: SubjectKey; workspaceKey?: string; activeGrade?: number | null; activeGradeLabel?: string; subject?: string; subjects?: TeacherClientSubject[]; assignments?: TeacherClientAssignment[]; };

const allTabs: TeacherTab[] = [
  { href: "/teacher/dashboard", key: "dashboard", label: "الرئيسية", note: "مركز العمل اليومي" },
  { href: "/teacher/timetable", key: "timetable", label: "الجدول الدراسي", note: "جدول الحصص الأسبوعي" },
  { href: "/teacher/attendance", key: "attendance", label: "سجل المتابعة", note: "رصد الحضور" },
  { href: "/teacher/grades", key: "grades", label: "التحصيل العلمي", note: "رصد الدرجات" },
  { href: "/teacher/certificates", key: "certificate", label: "تقرير الطلاب", note: "المتابعة والإتقان والملاحظات والانضباط" },
  { href: "/teacher/diagnostics", key: "diagnostics", label: "مركز الإسعاف العلاجي", note: "التدخل العلاجي وإعادة التقييم" },
  { href: "/teacher/grade-plan", key: "gradeplan", label: "خطة رصد المعلم", note: "توزيع الدرجات" },
  { href: "/teacher/students", key: "students", label: "إدارة الطلاب", note: "الفصول وبيانات الدخول" },
];
const subjectPickedKey="lahooni:teacher-subject-picked";

function TabIcon({ type }: { type: string }) {
  const common = { width: 23, height: 23, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (type === "dashboard") return <svg {...common}><path d="M4 13h6V4H4zM14 20h6V11h-6zM4 20h6v-3H4zM14 7h6V4h-6z"/></svg>;
  if (type === "certificate") return <svg {...common}><path d="M6 3.5h12v17H6z"/><path d="M9 8h6M9 12h6"/><circle cx="12" cy="16" r="2"/><path d="m10.7 17.5-.5 3 1.8-1 1.8 1-.5-3"/></svg>;
  if (type === "grades") return <svg {...common}><path d="M4 19.5h16M6.5 16V9.5M11.8 16V5M17.1 16v-3.8"/><path d="m5.8 6.8 3-2.3 3 1.8 5.4-3"/></svg>;
  if (type === "attendance") return <svg {...common}><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.2 2"/></svg>;
  if (type === "timetable") return <svg {...common}><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M8 3v4M16 3v4M3.5 9.5h17M8 13h2M14 13h2M8 17h2M14 17h2"/></svg>;
  if (type === "diagnostics") return <svg {...common}><rect x="2.5" y="4" width="19" height="16" rx="4"/><path d="M4.5 12h4l2-4 3 8 2-4h4M17 6.5v3M15.5 8h3"/></svg>;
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
  const pathname=usePathname(); const router=useRouter(); const isLoginPage=pathname==="/teacher"; const entryRedirectKey="lahooni:teacher-entry-complete";
  const [appearance,setAppearance]=useState<ThemeSettings>(defaultSettings);
  const [ready,setReady]=useState(false); const [entryChecking,setEntryChecking]=useState(true);
  const [awaitingChoice,setAwaitingChoice]=useState(false); const [subjectError,setSubjectError]=useState(""); const [sessionError,setSessionError]=useState(""); const [sessionRetry,setSessionRetry]=useState(0); const chosenTeacher=useRef(""); const switchingRef=useRef(false);
  const [teacherId,setTeacherId]=useState<string>(); const [teacherName,setTeacherName]=useState("المعلم"); const [subjectKey,setSubjectKey]=useState<SubjectKey>("history"); const [workspaceKey,setWorkspaceKey]=useState("history"); const [activeGrade,setActiveGrade]=useState<number|null>(null); const [activeGradeLabel,setActiveGradeLabel]=useState(""); const [subjectName,setSubjectName]=useState("التاريخ"); const [subjects,setSubjects]=useState<TeacherClientSubject[]>([]); const [assignments,setAssignments]=useState<TeacherClientAssignment[]>([]); const [switchingSubject,setSwitchingSubject]=useState(false); const [todayLabel,setTodayLabel]=useState("");
  const alertScope=remediationScope({teacherId,subjectKey,workspaceKey,activeGrade});
  const remediation=useRemediationSnapshot(alertScope);
  useEffect(()=>{if(pathname==="/teacher/grade-plan"||pathname==="/teacher/students")setRemediationSnapshot(alertScope,null);},[pathname,alertScope]);
  function applySession(session:TeacherSession){const next=session.subjectKey||"history";if(session.teacherId){setGradePlanCurrentTeacher(session.teacherId);setAppearance(readTeacherAppearance(session.teacherId));}setTeacherId(session.teacherId);setTeacherName(session.teacherName||"المعلم");setSubjectKey(next);setWorkspaceKey(session.workspaceKey||next);setActiveGrade(session.activeGrade||null);setActiveGradeLabel(session.activeGradeLabel||"");setSubjectName(session.subject||getSubjectConfig(next).label);const available=Array.isArray(session.subjects)?session.subjects:[];setSubjects(available);setAssignments(Array.isArray(session.assignments)?session.assignments:[]);
    let picked=chosenTeacher.current===session.teacherId;try{picked=picked||sessionStorage.getItem(subjectPickedKey)===session.teacherId;}catch{}setAwaitingChoice(available.length>1&&!picked);}
  function clearSessionState(){setTeacherId(undefined);setAppearance(defaultSettings);setTeacherName("المعلم");setSubjectKey("history");setWorkspaceKey("history");setActiveGrade(null);setActiveGradeLabel("");setSubjectName("التاريخ");setSubjects([]);setAssignments([]);setAwaitingChoice(false);setSubjectError("");chosenTeacher.current="";}
  async function logout(){try{await Promise.all([fetch("/api/teacher-logout",{method:"POST",cache:"no-store"}),signOut(auth)]);}finally{try{sessionStorage.removeItem(entryRedirectKey);sessionStorage.removeItem(subjectPickedKey);}catch{}window.location.replace("/teacher");}}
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
      const switched=await response.json();setSubjectKey(switched.subjectId as SubjectKey);setWorkspaceKey(switched.workspaceKey||next);setActiveGrade(switched.activeGrade||null);setActiveGradeLabel(switched.activeGradeLabel||"");setSubjectName(getSubjectConfig(switched.subjectId).label);markSubjectPicked();router.refresh();
    }catch(error){setSubjectError(error instanceof Error?error.message:"تعذر تغيير المادة. حاول مرة أخرى.");throw error;}
    finally{switchingRef.current=false;setSwitchingSubject(false);}
  }
  function selectSubject(next:string){void changeSubject(next).catch(()=>{});}
  if(isLoginPage){if(entryChecking)return <main className="teacher-shell-loading">جارٍ فتح بوابة المعلم…</main>;return <>{children}</>;}
  if(!ready)return <main className="teacher-shell-loading teacher-session-state" dir="rtl">{sessionError?<section role="alert"><h2>تعذر فتح البوابة</h2><p>{sessionError}</p><button type="button" onClick={()=>setSessionRetry(value=>value+1)}>إعادة المحاولة</button></section>:"جارٍ تجهيز بوابة المعلم…"}</main>;
  const contextValue={authenticated:true,teacherId,teacherName,subjectKey,workspaceKey,activeGrade,activeGradeLabel,subject:subjectName,subjects,assignments,setSubject:changeSubject,refresh:async()=>{const response=await fetch("/api/teacher-session",{cache:"no-store",credentials:"same-origin"});if(response.ok)applySession(await response.json());}};
  const cleanTeacherName=teacherName.replace(/^أ\.?\s*/,"");
  return <TeacherClientContext.Provider key={`${teacherId||"teacher"}:${workspaceKey}`} value={contextValue}>
    <div id="teacher-portal" className={`teacher-student-shell teacher-shell-compact ${teacherHeaderFont.variable} ${teacherHeaderFont.className}`} dir="rtl" data-teacher-theme={appearance.theme} data-teacher-density={appearance.density} data-subject={subjectKey} data-stage={(activeGradeLabel||"").includes("المتوسط")?"middle":"secondary"}>
      <main className="tss-main">
        <header className="tss-hero-header" aria-label="هوية بوابة المعلم">
          <div className={`teacher-workspace-top ${teacherHeaderFont.variable}`}>
            <div className="teacher-workspace-identity">
              <div className="teacher-logo-pair brand-motion-duo" aria-label="شعارا مدارس التهذيب والمنصة"><img src="/icons/altahdheeb-school-logo.svg" alt="مدارس التهذيب" width={42} height={42}/><img src="/icons/bait-almawhiba-192.png" alt="شعار منصة بيت الموهبة والإبداع" width={52} height={52}/></div>
              <div className="teacher-workspace-name"><strong>أ. {cleanTeacherName}</strong><div className="teacher-workspace-meta"><span>المعلم</span></div></div>
            </div>
            <div className="teacher-workspace-brand"><div><h1>بوابة المعلم <em>التعليمية</em></h1><small>منصة بيت الموهبة والإبداع</small></div></div>
            <div className="teacher-workspace-subjects teacher-workspace-compact-picker" role="group" aria-label="المواد الدراسية">
              <span className="teacher-picker-icon" aria-hidden="true"><TabIcon type="gradeplan"/></span>
              <label className="teacher-picker-label" htmlFor="teacher-subject-picker"><small>المادة والصف</small><select id="teacher-subject-picker" value={workspaceKey} disabled={switchingSubject} onChange={e=>selectSubject(e.target.value)} aria-label="اختيار المادة والصف">
                {!subjects.some(sub=>sub.workspaceKey===workspaceKey)&&<option value={workspaceKey}>{subjectName}{activeGradeLabel?` · ${activeGradeLabel}`:""}</option>}
                {subjects.map(sub=><option key={sub.workspaceKey} value={sub.workspaceKey}>{sub.subjectName}{sub.gradeLabel?` · ${sub.gradeLabel}`:""}</option>)}
              </select></label>
              {switchingSubject&&<span className="teacher-workspace-switch-status" role="status">جارٍ التغيير…</span>}
            </div>
            <div className="teacher-workspace-tools">
              {todayLabel&&<span className="teacher-workspace-date"><TabIcon type="timetable"/>{todayLabel}</span>}
              <TeacherUiSound/><button type="button" className="teacher-workspace-exit" onClick={logout} title="تسجيل الخروج" aria-label="تسجيل الخروج"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 4H5v16h5M10 12h10m-4-4 4 4-4 4"/></svg></button>
            </div>
          </div>
          <div className="tss-hilal-fan-banner" aria-label="هوية نادي الهلال السعودي"><div className="tss-hilal-team-photo" role="img" aria-label="صورة حديثة للاعبي الهلال من تدريبات أكتوبر 2026"></div><div className="tss-hilal-brand"><img src="https://commons.wikimedia.org/wiki/Special:FilePath/Al_Hilal_SFC_Logo.svg" alt="شعار نادي الهلال السعودي" loading="lazy" referrerPolicy="no-referrer"/><span>الهلال <small>AL HILAL</small></span></div><div className="tss-hilal-motto"><strong>الهلال.. عشق لا ينتهي</strong><span>بروح الزعيم نواصل صناعة الإنجاز</span></div><div className="tss-hilal-stadium" aria-hidden="true"><span>★ ★ ★</span><b>الزعيم</b></div></div>
          {!awaitingChoice&&<><nav className="tss-hero-shortcuts tss-command-nav" aria-label="التنقل في بوابة المعلم">{allTabs.map(tab=><Link prefetch={false} key={tab.key} href={tab.href} data-tab={tab.key} aria-label={tab.label} title={`${tab.label} · ${tab.note}`} className={(pathname===tab.href||pathname.startsWith(`${tab.href}/`))?"active":""} aria-current={(pathname===tab.href||pathname.startsWith(`${tab.href}/`))?"page":undefined}><span className="tss-hero-shortcut-icon"><TabIcon type={tab.key}/></span><b>{({dashboard:"الرئيسية",timetable:"الجدول",attendance:"المتابعة",grades:"التحصيل",certificate:"التقارير",diagnostics:"مركز الإسعاف العلاجي",gradeplan:"خطة الرصد",students:"الطلاب"} as Record<string,string>)[tab.key]||tab.label}</b>{tab.key==="diagnostics"&&!!remediation?.alertCount&&<span className="gr-nav-count" title={`${remediation.alertCount} طالب يحتاجون إلى علاج`} aria-label={`${remediation.alertCount} طالب يحتاجون إلى علاج`}>{remediation.alertCount}</span>}</Link>)}</nav>
          </>}
          {!awaitingChoice&&subjectError&&<p className="teacher-subject-error" role="alert">{subjectError}</p>}
        </header>
        {awaitingChoice?<section className="teacher-choose-subject" aria-labelledby="teacher-choice-title"><h2 id="teacher-choice-title">اختر المادة للبدء</h2><p>حدد المادة والصف، ويمكنك التغيير لاحقًا من أعلى الصفحة.</p><div>{subjects.map(sub=><button type="button" key={sub.workspaceKey} disabled={switchingSubject} onClick={()=>selectSubject(sub.workspaceKey)}><span className="teacher-choice-icon"><TabIcon type="gradeplan"/></span><span><b>{sub.subjectName}</b><small>{sub.gradeLabel||"المادة الدراسية"}</small></span><span aria-hidden="true">←</span></button>)}</div>{switchingSubject&&<p role="status">جارٍ فتح المادة…</p>}{subjectError&&<p className="teacher-subject-error" role="alert">{subjectError}</p>}</section>:<div className="tss-content">{children}</div>}
        {!awaitingChoice&&<CreativeExperience name={cleanTeacherName}/>}
      </main>
    </div>
  </TeacherClientContext.Provider>;
}
