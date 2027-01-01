"use client";

import { schoolClosureReason } from "../../../lib/school-calendar";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useTeacherClient } from "../../../lib/teacher-client";
import { normalizeClass } from "../../../lib/unified-roster";
import "./academic-daily-dashboard.css";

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


type DailyIconKind="calendar"|"attendance"|"grades"|"plan"|"report"|"students"|"arrow"|"chart"|"clock"|"check"|"warning"|"exit";
function DailyIcon({kind}:{kind:DailyIconKind}){
 const props={width:20,height:20,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:1.9,strokeLinecap:"round" as const,strokeLinejoin:"round" as const,"aria-hidden":true as const};
 const body=kind==="calendar"?<><rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M8 3v4M16 3v4M4 10h16M8 14h2M14 14h2M8 18h2"/></>:kind==="attendance"?<><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.5h6V4m-6 8 2 2 4-4M9 17h6"/></>:kind==="grades"?<><path d="M4 19h16M7 16v-5M12 16V6M17 16V9"/><path d="m5 6 4-2 3 2 6-3"/></>:kind==="plan"?<><rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/></>:kind==="report"?<><path d="M6 3h9l3 3v15H6zM15 3v5h3M9 12h6M9 16h6"/></>:kind==="students"?<><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M16 5a3 3 0 0 1 0 6M17 13a4 4 0 0 1 4 4v3"/></>:kind==="arrow"?<path d="M20 12H4m6-6-6 6 6 6"/>:kind==="chart"?<><path d="M4 20V4M4 20h16"/><path d="M8 16v-4M13 16V8M18 16V5"/></>:kind==="clock"?<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>:kind==="check"?<path d="m5 12 4 4 10-10"/>:kind==="warning"?<><circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/></>:<><path d="M10 4H4v16h6m4-8h7m-3-3 3 3-3 3"/></>;
 return <svg {...props}>{body}</svg>;
}
export default function TeacherDashboardPage(){
 const session=useTeacherClient();const[now,setNow]=useState<Date|null>(null);const[schedule,setSchedule]=useState<Schedule>({});const[attendance,setAttendance]=useState<AttendanceDoc[]>([]);const[attendanceStatus,setAttendanceStatus]=useState<"loading"|"ready"|"error">("loading");const[roster,setRoster]=useState<RosterStudent[]>([]),[rosterReady,setRosterReady]=useState(false);
 const teacherId=session.teacherId||"",subjectKey=session.subjectKey||"",workspaceKey=session.workspaceKey||subjectKey;
 const storageKey=teacherId?`ostadh-lahooni:timetable:${teacherId}:${workspaceKey}:${session.activeGrade||"all"}`:"";
 useEffect(()=>{setNow(new Date());const timer=window.setInterval(()=>setNow(new Date()),60000);return()=>window.clearInterval(timer)},[]);
 useEffect(()=>{if(!teacherId||!subjectKey)return;const applyLocal=()=>{const saved=localSchedule(storageKey);if(Object.keys(saved).length)setSchedule(saved)};applyLocal();window.addEventListener("lahooni:timetable-updated",applyLocal as EventListener);const controller=new AbortController();const cacheKey=`${teacherId}:${workspaceKey}:${session.activeGrade||"all"}`;const params=new URLSearchParams({subjectId:subjectKey});if(session.activeGrade)params.set("grade",String(session.activeGrade));loadTimetableOnce(cacheKey,`/api/teacher/timetable?${params}`,controller.signal).then(cloud=>{const saved=localSchedule(storageKey);setSchedule(Object.keys(saved).length?saved:cloud)}).catch(()=>applyLocal());return()=>{controller.abort();window.removeEventListener("lahooni:timetable-updated",applyLocal as EventListener)}},[teacherId,subjectKey,storageKey]);
 useEffect(()=>{if(!teacherId||!subjectKey)return;if(schoolClosureReason(riyadhDate())){setAttendance([]);setAttendanceStatus("ready");return;}setAttendance([]);setAttendanceStatus("loading");const controller=new AbortController();fetch(`/api/teacher/attendance/history?subjectId=${encodeURIComponent(subjectKey)}&date=${riyadhDate()}`,{signal:controller.signal,cache:"no-store",credentials:"same-origin"}).then(r=>r.ok?r.json():Promise.reject(new Error("attendance request failed"))).then(d=>{const cloud=Array.isArray(d.records)?d.records:[];const merged=new Map<string,AttendanceDoc>();[...localAttendanceIndex(teacherId,subjectKey),...cloud].forEach((x:AttendanceDoc)=>{const cls=attendanceClass(x),date=attendanceDate(x);if(cls&&date&&!schoolClosureReason(date))merged.set(`${cls}|${date}`,x)});setAttendance([...merged.values()]);setAttendanceStatus("ready")}).catch(()=>{if(!controller.signal.aborted)setAttendanceStatus("error")});return()=>controller.abort()},[teacherId,subjectKey]);
 useEffect(()=>{if(!teacherId||!subjectKey)return;const controller=new AbortController();const params=new URLSearchParams({subjectId:subjectKey});if(session.activeGrade)params.set("grade",String(session.activeGrade));fetch(`/api/teacher/students?${params}`,{signal:controller.signal,credentials:"same-origin"}).then(r=>r.ok?r.json():Promise.reject()).then(d=>{if(Array.isArray(d.students)){setRoster(d.students);setRosterReady(true)}}).catch(()=>{});return()=>controller.abort()},[teacherId,subjectKey,session.activeGrade]);
 const rosterByClass=useMemo(()=>{const m=new Map<string,Set<string>>();for(const st of roster){if(st.active===false)continue;const cls=normalizeClass(st.className||st.class||"");const code=clean(st.code||st.id).toUpperCase();if(!cls||!code)continue;if(!m.has(cls))m.set(cls,new Set());m.get(cls)!.add(code)}return m},[roster]);
 function effectiveStatuses(d:AttendanceDoc){const saved=d.records||{};const cls=normalizeClass(attendanceClass(d));const codes=rosterByClass.get(cls);if(!codes||!codes.size)return rosterReady?[]:Object.values(saved);return [...codes].map(code=>saved[code]||"present")}
  const todayDate=riyadhDate();
 const todayStats=useMemo(()=>{const docs=attendance.filter(d=>attendanceDate(d)===todayDate&&!schoolClosureReason(todayDate));let absent=0,late=0,escaped=0,excused=0,present=0;for(const d of docs)for(const v of effectiveStatuses(d)){if(v==="absent")absent++;else if(v==="late")late++;else if(v==="escaped")escaped++;else if(v==="excused")excused++;else if(v==="present")present++}const total=present+absent+late+escaped+excused;const attendancePresent=present+late+excused;return{absent,late,escaped,excused,present,total,pct:total?Math.round(attendancePresent/total*100):0,docs}} ,[attendance,todayDate,rosterByClass,rosterReady]);
 const today=riyadhDay();const activeDay=today;const activeLessons=useMemo(()=>!schoolClosureReason(todayDate)&&DAY_KEYS.includes(activeDay)?Array.from({length:7},(_,i)=>i+1).map(period=>({period,lesson:schedule[`${activeDay}-${period}`]})).filter(x=>x.lesson?.className):[],[schedule,activeDay,todayDate]);const activeDayLabel=({sunday:"الأحد",monday:"الاثنين",tuesday:"الثلاثاء",wednesday:"الأربعاء",thursday:"الخميس",friday:"الجمعة",saturday:"السبت"} as Record<string,string>)[activeDay]||"اليوم";const ar=new Intl.NumberFormat("ar-SA-u-nu-arab");const todayClassNames=useMemo(()=>[...new Set(activeLessons.map(x=>clean(x.lesson?.className)).filter(Boolean))],[activeLessons]);const todayDocs=useMemo(()=>todayStats.docs.filter(d=>todayClassNames.some(name=>normalizeClass(name)===normalizeClass(attendanceClass(d)))),[todayStats.docs,todayClassNames]);const statsForClass=(name:string)=>{let absent=0,late=0,escaped=0,excused=0,present=0;for(const d of todayDocs.filter(x=>normalizeClass(attendanceClass(x))===normalizeClass(name)))for(const v of effectiveStatuses(d)){if(v==="absent")absent++;else if(v==="late")late++;else if(v==="escaped")escaped++;else if(v==="excused")excused++;else if(v==="present")present++}const total=present+absent+late+escaped+excused;const attended=present+late+excused;return{absent,late,escaped,excused,present,total,pct:total?Math.round(attended/total*100):0}};

 const recordedClasses=new Set(todayDocs.map(d=>normalizeClass(attendanceClass(d))).filter(Boolean));
 const recordedClassCount=todayClassNames.filter(name=>recordedClasses.has(normalizeClass(name))).length;
 const remainingClasses=Math.max(0,todayClassNames.length-recordedClassCount);
 const workPct=todayClassNames.length?Math.round(recordedClassCount/todayClassNames.length*100):0;
 const attendanceItems=[
  {key:"present",label:"حاضر",value:todayStats.present,icon:"✓",color:"#17866e"},
  {key:"absent",label:"غائب",value:todayStats.absent,icon:"×",color:"#c34460"},
  {key:"late",label:"متأخر",value:todayStats.late,icon:"◷",color:"#b88126"},
  {key:"excused",label:"مستأذن",value:todayStats.excused,icon:"↗",color:"#8061b5"},
  {key:"escaped",label:"هروب",value:todayStats.escaped,icon:"!",color:"#c26848"}
 ];
 const actions:{href:string;label:string;icon:DailyIconKind;tone:string}[]=[
  {href:"/teacher/attendance",label:"رصد الحضور",icon:"attendance",tone:"green"},
  {href:"/teacher/grades",label:"رصد الدرجات",icon:"grades",tone:"purple"},
  {href:"/teacher/diagnostics",label:"مركز الإسعاف العلاجي",icon:"plan",tone:"rose"},
  {href:"/teacher/certificates",label:"تقرير الطالب",icon:"report",tone:"gold"}
 ];
 const closure=schoolClosureReason(todayDate);
 const hasAttendanceData=attendanceStatus==="ready";
 const attendanceNote=attendanceStatus==="loading"?"جارٍ تحميل سجلات اليوم…":attendanceStatus==="error"?"تعذر تحميل سجلات اليوم":todayStats.total?ar.format(todayStats.total)+" حالة مرصودة اليوم":closure||"لم يُسجّل حضور اليوم بعد";
 return (
 <main className="teacher-daily-analytics" dir="rtl">
  <header className="da-title">
   <div className="da-title-main"><span className="da-title-icon"><DailyIcon kind="chart"/></span><div><h1>لوحة العمل اليومي</h1><p>{session.subject} · {session.activeGradeLabel||"الفصول المسندة"}</p></div></div>
   <div className="da-title-tools"><span className="da-date"><DailyIcon kind="calendar"/>{now?dateLabel(now):""}</span><Link className="da-primary-link" href="/teacher/certificates" prefetch={false}><DailyIcon kind="report"/>تقرير الطلاب<DailyIcon kind="arrow"/></Link></div>
  </header>
  <div className="da-overview">
   <section className="da-panel da-attendance" aria-labelledby="da-att-title">
    <header className="da-panel-head"><div className="da-panel-title"><span className="da-panel-icon"><DailyIcon kind="attendance"/></span><div><h2 id="da-att-title">الحضور والانضباط</h2><p>{attendanceNote}</p></div></div><Link className="da-link" href="/teacher/attendance" prefetch={false}>سجل الحضور<DailyIcon kind="arrow"/></Link></header>
    <div className="da-att-body">
     <div className="da-ring-group">
      <div className="da-ring" role="img" aria-label={todayStats.total?`نسبة الحضور ${todayStats.pct} بالمئة`:"لا توجد بيانات حضور"} style={{background:`conic-gradient(#118578 ${todayStats.total?todayStats.pct:0}%, #dbe9ec 0)`}}>
       <div><strong>{todayStats.total?ar.format(todayStats.pct)+"٪":"—"}</strong><small>الحضور</small></div>
      </div>
     </div>
     <div className="da-breakdown">
      <div className="da-distribution" role="img" aria-label={todayStats.total?"توزيع الحالات المرصودة":"لا توجد حالات مرصودة"}>
       {todayStats.total?attendanceItems.filter(item=>item.value>0).map(item=><span key={item.key} style={{width:`${item.value/todayStats.total*100}%`,background:item.color}} title={`${item.label}: ${ar.format(item.value)}`}/>):<span className="da-distribution-empty"/>}
      </div>
      <div className="da-stat-grid">{attendanceItems.map(item=><div key={item.key} className="da-stat" data-tone={item.key}><div><span className="da-stat-symbol" aria-hidden="true">{item.icon}</span><span>{item.label}</span></div><strong>{todayStats.total?ar.format(item.value):"—"}</strong></div>)}</div>
     </div>
    </div>
   </section>
   <section className="da-panel da-work" aria-labelledby="da-work-title">
    <header className="da-panel-head"><div className="da-panel-title"><span className="da-panel-icon"><DailyIcon kind="chart"/></span><div><h2 id="da-work-title">إنجاز الرصد اليوم</h2><p>{!hasAttendanceData?attendanceNote:todayClassNames.length?`${ar.format(recordedClassCount)} من ${ar.format(todayClassNames.length)} فصول رُصد حضورها`:closure||"لا توجد فصول مجدولة"}</p></div></div><span className="da-work-percent">{hasAttendanceData&&todayClassNames.length?ar.format(workPct)+"٪":"—"}</span></header>
    <div className="da-progress" role="progressbar" aria-label="نسبة الفصول المرصودة" aria-valuenow={hasAttendanceData?workPct:undefined} aria-valuemin={0} aria-valuemax={100}><i style={{width:workPct+"%"}}/></div>
    <div className="da-work-stats">
     <div data-tone="blue"><span><DailyIcon kind="calendar"/>حصص اليوم</span><strong>{ar.format(activeLessons.length)}</strong></div>
     <div data-tone="green"><span><DailyIcon kind="check"/>فصول مرصودة</span><strong>{hasAttendanceData?ar.format(recordedClassCount):"—"}</strong></div>
     <div data-tone="gold"><span><DailyIcon kind="clock"/>بانتظار الرصد</span><strong>{hasAttendanceData?ar.format(remainingClasses):"—"}</strong></div>
    </div>
   </section>
  </div>
  <div className="da-main-grid">
   <section className="da-panel da-schedule" aria-labelledby="da-schedule-title">
    <header className="da-panel-head"><div className="da-panel-title"><span className="da-panel-icon"><DailyIcon kind="calendar"/></span><div><h2 id="da-schedule-title">جدول حصص اليوم</h2><p>{activeDayLabel} · {ar.format(activeLessons.length)} حصص</p></div></div><Link className="da-link" href="/teacher/timetable" prefetch={false}>الجدول الكامل<DailyIcon kind="arrow"/></Link></header>
    {activeLessons.length?<div className="da-table-scroll"><table className="da-table"><thead><tr><th>الحصة</th><th>المادة</th><th>الفصل</th><th>الرصد</th><th>الإجراء</th></tr></thead><tbody>{activeLessons.map(({period,lesson})=>{const saved=recordedClasses.has(normalizeClass(lesson?.className||""));return <tr key={period}><td><span className="da-period">{ar.format(period)}</span></td><td>{lesson?.subject||session.subject||"المادة"}</td><td><strong>{lesson?.className}</strong></td><td><span className="da-badge" data-saved={saved}><i/>{!hasAttendanceData?"غير متاح":saved?"مرصود":"لم يُرصد"}</span></td><td><Link className="da-table-link" data-pending={hasAttendanceData&&!saved} href={`/teacher/attendance?class=${encodeURIComponent(lesson?.className||"")}`} prefetch={false}>{!hasAttendanceData?"فتح السجل":saved?"عرض الرصد":"رصد الحصة"}<DailyIcon kind="arrow"/></Link></td></tr>})}</tbody></table></div>:<div className="da-empty"><DailyIcon kind="calendar"/><span>{closure||"لا توجد حصص مسجلة اليوم"}</span><Link href="/teacher/timetable" prefetch={false}>عرض الجدول</Link></div>}
   </section>
   <section className="da-panel da-actions" aria-labelledby="da-actions-title">
    <header className="da-panel-head"><div className="da-panel-title"><span className="da-panel-icon"><DailyIcon kind="arrow"/></span><div><h2 id="da-actions-title">إجراءات سريعة</h2></div></div></header>
    <div className="da-actions-list">{actions.map(action=><Link href={action.href} key={action.href} className="da-action" data-tone={action.tone} prefetch={false}><span className="da-action-icon"><DailyIcon kind={action.icon}/></span><strong>{action.label}</strong><DailyIcon kind="arrow"/></Link>)}</div>
   </section>
  </div>
  {todayClassNames.length>0&&<section className="da-panel da-classes" aria-labelledby="da-class-title">
   <header className="da-panel-head"><div className="da-panel-title"><span className="da-panel-icon"><DailyIcon kind="students"/></span><div><h2 id="da-class-title">مؤشرات فصول اليوم</h2><p>{ar.format(todayClassNames.length)} فصول</p></div></div><Link className="da-link" href="/teacher/students" prefetch={false}>جميع الفصول<DailyIcon kind="arrow"/></Link></header>
   <div className="da-table-scroll"><table className="da-table da-class-table"><thead><tr><th>الفصل</th><th>الحصة</th><th>الحضور</th><th>الغياب</th><th>التأخر</th><th>الحالة</th><th>الوصول السريع</th></tr></thead><tbody>{todayClassNames.map(name=>{const stats=statsForClass(name),saved=recordedClasses.has(normalizeClass(name));return <tr key={name}><td><strong>{name}</strong></td><td>{activeLessons.filter(x=>clean(x.lesson?.className)===name).map(x=>ar.format(x.period)).join(" · ")}</td><td><div className="da-class-rate"><strong>{stats.total?ar.format(stats.pct)+"٪":"—"}</strong><span><i style={{width:(stats.total?stats.pct:0)+"%"}}/></span></div></td><td><b className="da-absent">{stats.total?ar.format(stats.absent):"—"}</b></td><td><b className="da-late">{stats.total?ar.format(stats.late):"—"}</b></td><td><span className="da-badge" data-saved={saved}><i/>{!hasAttendanceData?"غير متاح":saved?"مرصود":"بانتظار"}</span></td><td><div className="da-class-actions"><Link data-tone="green" href={`/teacher/attendance?class=${encodeURIComponent(name)}`} prefetch={false}>الحضور</Link><Link data-tone="purple" href="/teacher/grades" prefetch={false}>التحصيل</Link><Link data-tone="gold" href={`/teacher/certificates?class=${encodeURIComponent(name)}`} prefetch={false}>التقرير</Link></div></td></tr>})}</tbody></table></div>
  </section>}
 </main>
 );
}
