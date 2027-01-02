"use client";
import TeacherUtilityIcon from "../TeacherUtilityIcon";
import Link from "next/link";
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import "./certificates.css";
import "./report-workspace.css";
import "./student-report-unified.css";
import "./report-command-center.css";
import "./report-operations-views.css";
import {monitorSummary,monitorReasons,matchesMonitorFocus,REPEATED_ABSENCE,type MonitorFocus,type MasteryState,type MonitorAttendance} from "../../../lib/student-report-command";
import {createPortal,flushSync} from "react-dom";
import {useTeacherClient} from "../../../lib/teacher-client";
import type {GradePlanMode} from "../../../lib/grade-plan";
type ReportNote={id?:string;type?:string;label:string;message:string;createdAt?:string;updatedAt?:string};
type Item={label:string;earned:number;maximum:number;recorded:boolean};
type Section={label:string;earned:number;maximum:number;items:Item[]};
type Row={code:string;name:string;className:string;grade:{earned:number;maximum:number;percentage:number;completion?:number;sections:Section[]};attendance:{present:number;absent:number;late:number;excused:number;escaped:number;percentage:number;events:Array<{date:string;period:number|null;status:string}>};notes:ReportNote[];referrals:Array<{id?:string;label:string;message:string;status:string;createdAt?:string}>;alerts:Array<{label:string;message:string}>};
type ClassStats={percent:number|null;earned:number|null;maximum:number|null;count:number};
type ReportView="all"|"attendance"|"mastery"|"notes"|"discipline";
type ReportData={rows?:Row[];selectedClassNames?:string[];needsClassSelection?:boolean;plan?:{mode?:GradePlanMode};message?:string};
const scoreOf=(r:Row,indices:number[])=>{
 const ss=indices.length?r.grade.sections.filter((_,i)=>indices.includes(i)):r.grade.sections;
 const recorded=ss.flatMap(g=>g.items).filter(x=>x.recorded&&x.maximum>0);
 if(!recorded.length)return null;
 if(!indices.length&&r.grade.maximum>0)return{percent:r.grade.percentage,earned:r.grade.earned,maximum:r.grade.maximum};
 const earned=recorded.reduce((n,x)=>n+x.earned,0),maximum=recorded.reduce((n,x)=>n+x.maximum,0);
 return maximum>0?{percent:Math.round(earned/maximum*10000)/100,earned,maximum}:null;
};
const averageOf=(rows:Row[],indices:number[]):ClassStats=>{const scores=rows.map(r=>scoreOf(r,indices)).filter((x):x is NonNullable<typeof x>=>!!x);return{percent:scores.length?Math.round(scores.reduce((n,x)=>n+x.percent,0)/scores.length*100)/100:null,earned:null,maximum:null,count:scores.length}};
const pct=(g?:Section)=>g&&g.maximum?Math.round(g.earned/g.maximum*10000)/100:0;
const status=(s:string)=>({absent:"غياب",late:"تأخير",excused:"استئذان",escaped:"هروب",present:"حضور"}[s]||s);
const attendanceTotal=(r:Row)=>r.attendance.present+r.attendance.absent+r.attendance.late+r.attendance.excused+r.attendance.escaped;
const caseTotal=(r:Row)=>r.attendance.absent+r.attendance.late+r.attendance.excused+r.attendance.escaped;
function masteryOf(row:Row,indices:number[]){
 const sections=indices.length?row.grade.sections.filter((_,i)=>indices.includes(i)):row.grade.sections;
 const expected=sections.reduce((n,s)=>n+s.maximum,0);
 const complete=sections.length>0&&sections.every(s=>s.items.some(i=>i.recorded&&i.maximum>0));
 const percent=complete&&expected>0?Math.max(0,Math.min(100,Math.round(sections.reduce((n,s)=>n+s.earned,0)/expected*1000)/10)):null;
 return{percent,state:percent===null?"incomplete":percent>75?"mastered":"support"};
}
const normalizeReportSearch=(value:string)=>value.toLowerCase().normalize("NFKC").replace(/[\u064B-\u065F\u0670\u0640]/g,"").replace(/[أإآٱ]/g,"ا").replace(/[ى]/g,"ي").replace(/ة/g,"ه").replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-0x660)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-0x6f0)).replace(/\s+/g," ").trim();
const viewLabels:Record<ReportView,string>={all:"التقرير الشامل",attendance:"سجل المتابعة",mastery:"الإتقان والمتابعة",notes:"الملاحظات والإحالات",discipline:"الانضباط"};
type ReportColumn="student"|"academic"|"attendance"|"notes"|"events"|"sections"|"discipline"|"noteSummary"|"actions";
const columnLabels:Record<ReportColumn,string>={student:"الطالب",academic:"التحصيل والإتقان",attendance:"الحضور والغياب",notes:"الملاحظات والإحالات",events:"آخر الحالات المسجلة",sections:"تفاصيل مستويات الإتقان",discipline:"حالات الانضباط",noteSummary:"ملخص السجل",actions:"الإجراءات"};
const reportColumns:Record<ReportView,ReportColumn[]>={all:["student","academic","attendance","notes","actions"],attendance:["student","attendance","events","actions"],mastery:["student","academic","sections","actions"],notes:["student","noteSummary","notes","actions"],discipline:["student","discipline","events","actions"]};
const focusViews:Record<MonitorFocus,ReportView>={all:"all",attention:"all",absence:"discipline",support:"mastery",referrals:"notes",incomplete:"mastery"};
const commandTiles:Array<{key:MonitorFocus;title:string;detail:string;tone:string;symbol:string}>=[
 {key:"all",title:"الطلاب في النطاق",detail:"جميع السجلات",tone:"cyan",symbol:"users"},
 {key:"attention",title:"أولوية المتابعة",detail:"طلاب بحاجة لمراجعة",tone:"rose",symbol:"signal"},
 {key:"absence",title:"غياب متكرر",detail:"3 حالات فأكثر",tone:"amber",symbol:"calendar"},
 {key:"support",title:"دعم التحصيل",detail:"بحسب معيار الإتقان",tone:"violet",symbol:"chart"},
 {key:"referrals",title:"الإحالات",detail:"طلاب لديهم إحالة",tone:"blue",symbol:"link"},
 {key:"incomplete",title:"بانتظار الرصد",detail:"إتقان غير مكتمل",tone:"slate",symbol:"clock"}
];
const attendanceSignals:Array<{key:keyof MonitorAttendance;label:string}>= [{key:"present",label:"حضور"},{key:"absent",label:"غياب"},{key:"late",label:"تأخر"},{key:"escaped",label:"هروب"},{key:"excused",label:"استئذان"}];
function CommandIcon({name}:{name:string}){
 const paths:Record<string,string>={search:"m21 21-5.2-5.2M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",check:"m4 12 5 5L20 6",printer:"M6 8V3h12v5M6 18H4a2 2 0 0 1-2-2v-5a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v5a2 2 0 0 1-2 2h-2M6 14h12v7H6zM18 11h1",down:"m6 9 6 6 6-6",prev:"m9 5 7 7-7 7",next:"m15 5-7 7 7 7",sliders:"M4 7h16M4 17h16M8 4v6m8 4v6",users:"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M22 21v-2a4 4 0 0 0-3-3.9M16 3.2a4 4 0 0 1 0 7.6",signal:"M2 12h4l3-8 5 16 3-8h5",calendar:"M3 5h18v16H3zM16 3v4M8 3v4M3 10h18m-12 7 6-4m-6 0 6 4",chart:"M3 3v18h18M8 16v-4m5 4V8m5 8V5",link:"M4 4h7v7H4zM13 13h7v7h-7zM11 7h6v6M7 11v6h6",clock:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2",refresh:"M20 7v5h-5M4 17v-5h5M5 8a8 8 0 0 1 13-3l2 2M19 16a8 8 0 0 1-13 3l-2-2"};
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={paths[name]||paths.signal}/></svg>;
}
const reportInflight=new Map<string,Promise<ReportData>>();
function requestReport(teacher:string,subject:string,grade:number,stage:string){
 const key=[teacher,subject,grade,stage].join(":");const existing=reportInflight.get(key);if(existing)return existing;
 const params=new URLSearchParams({subjectId:subject,grade:String(grade),stage,scope:"communications"});
 const request=fetch("/api/teacher/certificates?"+params.toString(),{cache:"no-store",credentials:"same-origin"}).then(async r=>{const data=await r.json() as ReportData;if(!r.ok)throw new Error(data.message||"تعذر تحميل تقرير الطلاب.");return data;}).finally(()=>reportInflight.delete(key));
 reportInflight.set(key,request);return request;
}
export default function Certificates(){
 const session=useTeacherClient();
 const [rows,setRows]=useState<Row[]>([]),[classes,setClasses]=useState<string[]>([]),[cls,setCls]=useState("__all__"),[student,setStudent]=useState(""),[scope,setScope]=useState<"student"|"class">("class"),[selectedUnits,setSelectedUnits]=useState<number[]>([]);
 const [view,setView]=useState<ReportView>("all"),[q,setQ]=useState(""),[masteryFilter,setMasteryFilter]=useState("all"),[caseFilter,setCaseFilter]=useState("all"),[picked,setPicked]=useState<string[]>([]),[page,setPage]=useState(1),[pageSize,setPageSize]=useState(25),[showIndicators,setShowIndicators]=useState(true);
 const [open,setOpen]=useState(false),[previewSource,setPreviewSource]=useState<"full"|"filtered"|"picked"|"student">("full"),[previewStudentCode,setPreviewStudentCode]=useState(""),[printClass,setPrintClass]=useState(""),[loading,setLoading]=useState(true),[loaded,setLoaded]=useState(false),[planMode,setPlanMode]=useState<GradePlanMode|null>(null),[noteCode,setNoteCode]=useState(""),[referralCodes,setReferralCodes]=useState<string[]>([]),[reload,setReload]=useState(0),[loadError,setLoadError]=useState(""),[needsSelection,setNeedsSelection]=useState(false);
 const [deletingReferral,setDeletingReferral]=useState(""),[referralFeedback,setReferralFeedback]=useState<{message:string;ok:boolean}|null>(null);
 const referralDeleteLock=useRef(false);
 const [monitorFocus,setMonitorFocus]=useState<MonitorFocus>("all"),[lastLoaded,setLastLoaded]=useState<number|null>(null);
 const stage=String(session.workspaceKey||"").includes("--middle")||String(session.activeGradeLabel||"").includes("المتوسط")?"middle":"secondary";
 const initialClass=useRef(false);
 useEffect(()=>{
  if(!session.teacherId||!session.subjectKey||!session.activeGrade){setLoading(false);setLoadError("حدد المادة والصف أولًا.");return;}
  let active=true;setLoading(true);setLoadError("");requestReport(session.teacherId,session.subjectKey,Number(session.activeGrade),stage).then(data=>{
   if(!active)return;const allowed=Array.isArray(data.selectedClassNames)?data.selectedClassNames:[];if(!Array.isArray(data.selectedClassNames))throw Error("تعذر التحقق من الفصول المختارة.");
   const allowedSet=new Set(allowed);const scoped=(Array.isArray(data.rows)?data.rows:[]).filter(r=>allowedSet.has(r.className));
   setRows(scoped);setClasses(allowed);setNeedsSelection(data.needsClassSelection===true);
   setPlanMode(data.plan?.mode||null);
   const requested=!initialClass.current?new URLSearchParams(window.location.search).get("class"):null;initialClass.current=true;
   setCls(current=>requested&&allowedSet.has(requested)?requested:allowedSet.has(current)?current:"__all__");
   setStudent(current=>scoped.some(r=>r.code===current)?current:"");setPicked(current=>current.filter(code=>scoped.some(r=>r.code===code)));setLoaded(true);setLastLoaded(Date.now());
  }).catch(error=>{if(active)setLoadError(error instanceof Error?error.message:"تعذر تحميل التقرير.");}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};
 },[session.teacherId,session.subjectKey,session.activeGrade,stage,reload]);
 const classRows=useMemo(()=>cls==="__all__"?rows:rows.filter(r=>r.className===cls),[rows,cls]);
 const selected=rows.find(r=>r.code===student),units=selected?.grade.sections||classRows[0]?.grade.sections||rows[0]?.grade.sections||[];
 const sectionHeading=planMode==="periods"?"الفترة":planMode==="units"?"الوحدة":"قسم الخطة";
 const allHeading=planMode==="periods"?"جميع الفترات":planMode==="units"?"جميع الوحدات":"جميع أقسام الخطة";
 const searchIndex=useMemo(()=>new Map(rows.map(r=>[r.code,normalizeReportSearch([r.name,r.className,r.code].join(" "))] as const)),[rows]);
 const searchTerms=useMemo(()=>normalizeReportSearch(q).split(" ").filter(Boolean),[q]);
 const baseRows=useMemo(()=>classRows.filter(r=>(scope!=="student"||!student||r.code===student)&&searchTerms.every(term=>(searchIndex.get(r.code)||"").includes(term))),[classRows,scope,student,searchTerms,searchIndex]);
 const monitorRecords=useMemo(()=>new Map(baseRows.map(r=>[r.code,{attendance:r.attendance,referralCount:r.referrals.length,mastery:masteryOf(r,selectedUnits).state as MasteryState}] as const)),[baseRows,selectedUnits]);
 const command=useMemo(()=>monitorSummary([...monitorRecords.values()]),[monitorRecords]);
 const tabCounts=useMemo(()=>({notes:baseRows.filter(r=>r.notes.length||r.referrals.length||r.alerts.length).length,discipline:baseRows.filter(r=>caseTotal(r)>0).length}),[baseRows]);
 const focusTitle=commandTiles.find(t=>t.key===monitorFocus)?.title||"جميع الطلاب";
 const lastLoadedLabel=lastLoaded?new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Riyadh",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date(lastLoaded)):"—";
 const activeCommandFocus=(focus:MonitorFocus)=>{setMonitorFocus(focus);setView(focusViews[focus]);setMasteryFilter("all");setCaseFilter("all");};
 const columns=reportColumns[view];
 const viewSummary=useMemo(()=>({notes:baseRows.reduce((n,r)=>n+r.notes.length,0),alerts:baseRows.reduce((n,r)=>n+r.alerts.length,0),cases:baseRows.reduce((n,r)=>n+caseTotal(r),0),recorded:baseRows.filter(r=>attendanceTotal(r)>0).length}),[baseRows]);
 const matches=useMemo(()=>baseRows.filter(r=>{
   const monitor=monitorRecords.get(r.code);
   if(monitor&&!matchesMonitorFocus(monitor,monitorFocus))return false;
  if(view==="notes"&&!r.notes.length&&!r.referrals.length&&!r.alerts.length)return false;
  if(view==="discipline"&&!caseTotal(r))return false;
  if(view==="mastery"&&masteryFilter!=="all"&&masteryOf(r,selectedUnits).state!==masteryFilter)return false;
  if((view==="attendance"||view==="discipline")&&caseFilter!=="all"&&!(Number(r.attendance[caseFilter as keyof Row["attendance"]])>0))return false;
  return true;
 }).sort((a,b)=>((view==="attendance"||view==="discipline")&&caseFilter!=="all")?Number(b.attendance[caseFilter as keyof Row["attendance"]])-Number(a.attendance[caseFilter as keyof Row["attendance"]]):monitorFocus==="absence"?b.attendance.absent-a.attendance.absent:monitorFocus==="attention"?(monitorReasons(monitorRecords.get(b.code)!).length-monitorReasons(monitorRecords.get(a.code)!).length||b.attendance.absent-a.attendance.absent):0),[baseRows,view,masteryFilter,caseFilter,selectedUnits,monitorFocus,monitorRecords]);
 const totalPages=Math.max(1,Math.ceil(matches.length/pageSize)),currentPage=Math.min(page,totalPages),shown=useMemo(()=>matches.slice((currentPage-1)*pageSize,currentPage*pageSize),[matches,currentPage,pageSize]);
 const pickedSet=useMemo(()=>new Set(picked),[picked]);
 const selectedReferralRows=useMemo(()=>matches.filter(r=>pickedSet.has(r.code)),[matches,pickedSet]);
 const allShownPicked=shown.length>0&&shown.every(r=>pickedSet.has(r.code));
 const hasFilters=cls!=="__all__"||!!q.trim()||scope!=="class"||selectedUnits.length>0||monitorFocus!=="all"||masteryFilter!=="all"||caseFilter!=="all";
 useEffect(()=>{setPage(1);setPicked([])},[q,cls,student,scope,view,masteryFilter,caseFilter,selectedUnits,monitorFocus]);
 const reportRows=scope==="class"?classRows:selected?[selected]:[],previewRows=previewSource==="filtered"?matches:previewSource==="picked"?selectedReferralRows:previewSource==="student"?rows.filter(r=>r.code===previewStudentCode):reportRows,printClasses=[...new Set(previewRows.map(r=>r.className))],activePrintClass=printClasses.includes(printClass)?printClass:"__all__",visibleReportRows=activePrintClass==="__all__"?previewRows:previewRows.filter(r=>r.className===activePrintClass);
 const noteTarget=rows.find(r=>r.code===noteCode);
 const onNoteSaved=(code:string,note:ReportNote)=>setRows(prev=>withReportNote(prev,code,note));
 const onNoteRemoved=(code:string,id:string)=>setRows(prev=>prev.map(r=>r.code===code?{...r,notes:r.notes.filter(n=>n.id!==id)}:r));
 async function removeReferral(row:Row,referral:Row["referrals"][number]){
  const id=referral.id,subjectId=String(session.subjectKey||"");
  if(!id||!subjectId||referralDeleteLock.current||loading)return;
  if(!window.confirm("حذف الإحالة الخاصة بالطالب "+row.name+" من سجلات المعلم والطالب والإشعارات المرتبطة؟\nلن تُحذف ملاحظات أو درجات أخرى."))return;
  referralDeleteLock.current=true;setDeletingReferral(id);setReferralFeedback(null);
  try{
   const response=await fetch("/api/teacher/counselor-referrals",{method:"DELETE",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({subjectId,studentCode:row.code,referralId:id})});
   const result=await response.json().catch(()=>({}));
   if(!response.ok||!result.ok)throw Error(result.message||"تعذر حذف الإحالة.");
   setRows(current=>current.map(r=>({...r,referrals:r.referrals.filter(item=>item.id!==id)})));
   setReferralFeedback({ok:true,message:result.message||"تم حذف الإحالة من السجلات المرتبطة."});setReload(v=>v+1);
  }catch(error){setReferralFeedback({ok:false,message:error instanceof Error?error.message:"تعذر حذف الإحالة."});}
  finally{referralDeleteLock.current=false;setDeletingReferral("");}
 }
 const selectClass=(value:string)=>{setCls(value);setStudent("");setScope("class");setSelectedUnits([]);};
 const openStudent=(r:Row)=>{setPreviewStudentCode(r.code);setPreviewSource("student");setPrintClass("");setOpen(true)};
 function openPrintList(){if(!matches.length||(scope==="student"&&!student))return;setPreviewSource("filtered");setPrintClass("");setOpen(true)}
 function resetFilters(){setCls("__all__");setQ("");setStudent("");setScope("class");setSelectedUnits([]);setMonitorFocus("all");setMasteryFilter("all");setCaseFilter("all");setPage(1);setPicked([])}
 function togglePageSelection(){setPicked(current=>{const pageCodes=new Set(shown.map(r=>r.code));return allShownPicked?current.filter(code=>!pageCodes.has(code)):[...new Set([...current,...pageCodes])];})}
 const paginationControls=(compact=false)=><div className={"sr-page-controls"+(compact?" compact":"")}><button type="button" title="الصفحة السابقة" aria-label="الصفحة السابقة" disabled={currentPage<=1} onClick={()=>setPage(currentPage-1)}><CommandIcon name="prev"/></button><bdi dir="ltr">{currentPage} / {totalPages}</bdi><button type="button" title="الصفحة التالية" aria-label="الصفحة التالية" disabled={currentPage>=totalPages} onClick={()=>setPage(currentPage+1)}><CommandIcon name="next"/></button></div>;
 if(!loaded&&loading)return <main className="cert-page" dir="rtl"><section className="sr-load-state" role="status"><CommandIcon name="chart"/><b>جارٍ تجهيز التقارير الأكاديمية</b></section></main>;
 if(!loaded&&loadError)return <main className="cert-page" dir="rtl"><section className="sr-load-state"><CommandIcon name="signal"/><b role="alert">{loadError}</b><button type="button" onClick={()=>setReload(v=>v+1)}><CommandIcon name="refresh"/>إعادة المحاولة</button></section></main>;
 return <main className={"cert-page "+(open?"paper-mode":"")} dir="rtl">{!open?<div className="student-report-unified">
  <section className="sr-command" aria-label="مركز متابعة الطلاب">
    <header className="sr-command-head">
     <div className="sr-command-identity"><div className="sr-command-emblem"><CommandIcon name="signal"/></div><div><h1>مركز التقارير الأكاديمية</h1><p>{session.subject} <span>·</span> {session.activeGradeLabel} <span>·</span> {cls==="__all__"?"جميع الفصول المختارة":cls}</p></div></div>
     <div className="sr-command-status">{!needsSelection&&<button type="button" className="sr-toggle-indicators" aria-expanded={showIndicators} aria-controls="sr-indicators" onClick={()=>setShowIndicators(v=>!v)}><CommandIcon name="chart"/><span>{showIndicators?"طيّ المؤشرات":"إظهار المؤشرات"}</span><CommandIcon name="down"/></button>}<span className={"sr-connection "+(loadError?"warning":loading?"loading":"ready")}><i/>{loadError?"تعذر التحديث":loading?"جارٍ التحديث":"آخر تحديث"}<time>{lastLoadedLabel}</time></span><button className="sr-refresh" type="button" onClick={()=>setReload(v=>v+1)} disabled={loading}><CommandIcon name="refresh"/>{loading?"جارٍ التحديث…":"تحديث البيانات"}</button></div>
    </header>
    {!needsSelection&&<>
  <section className="sr-controls sr-workspace-controls" aria-label="تصفية التقارير">
   <label>الفصل<select value={cls} onChange={e=>selectClass(e.target.value)}><option value="__all__">جميع فصولك المختارة</option>{classes.map(c=><option key={c}>{c}</option>)}</select></label>
   <label className="sr-search-field"><span>البحث عن طالب</span><span className="sr-search-box"><CommandIcon name="search"/><input type="search" value={q} onChange={e=>setQ(e.target.value)} placeholder="اسم الطالب أو الكود…" /></span></label>
   <label className="sr-scope-field">نطاق التقرير<select value={scope} onChange={e=>{setScope(e.target.value as "student"|"class");setStudent("")}}><option value="class">الفصل أو جميع الفصول</option><option value="student">طالب واحد</option></select></label>
   {scope==="student"&&<label>الطالب<select value={student} onChange={e=>setStudent(e.target.value)}><option value="">اختر الطالب</option>{classRows.map(r=><option value={r.code} key={r.code}>{r.name} — {r.className}</option>)}</select></label>}
   <div className="sr-units-field"><span className="sr-filter-label">{sectionHeading}</span><details className="sr-unit-picker"><summary title={selectedUnits.length===1?units[selectedUnits[0]]?.label:undefined}>{selectedUnits.length===1?(units[selectedUnits[0]]?.label||"قسم مختار"):selectedUnits.length?selectedUnits.length+" أقسام مختارة":allHeading}</summary><fieldset disabled={!planMode}><legend>اختر {sectionHeading}</legend><label><input type="checkbox" checked={!selectedUnits.length} onChange={()=>setSelectedUnits([])}/>{allHeading}</label>{units.map((u,i)=><label key={i}><input type="checkbox" checked={selectedUnits.includes(i)} onChange={e=>setSelectedUnits(prev=>e.target.checked?[...prev,i].sort((a,b)=>a-b):prev.filter(x=>x!==i))}/>{u.label}</label>)}</fieldset></details></div>
  <button type="button" className="sr-reset-filters" onClick={resetFilters} disabled={!hasFilters} title="إعادة ضبط جميع الفلاتر"><CommandIcon name="refresh"/><span>إعادة ضبط</span></button>
  </section>

    <div className="sr-indicators" id="sr-indicators" hidden={!showIndicators}>
     <div className="sr-command-grid">{commandTiles.map(tile=><button key={tile.key} type="button" className={"sr-command-tile tone-"+tile.tone+(monitorFocus===tile.key&&view===focusViews[tile.key]?" selected":"")} aria-pressed={monitorFocus===tile.key&&view===focusViews[tile.key]} onClick={()=>activeCommandFocus(tile.key)} title={tile.key==="attention"?"غياب 3 مرات فأكثر، هروب، حاجة إلى دعم تحصيلي، أو إحالة مسجلة":tile.detail}>
       <span className="sr-tile-icon"><CommandIcon name={tile.symbol}/></span><div className="sr-tile-content"><span className="sr-tile-label">{tile.title}</span><small>{tile.key==="referrals"?command.referralCount+" إحالة مسجلة":tile.key==="all"?command.mastered+" طالب متقن":tile.detail}</small></div><strong>{command.counts[tile.key]}</strong><span className="sr-tile-select" aria-hidden="true">{monitorFocus===tile.key&&view===focusViews[tile.key]?"✓":"←"}</span>
     </button>)}</div>
     <div className="sr-monitor-strip">
      <div className="sr-monitor-rate"><span>نسبة الحضور من السجلات</span><strong dir="ltr">{command.attendanceRate===null?"—":command.attendanceRate+"%"}</strong></div>
      <div className="sr-monitor-distribution"><div className="sr-monitor-bar" role="img" aria-label={attendanceSignals.map(item=>item.label+" "+command.attendance[item.key]).join("، ")}>{command.total>0&&attendanceSignals.map(item=>command.attendance[item.key]>0?<span key={item.key} className={"signal-"+item.key} style={{width:command.attendance[item.key]/command.total*100+"%"}}/>:null)}</div><div className="sr-monitor-legend">{attendanceSignals.map(item=><span key={item.key} className={"sr-monitor-metric metric-"+item.key+(command.attendance[item.key]===0?" is-zero":"")}><span className="sr-monitor-label"><i className={"signal-"+item.key}/>{item.label}</span><b dir="ltr">{command.attendance[item.key].toLocaleString("en-US")}</b></span>)}</div></div>
      <div className="sr-monitor-count"><span>إجمالي سجلات المتابعة</span><b dir="ltr">{command.total.toLocaleString("en-US")}</b></div>
     </div>
    </div>
    </>}
   </section>
  {loadError&&<p className="sr-warning" role="alert">{loadError}</p>}
  {referralFeedback&&<p className={"sr-referral-feedback"+(referralFeedback.ok?" success":"")} role="status">{referralFeedback.message}</p>}
  {needsSelection?<section className="sr-empty"><h2>حدد فصول المادة أولًا</h2><p>يُعرض هنا وفي مركز الاتصالات طلاب الفصول التي اخترتها من إدارة الطلاب فقط.</p><Link href="/teacher/students" prefetch={false}>إدارة الطلاب والفصول</Link></section>:<>
  <section className={"sr-directory sr-view-"+view}><div className="sr-register-heading"><div className="sr-register-title"><span className="sr-register-icon"><CommandIcon name="users"/></span><div><h2>{view==="all"?"سجل الطلاب الشامل":viewLabels[view]}</h2><small>{monitorFocus==="all"?(cls==="__all__"?"جميع الفصول المختارة":cls):focusTitle} · {matches.length} طالب</small></div></div><div className="sr-register-meta">{picked.length>0&&<span>{picked.length} محدد</span>}{monitorFocus!=="all"&&<button type="button" className="sr-clear-focus" onClick={()=>activeCommandFocus("all")}>عرض الكل ×</button>}</div></div><nav className="sr-views" aria-label="أقسام تقرير الطلاب">{(Object.keys(viewLabels) as ReportView[]).map(key=><button key={key} data-view={key} aria-pressed={view===key} className={view===key?"active":""} type="button" onClick={()=>{setView(key);setMonitorFocus("all");setMasteryFilter("all");setCaseFilter("all");}}><span className="sr-view-icon"><CommandIcon name={key==="all"?"users":key==="attendance"?"calendar":key==="mastery"?"chart":key==="notes"?"link":"signal"}/></span><span className="sr-view-label">{viewLabels[key]}</span>{(key==="notes"||key==="discipline")&&<span className="sr-tab-count" dir="ltr">{tabCounts[key]}</span>}</button>)}</nav>
    {view!=="all"&&<div className="sr-context-strip">{(view==="attendance"?[{label:"طلاب لديهم رصد",value:viewSummary.recorded},{label:"حالات حضور",value:command.attendance.present},{label:"حالات غياب",value:command.attendance.absent}]:view==="mastery"?[{label:"متقن",value:command.mastered},{label:"يحتاج دعم",value:command.counts.support},{label:"بانتظار الرصد",value:command.counts.incomplete}]:view==="notes"?[{label:"الملاحظات",value:viewSummary.notes},{label:"الإحالات",value:command.referralCount},{label:"التنبيهات",value:viewSummary.alerts}]:[{label:"طلاب لديهم حالات",value:tabCounts.discipline},{label:"إجمالي حالات الانضباط",value:viewSummary.cases},{label:"طلاب بغياب متكرر",value:command.counts.absence}]).map(item=><div key={item.label}><b>{item.value}</b><span>{item.label}</span></div>)}</div>}
    {monitorFocus==="attention"&&<p className="sr-focus-explanation">الأولوية للمراجعة: {REPEATED_ABSENCE} غيابات فأكثر، هروب، حاجة للدعم التحصيلي، أو إحالة مسجلة. لا تُرسل أي إشعارات تلقائيًا.</p>}
   <div className="sr-actions sr-workbench-toolbar" aria-label="إجراءات سجل الطلاب">
    <div className="sr-list-tools"><span className="sr-results-count" aria-live="polite">{matches.length?<>عرض <bdi dir="ltr">{(currentPage-1)*pageSize+1}–{Math.min(currentPage*pageSize,matches.length)}</bdi> من <bdi dir="ltr">{matches.length}</bdi></>:"0 طالب"}</span>
    {view==="mastery"&&<label>الإتقان<select value={masteryFilter} onChange={e=>setMasteryFilter(e.target.value)}><option value="all">كل الحالات</option><option value="mastered">متقن (أعلى من 75٪)</option><option value="support">يحتاج متابعة</option><option value="incomplete">بانتظار الرصد</option></select></label>}
    {(view==="attendance"||view==="discipline")&&<label>الحالة<select value={caseFilter} onChange={e=>setCaseFilter(e.target.value)}><option value="all">كل الحالات</option><option value="absent">الأكثر غيابًا</option><option value="late">الأكثر تأخرًا</option><option value="escaped">الأكثر هروبًا</option><option value="excused">الأكثر استئذانًا</option>{view==="attendance"&&<option value="present">الأكثر حضورًا</option>}</select></label>}

      <label className="sr-page-size">عرض<select aria-label="عدد الطلاب في الصفحة" value={pageSize} onChange={e=>{setPageSize(Number(e.target.value));setPage(1)}}><option value={25}>25</option><option value={50}>50</option></select></label>
      {paginationControls(true)}
    </div>
    <div className="sr-action-tools">
     <button type="button" className={"sr-select-page"+(allShownPicked?" all-selected":"")} disabled={!shown.length} onClick={togglePageSelection}><CommandIcon name="check"/>{allShownPicked?"إلغاء تحديد الصفحة":"تحديد الصفحة"}</button>
     <button type="button" className="sr-bulk-referral" disabled={!selectedReferralRows.length} onClick={()=>setReferralCodes(selectedReferralRows.map(r=>r.code))}><CommandIcon name="link"/>إحالة ({selectedReferralRows.length})</button>
     <div className="sr-report-split">
      <button type="button" className="sr-primary" title={scope==="student"&&!student?"اختر الطالب أولًا":"معاينة الطلاب المطابقين للتصفية الحالية"} disabled={!matches.length||(scope==="student"&&!student)} onClick={openPrintList}><CommandIcon name="printer"/>معاينة النتائج</button>
      <details className="sr-report-menu"><summary title="خيارات نطاق المعاينة" aria-label="خيارات نطاق المعاينة"><CommandIcon name="down"/></summary><div className="sr-report-options">
       <button type="button" disabled={!reportRows.length} onClick={()=>{setPreviewSource("full");setPrintClass("");setOpen(true)}}><span>معاينة كل طلاب النطاق</span><b dir="ltr">{reportRows.length}</b></button>
       <button type="button" disabled={!selectedReferralRows.length} onClick={()=>{setPreviewSource("picked");setPrintClass("");setOpen(true)}}><span>معاينة الطلاب المحددين</span><b dir="ltr">{selectedReferralRows.length}</b></button>
      </div></details>
     </div>
    </div>
   </div>
   <div className="sr-table-wrap"><table className={"sr-special-table table-"+view}><thead><tr>{columns.map(col=><th key={col} scope="col" className={"sr-col-"+col}><span className="sr-column-title">{col!=="actions"&&<CommandIcon name={col==="student"?"users":col==="academic"||col==="sections"?"chart":col==="attendance"||col==="events"?"calendar":col==="discipline"?"signal":"link"}/>}<span>{columnLabels[col]}</span></span></th>)}</tr></thead><tbody>{shown.map(r=>{const score=scoreOf(r,selectedUnits),mastery=masteryOf(r,selectedUnits),reasons=monitorReasons(monitorRecords.get(r.code)!);return <tr key={r.code} className={reasons.length?"sr-needs-review":""}>{columns.map(col=>{switch(col){
case "student":return <td key={col} className={"sr-col-"+col} data-label={columnLabels[col]}><label className="sr-student"><input type="checkbox" checked={pickedSet.has(r.code)} onChange={e=>setPicked(current=>e.target.checked?[...new Set([...current,r.code])]:current.filter(code=>code!==r.code))}/><span><b>{r.name}</b><small className="sr-student-meta"><span>{r.className}</span><bdi dir="ltr">{r.code}</bdi></small>{reasons.length>0&&<span className="sr-row-status" title={reasons.join("، ")}><i/>{reasons.join(" · ")}</span>}</span></label></td>;
case "academic":return <td key={col} className={"sr-col-"+col} data-label={columnLabels[col]}><div className="sr-academic"><div className="sr-academic-top"><b dir="ltr" className={"sr-score"+(score&&score.percent<=75?" score-support":"")}>{score?score.percent+"%":"—"}</b><small>{score?<bdi dir="ltr">{score.earned} / {score.maximum}</bdi>:"بانتظار الرصد"}</small></div>{score&&<div className="sr-score-track" role="presentation"><span style={{width:Math.max(0,Math.min(100,score.percent))+"%"}}/></div>}<div className={"sr-mastery-line "+mastery.state}><i/><span>{mastery.state==="mastered"?"متقن":mastery.state==="support"?"يحتاج متابعة":"غير مرصود"}</span>{mastery.percent!==null&&mastery.percent!==score?.percent&&<b dir="ltr">{mastery.percent}%</b>}</div></div></td>;
case "attendance":return <td key={col} className={"sr-col-"+col} data-label={columnLabels[col]}><div className="sr-attendance-console"><div className="sr-attendance-metrics">{attendanceSignals.map(item=><span key={item.key} className={"sr-attendance-metric metric-"+item.key+(r.attendance[item.key]===0?" is-zero":"")}><small>{item.label}</small><b>{r.attendance[item.key]}</b></span>)}</div><div className="sr-attendance-footer">{attendanceTotal(r)>0?<><div className="sr-row-attendance-bar" role="presentation">{attendanceSignals.map(item=>r.attendance[item.key]>0?<span key={item.key} className={"signal-"+item.key} style={{width:r.attendance[item.key]/attendanceTotal(r)*100+"%"}}/>:null)}</div><span className="sr-attendance-rate"><span>حضور</span><bdi dir="ltr">{r.attendance.percentage}%</bdi></span></>:<span>لا يوجد حضور مرصود</span>}</div></div></td>;
case "notes":return <td key={col} className={"sr-col-"+col} data-label={columnLabels[col]}><div className="sr-note-list">{r.notes.map((n,i)=><div key={n.id||i}><b>{n.label}</b><span>{n.message}</span></div>)}{r.referrals.map((n,i)=><div className="sr-referral" key={n.id||"r"+i}><b>{n.label}</b><span>{n.message}</span>{n.id&&<div className="sr-referral-tools">{n.createdAt&&<time>{formatNoteDate(n.createdAt)}</time>}<button type="button" className="sr-referral-remove" disabled={!!deletingReferral||loading} onClick={()=>void removeReferral(r,n)} aria-label={"حذف إحالة "+r.name}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7"/></svg>{deletingReferral===n.id?"جارٍ الحذف…":"حذف الإحالة"}</button></div>}</div>)}{r.alerts.map((n,i)=><div className="sr-referral" key={"a"+i}><b>{n.label}</b><span>{n.message}</span></div>)}{!r.notes.length&&!r.referrals.length&&!r.alerts.length&&<small>لا توجد ملاحظات</small>}</div><button type="button" className="cert-note-add" onClick={()=>setNoteCode(r.code)}><span aria-hidden="true">＋</span> إضافة ملاحظة {r.notes.length>0&&<span className="sr-note-mini-count">{r.notes.length}</span>}</button></td>;
case "sections":return <td key={col} className="sr-col-sections" data-label={columnLabels[col]}><div className="sr-section-progress">{r.grade.sections.map((section,i)=>{if(selectedUnits.length&&!selectedUnits.includes(i))return null;const sectionScore=scoreOf(r,[i]);return <div key={i} className={"sr-section-item "+(sectionScore===null?"unrecorded":sectionScore.percent>75?"good":"support")}><span title={section.label}>{section.label}</span><b>{sectionScore?sectionScore.percent+"%":"غير مرصود"}</b><div className="sr-section-bar" role="presentation"><i style={{width:sectionScore?Math.max(0,Math.min(100,sectionScore.percent))+"%":"0%"}}/></div></div>})}{!r.grade.sections.length&&<small>لا توجد أقسام مرصودة</small>}</div></td>;
case "events":return <td key={col} className="sr-col-events" data-label={columnLabels[col]}><AttendanceEventList events={r.attendance.events}/></td>;
case "discipline":return <td key={col} className="sr-col-discipline" data-label={columnLabels[col]}><div className="sr-discipline-record"><strong>{caseTotal(r)} <small>حالة مسجلة</small></strong><div className="sr-attendance-metrics discipline-only">{attendanceSignals.filter(item=>item.key!=="present").map(item=><span key={item.key} className={"sr-attendance-metric metric-"+item.key+(r.attendance[item.key]===0?" is-zero":"")}><small>{item.label}</small><b>{r.attendance[item.key]}</b></span>)}</div></div></td>;
case "noteSummary":return <td key={col} className="sr-col-noteSummary" data-label={columnLabels[col]}><div className="sr-note-summary"><span><b>{r.notes.length}</b> ملاحظة</span><span><b>{r.referrals.length}</b> إحالة</span><span><b>{r.alerts.length}</b> تنبيه</span></div></td>;
case "actions":return <td key={col} className={"sr-col-"+col} data-label={columnLabels[col]}><div className="sr-row-actions"><button type="button" className="sr-action-report" onClick={()=>openStudent(r)}><CommandIcon name="chart"/> تقرير</button><button type="button" className="sr-action-refer" onClick={()=>setReferralCodes([r.code])}><CommandIcon name="link"/> إحالة</button>{view!=="all"&&view!=="notes"&&<button type="button" className="sr-action-note" onClick={()=>setNoteCode(r.code)}><CommandIcon name="link"/> ملاحظة</button>}</div></td>;
}})}</tr>})}</tbody></table>{!shown.length&&<div className="sr-empty sr-no-results"><CommandIcon name="search"/><b>لا توجد نتائج مطابقة</b>{hasFilters&&<button type="button" onClick={resetFilters}>إعادة ضبط الفلاتر</button>}</div>}</div>
   <footer className="sr-pagination"><span>{matches.length} طالب · {totalPages} صفحة</span>{paginationControls()}</footer>
  </section></>}
 </div>:createPortal(<StudentReportPreview rows={visibleReportRows} allRows={rows} selectedUnits={selectedUnits} subject={String(session.subject??"")} teacher={String(session.teacherName??"")} classes={printClasses} activeClass={activePrintClass} onClass={setPrintClass} onClose={()=>setOpen(false)} onAddNote={setNoteCode}/>,document.body)}
 {noteTarget&&createPortal(<ReportNoteEditor key={noteTarget.code} row={noteTarget} subjectId={String(session.subjectKey||"")} subject={String(session.subject||"")} teacher={String(session.teacherName||"")} onSaved={note=>onNoteSaved(noteTarget.code,note)} onRemoved={id=>onNoteRemoved(noteTarget.code,id)} onClose={()=>setNoteCode("")}/>,document.body)}
 {referralCodes.length>0&&createPortal(<ReferralEditor rows={rows.filter(r=>referralCodes.includes(r.code))} subjectId={String(session.subjectKey||"")} subject={String(session.subject||"")} onClose={saved=>{setReferralCodes([]);if(saved){setPicked([]);setReload(v=>v+1)}}}/>,document.body)}
 </main>;
}
function AttendanceEventList({events}:{events:Row["attendance"]["events"]}){
 const hidden=useMemo(()=>(Array.isArray(events)?[...events]:[]).filter(e=>e.status!=="present").sort((a,b)=>String(b.date).localeCompare(String(a.date))||Number(b.period||0)-Number(a.period||0)),[events]);
 const render=(e:Row["attendance"]["events"][number],i:number)=><div key={i} className={"sr-event-item event-"+e.status}><i/><b>{status(e.status)}</b><time>{e.date}</time>{e.period!==null&&<small>حصة {e.period}</small>}</div>;
 return hidden.length?<div className="sr-event-list">{hidden.slice(0,3).map(render)}{hidden.length>3&&<details><summary>عرض بقية الحالات ({hidden.length-3})</summary>{hidden.slice(3).map(render)}</details>}</div>:<small className="sr-empty-event">لا توجد حالات مسجلة</small>;
}
function ReferralEditor({rows,subjectId,subject,onClose}:{rows:Row[];subjectId:string;subject:string;onClose:(saved:boolean)=>void}){
 const ref=useRef<HTMLDialogElement>(null),lock=useRef(false);
 const [reason,setReason]=useState("إحالة أكاديمية من المعلم لمتابعة مستوى الطالب"),[kind,setKind]=useState("mastery"),[notifyParent,setNotifyParent]=useState(true),[visibleToStudent,setVisibleToStudent]=useState(true),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false),[message,setMessage]=useState(""),[wa,setWa]=useState("");
 useEffect(()=>{const el=ref.current;el?.showModal();return()=>{if(el?.open)el.close()}},[]);
 async function submit(){if(lock.current||saved||reason.trim().length<3||!rows.length)return;if(rows.length>80){setMessage("حدد 80 طالبًا أو أقل في كل إحالة.");return;}lock.current=true;setBusy(true);setMessage("");try{
 const response=await fetch("/api/teacher/counselor-referrals",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({subjectId,subjectLabel:subject,referralType:kind,reason:reason.trim(),studentCodes:rows.map(r=>r.code),notifyParent,visibleToStudent})});
 const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.message||"تعذر تسجيل الإحالة.");setSaved(true);setMessage(data.message||"تم تسجيل الإحالة.");if(data.counselorPhone&&data.whatsappText)setWa("https://wa.me/"+String(data.counselorPhone).replace(/[^0-9]/g,"")+"?text="+encodeURIComponent(data.whatsappText));
 }catch(error){setMessage(error instanceof Error?error.message:"تعذر تسجيل الإحالة.")}finally{lock.current=false;setBusy(false)}}
 return <dialog className="cert-note-dialog tm-referral-dialog no-print" aria-labelledby="tm-referral-heading" ref={ref} dir="rtl" onCancel={e=>{e.preventDefault();if(!busy)onClose(saved)}}>
  <div className="cert-note-dialog-inner">
   <header><div className="tm-note-title"><span className="tm-header-symbol" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2"/><circle cx="10" cy="7" r="3"/><path d="M16 5h4v7h-2l-2 2v-2h-1"/></svg></span><div><h2 id="tm-referral-heading">إحالة للمرشد الطلابي</h2><p>{rows.length===1?rows[0].name+" · "+rows[0].className:rows.length+" طالب"} · {subject}</p></div></div><button type="button" disabled={busy} onClick={()=>onClose(saved)} aria-label="إغلاق">×</button></header>
   <form className="tm-referral-form" onSubmit={e=>{e.preventDefault();void submit()}}>
    <div className="tm-referral-body">
     <label className="tm-referral-field"><span>نوع الإحالة</span><select value={kind} onChange={e=>setKind(e.target.value)} disabled={busy||saved}><option value="mastery">الإتقان والتحصيل</option><option value="other">إحالة أخرى</option></select></label>
     <label className="tm-referral-field"><span>سبب الإحالة</span><textarea value={reason} onChange={e=>setReason(e.target.value)} disabled={busy||saved} required rows={3}/></label>
     <fieldset className="tm-referral-options"><legend>خيارات الإشعار والعرض</legend><div className="tm-referral-choice-grid">
      <label className={"tm-referral-choice parent"+(notifyParent?" selected":"")}><span className="tm-referral-choice-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 6-2 7-2 9h16c0-2-2-3-2-9M10 21h4"/></svg></span><span>إشعار ولي الأمر</span><input type="checkbox" checked={notifyParent} onChange={e=>setNotifyParent(e.target.checked)} disabled={busy||saved}/></label>
      <label className={"tm-referral-choice student"+(visibleToStudent?" selected":"")}><span className="tm-referral-choice-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.5"/></svg></span><span>إظهار الإحالة للطالب</span><input type="checkbox" checked={visibleToStudent} onChange={e=>setVisibleToStudent(e.target.checked)} disabled={busy||saved}/></label>
     </div></fieldset>
     {message&&<p className={"tm-referral-status"+(saved?" success":"")} role="status">{message}</p>}
     {wa&&<a className="tm-referral-whatsapp" href={wa} target="_blank" rel="noreferrer">فتح واتساب المرشد <span aria-hidden="true">↗</span></a>}
    </div>
    <footer className="tm-referral-footer"><button type="button" className="tm-referral-cancel" disabled={busy} onClick={()=>onClose(saved)}>{saved?"إغلاق":"إلغاء"}</button><button type="submit" className="tm-referral-submit" disabled={busy||saved||reason.trim().length<3}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6"/></svg>{busy?"جارٍ الحفظ…":saved?"تم تسجيل الإحالة":"تسجيل الإحالة"}</button></footer>
   </form>
  </div>
 </dialog>
}

type PreviewProps={rows:Row[];allRows:Row[];selectedUnits:number[];subject:string;teacher:string;classes:string[];activeClass:string;onClass:(value:string)=>void;onClose:()=>void;onAddNote:(code:string)=>void};
function fitStudentReports(root:HTMLElement){
 const sheets=Array.from(root.querySelectorAll<HTMLElement>(".spr-sheet"));
 for(const sheet of sheets){
  const content=sheet.querySelector<HTMLElement>(".spr-content");if(!content)continue;
  content.style.zoom="1";const style=getComputedStyle(sheet);
  const rect=sheet.getBoundingClientRect();if(rect.height<=0)continue;const factor=rect.height/Math.max(1,sheet.offsetHeight);
  const available=(sheet.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom)-5)*factor;
  let zoom=Math.min(1,available/Math.max(1,content.getBoundingClientRect().height));
  content.style.zoom=String(Math.max(.01,zoom));
  for(let i=0;i<8;i++){
   const height=content.getBoundingClientRect().height;if(height<=available+0.5)break;
   zoom=Math.max(.01,zoom*Math.max(.25,(available-2)/height));content.style.zoom=String(zoom);
  }
  sheet.dataset.fit=String(zoom);
 }
 return sheets.some(sheet=>Number(sheet.dataset.fit)<.68);
}
function StudentReportPreview({rows,allRows,selectedUnits,subject,teacher,classes,activeClass,onClass,onClose,onAddNote}:PreviewProps){
 const root=useRef<HTMLDivElement>(null),lock=useRef(false),[index,setIndex]=useState(0),[batch,setBatch]=useState(false),[busy,setBusy]=useState(false),[dense,setDense]=useState(false),[actualSize,setActualSize]=useState(false),[printError,setPrintError]=useState("");
 const activeIndex=Math.min(index,Math.max(0,rows.length-1)),row=rows[activeIndex];
 const peers=useMemo(()=>{const byClass=new Map<string,Row[]>();for(const r of allRows){const group=byClass.get(r.className);if(group)group.push(r);else byClass.set(r.className,[r]);}return byClass},[allRows]);
 const date=useMemo(()=>new Intl.DateTimeFormat("ar-SA",{calendar:"gregory",dateStyle:"medium",timeZone:"Asia/Riyadh"}).format(new Date()),[]);
 useEffect(()=>{setIndex(0)},[activeClass]);
 useLayoutEffect(()=>{if(root.current)setDense(fitStudentReports(root.current))},[row,selectedUnits,actualSize,batch]);
 useEffect(()=>{let mounted=true;void document.fonts.ready.then(()=>{if(mounted&&root.current)setDense(fitStudentReports(root.current))});return()=>{mounted=false}},[]);
 useEffect(()=>{
  const reset=()=>{lock.current=false;setBatch(false);setBusy(false)};
  const before=()=>{if(root.current)fitStudentReports(root.current)};
  window.addEventListener("beforeprint",before);window.addEventListener("afterprint",reset);
  const media=window.matchMedia("print");
  const change=(event:MediaQueryListEvent)=>{if(event.matches)before();else reset()};
  media.addEventListener("change",change);
  return()=>{window.removeEventListener("beforeprint",before);window.removeEventListener("afterprint",reset);media.removeEventListener("change",change)};
 },[]);
 async function printReports(all:boolean){
  if(lock.current||!row)return;lock.current=true;setBusy(true);setPrintError("");
  try{
   flushSync(()=>setBatch(all));
   await document.fonts.ready;
   const logos=Array.from(root.current?.querySelectorAll<HTMLImageElement>(".spr-screen-sheet .spr-logo")||[]);
   await Promise.allSettled(logos.map(logo=>logo.decode()));
   if(!root.current)throw Error("تعذر تجهيز التقرير.");
   fitStudentReports(root.current);
   window.focus();window.print();
  }catch(error){lock.current=false;setBatch(false);setBusy(false);setPrintError(error instanceof Error?error.message:"تعذر فتح الطباعة. حاول مجددًا.");}
 }
 const renderPaper=(r:Row,i:number,total:number,editable:boolean)=> <StudentReportPaper key={r.code} r={r} peers={peers.get(r.className)||[]} selectedUnits={selectedUnits} subject={subject} teacher={teacher} page={i+1} total={total} date={date} onAddNote={editable?()=>onAddNote(r.code):undefined}/>;
 return <div ref={root} className={"spr-workspace"+(batch?" spr-batch-active":"")} dir="rtl" role="region" aria-label="معاينة تقرير الطلاب"><style>{STUDENT_REPORT_STYLES}</style>
  <div className="spr-toolbar no-print">
   <div className="spr-toolbar-brand"><img src="/icons/bait-almawhiba-192.png" alt="شعار المنصة" width="40" height="40"/><div><strong>معاينة تقرير الطلاب</strong><small>{subject} · ورقة A4 لكل طالب</small></div></div>
   <div className="spr-toolbar-controls">{classes.length>1&&<label>الفصل<select value={activeClass} disabled={busy} onChange={e=>{setIndex(0);onClass(e.target.value)}}><option value="__all__">جميع الفصول المختارة</option>{classes.map(c=><option key={c} value={c}>{c}</option>)}</select></label>}
    <label>الطالب<select value={row?.code||""} disabled={busy||!rows.length} onChange={e=>setIndex(Math.max(0,rows.findIndex(r=>r.code===e.target.value)))}>{rows.map(r=><option key={r.code} value={r.code}>{r.name} — {r.className}</option>)}</select></label>
    <div className="spr-nav"><button type="button" disabled={busy||activeIndex===0} onClick={()=>setIndex(activeIndex-1)}>السابق</button><span>{rows.length?activeIndex+1:0} / {rows.length}</span><button type="button" disabled={busy||activeIndex>=rows.length-1} onClick={()=>setIndex(activeIndex+1)}>التالي</button></div>
   </div>
   <div className="spr-toolbar-controls spr-actions"><button type="button" onClick={()=>void printReports(false)} disabled={busy||!row} className="spr-primary teacher-utility-action" title="طباعة الطالب / PDF" aria-label="طباعة الطالب / PDF"><TeacherUtilityIcon kind="print"/> الطالب</button>{rows.length>1&&<button type="button" disabled={busy} onClick={()=>void printReports(true)} className="teacher-utility-action" title="طباعة جميع الطلاب" aria-label={`طباعة الكل (${rows.length})`}><TeacherUtilityIcon kind="print"/> الكل ({rows.length})</button>}<button type="button" disabled={busy} onClick={onClose}>العودة للتقارير</button></div>
  </div>
  <div className="spr-preview-caption no-print"><span>{busy?"جارٍ تجهيز الطباعة…":dense?"المحتوى كثيف؛ صُغّر تلقائيًا ليظهر كاملًا في صفحة واحدة.":"معاينة قبل الطباعة · لن يتم تنزيل أي ملف تلقائيًا."}</span><button type="button" onClick={()=>setActualSize(v=>!v)}>{actualSize?"ملاءمة العرض":"الحجم الفعلي"}</button></div>
  {printError&&<div className="spr-print-error no-print" role="alert">{printError}</div>}
  <div className={"spr-screen-sheet"+(actualSize?" spr-actual-size":"")}>{row?renderPaper(row,activeIndex,rows.length,true):<p>لا يوجد طلاب ضمن النطاق المحدد.</p>}</div>
  {batch&&<div className="spr-print-batch" aria-hidden="true">{rows.map((r,i)=>renderPaper(r,i,rows.length,false))}</div>}
 </div>
}
function StudentReportPaper({r,peers,selectedUnits,subject,teacher,page,total,date,onAddNote}:{r:Row;peers:Row[];selectedUnits:number[];subject:string;teacher:string;page:number;total:number;date:string;onAddNote?:()=>void}){
 const sections=r.grade.sections.map((section,index)=>({section,index})).filter(x=>!selectedUnits.length||selectedUnits.includes(x.index));
 const actual=scoreOf(r,selectedUnits),average=averageOf(peers,selectedUnits),mastery=masteryOf(r,selectedUnits),hasAttendance=attendanceTotal(r)>0;
 const recorded=sections.filter(x=>x.section.items.some(i=>i.recorded&&i.maximum>0));
 const weak=recorded.filter(x=>x.section.maximum>0).sort((a,b)=>pct(a.section)-pct(b.section))[0];
 const weakItems=sections.flatMap(x=>x.section.items).filter(x=>x.recorded&&x.maximum>0&&x.earned/x.maximum<.7).sort((a,b)=>a.earned/a.maximum-b.earned/b.maximum).slice(0,2);
 const guidance=[!actual?"متابعة استكمال رصد الدرجات مع المعلم قبل تقييم المستوى.":weak&&pct(weak.section)<80?"مراجعة "+weak.section.label+" والتدرب على مهاراتها.":"المحافظة على مستوى التحصيل وتعزيز المراجعة المنتظمة.",weakItems.length?"تخصيص وقت إضافي لمراجعة "+weakItems.map(x=>x.label).join("، ")+".":"تشجيع الطالب على حل تدريبات قصيرة ومراجعة تقدمه أسبوعيًا.",caseTotal(r)?"متابعة الانتظام في الحضور والالتزام بمواعيد المدرسة.":"تعزيز الالتزام بالحضور والانضباط."];
 const state=actual?actual.percent>=90?"ممتاز":actual.percent>=80?"جيد جدًا":actual.percent>=70?"جيد":"يحتاج متابعة":"بانتظار الرصد";
 const cases=[["حضور",r.attendance.present,"green"],["غياب",r.attendance.absent,"red"],["تأخر",r.attendance.late,"gold"],["هروب",r.attendance.escaped,"red"],["استئذان",r.attendance.excused,"blue"]] as const;
 return <div className="spr-sheet" dir="rtl"><div className="spr-content">
  <div className="spr-letterhead"><img className="spr-logo" src="/icons/altahdheeb-school-logo.svg" alt="شعار مدارس التهذيب" width="58" height="58"/><div className="spr-heading"><span>مدارس التهذيب · منصة بيت الموهبة والإبداع</span><h1>تقرير الأداء الشامل للطالب</h1><small>التحصيل العلمي · الإتقان · المتابعة والانضباط</small></div><img className="spr-logo" src="/icons/bait-almawhiba-192.png" alt="شعار منصة بيت الموهبة والإبداع" width="58" height="58"/></div>
  <div className="spr-identity"><div className="spr-student-name"><span>اسم الطالب</span><strong>{r.name}</strong><small>الكود: <b dir="ltr">{r.code}</b></small></div><div><span>الفصل</span><strong>{r.className}</strong></div><div><span>المادة</span><strong>{subject}</strong></div><div><span>المعلم</span><strong>{teacher}</strong></div></div>
  <div className="spr-kpis"><div className="spr-kpi spr-teal"><span>التحصيل العلمي</span><strong>{actual?actual.percent+"%":"—"}</strong><small>{actual?actual.earned+" / "+actual.maximum:state} {actual&&" · "+state}</small></div><div className="spr-kpi spr-blue"><span>متوسط الفصل</span><strong>{average.percent===null?"—":average.percent+"%"}</strong><small>{average.count} طالب مرصود</small></div><div className="spr-kpi spr-purple"><span>الإتقان</span><strong>{mastery.percent===null?"—":mastery.percent+"%"}</strong><small>{mastery.state==="mastered"?"متقن":mastery.state==="support"?"يحتاج متابعة":"بانتظار الرصد"}</small></div><div className="spr-kpi spr-green"><span>الحضور</span><strong>{hasAttendance?r.attendance.percentage+"%":"—"}</strong><small>{hasAttendance?attendanceTotal(r)+" حالة مرصودة":"لا يوجد رصد"}</small></div></div>
  <div className="spr-section"><h2>التحصيل وتفاصيل الدرجات <small>{selectedUnits.length?"الأقسام المختارة":"جميع أقسام الخطة"}</small></h2>
  {recorded.length?<div className="spr-units">{recorded.map(({section:g,index:i})=>{const items=g.items.filter(x=>x.recorded&&x.maximum>0),max=items.reduce((n,x)=>n+x.maximum,0),earned=items.reduce((n,x)=>n+x.earned,0),percent=max?Math.round(earned/max*100):0;const classmates=peers.map(p=>{const list=p.grade.sections[i]?.items.filter(x=>x.recorded&&x.maximum>0)||[];const total=list.reduce((n,x)=>n+x.maximum,0);return total?list.reduce((n,x)=>n+x.earned,0)/total*100:null}).filter((x):x is number=>x!==null);const avg=classmates.length?Math.round(classmates.reduce((a,b)=>a+b,0)/classmates.length):null;return <div className="spr-unit" key={i}><div className="spr-unit-title"><strong>{g.label}</strong><b dir="ltr">{earned} / {max}</b></div><div className="spr-unit-meter"><div><i style={{width:Math.max(0,Math.min(100,percent))+"%"}}/></div><b>{percent}%</b><small>متوسط الفصل: {avg===null?"—":avg+"%"}</small></div><div className="spr-items">{g.items.map((x,j)=><div key={j}><span>{x.label}</span><b dir="ltr">{x.recorded?x.earned+" / "+x.maximum:"—"}</b></div>)}</div></div>})}</div>:<div className="spr-empty">لم تُرصد درجات لهذه الأقسام بعد.</div>}
  {sections.some(x=>!x.section.items.some(i=>i.recorded&&i.maximum>0))&&<div className="spr-unrecorded"><b>بانتظار الرصد:</b> {sections.filter(x=>!x.section.items.some(i=>i.recorded&&i.maximum>0)).map(x=>x.section.label).join(" · ")}</div>}</div>
  <div className="spr-section"><h2>الحضور والانضباط <small>من سجل المعلم</small></h2><div className="spr-cases">{cases.map(([label,count,tone])=><div className={"spr-case spr-"+tone} key={label}><span>{label}</span><b>{count}</b></div>)}</div>{r.attendance.events.length>0&&<div className="spr-events">{r.attendance.events.map((event,i)=><div key={i}><b>{status(event.status)}</b><span>{event.date}{event.period!==null?" · حصة "+event.period:""}</span></div>)}</div>}</div>
  <div className="spr-section spr-feedback"><div className="spr-feedback-col"><h2>ملاحظات المعلم <small>{r.notes.length}</small></h2>{onAddNote&&<button type="button" className="spr-add-note no-print" onClick={onAddNote}>＋ إضافة ملاحظة</button>}{r.notes.length?r.notes.map((n,i)=><div className="spr-entry" key={n.id||i}><b>{n.label||"ملاحظة"}</b> <span>{n.message}</span>{n.createdAt&&<small>{formatNoteDate(n.createdAt)}</small>}</div>):<p className="spr-empty">لا توجد ملاحظات مسجلة.</p>}</div><div className="spr-feedback-col"><h2>الإحالات والتنبيهات <small>{r.referrals.length+r.alerts.length}</small></h2>{r.referrals.length||r.alerts.length?<>{r.referrals.map((n,i)=><div className="spr-entry" key={"r"+i}><b>{n.label}</b> <span>{n.message}{n.status?" — "+n.status:""}</span>{n.createdAt&&<small>{formatNoteDate(n.createdAt)}</small>}</div>)}{r.alerts.map((n,i)=><div className="spr-entry" key={"a"+i}><b>{n.label}</b> <span>{n.message}</span></div>)}</>:<p className="spr-empty">لا توجد إحالات أو تنبيهات.</p>}</div></div>
  <div className="spr-section spr-guidance"><h2>توجيهات تربوية مقترحة</h2><div>{guidance.map((g,i)=><p key={i}>{g}</p>)}</div></div>
  <div className="spr-followup"><span>ملاحظات ولي الأمر: ............................................................</span><span>توقيع المعلم: ....................</span><span>توقيع ولي الأمر: ....................</span></div>
  <div className="spr-footer"><b>منصة بيت الموهبة والإبداع</b><span>تاريخ التقرير: {date}</span><span>{page} / {total}</span></div>
 </div></div>
}

const STUDENT_REPORT_STYLES="\n.spr-workspace{position:fixed;inset:0;z-index:999999;background:#e7eff3;color:#17374e;overflow:auto;direction:rtl;font-family:inherit;box-sizing:border-box;line-height:1.4}\n.spr-workspace *{box-sizing:border-box}\n.spr-toolbar{position:sticky;top:0;z-index:3;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;background:linear-gradient(115deg,#12304a,#17666b);padding:10px 16px;color:#fff;border-bottom:3px solid #e5bd68;box-shadow:0 4px 16px #0a334543}\n.spr-toolbar-brand{display:flex;align-items:center;gap:9px;flex:0 0 auto}\n.spr-toolbar-brand img{border-radius:9px;background:#fff;border:1px solid #e9ca88;padding:2px;object-fit:contain}\n.spr-toolbar-brand strong{display:block;color:#fff;font-size:17px;font-weight:800}\n.spr-toolbar-brand small{display:block;color:#cce8ec;font-size:11px}\n.spr-toolbar-controls{display:flex;align-items:end;gap:7px;flex-wrap:wrap;min-width:0}\n.spr-toolbar-controls label{display:grid;gap:2px;color:#e2f2f4;font-size:11px;font-weight:700;min-width:0}\n.spr-toolbar-controls select,.spr-toolbar button,.spr-preview-caption button{font:inherit;font-weight:700;min-height:35px;max-width:100%;padding:5px 9px;border:1px solid #adc9d9;border-radius:7px;background:#f7fbfd;color:#173e56;cursor:pointer}\n.spr-toolbar-controls select{max-width:220px}\n.spr-toolbar button:disabled{opacity:.55;cursor:not-allowed}\n.spr-toolbar button.spr-primary{background:#f5d38b;border-color:#f8deaa;color:#18394c}\n.spr-toolbar button:focus-visible,.spr-toolbar select:focus-visible{outline:2px solid #ffd986;outline-offset:2px}\n.spr-nav{display:flex;align-items:center;gap:6px}.spr-nav span{color:#fff;white-space:nowrap;font-size:12px}\n.spr-preview-caption{display:flex;justify-content:space-between;align-items:center;gap:8px;max-width:900px;margin:8px auto;padding:0 12px;color:#486478;font-size:12px}\n.spr-print-error{color:#ae2d40;background:#fce9ed;padding:10px;text-align:center}\n.spr-screen-sheet{display:flex;justify-content:safe center;overflow-x:auto;padding:4px 12px 26px}\n.spr-sheet{flex:0 0 210mm;position:relative;width:210mm;min-width:210mm;max-width:210mm;height:296.8mm;min-height:296.8mm;max-height:296.8mm;padding:8mm 9mm;border:0;overflow:hidden;background:#fff;color:#163b51;box-shadow:0 8px 28px #143d5640;box-sizing:border-box;text-align:start;direction:rtl;font-size:9.6pt;line-height:1.36}\n.spr-content{display:flow-root;width:100%;margin:0;padding:0;min-width:0;transform-origin:top right}\n.spr-sheet h1,.spr-sheet h2,.spr-sheet p{margin:0}\n.spr-sheet .spr-letterhead{display:grid;grid-template-columns:15mm minmax(0,1fr) 15mm;align-items:center;gap:4mm;padding:3mm 4mm;background:linear-gradient(105deg,#13334e,#126b6a);border-radius:3mm 3mm 1.4mm 1.4mm;border-bottom:1.1mm solid #e0b65a;color:#fff;text-align:center}\n.spr-sheet .spr-logo{width:15mm!important;height:15mm!important;object-fit:contain;background:#fff;padding:1mm;border-radius:2mm;display:block}\n.spr-heading span{color:#f5d991!important;font-size:9pt;font-weight:700}.spr-heading h1{color:#fff!important;font-size:18pt;line-height:1.25;font-weight:900;margin:1mm 0}.spr-heading small{color:#d8eff1!important;font-size:8.2pt}\n.spr-identity{display:grid;grid-template-columns:1.75fr 1fr 1fr 1.2fr;gap:0;margin:2.6mm 0;border:1px solid #c7dae2;border-radius:2mm;background:#f2f7f9;overflow:hidden}\n.spr-identity>div{padding:2.1mm 2.5mm;border-inline-end:1px solid #cddce4;display:grid;align-content:center;gap:1mm;min-width:0}\n.spr-identity>div:last-child{border:0}.spr-identity span,.spr-identity small{color:#526c7c!important;font-size:8pt}.spr-identity strong{font-size:10.2pt;color:#15384f!important;overflow-wrap:anywhere}.spr-identity .spr-student-name strong{font-size:12pt}\n.spr-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:2mm;margin-bottom:2.7mm}\n.spr-kpi{padding:2mm 2mm;border-radius:2mm;border:1px solid var(--spr-edge);border-top:1mm solid var(--spr-color);background:var(--spr-bg);display:flex;flex-direction:column;justify-content:center;gap:.5mm;min-width:0;text-align:center}\n.spr-teal{--spr-color:#0a756e;--spr-edge:#b4dcd5;--spr-bg:#e7f5f1}.spr-blue{--spr-color:#2866a2;--spr-edge:#c2d8ee;--spr-bg:#eaf2fa}.spr-purple{--spr-color:#6947a0;--spr-edge:#d9cbed;--spr-bg:#f1ebf9}.spr-green{--spr-color:#217651;--spr-edge:#c2e4d3;--spr-bg:#e9f5ec}.spr-red{--spr-color:#ae354a;--spr-edge:#f1c6ce;--spr-bg:#fbecef}.spr-gold{--spr-color:#98600b;--spr-edge:#efd9a9;--spr-bg:#fff4db}\n.spr-kpi span,.spr-case span{font-size:8.5pt;font-weight:700;color:var(--spr-color)!important}.spr-kpi strong{font-size:18pt;line-height:1.2;color:var(--spr-color)!important;font-weight:900}.spr-kpi small{font-size:7.6pt;color:#425b70!important;overflow-wrap:anywhere}\n.spr-section{margin:2.5mm 0 0}\n.spr-section h2{display:flex;align-items:center;justify-content:space-between;gap:2mm;padding:1.2mm 2.2mm;margin:0 0 1.4mm!important;border-radius:1.5mm;background:#183e57;color:#fff!important;font-size:10.3pt;font-weight:800;line-height:1.35}\n.spr-section h2 small{font-weight:600;color:#e1f3f2!important;font-size:7.8pt}\n.spr-units{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:1.6mm}\n.spr-unit{border:1px solid #c9dce3;border-radius:1.8mm;background:#f8fbfc;min-width:0;overflow:hidden}\n.spr-unit-title{display:flex;justify-content:space-between;align-items:center;gap:2mm;background:#e6f1f2;padding:1.25mm 1.8mm;color:#125f61}\n.spr-unit-title strong{font-size:9pt;line-height:1.25;color:#12575c!important;overflow-wrap:anywhere;min-width:0}\n.spr-unit-title b{font-size:8pt;white-space:nowrap;color:#164960}\n.spr-unit-meter{display:flex;align-items:center;gap:1.6mm;padding:1mm 1.8mm;border-bottom:1px solid #dbe7ed}\n.spr-unit-meter>div{height:1.45mm;flex:1;min-width:5mm;background:#dce7eb;border-radius:2mm;overflow:hidden}.spr-unit-meter i{display:block;height:100%;background:#15917a;border-radius:2mm}\n.spr-unit-meter b{color:#0d7369;font-size:8pt}.spr-unit-meter small{color:#526c80;font-size:7.4pt;white-space:nowrap}\n.spr-items{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 2mm;padding:.7mm 1.8mm}\n.spr-items>div{display:flex;justify-content:space-between;align-items:baseline;gap:1mm;min-width:0;border-bottom:1px solid #ecf1f3;padding:.65mm 0}\n.spr-items span{font-size:7.9pt;color:#36576d!important;overflow-wrap:anywhere;min-width:0}.spr-items b{font-size:8pt;white-space:nowrap;color:#163a51}\n.spr-unrecorded,.spr-empty{padding:1.4mm 2mm;font-size:8pt;background:#f2f6f8;color:#597080!important;border-radius:1mm;overflow-wrap:anywhere}\n.spr-unrecorded{margin-top:1.3mm}.spr-cases{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:1.6mm}\n.spr-case{display:flex;justify-content:space-between;align-items:center;gap:1mm;padding:1.4mm 2mm;background:var(--spr-bg);border:1px solid var(--spr-edge);border-radius:1.5mm;color:var(--spr-color)}\n.spr-case b{font-size:11pt;color:var(--spr-color)}\n.spr-events{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.65mm 1.4mm;margin-top:1.4mm}\n.spr-events>div{display:flex;align-items:center;justify-content:space-between;gap:1mm;padding:.8mm 1.4mm;background:#f4f7f9;border:1px solid #e0e8ed;border-radius:1mm;font-size:7.6pt;min-width:0}\n.spr-events b{color:#265b73;white-space:nowrap}.spr-events span{color:#50697a!important;overflow-wrap:anywhere}\n.spr-feedback{display:grid;grid-template-columns:1fr 1fr;gap:1.7mm}.spr-feedback-col{min-width:0;border:1px solid #dce5ea;border-radius:1.5mm;overflow:hidden;padding-bottom:.6mm}\n.spr-feedback-col h2{border-radius:0;margin-bottom:0!important;background:#65518c}.spr-feedback-col:nth-child(2) h2{background:#9b4050}\n.spr-entry{padding:1.25mm 1.8mm;border-bottom:1px solid #e1e9ed;font-size:8.2pt;overflow-wrap:anywhere;white-space:pre-wrap;line-height:1.32}\n.spr-entry:last-child{border-bottom:0}.spr-entry b{color:#27536b}.spr-entry span{color:#263f52!important}.spr-entry small{display:block;color:#657c90;font-size:7pt;margin-top:.5mm}\n.spr-add-note{margin:1mm 1.5mm;padding:1mm 2mm;background:#f1ebf9;color:#65418f;border:1px solid #d2c1e9;border-radius:1.3mm;font:inherit;font-size:8pt;cursor:pointer}\n.spr-guidance h2{background:#176e67}.spr-guidance>div{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1.5mm}.spr-guidance p{background:#edf7f2;border:1px solid #cfe4d6;border-radius:1.5mm;padding:1.3mm 1.7mm;color:#285b4c!important;font-size:8pt;overflow-wrap:anywhere}\n.spr-followup{display:flex;flex-wrap:wrap;justify-content:space-between;gap:1mm;padding:2mm 0;font-size:8pt;color:#526d80;border-bottom:1px solid #d0dce4}\n.spr-followup span{color:#526d80!important;overflow-wrap:anywhere}\n.spr-footer{display:flex;justify-content:space-between;align-items:center;gap:2mm;padding:1.5mm 0 0;font-size:7.7pt;color:#5e7384}\n.spr-footer b{color:#116f69}.spr-footer span{color:#567080!important}\n.spr-print-batch{position:fixed;top:0;left:-10000px;width:210mm;visibility:hidden;pointer-events:none}\n@media screen and (max-width:820px){.spr-screen-sheet:not(.spr-actual-size) .spr-sheet{zoom:.78}.spr-toolbar{gap:8px;padding:8px 10px}.spr-toolbar-controls select{max-width:190px}}\n@media screen and (max-width:620px){.spr-screen-sheet:not(.spr-actual-size) .spr-sheet{zoom:.66}.spr-toolbar-brand strong{font-size:15px}.spr-toolbar-controls{gap:5px}.spr-toolbar-controls select{max-width:155px}.spr-preview-caption{align-items:start}.spr-toolbar button{font-size:11px;min-height:32px;padding:5px 7px}}\n@media screen and (max-width:465px){.spr-screen-sheet:not(.spr-actual-size) .spr-sheet{zoom:.5}.spr-screen-sheet{padding:3px 7px 20px}.spr-toolbar-controls select{max-width:145px}.spr-toolbar{display:grid;gap:7px}.spr-toolbar-controls label{flex:1;min-width:0}.spr-toolbar-controls select{width:100%}}\n@media screen and (max-width:370px){.spr-screen-sheet:not(.spr-actual-size) .spr-sheet{zoom:.42}}\n@page studentReportA4{size:A4 portrait;margin:0}\n@media print{\n html:has(>.spr-workspace),body:has(>.spr-workspace),html:has(.spr-workspace){width:210mm!important;min-width:210mm!important;max-width:210mm!important;margin:0!important;padding:0!important;overflow:visible!important;background:#fff!important}\n body:has(>.spr-workspace)>*:not(.spr-workspace){display:none!important}\n body>.spr-workspace{position:static!important;inset:auto!important;display:block!important;width:210mm!important;height:auto!important;min-height:0!important;margin:0!important;padding:0!important;overflow:visible!important;background:#fff!important;transform:none!important}\n body>.spr-workspace *{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;visibility:visible!important}\n body>.spr-workspace .no-print,body>.spr-workspace .spr-toolbar,body>.spr-workspace .spr-preview-caption{display:none!important}\n body>.spr-workspace .spr-screen-sheet{display:block!important;margin:0!important;padding:0!important;overflow:visible!important}\n body>.spr-workspace.spr-batch-active .spr-screen-sheet{display:none!important}\n body>.spr-workspace .spr-print-batch{display:block!important;position:static!important;inset:auto!important;width:210mm!important;margin:0!important;padding:0!important;visibility:visible!important}\n body>.spr-workspace .spr-sheet{page:studentReportA4;display:block!important;position:relative!important;width:210mm!important;min-width:210mm!important;max-width:210mm!important;height:296.8mm!important;min-height:296.8mm!important;max-height:296.8mm!important;padding:8mm 9mm!important;margin:0!important;overflow:hidden!important;box-shadow:none!important;zoom:1!important;break-inside:avoid!important;break-after:page!important;page-break-after:always!important}\n body>.spr-workspace .spr-sheet:last-child{break-after:auto!important;page-break-after:auto!important}\n body>.spr-workspace .spr-content{display:flow-root!important;width:100%!important;overflow:visible!important;min-height:0!important}\n body>.spr-workspace .spr-add-note{display:none!important}\n body>.spr-workspace .spr-logo{width:15mm!important;height:15mm!important}\n}\n";
function withReportNote(rows:Row[],code:string,note:ReportNote){return rows.map(row=>row.code===code?{...row,notes:[note,...row.notes.filter(n=>!note.id||n.id!==note.id)].sort((a,b)=>String(b.createdAt||"").localeCompare(String(a.createdAt||""))).slice(0,100)}:row)}
function formatNoteDate(value?:string){if(!value)return "";const date=new Date(value);return Number.isNaN(date.getTime())?"":new Intl.DateTimeFormat("ar-SA",{calendar:"gregory",dateStyle:"medium",timeZone:"Asia/Riyadh"}).format(date)}
const reportNotePresets=[
 {type:"custom",label:"ملاحظة مخصصة",message:""},
 {type:"positive",label:"تميز ومشاركة فعالة",message:"أظهر الطالب تميزًا ومشاركة فعالة في الحصة، ونشجعه على الاستمرار."},
 {type:"improvement",label:"تحسن ملحوظ",message:"لوحظ تحسن في مستوى الطالب واستجابته للمتابعة، ونشجعه على مواصلة التقدم."},
 {type:"academic",label:"يحتاج مراجعة المهارة",message:"يحتاج الطالب إلى مراجعة المهارة المستهدفة والتدرب عليها بانتظام لتعزيز الإتقان."},
 {type:"mastery",label:"عدم إتقان",message:"لم يتحقق الإتقان المطلوب حتى الآن، ونوصي بمتابعة الخطة العلاجية والتدريب الإضافي."},
 {type:"enrichment",label:"مناسب للإثراء",message:"مستوى الطالب يسمح بتقديم نشاط إثرائي لتنمية مهاراته."},
 {type:"parent",label:"التواصل مع ولي الأمر",message:"نوصي بالتعاون مع ولي الأمر لتعزيز التحسن والمتابعة المنزلية."},
 {type:"homework",label:"متابعة الواجبات",message:"نوصي بمزيد من الانتظام في أداء الواجبات وتسليمها في الوقت المحدد."},
 {type:"participation",label:"المشاركة الصفية",message:"نوصي بتشجيع الطالب على المشاركة وطرح الأسئلة أثناء الحصة."},
 {type:"attendance",label:"أثر الغياب أو التأخر",message:"يحتاج الطالب إلى تعويض ما فاته من محتوى ومتابعة انتظامه في الحضور."},
 {type:"support",label:"خطة علاجية",message:"نوصي بمتابعة المهارة المستهدفة ضمن خطة علاجية قصيرة وقياس التحسن."}
];

function noteTone(type?:string,label?:string){
 const value=(type||"").toLowerCase(),name=label||"";
 if(["positive","improvement","enrichment","praise"].includes(value)||/تميز|تحسن|إثراء|إيجابي/.test(name))return {key:"positive",label:"إيجابية"};
 if(["attendance","behavior","discipline","late","absence"].includes(value)||/غياب|تأخر|سلوك|انضباط|هروب/.test(name))return {key:"behavior",label:"انضباط"};
 if(["parent","communication"].includes(value)||/ولي الأمر|تواصل/.test(name))return {key:"communication",label:"تواصل"};
 if(["academic","mastery","support","homework","participation"].includes(value)||/إتقان|مهارة|واجب|علاج|مشاركة|مراجعة/.test(name))return {key:"academic",label:"أكاديمية"};
 return {key:"neutral",label:"عامة"};
}
function ReportNoteEditor({row,subjectId,subject,teacher,onSaved,onRemoved,onClose}:{row:Row;subjectId:string;subject:string;teacher:string;onSaved:(note:ReportNote)=>void;onRemoved:(id:string)=>void;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),saving=useRef(false),textRef=useRef<HTMLTextAreaElement>(null);
 const [preset,setPreset]=useState(0),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[feedback,setFeedback]=useState(""),[failed,setFailed]=useState(false),[editing,setEditing]=useState<ReportNote|null>(null),[typeChanged,setTypeChanged]=useState(false);
 useEffect(()=>{const el=dialog.current;el?.showModal();return()=>{if(el?.open)el.close()}},[]);
 const selected=reportNotePresets[preset];
 const currentType=editing&&!typeChanged?editing.type||selected.type:selected.type;
 const currentLabel=editing&&!typeChanged?editing.label||selected.label:selected.label;
 const tone=noteTone(currentType,currentLabel);
 const history=useMemo(()=>[...row.notes].sort((a,b)=>String(b.createdAt||"").localeCompare(String(a.createdAt||""))),[row.notes]);
 function resetForm(){setEditing(null);setTypeChanged(false);setMessage("");setPreset(0)}
 function edit(note:ReportNote){
  if(!note.id||saving.current)return;
  setEditing(note);setTypeChanged(false);setFailed(false);setFeedback("");
  const index=reportNotePresets.findIndex(item=>item.type===note.type||item.label===note.label);setPreset(index<0?0:index);setMessage(note.message||"");textRef.current?.focus();
 }
 async function save(){
  if(saving.current||!subjectId||message.trim().length<3)return;
  saving.current=true;setBusy(true);setFeedback("");setFailed(false);
  try{
   const response=await fetch("/api/teacher/notes",{method:editing?.id?"PATCH":"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({subjectId,subject,studentCode:row.code,noteId:editing?.id,type:currentType,label:currentLabel,message:message.trim()})});
   const data=await response.json().catch(()=>({}));
   if(!response.ok||!data.note)throw Error(data.message||"تعذر حفظ الملاحظة، حاول مرة أخرى.");
   onSaved(data.note as ReportNote);setFeedback(editing?"تم تعديل الملاحظة في سجل الطالب.":"تم حفظ الملاحظة وتحديث التقرير.");resetForm();
  }catch(error){setFailed(true);setFeedback(error instanceof Error?error.message:"تعذر حفظ الملاحظة.")}
  finally{saving.current=false;setBusy(false)}
 }
 async function remove(noteId:string){
  if(saving.current||!confirm("هل تريد حذف هذه الملاحظة؟"))return;
  saving.current=true;setBusy(true);setFeedback("");setFailed(false);
  try{const response=await fetch("/api/teacher/notes",{method:"DELETE",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({subjectId,studentCode:row.code,noteId})});if(!response.ok)throw Error("تعذر حذف الملاحظة.");onRemoved(noteId);if(editing?.id===noteId)resetForm();setFeedback("تم حذف الملاحظة من سجل الطالب.")}
  catch(error){setFailed(true);setFeedback(error instanceof Error?error.message:"تعذر حذف الملاحظة.");}finally{saving.current=false;setBusy(false)}
 }
 return <dialog ref={dialog} className="cert-note-dialog tm-notes-dialog no-print" dir="rtl" aria-labelledby="cert-note-title" onCancel={e=>{e.preventDefault();if(!saving.current)onClose()}}>
  <div className="cert-note-dialog-inner">
   <header><div className="tm-note-title"><span className="tm-header-symbol" aria-hidden="true">{row.name.trim().charAt(0)||"ط"}</span><div><h2 id="cert-note-title">ملاحظات الطالب</h2><p>{row.name} · {row.className}</p><small>{subject} · {teacher}</small></div></div><button type="button" aria-label="إغلاق" onClick={onClose} disabled={busy}>×</button></header>
   <form className="tm-note-form" data-tone={tone.key} onSubmit={e=>{e.preventDefault();void save()}}>
    <div className="tm-note-form-heading"><strong>{editing?"تعديل الملاحظة":"إضافة ملاحظة"}</strong><span className="tm-note-badge">{tone.label}</span></div>
    <label>نوع الملاحظة<select value={preset} disabled={busy} onChange={e=>{const index=Number(e.target.value);setPreset(index);setTypeChanged(true);if(!editing||!message.trim())setMessage(reportNotePresets[index].message);setFeedback("")}}>{reportNotePresets.map((item,i)=><option key={item.type} value={i}>{item.label}</option>)}</select></label>
    {editing&&!typeChanged&&selected.label!==currentLabel&&<span className="tm-original-type">التصنيف الحالي: {currentLabel}</span>}
    <label>نص الملاحظة<textarea ref={textRef} autoFocus value={message} onChange={e=>setMessage(e.target.value)} disabled={busy} maxLength={600} rows={3} placeholder="اكتب ملاحظة تربوية أو عدّل النص المقترح…" required/></label>
    <div className="cert-note-save-row"><small>{message.length}/600</small><div>{editing&&<button type="button" className="tm-cancel-edit" disabled={busy} onClick={()=>{resetForm();setFeedback("")}}>إلغاء التعديل</button>}<button type="submit" disabled={busy||message.trim().length<3||!subjectId}>{busy?"جارٍ الحفظ…":editing?"حفظ التعديل":"حفظ في سجل الطالب"}</button></div></div>
    {feedback&&<p className={failed?"cert-note-error":"cert-note-success"} role={failed?"alert":"status"}>{feedback}</p>}
   </form>
   <section className="cert-note-history"><h3>الملاحظات المسجلة <span>{row.notes.length}</span></h3>{history.length?<ul>{history.map((n,i)=>{const category=noteTone(n.type,n.label);return <li data-tone={category.key} key={n.id||i}><div className="tm-entry-top"><strong>{n.label||"ملاحظة"}</strong><span className="tm-note-badge">{category.label}</span></div><p>{n.message}</p><div className="tm-entry-footer"><time>{formatNoteDate(n.createdAt)||"بدون تاريخ"}</time>{n.id&&<div className="tm-entry-actions"><button type="button" disabled={busy} onClick={()=>edit(n)}>تعديل</button><button type="button" className="tm-delete-note" disabled={busy} onClick={()=>void remove(n.id!)}>حذف</button></div>}</div></li>})}</ul>:<div className="tm-empty-notes"><span aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="3" width="14" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h4"/></svg></span><strong>لا توجد ملاحظات حتى الآن</strong><small>يمكن إضافة أول ملاحظة من النموذج.</small></div>}</section>
  </div>
 </dialog>
}
