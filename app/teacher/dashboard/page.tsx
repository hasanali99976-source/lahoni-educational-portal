"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useTeacherClient } from "../../../lib/teacher-client";
import { normalizeClass } from "../../../lib/unified-roster";
import "./dashboard-v11.css";
import "./daily-premium.css";
import "./workspace-v2.css";

type Lesson={subject?:string;className?:string;notes?:string};
type Schedule=Record<string,Lesson>;
type AttendanceDoc={id?:string;date?:string;class?:string;className?:string;records?:Record<string,string>};
type RosterStudent={code?:string;id?:string;className?:string;class?:string;active?:boolean};
const DAY_KEYS=["sunday","monday","tuesday","wednesday","thursday"];
const TIMETABLE_CACHE_TTL_MS=5*60*1000;
const timetableCache=new Map<string,{expiresAt:number;schedule:Schedule}>();
const timetableInflight=new Map<string,Promise<Schedule>>();
async function loadTimetableOnce(key:string,url:string,signal:AbortSignal){const cached=timetableCache.get(key);if(cached&&cached.expiresAt>Date.now())return cached.schedule;const existing=timetableInflight.get(key);if(existing)return existing;const pending=fetch(url,{signal,cache:"no-store",credentials:"same-origin"}).then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok||!d.lessons||typeof d.lessons!=="object")return{} as Schedule;const schedule=d.lessons as Schedule;timetableCache.set(key,{expiresAt:Date.now()+TIMETABLE_CACHE_TTL_MS,schedule});return schedule}).finally(()=>timetableInflight.delete(key));timetableInflight.set(key,pending);return pending;}
function dateLabel(value:Date){return new Intl.DateTimeFormat("ar-SA",{timeZone:"Asia/Riyadh",weekday:"long",day:"numeric",month:"long"}).format(value)}
function timeLabel(value:Date){return new Intl.DateTimeFormat("ar-SA",{timeZone:"Asia/Riyadh",hour:"numeric",minute:"2-digit"}).format(value)}
function riyadhDay(){return new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Riyadh",weekday:"long"}).format(new Date()).toLowerCase()}
function localSchedule(key:string){try{const raw=localStorage.getItem(key);if(!raw)return{};const data=JSON.parse(raw);return data?.lessons&&typeof data.lessons==="object"?data.lessons as Schedule:{}}catch{return{}}}
function clean(v:unknown){return String(v||"").trim().replace(/\s+/g," ")}
function riyadhDate(){const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Riyadh",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const g=(t:string)=>parts.find(p=>p.type===t)?.value||"";return `${g("year")}-${g("month")}-${g("day")}`}
function attendanceDate(d:AttendanceDoc){const v=clean(d.date);return /^\d{4}-\d{2}-\d{2}$/.test(v)?v:clean(d.id).match(/\d{4}-\d{2}-\d{2}/)?.[0]||""}
function attendanceClass(d:AttendanceDoc){return clean(d.className||d.class)}
function attendanceIndexKey(t:string,s:string){return `lahooni-attendance-index:${t}:${s}`}
function localAttendanceIndex(t:string,s:string){try{const p=JSON.parse(localStorage.getItem(attendanceIndexKey(t,s))||"{}");return p&&typeof p==="object"?Object.values(p) as AttendanceDoc[]:[]}catch{return[]}}

export default function TeacherDashboardPage(){
 const session=useTeacherClient();const[now,setNow]=useState<Date|null>(null);const[schedule,setSchedule]=useState<Schedule>({});const[attendance,setAttendance]=useState<AttendanceDoc[]>([]);const[roster,setRoster]=useState<RosterStudent[]>([]),[rosterReady,setRosterReady]=useState(false);
 const teacherId=session.teacherId||"",subjectKey=session.subjectKey||"",workspaceKey=session.workspaceKey||subjectKey;
 const storageKey=teacherId?`ostadh-lahooni:timetable:${teacherId}:${workspaceKey}:${session.activeGrade||"all"}`:"";
 useEffect(()=>{setNow(new Date());const timer=window.setInterval(()=>setNow(new Date()),60000);return()=>window.clearInterval(timer)},[]);
 useEffect(()=>{if(!teacherId||!subjectKey)return;const applyLocal=()=>{const saved=localSchedule(storageKey);if(Object.keys(saved).length)setSchedule(saved)};applyLocal();window.addEventListener("lahooni:timetable-updated",applyLocal as EventListener);const controller=new AbortController();const cacheKey=`${teacherId}:${workspaceKey}:${session.activeGrade||"all"}`;const params=new URLSearchParams({subjectId:subjectKey});if(session.activeGrade)params.set("grade",String(session.activeGrade));loadTimetableOnce(cacheKey,`/api/teacher/timetable?${params}`,controller.signal).then(cloud=>{const saved=localSchedule(storageKey);setSchedule(Object.keys(saved).length?saved:cloud)}).catch(()=>applyLocal());return()=>{controller.abort();window.removeEventListener("lahooni:timetable-updated",applyLocal as EventListener)}},[teacherId,subjectKey,storageKey]);
 useEffect(()=>{if(!teacherId||!subjectKey)return;const controller=new AbortController();fetch(`/api/teacher/attendance/history?subjectId=${encodeURIComponent(subjectKey)}&date=${riyadhDate()}`,{signal:controller.signal,cache:"no-store",credentials:"same-origin"}).then(r=>r.json()).then(d=>{const cloud=Array.isArray(d.records)?d.records:[];const merged=new Map<string,AttendanceDoc>();[...localAttendanceIndex(teacherId,subjectKey),...cloud].forEach((x:AttendanceDoc)=>{const cls=attendanceClass(x),date=attendanceDate(x);if(cls&&date)merged.set(`${cls}|${date}`,x)});setAttendance([...merged.values()])}).catch(()=>{});return()=>controller.abort()},[teacherId,subjectKey]);
 useEffect(()=>{if(!teacherId||!subjectKey)return;const controller=new AbortController();const params=new URLSearchParams({subjectId:subjectKey});if(session.activeGrade)params.set("grade",String(session.activeGrade));fetch(`/api/teacher/students?${params}`,{signal:controller.signal,credentials:"same-origin"}).then(r=>r.ok?r.json():Promise.reject()).then(d=>{if(Array.isArray(d.students)){setRoster(d.students);setRosterReady(true)}}).catch(()=>{});return()=>controller.abort()},[teacherId,subjectKey,session.activeGrade]);
 const rosterByClass=useMemo(()=>{const m=new Map<string,Set<string>>();for(const st of roster){if(st.active===false)continue;const cls=normalizeClass(st.className||st.class||"");const code=clean(st.code||st.id).toUpperCase();if(!cls||!code)continue;if(!m.has(cls))m.set(cls,new Set());m.get(cls)!.add(code)}return m},[roster]);
 function effectiveStatuses(d:AttendanceDoc){const saved=d.records||{};const cls=normalizeClass(attendanceClass(d));const codes=rosterByClass.get(cls);if(!codes||!codes.size)return rosterReady?[]:Object.values(saved);return [...codes].map(code=>saved[code]||"present")}
  const todayDate=riyadhDate();
 const todayStats=useMemo(()=>{const docs=attendance.filter(d=>attendanceDate(d)===todayDate);let absent=0,late=0,escaped=0,excused=0,present=0;for(const d of docs)for(const v of effectiveStatuses(d)){if(v==="absent")absent++;else if(v==="late")late++;else if(v==="escaped")escaped++;else if(v==="excused")excused++;else if(v==="present")present++}const total=present+absent+late+escaped+excused;const attendancePresent=present+late+excused;return{absent,late,escaped,excused,present,total,pct:total?Math.round(attendancePresent/total*100):0,docs}} ,[attendance,todayDate,rosterByClass,rosterReady]);
 const today=riyadhDay();const activeDay=today;const activeLessons=useMemo(()=>DAY_KEYS.includes(activeDay)?Array.from({length:7},(_,i)=>i+1).map(period=>({period,lesson:schedule[`${activeDay}-${period}`]})).filter(x=>x.lesson?.className):[],[schedule,activeDay]);const activeDayLabel=({sunday:"الأحد",monday:"الاثنين",tuesday:"الثلاثاء",wednesday:"الأربعاء",thursday:"الخميس",friday:"الجمعة",saturday:"السبت"} as Record<string,string>)[activeDay]||"اليوم";const ar=new Intl.NumberFormat("ar-SA-u-nu-arab");const todayClassNames=useMemo(()=>[...new Set(activeLessons.map(x=>clean(x.lesson?.className)).filter(Boolean))],[activeLessons]);const todayDocs=useMemo(()=>todayStats.docs.filter(d=>todayClassNames.some(name=>normalizeClass(name)===normalizeClass(attendanceClass(d)))),[todayStats.docs,todayClassNames]);const statsForClass=(name:string)=>{let absent=0,late=0,escaped=0,excused=0,present=0;for(const d of todayDocs.filter(x=>normalizeClass(attendanceClass(x))===normalizeClass(name)))for(const v of effectiveStatuses(d)){if(v==="absent")absent++;else if(v==="late")late++;else if(v==="escaped")escaped++;else if(v==="excused")excused++;else if(v==="present")present++}const total=present+absent+late+escaped+excused;const attended=present+late+excused;return{absent,late,escaped,excused,present,total,pct:total?Math.round(attended/total*100):0}};
 return <main className="teacher-workspace-v2" dir="rtl">
 <section className="tw-title">
  <div><h2>لوحة العمل اليومي</h2><p>{session.subject} · {session.activeGradeLabel || "الفصول المسندة"}</p></div>
  <div className="tw-title-actions"><span className="tw-date">{now?dateLabel(now):""}</span><Link href="/teacher/certificates" prefetch={false}>تقرير الطلاب ←</Link></div>
 </section>
 <section className="tw-attendance" aria-label="ملخص حضور اليوم">
   <div className="tw-att-head"><div><h3>الحضور والانضباط اليوم</h3><p>{todayStats.total?ar.format(todayStats.total)+" حالة مرصودة": "لم يُسجّل حضور اليوم بعد"}</p></div><Link href="/teacher/attendance" prefetch={false}>سجل الحضور ←</Link></div>
   <div className="tw-metrics">
    <div className="tw-rate"><span>نسبة الحضور</span><strong>{todayStats.total?ar.format(todayStats.pct)+"٪":"—"}</strong><div className="tw-meter"><i style={{width:todayStats.total?todayStats.pct+"%":"0%"}}/></div></div>
    {[{key:"present",label:"حاضر",value:todayStats.present,icon:"✓"},{key:"absent",label:"غائب",value:todayStats.absent,icon:"!"},{key:"late",label:"متأخر",value:todayStats.late,icon:"◷"},{key:"excused",label:"استئذان",value:todayStats.excused,icon:"↗"},{key:"escaped",label:"هروب",value:todayStats.escaped,icon:"−"}].map(stat=><Link key={stat.key} className={"tw-metric "+stat.key} href="/teacher/attendance" prefetch={false}><span className="tw-metric-icon" aria-hidden="true">{stat.icon}</span><span>{stat.label}</span><strong>{ar.format(stat.value)}</strong></Link>)}
   </div>
 </section>
 <div className="tw-columns">
 <section className="tw-panel tw-schedule"><header><div><h3>جدول حصص اليوم</h3><p>{activeDayLabel} · {ar.format(activeLessons.length)} حصص</p></div><Link href="/teacher/timetable" prefetch={false}>الجدول الكامل ←</Link></header>
  {activeLessons.length?<div className="tw-table-wrap"><table><thead><tr><th>الحصة</th><th>المادة</th><th>الفصل</th><th>الإجراء</th></tr></thead><tbody>{activeLessons.map(({period,lesson})=><tr key={period}><td><span className="tw-period">{ar.format(period)}</span></td><td>{lesson?.subject||session.subject||"المادة"}</td><td>{lesson?.className}</td><td><Link href={`/teacher/attendance?class=${encodeURIComponent(lesson?.className||"")}`} prefetch={false}>المتابعة ←</Link></td></tr>)}</tbody></table></div>:<div className="tw-empty"><span aria-hidden="true">▦</span><strong>{DAY_KEYS.includes(activeDay)?"لا توجد حصص مسجلة اليوم":"لا توجد حصص دراسية اليوم"}</strong><Link href="/teacher/timetable" prefetch={false}>عرض الجدول الدراسي</Link></div>}
 </section>
 <section className="tw-panel tw-actions"><header><div><h3>إجراءات سريعة</h3><p>ابدأ العمل مباشرة</p></div></header>
 <div className="tw-action-grid">
 {[{href:"/teacher/attendance",label:"رصد الحضور",detail:"الغياب والانضباط",icon:"✓",tone:"green"},{href:"/teacher/grades",label:"رصد الدرجات",detail:"التحصيل العلمي",icon:"▥",tone:"blue"},{href:"/teacher/notes",label:"إضافة ملاحظة",detail:"متابعة الطالب",icon:"▤",tone:"purple"},{href:"/teacher/certificates",label:"تقرير الطالب",detail:"عرض وطباعة وإضافة ملاحظات",icon:"▧",tone:"gold"}].map(action=><Link href={action.href} key={action.href} className={"tw-action "+action.tone} prefetch={false}><span aria-hidden="true">{action.icon}</span><div><strong>{action.label}</strong><small>{action.detail}</small></div></Link>)}
 </div>
 </section>
 </div>
 {todayClassNames.length>0&&<section className="tw-panel tw-classes"><header><h3>فصول اليوم</h3><Link href="/teacher/students" prefetch={false}>جميع الفصول ←</Link></header><div className="tw-class-grid">{todayClassNames.map(name=>{const stats=statsForClass(name);return <article key={name}><header><strong>{name}</strong><span>{activeLessons.filter(x=>clean(x.lesson?.className)===name).map(x=>"ح "+ar.format(x.period)).join(" · ")}</span></header><p>الحضور: {stats.total?ar.format(stats.pct)+"٪":"لم يسجل بعد"} · الغياب: {ar.format(stats.absent)}</p><footer><Link href={`/teacher/attendance?class=${encodeURIComponent(name)}`} prefetch={false}>الحضور</Link><Link href="/teacher/grades" prefetch={false}>التحصيل</Link><Link href="/teacher/notes" prefetch={false}>الملاحظات</Link></footer></article>})}</div></section>}
 <section className="tw-panel tw-tools"><header><h3>أدوات المعلم</h3></header><div>
 {[["/teacher/students","إدارة الطلاب"],["/teacher/follow-up","الإتقان والمتابعة"],["/teacher/discipline","الانضباط"],["/teacher/reports","مركز التقارير"],["/teacher/teacher-book","كراسة المعلم"],["/teacher/portfolio","ملف الإنجاز"],["/teacher/ai","المساعد الذكي"]].map(([href,label])=><Link href={href} key={href} prefetch={false}>{label}<span aria-hidden="true">←</span></Link>)}
 </div></section>
 </main>;
}
