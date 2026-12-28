"use client";

import { FormEvent, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { calculateGradePlanResult, normalizeGradePlan, type GradePlan, type GradeValueMap } from "../../lib/grade-plan";
import "./student-design-c.css";
import "./student-dashboard-current.css";
import "./student-learning-cartoon.css";
import "./student-adventure-world.css";
import "./student-certificate-current.css";
import "./student-adventure-details.css";
import { printStudentCertificates, downloadStudentCertificates } from "./student-certificate-print";
import StudentEntry, {type EntryDestination} from "./student-entry-current";

type GradeDeduction={id?:string;planId?:string;scope?:"plan"|"section"|"item";sectionId?:string;itemId?:string;amount?:number;reason?:string;note?:string;reversedAt?:string};
type AttendanceDayCounts={present?:number;absent?:number;late?:number;excused?:number;escaped?:number;total?:number};
type AttendanceEvent={date:string;status:"absent"|"late"|"excused"|"escaped";period?:number|null};
type AttendanceSummary={present?:number;absent?:number;late?:number;excused?:number;escaped?:number;total?:number;disciplineRate?:number;latestDate?:string;latestDayCounts?:AttendanceDayCounts;events?:AttendanceEvent[]};
type TeacherNote={id?:string;label?:string;message?:string;createdAt?:string;teacherName?:string;subject?:string};
type CounselorReferral={id?:string;referralType?:string;referralTypeLabel?:string;reason?:string;status?:string;teacherName?:string;subject?:string;createdAt?:string;severity?:string};
type CounselorNotice={title?:string;message?:string;referralType?:string;subject?:string;teacherName?:string;referralId?:string;createdAt?:string};
type StudentRecord={gradePlan?:GradePlan|null;gradeValues?:GradeValueMap;gradePlanValues?:Record<string,GradeValueMap>;gradeDeductions?:GradeDeduction[];name?:string;class?:string;accessCode?:string;teacherName?:string;teacherNotes?:TeacherNote[];teacherNote?:string;attendanceSummary?:AttendanceSummary;counselorReferrals?:CounselorReferral[];parentCounselorLastNotice?:CounselorNotice;parentCounselorNoticeCount?:number};
type Match={id:string;teacherId:string;subjectKey:string;subjectLabel:string;teacherName:string;icon?:string;accessToken:string;data:StudentRecord};
type StudentView="home"|"discipline"|"grades"|"notes"|"report"|"certificate";
type SubjectMetric={match:Match;plan:GradePlan|null;result:ReturnType<typeof calculateGradePlanResult>|null;earned:number;maximum:number;percentage:number;completion:number;deducted:number;hasData:boolean};
type FeedItem={id:string;kind:"referral"|"note"|"alert";subject:string;title:string;text:string;meta:string;createdAt:string;tone:"violet"|"teal"|"gold"|"red"};

const CODE_PATTERN=new RegExp("^(?:TH|MT)[123][0-9]{3}$");
const LOGO="/icons/lahooni-identity-320.jpg";
const AVATAR="/student-adventure-avatar.webp";
const ar=(value:number)=>new Intl.NumberFormat("ar-SA-u-nu-latn",{maximumFractionDigits:2}).format(Number.isFinite(value)?value:0);
const pct=(v:number)=>`${ar(Math.round(v))}%`;
const gradeWord=(value:number)=>value>=90?"ممتاز":value>=80?"جيد جدًا":value>=70?"جيد":value>=60?"مقبول":"يحتاج دعمًا";
const PROFILE_CACHE_TTL_MS=60*1000;
const profileCache=new Map<string,{expiresAt:number;match:Match}>();
const profileInflight=new Map<string,Promise<Match>>();
const profileKey=(match:Match)=>`${match.teacherId}:${match.subjectKey}:${match.id}:${match.accessToken}`;

function normalizeStudentCode(value:string){return value.replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6);}
function activeDeductions(data:StudentRecord,plan:GradePlan){return (Array.isArray(data.gradeDeductions)?data.gradeDeductions:[]).filter(item=>!item.reversedAt&&Number(item.amount||0)>0&&(!item.planId||item.planId===plan.id));}
function metricFor(match:Match):SubjectMetric{
  const data=match.data||{};const plan=normalizeGradePlan(data.gradePlan);
  if(!plan)return{match,plan:null,result:null,earned:0,maximum:100,percentage:0,completion:0,deducted:0,hasData:false};
  const values=data.gradePlanValues?.[plan.id]||data.gradeValues||{};
  const result=calculateGradePlanResult(plan,{...data,gradeValues:values});
  const deductions=activeDeductions(data,plan);const deducted=Number(deductions.reduce((sum,item)=>sum+Math.max(0,Number(item.amount||0)),0).toFixed(2));
  const earned=Math.max(0,Number((result.earned-deducted).toFixed(2)));const maximum=result.maximum||100;
  return{match,plan,result,earned,maximum,percentage:maximum?Math.round(earned/maximum*100):0,completion:Math.round(result.completion||0),deducted,hasData:result.recordedMaximum>0};
}
function statusLabel(metric:SubjectMetric){if(!metric.plan)return"بانتظار الخطة";if(!metric.hasData)return"بانتظار الرصد";if(metric.completion<100)return"الرصد مستمر";if(metric.percentage>=90)return"متميز";if(metric.percentage>=80)return"متقدم";if(metric.percentage>=70)return"جيد";return"يحتاج دعمًا";}
function subjectSymbol(key:string){const value=key.split("--")[0];if(value==="history")return"🏛️";if(value==="critical-thinking")return"🧠";if(/math|financial/.test(value))return"∑";if(/science|physics|chemistry|biology/.test(value))return"⚗️";if(/arabic|linguistic/.test(value))return"ض";if(value==="english")return"A";if(/islam|quran|hadith|fiqh|tawhid|tafsir/.test(value))return"☪";if(/digital|computer/.test(value))return"⌘";return"📘";}
function assessmentVisual(label:string){
  if(/حضور|انضباط/.test(label))return{tone:"attendance",art:"adventure-status-art status-art-present"};
  if(/مشارك|تفاعل|شفهي/.test(label))return{tone:"participation",art:"adventure-detail-art art-notes"};
  if(/واجب|مشروع|بحث|أدائ|نشاط/.test(label))return{tone:"practice",art:"adventure-station-art station-1"};
  if(/اختبار|تقويم|تقييم|كويز/.test(label))return{tone:"exam",art:"adventure-detail-art art-discipline"};
  return{tone:"general",art:"adventure-detail-art art-grades"};
}
function compactDate(){return new Intl.DateTimeFormat("ar-SA-u-nu-latn",{year:"numeric",month:"long",day:"numeric",timeZone:"Asia/Riyadh"}).format(new Date());}
function feedDate(value:string){if(!value)return"بدون تاريخ";const date=new Date(value);if(Number.isNaN(date.getTime()))return value;return new Intl.DateTimeFormat("ar-SA-u-nu-latn",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Riyadh"}).format(date);}

export default function StudentPage(){
  const [entryDestination,setEntryDestination]=useState<EntryDestination>("home");
  const [accessCode,setAccessCode]=useState("");const [message,setMessage]=useState("");const [loading,setLoading]=useState(false);
  const [matches,setMatches]=useState<Match[]>([]);const [selectedKey,setSelectedKey]=useState("");const [subjectGate,setSubjectGate]=useState(false);const [view,setView]=useState<StudentView>("home");const [certificateSections,setCertificateSections]=useState<string[]>([]);const [certificateAction,setCertificateAction]=useState<"print"|"pdf"|null>(null);const [certificateError,setCertificateError]=useState("");const automaticLoginStarted=useRef(false);const stageRef=useRef<HTMLElement>(null);
  const pendingGradeUnit=useRef<string|null>(null);
  const [motionEnabled,setMotionEnabled]=useState(true);
  const [attendanceFilter,setAttendanceFilter]=useState<"all"|AttendanceEvent["status"]>("all");
  const [feedFilter,setFeedFilter]=useState<"all"|FeedItem["kind"]>("all");
  const [activeAssessment,setActiveAssessment]=useState<{sectionId:string;itemKey:string}|null>(null);
  useEffect(()=>{
    if(view!=="grades"||pendingGradeUnit.current===null)return;
    const unitId=pendingGradeUnit.current;pendingGradeUnit.current=null;
    const frame=requestAnimationFrame(()=>{
      const target=Array.from(stageRef.current?.querySelectorAll<HTMLElement>("[data-student-grade-unit]")||[]).find(el=>el.dataset.studentGradeUnit===unitId);
      if(target){target.scrollIntoView({block:"start",behavior:"auto"});target.focus({preventScroll:true});}
    });
    return ()=>cancelAnimationFrame(frame);
  },[view]);
  const sessionEpoch=useRef(0);const subjectBusy=useRef(false);const notesBusy=useRef(false);const [subjectLoading,setSubjectLoading]=useState("");const [notesLoading,setNotesLoading]=useState(false);const [notesError,setNotesError]=useState("");

  async function hydrate(match:Match,force=false){const key=profileKey(match);const cached=profileCache.get(key);if(!force&&cached&&cached.expiresAt>Date.now())return cached.match;const pending=profileInflight.get(key);if(pending)return pending;const request=(async()=>{const response=await fetch("/api/student/profile",{headers:{Authorization:`Bearer ${match.accessToken}`},cache:"no-store"});const payload=await response.json().catch(()=>({}));if(!response.ok||!payload.data)throw new Error(payload.message||"تعذر تحميل تفاصيل المادة الآن.");const next={...match,data:payload.data as StudentRecord};if(profileCache.size>=60)profileCache.delete(profileCache.keys().next().value!);profileCache.set(key,{expiresAt:Date.now()+PROFILE_CACHE_TTL_MS,match:next});return next;})();profileInflight.set(key,request);try{return await request;}finally{profileInflight.delete(key);}}
  // Full cross-subject notes are loaded only when the student actually opens that page.
  async function hydrateNotes(alreadyHydrated?:string){if(notesBusy.current)return;notesBusy.current=true;const epoch=sessionEpoch.current;setNotesLoading(true);setNotesError("");let failed=false;const list=matches.filter(match=>profileKey(match)!==alreadyHydrated);try{for(let index=0;index<list.length;index+=3){if(epoch!==sessionEpoch.current)return;const results=await Promise.allSettled(list.slice(index,index+3).map(match=>hydrate(match,true)));if(epoch!==sessionEpoch.current)return;const updated=new Map<string,Match>();for(const result of results){if(result.status==="fulfilled")updated.set(profileKey(result.value),result.value);else failed=true;}setMatches(current=>current.map(match=>updated.get(profileKey(match))||match));}}finally{if(epoch===sessionEpoch.current){notesBusy.current=false;setNotesLoading(false);if(failed)setNotesError("تعذر تحديث بعض المواد. أعد فتح مركز الملاحظات للمحاولة مجددًا.");}}}
  function speakWelcome(name:string){try{if(!("speechSynthesis" in window))return;window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(`مرحبًا ${name}. أهلًا بك في منصة بيت الموهبة والإبداع. نتمنى لك يومًا دراسيًا مميزًا.`);utterance.lang="ar-SA";utterance.rate=.94;utterance.pitch=1;window.speechSynthesis.speak(utterance);}catch{}}
  async function lookup(value:string,allowVoice=true){const code=normalizeStudentCode(value);setMessage("");if(!CODE_PATTERN.test(code))return setMessage("أدخل كود الطالب الصحيح: TH للثانوي أو MT للمتوسط.");setLoading(true);try{const response=await fetch("/api/student/lookup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({accessCode:code}),cache:"default"});const payload=await response.json().catch(()=>({}));if(!response.ok){setMessage(payload.message||"تعذر الدخول بكود الطالب.");return;}const raw=Array.isArray(payload.matches)?payload.matches as Match[]:[];if(!raw.length)return setMessage("لا توجد مواد مرتبطة بهذا الطالب حتى الآن.");setAccessCode(code);sessionEpoch.current++;const cachedRaw=raw;setMatches(cachedRaw);setSelectedKey("");setView("home");setSubjectGate(true);setLoading(false);const knownName=cachedRaw[0]?.data?.name||"طالبنا";if(allowVoice)window.setTimeout(()=>speakWelcome(knownName),120);/* The lookup already returns grade summaries for the subject chooser. Details load on selection. */}catch{setMessage("تعذر الاتصال بالبوابة الآن.");}finally{setLoading(false);}}
  function submit(event:FormEvent){event.preventDefault();void lookup(accessCode,true);}
  async function chooseSubject(key:string){if(subjectBusy.current)return;const match=matches.find(item=>item.subjectKey===key);if(!match)return;subjectBusy.current=true;const epoch=sessionEpoch.current;setMessage("");setSubjectLoading(key);try{const next=await hydrate(match);if(epoch!==sessionEpoch.current)return;setMatches(current=>current.map(item=>profileKey(item)===profileKey(match)?next:item));setSelectedKey(key);setCertificateSections([]);setAttendanceFilter("all");setFeedFilter("all");setActiveAssessment(null);setSubjectGate(false);setView(entryDestination);setEntryDestination("home");if(entryDestination==="notes")void hydrateNotes(profileKey(match));window.scrollTo({top:0,behavior:"auto"});}catch(error){if(epoch===sessionEpoch.current)setMessage(error instanceof Error?error.message:"تعذر تحميل المادة.");}finally{if(epoch===sessionEpoch.current){subjectBusy.current=false;setSubjectLoading("");}}}
  function logout(){sessionEpoch.current++;subjectBusy.current=false;notesBusy.current=false;setSubjectLoading("");setNotesLoading(false);setNotesError("");profileCache.clear();try{window.speechSynthesis?.cancel();}catch{}setMatches([]);setSelectedKey("");setSubjectGate(false);setView("home");setEntryDestination("home");setAccessCode("");setMessage("");}

  useEffect(()=>{const query=new URLSearchParams(window.location.search);const code=normalizeStudentCode(query.get("code")||"");if(code)setAccessCode(code);if(query.size)window.history.replaceState({},"","/student");if(CODE_PATTERN.test(code)&&!automaticLoginStarted.current){automaticLoginStarted.current=true;void lookup(code,false);}},[]);
  // Student profiles are already cached and deduplicated by hydrate().
  // Do not attach refresh listeners keyed by matches: each hydration updates
  // matches and used to recreate listeners / trigger unnecessary profile reads.

  const metrics=useMemo(()=>matches.filter(m=>!String(m.subjectLabel||"").includes("غياب")&&!String(m.teacherName||"").includes("صادق")).map(metricFor),[matches]);
  const selectedMetric=useMemo(()=>metrics.find(item=>item.match.subjectKey===selectedKey)||null,[metrics,selectedKey]);
  const studentName=matches[0]?.data?.name||"الطالب";const className=matches[0]?.data?.class||"الفصل غير محدد";
  const scored=metrics.filter(item=>item.hasData);const overall=scored.length?Math.round(scored.reduce((sum,item)=>sum+item.percentage,0)/scored.length):0;
  const overallCompletion=metrics.length?Math.round(metrics.reduce((sum,item)=>sum+item.completion,0)/metrics.length):0;
  const discipline=metrics.length?Math.round(metrics.reduce((sum,item)=>sum+Number(item.match.data.attendanceSummary?.disciplineRate??100),0)/metrics.length):100;
  const feed=useMemo(()=>{
    const rows:FeedItem[]=[];
    matches.forEach(match=>{
      const subject=match.subjectLabel;const data=match.data||{};
      const notes=Array.isArray(data.teacherNotes)?data.teacherNotes:[];
      notes.forEach((note,index)=>rows.push({id:`note-${match.subjectKey}-${note.id||index}`,kind:"note",subject,title:note.label||"ملاحظة من المعلم",text:note.message||"تم تسجيل ملاحظة تعليمية.",meta:note.teacherName||match.teacherName,createdAt:note.createdAt||"",tone:"teal"}));
      if(!notes.length&&data.teacherNote)rows.push({id:`legacy-note-${match.subjectKey}`,kind:"note",subject,title:"ملاحظة من المعلم",text:data.teacherNote,meta:match.teacherName,createdAt:"",tone:"teal"});
      const referrals=Array.isArray(data.counselorReferrals)?data.counselorReferrals:[];
      if(referrals.length)referrals.forEach((ref,index)=>rows.push({id:`ref-${match.subjectKey}-${ref.id||index}`,kind:"referral",subject,title:ref.referralTypeLabel||"إحالة للمرشد الطلابي",text:ref.reason||"إحالة للمتابعة مع المرشد الطلابي.",meta:`${ref.status||"جديدة"} • ${ref.teacherName||match.teacherName}`,createdAt:ref.createdAt||"",tone:"violet"}));
      else if(data.parentCounselorLastNotice?.message)rows.push({id:`notice-${match.subjectKey}-${data.parentCounselorLastNotice.referralId||"latest"}`,kind:"referral",subject,title:data.parentCounselorLastNotice.title||"إحالة للمرشد الطلابي",text:data.parentCounselorLastNotice.message,meta:data.parentCounselorLastNotice.teacherName||match.teacherName,createdAt:data.parentCounselorLastNotice.createdAt||"",tone:"violet"});
      const active=normalizeGradePlan(data.gradePlan);if(active){const deductions=activeDeductions(data,active);if(deductions.length){const total=deductions.reduce((sum,item)=>sum+Number(item.amount||0),0);rows.push({id:`deduction-${match.subjectKey}`,kind:"alert",subject,title:"تنبيه تحصيلي",text:`يوجد خصم معتمد بمقدار ${ar(total)} درجة في هذه المادة.`,meta:"التحصيل العلمي",createdAt:"",tone:"gold"});}}
      const attendance=data.attendanceSummary;const attendanceDay=attendance?.latestDayCounts||attendance;if(Number(attendanceDay?.absent||0)>0||Number(attendanceDay?.late||0)>0||Number(attendanceDay?.escaped||0)>0)rows.push({id:`attendance-${match.subjectKey}`,kind:"alert",subject,title:"آخر سجل حضور وانضباط",text:`الغياب ${ar(Number(attendanceDay?.absent||0))} • التأخر ${ar(Number(attendanceDay?.late||0))} • الهروب ${ar(Number(attendanceDay?.escaped||0))}`,meta:attendance?.latestDate?`سجل ${attendance.latestDate}`:"متابعة الانضباط",createdAt:attendance?.latestDate||"",tone:"red"});
    });
    return rows.sort((a,b)=>String(b.createdAt||"").localeCompare(String(a.createdAt||"")));
  },[matches]);

  if(!matches.length){return <StudentEntry code={accessCode} loading={loading} message={message} destination={entryDestination} motionEnabled={motionEnabled} onMotionToggle={()=>setMotionEnabled(value=>!value)} onDestinationChange={setEntryDestination} onCodeChange={value=>setAccessCode(normalizeStudentCode(value))} onSubmit={submit}/>;}

  if(subjectGate||!selectedKey)return <main className={`student-current-gate ${accessCode.startsWith("MT")?"middle-girls-theme":""}`} data-motion={motionEnabled?"on":"off"} dir="rtl">
    <div className="student-scene" aria-hidden="true"/>
    <section className="scg-shell">
      <header className="scg-header">
        <div className="scg-brand scg-brand-lock">
          <div className="scg-logos"><img src="/icons/altahdheeb-school-logo.svg" alt="مدارس التهذيب"/><img src="/icons/bait-almawhiba-192.png" alt="شعار المنصة"/></div>
          <span><strong>منصة بيت الموهبة والإبداع</strong><small>بوابة الطالب وولي الأمر</small></span>
        </div>
        <div className="scg-account">
          <div className="scg-student"><img src={accessCode.startsWith("MT")?"/student/student-avatar.svg":AVATAR} alt=""/><span><strong>{studentName}</strong><b>{className}</b></span><button onClick={()=>speakWelcome(studentName)} title="تشغيل الترحيب" aria-label="تشغيل الترحيب">🔊</button></div>
          <button className="scg-logout" onClick={logout}><span aria-hidden="true">↪</span> تسجيل الخروج</button>
        </div>
      </header>
      <div className="scg-content">
        <section className="scg-title"><h1>اختر مادتك الدراسية</h1><p>{entryDestination==="home"?"تابع درجاتك وحضورك وملاحظات معلمك في كل مادة.":`اختر المادة للانتقال إلى ${({grades:"التحصيل والدرجات",discipline:"الحضور والانضباط",notes:"الملاحظات والتقارير",certificate:"الشهادات والإنجازات"})[entryDestination]}.`}</p></section>
        {scored.length>0&&<section className="lahoni-student-awards" aria-label="أوسمة التحفيز التعليمي">
          <strong>🏆 أوسمة تقدمك الدراسي</strong><div>{scored.filter(item=>item.completion>=80&&item.percentage>=90).map(item=><span key={item.match.subjectKey} title={item.match.subjectLabel}>🥇 وسام التفوق · {item.match.subjectLabel}</span>)}{scored.filter(item=>item.completion>=80&&item.percentage>=75&&item.percentage<90).map(item=><span key={item.match.subjectKey}>⭐ وسام الإنجاز · {item.match.subjectLabel}</span>)}{!scored.some(item=>item.completion>=80&&item.percentage>=75)&&<small>استمر في التعلم ورصد أعمالك لتظهر أوسمتك عند تحقيقها.</small>}</div>
        </section>}
        <div className="scg-section-heading"><h2>موادي الدراسية</h2><span>{ar(metrics.length)} مادة</span></div>
        {message&&<p role="alert" className="scl-error">{message}</p>}
        <div className="scg-subjects">
          {metrics.map(item=><button className="scg-subject-card" key={item.match.subjectKey} disabled={Boolean(subjectLoading)} aria-busy={subjectLoading===item.match.subjectKey} onClick={()=>void chooseSubject(item.match.subjectKey)}>
            <div className="scg-card-top"><i aria-hidden="true">{subjectSymbol(item.match.subjectKey)}</i><span className="scg-subject-info"><b>{item.match.subjectLabel}</b><em>{subjectLoading===item.match.subjectKey?"جارٍ تحميل التفاصيل…":item.match.teacherName}</em></span><span className="scg-card-arrow" aria-hidden="true">←</span></div>
            <div className="scg-card-bottom"><div className={`scg-score ${!item.hasData?"scg-score-pending":item.percentage>=80?"scg-score-high":item.percentage>=70?"scg-score-good":"scg-score-low"}`}><strong>{item.hasData?`${ar(item.percentage)}٪`:"—"}</strong><small>{statusLabel(item)}</small></div>{item.hasData?<div className="scg-progress" aria-hidden="true"><span style={{"--p":`${item.percentage}%`} as CSSProperties}/></div>:<span className="scg-pending-indicator">لم ترصد الدرجة بعد</span>}</div>
          </button>)}
        </div>
      </div>
    </section>
  </main>;

  if(!selectedMetric)return null;
  const plan=selectedMetric.plan;const result=selectedMetric.result;const sections=result?.sections||[];const dimensions=result?.dimensions||[];
  const nav:Array<{key:StudentView;label:string;hint:string;icon:string;count?:number}>=[{key:"home",label:"الرئيسية",hint:"موجز تقدمي",icon:"🏠"},{key:"grades",label:"تحصيلي",hint:"درجاتي وتقريري",icon:"📘"},{key:"discipline",label:"انضباطي",hint:"حضوري وغيابي",icon:"🏆"},{key:"notes",label:"ملاحظاتي",hint:"المعلم والمرشد",icon:"💬",count:feed.length},{key:"certificate",label:"شهادتي",hint:"اطبع إنجازي",icon:"🎓"}];
  const bestSubject=[...metrics].filter(m=>m.hasData).sort((a,b)=>b.percentage-a.percentage)[0];
  const attendance=selectedMetric.match.data.attendanceSummary;
  const attendanceEvents=attendance?.events||[];
  const visibleAttendanceEvents=attendanceFilter==="all"?attendanceEvents:attendanceEvents.filter(event=>event.status===attendanceFilter);
  const visibleFeed=feedFilter==="all"?feed:feed.filter(item=>item.kind===feedFilter);
  const certificateAllSelected=sections.length>0&&sections.every((section:any)=>certificateSections.includes(section.id));

  const firstName=studentName.split(" ")[0];
  const weakSection=[...sections].filter((x:any)=>x.recordedMaximum>0).sort((a:any,b:any)=>a.percentage-b.percentage)[0];
  const strongSection=[...sections].filter((x:any)=>x.recordedMaximum>0).sort((a:any,b:any)=>b.percentage-a.percentage)[0];
  const go=(key:StudentView)=>{if(window.matchMedia("(max-width:650px)").matches)window.scrollTo({top:0,behavior:"auto"});setView(key);if(key==="notes")void hydrateNotes();requestAnimationFrame(()=>stageRef.current?.querySelectorAll(".dc-home,.ob-page").forEach(el=>{el.scrollTop=0}));};
  const openGradeUnit=(id:string)=>{pendingGradeUnit.current=id;go("grades");};
  async function runCertificateAction(action:"print"|"pdf"){
    if(certificateAction||!certificateSections.length)return;
    setCertificateAction(action);setCertificateError("");
    try{if(action==="pdf")await downloadStudentCertificates();else await printStudentCertificates();}
    catch{setCertificateError("تعذّر تجهيز الشهادة. يرجى المحاولة مرة أخرى.");}
    finally{setCertificateAction(null);}
  }
  return <main className="dc-shell student-adventure-shell" data-view={view} data-motion={motionEnabled?"on":"off"} dir="rtl">
    <div className="dc-scene" aria-hidden="true"/>
    <header className="dc-sidebar dc-adventure-header">
      <div className="dc-adventure-topline">
        <div className="dc-brand">
          <span className="dc-logos"><img src="/icons/altahdheeb-school-logo.svg" alt="مدارس التهذيب"/><img src="/icons/bait-almawhiba-192.png" alt="شعار المنصة"/></span>
          <span className="dc-brand-text"><strong>منصة بيت الموهبة والإبداع</strong><small>بوابة الطالب الأكاديمية</small></span>
        </div>
        <div className="dc-welcome"><h1>مرحبًا، {firstName} <span className="dc-wave" aria-hidden="true">👋</span></h1><small>{selectedMetric.match.subjectLabel} • المعلم: {selectedMetric.match.teacherName} • {compactDate()}</small></div>
        <div className="dc-adventure-account">
          <button type="button" className="dc-motion-toggle" aria-label={motionEnabled?"إيقاف الحركة":"تشغيل الحركة"} aria-pressed={motionEnabled} title={motionEnabled?"إيقاف الحركة":"تشغيل الحركة"} onClick={()=>setMotionEnabled(value=>!value)}><span aria-hidden="true">{motionEnabled?"✦":"◌"}</span><small>الحركة</small></button>
          <div className="dc-student"><img src={accessCode.startsWith("MT")?"/student/student-avatar.svg":AVATAR} alt="رمز الطالب الكرتوني"/><span><strong>{studentName}</strong><small>{className}</small></span></div>
          <button type="button" className="dc-exit" onClick={logout} aria-label="تسجيل الخروج" title="تسجيل الخروج"><span aria-hidden="true">↪</span><small>خروج</small></button>
        </div>
      </div>
      <nav className="dc-nav" aria-label="أقسام بوابة الطالب">
        {nav.map(item=><button type="button" key={item.key} className={`dc-tab tab-${item.key} ${view===item.key?"active":""}`} aria-current={view===item.key?"page":undefined} onClick={()=>go(item.key)}><i className="dc-nav-art" aria-hidden="true">{item.icon}</i><span className="dc-nav-caption">{item.label}</span>{typeof item.count==="number"&&item.count>0?<em>{ar(item.count)}</em>:null}</button>)}
        <button type="button" className="dc-tab tab-subjects plain" onClick={()=>setSubjectGate(true)}><i className="dc-nav-art" aria-hidden="true">📚</i><span className="dc-nav-caption">المواد</span></button>
      </nav>
    </header>
    <div className="dc-main">
      <section className="ob-stage" ref={stageRef}>
      {view==="home"&&<div className="dc-home">
        <section className="dc-hero">
          <div className="dc-hero-text">
            <h2>رحلتك التعليمية</h2>
            <p>{plan?<>اكتمال رصد خطة {selectedMetric.match.subjectLabel}: <b dir="ltr">{pct(selectedMetric.completion)}</b></>:"بانتظار اعتماد خطة التحصيل من المعلم."}</p>
            <button onClick={()=>go("grades")}>عرض خطة التحصيل <span aria-hidden="true">←</span></button>
          </div>
          <button type="button" className="dc-ring" onClick={()=>go("grades")} aria-label="عرض تحصيل المادة" style={{"--p":`${selectedMetric.hasData?Math.max(0,Math.min(100,selectedMetric.percentage)):0}%`} as CSSProperties}><span><b dir="ltr">{selectedMetric.hasData?pct(selectedMetric.percentage):"—"}</b><small>تحصيل المادة</small></span></button>
          <div className="dc-hero-art" aria-hidden="true"><span className="dc-spark spark-one">✦</span><span className="dc-spark spark-two">✧</span><span className="dc-spark spark-three">✧</span></div>
        </section>

        <section className="dc-kpi-grid" aria-label="مؤشرات تقدمي">
          <button className="dc-metric-card metric-grade" onClick={()=>go("grades")}>
            <div className="dc-metric-top"><i aria-hidden="true">⭐</i><span>التحصيل العلمي</span><b dir="ltr">{selectedMetric.hasData?pct(selectedMetric.percentage):"—"}</b></div>
            <small>{selectedMetric.hasData?`${gradeWord(selectedMetric.percentage)} · ${ar(selectedMetric.earned)} من ${ar(selectedMetric.maximum)}`:"بانتظار رصد الدرجات"}</small>
          </button>
          <button className="dc-metric-card metric-discipline" onClick={()=>go("discipline")}>
            <div className="dc-metric-top"><i aria-hidden="true">🏆</i><span>الحضور والانضباط</span><b dir="ltr">{typeof attendance?.disciplineRate==="number"?pct(attendance.disciplineRate):"—"}</b></div>
            <small>{attendance?`حضور ${ar(Number(attendance.present||0))} · غياب ${ar(Number(attendance.absent||0))} · تأخر ${ar(Number(attendance.late||0))}`:"لا يوجد سجل حضور بعد"}</small>
          </button>
          <button className="dc-metric-card metric-notes" onClick={()=>go("notes")}>
            <div className="dc-metric-top"><i aria-hidden="true">💬</i><span>ملاحظاتي</span><b dir="ltr">{ar(feed.length)}</b></div>
            <small>{feed[0]?feed[0].title:"لا توجد ملاحظات مسجلة"}</small>
          </button>
        </section>

        <section className="dc-card dc-units-card">
          <header><div><h3>محطات {selectedMetric.match.subjectLabel}</h3><small>اختر الوحدة لاستكشاف درجاتك</small></div><button onClick={()=>go("grades")}>كل التفاصيل <span aria-hidden="true">←</span></button></header>
          {sections.length?<div className="dc-unit-list">
            {sections.map((section:any,index:number)=><button type="button" key={section.id} className={`dc-unit-tile tone-${index%5}`} onClick={()=>openGradeUnit(String(section.id))} title="عرض تفاصيل الوحدة">
              <div className="dc-unit-top"><i className={`adventure-station-art station-${index%5}`} aria-hidden="true"/><em dir="ltr">{section.recordedMaximum>0?pct(section.percentage||0):"—"}</em></div><div className="dc-unit-label"><strong>{section.label}</strong><small>{section.recordedMaximum>0?`${ar(section.earned)} من ${ar(section.maximum)}`:"بانتظار الرصد"}</small></div>
              <u aria-hidden="true"><b style={{width:`${section.recordedMaximum>0?Math.min(100,Math.max(0,Number(section.percentage)||0)):0}%`}}/></u><span className="dc-unit-action">استكشف الوحدة <span aria-hidden="true">←</span></span>
            </button>)}
          </div>:<p className="dc-unit-empty">لم تعتمد خطة تحصيل لهذه المادة حتى الآن.</p>}
        </section>
        {(strongSection||weakSection)&&<section className="dc-coach" aria-label="خطوات تقدمي">
          {strongSection&&<div className="dc-coach-strength"><i aria-hidden="true">✦</i><div><strong>نقطة قوتك</strong><p>{strongSection.label} · {pct(strongSection.percentage)}</p></div></div>}
          {weakSection&&weakSection!==strongSection&&<div className="dc-coach-next"><i aria-hidden="true">↗</i><div><strong>خطوتك القادمة</strong><p>ركّز على {weakSection.label} · {pct(weakSection.percentage)}</p></div></div>}
        </section>}
      </div>}

      {view==="grades"&&<div className="ob-page ob-grades adventure-detail-page">
        <header className="ob-page-head adventure-detail-head"><div className="adventure-detail-title"><i className="adventure-detail-art art-grades" aria-hidden="true"/><div><small>تحصيلي</small><h1>{selectedMetric.match.subjectLabel} مع المعلم {selectedMetric.match.teacherName}</h1></div></div><div className="ob-orb adventure-detail-score"><b dir="ltr">{selectedMetric.hasData?ar(selectedMetric.earned):"—"}</b><span>من {ar(selectedMetric.maximum)} • {selectedMetric.hasData?pct(selectedMetric.percentage):"بانتظار الرصد"}</span></div></header>
        {!plan?<div className="ob-empty adventure-empty">لم يعتمد المعلم خطة تحصيل لهذه المادة حتى الآن.</div>:<>
        <div className="ob-grade-grid adventure-grade-grid adventure-game-grid">{sections.map((section:any,index:number)=>{
          const sectionId=String(section.id);
          const selectedItem=activeAssessment?.sectionId===sectionId?section.items.find((entry:any)=>String(entry.key)===activeAssessment?.itemKey):null;
          return <article key={section.id} className={`ob-tile adventure-grade-card adventure-game-card tone-${index%5}`} data-student-grade-unit={sectionId} tabIndex={-1}>
            <header className="adventure-game-header">
              <i className={`adventure-station-art station-${index%5}`} aria-hidden="true"/>
              <div className="adventure-game-title"><h2>{section.label}</h2><small>الدرجة <b dir="ltr">{ar(section.earned)} / {ar(section.maximum)}</b></small></div>
              <div className="adventure-unit-wheel" style={{"--assessment-p":`${section.recordedMaximum?Math.min(100,Math.max(0,Number(section.percentage)||0)):0}%`} as CSSProperties}><span dir="ltr">{section.recordedMaximum>0?pct(section.percentage):"—"}</span></div>
            </header>
            <div className="adventure-assessment-grid">
              {section.items.map((item:any)=>{
                const visual=assessmentVisual(String(item.item.label||""));
                const isSelected=activeAssessment?.sectionId===sectionId&&activeAssessment?.itemKey===String(item.key);
                const percentage=item.recorded&&item.maximum?Math.min(100,Math.max(0,Number(item.counted)/Number(item.maximum)*100||0)):0;
                return <button type="button" key={item.key} className={`adventure-assessment-tile assess-${visual.tone} ${item.recorded?"recorded":"pending"} ${isSelected?"selected":""}`} aria-expanded={isSelected} aria-label={`تفاصيل ${item.item.label}: ${item.recorded?ar(item.value):"بانتظار الرصد"} من ${ar(item.maximum)}`} onClick={()=>setActiveAssessment(current=>current?.sectionId===sectionId&&current?.itemKey===String(item.key)?null:{sectionId,itemKey:String(item.key)})}>
                  <span className="adventure-assessment-top"><i className={visual.art} aria-hidden="true"/><span className="adventure-assessment-state" title={item.recorded?"تم الرصد":"بانتظار الرصد"}>{item.recorded?"✓":"•"}</span></span>
                  <strong className="adventure-assessment-label">{item.item.label}</strong>
                  <span className="adventure-assessment-score" dir="ltr"><b>{item.recorded?ar(item.value):"—"}</b><small>/ {ar(item.maximum)}</small></span>
                  <span className="adventure-assessment-meter" aria-hidden="true"><span style={{width:`${percentage}%`}}/></span>
                  <span className="adventure-assessment-cue">{item.recorded?"عرض التفاصيل":"بانتظار الرصد"}<span aria-hidden="true">{isSelected?"−":"←"}</span></span>
                </button>;
              })}
            </div>
            {selectedItem&&<div className="adventure-assessment-inspection" role="status">
              <div><strong>{selectedItem.item.label}</strong><small>{selectedItem.recorded?"تفاصيل الدرجة المرصودة":"لم يرصد المعلم الدرجة بعد"}</small></div>
              <dl><div><dt>الدرجة</dt><dd dir="ltr">{selectedItem.recorded?ar(selectedItem.value):"—"}</dd></div><div><dt>من</dt><dd dir="ltr">{ar(selectedItem.maximum)}</dd></div><div><dt>نسبة الاحتساب</dt><dd dir="ltr">{selectedItem.recorded?pct(selectedItem.maximum?selectedItem.counted/selectedItem.maximum*100:0):"—"}</dd></div></dl>
            </div>}
          </article>;
        })}</div>
        {dimensions.length>0&&<section className="ob-tile ob-dimensions adventure-dimensions"><header><h2>📊 مؤشرات عناصر التقييم</h2></header><div>{dimensions.map((d:any)=><article key={d.key}><span>{d.label}</span><b dir="ltr">{pct(d.percentage)}</b><u><b style={{width:`${Math.min(100,Math.max(0,Number(d.percentage)||0))}%`}}/></u><small>{ar(d.earned)} من {ar(d.maximum)}</small></article>)}</div></section>}
        </>}
        {selectedMetric.deducted>0&&<aside className="ob-alert">خصم معتمد: تم تطبيق خصم قدره {ar(selectedMetric.deducted)} درجة على النتيجة الحالية.</aside>}
      </div>}

      {view==="discipline"&&<div className="ob-page adventure-detail-page adventure-discipline">
        <header className="ob-page-head adventure-detail-head"><div className="adventure-detail-title"><i className="adventure-detail-art art-discipline" aria-hidden="true"/><div><small>انضباطي</small><h1>سجل الحضور والانضباط</h1></div></div><div className="ob-orb adventure-detail-score"><b dir="ltr">{typeof attendance?.disciplineRate==="number"?pct(attendance.disciplineRate):"—"}</b><span>مؤشر الانضباط</span></div></header>
        <section className="ob-stat-row adventure-stat-grid" aria-label="مؤشرات الحضور والانضباط">
          <article className="adventure-stat stat-teal"><i className="adventure-status-art status-art-present" aria-hidden="true"/><span>حضور</span><b>{ar(Number(attendance?.present||0))}</b></article>
          {([{status:"absent",label:"غياب",tone:"red"},{status:"late",label:"تأخر",tone:"gold"},{status:"excused",label:"استئذان",tone:"violet"},{status:"escaped",label:"هروب",tone:"pink"}] as const).map(item=><button type="button" key={item.status} className={`adventure-stat stat-${item.tone} ${attendanceFilter===item.status?"selected":""}`} aria-pressed={attendanceFilter===item.status} onClick={()=>setAttendanceFilter(current=>current===item.status?"all":item.status)}><i className={`adventure-status-art status-art-${item.status}`} aria-hidden="true"/><span>{item.label}</span><b>{ar(Number(attendance?.[item.status]||0))}</b></button>)}
        </section>
        <section className="ob-tile ob-events adventure-record-panel">
          <header className="adventure-panel-head"><div><h2>سجل الحالات</h2><small>إجمالي الحصص: {ar(Number(attendance?.total||0))} • آخر تحديث: {attendance?.latestDate||"لا يوجد سجل بعد"}</small></div><div className="adventure-panel-actions"><span>{ar(visibleAttendanceEvents.length)} حالة</span><button type="button" aria-pressed={attendanceFilter==="all"} onClick={()=>setAttendanceFilter("all")}>عرض الكل</button></div></header>
          <div className="ob-table adventure-event-list" role="table" aria-label="سجل حالات الانضباط">
            <div className="head" role="row"><span role="columnheader" className="cell-day">اليوم</span><span role="columnheader" className="cell-date">التاريخ</span><span role="columnheader" className="cell-period">الحصة</span><span role="columnheader" className="cell-status">الحالة</span></div>
            {visibleAttendanceEvents.map((event,index)=>{const labels:Record<AttendanceEvent["status"],string>={absent:"غياب",late:"تأخر",excused:"استئذان",escaped:"هروب"};const d=new Date(`${event.date}T12:00:00`);const day=Number.isNaN(d.getTime())?"—":new Intl.DateTimeFormat("ar-SA-u-nu-latn",{weekday:"long",timeZone:"Asia/Riyadh"}).format(d);return <div key={`${event.date}-${event.status}-${index}`} className={`adventure-event event-${event.status}`} role="row"><span role="cell" className="cell-day">{day}</span><span role="cell" className="cell-date" dir="ltr">{event.date}</span><span role="cell" className="cell-period">{event.period?`الحصة ${ar(event.period)}`:"—"}</span><span role="cell" className={`cell-status status-${event.status}`}><i className={`adventure-status-art status-art-${event.status}`} aria-hidden="true"/>{labels[event.status]}</span></div>})}
          </div>
          {!visibleAttendanceEvents.length&&<p className="ob-empty adventure-empty">{attendanceFilter==="all"?"لا توجد حالات غياب أو تأخر أو استئذان أو هروب مسجلة.":"لا توجد حالات من النوع المحدد."}</p>}
        </section>
      </div>}

      {view==="notes"&&<div className="ob-page adventure-detail-page adventure-notes">
         {notesLoading&&<p className="adventure-loading" role="status">جارٍ تحديث ملاحظات جميع المواد…</p>}{notesError&&<p className="ob-alert" role="alert">{notesError}</p>}
        <header className="ob-page-head adventure-detail-head"><div className="adventure-detail-title"><i className="adventure-detail-art art-notes" aria-hidden="true"/><div><small>ملاحظاتي • المعلم والمرشد</small><h1>مركز المتابعة الخاص بك</h1></div></div><div className="ob-orb adventure-detail-score"><b>{ar(feed.length)}</b><span>إجمالي السجل</span></div></header>
        <section className="ob-stat-row three adventure-stat-grid" aria-label="تصفية الملاحظات">
          {([{kind:"referral",label:"إحالات المرشد",tone:"violet",icon:"excused"},{kind:"note",label:"ملاحظات المعلمين",tone:"teal",icon:"note"},{kind:"alert",label:"تنبيهات المتابعة",tone:"gold",icon:"warning"}] as const).map(item=><button type="button" key={item.kind} className={`adventure-stat stat-${item.tone} ${feedFilter===item.kind?"selected":""}`} aria-pressed={feedFilter===item.kind} onClick={()=>setFeedFilter(current=>current===item.kind?"all":item.kind)}><i className={`adventure-status-art status-art-${item.icon}`} aria-hidden="true"/><span>{item.label}</span><b>{ar(feed.filter(entry=>entry.kind===item.kind).length)}</b></button>)}
        </section>
        <section className="adventure-record-panel adventure-feed-panel">
          <header className="adventure-panel-head"><div><h2>سجل المتابعة</h2></div><div className="adventure-panel-actions"><span>{ar(visibleFeed.length)} سجل</span><button type="button" aria-pressed={feedFilter==="all"} onClick={()=>setFeedFilter("all")}>عرض الكل</button></div></header>
          {visibleFeed.length?<div className="ob-feed adventure-feed-grid">{visibleFeed.map(item=><article key={item.id} className={`ob-tile adventure-feed-card ${item.tone}`}>
            <header className="adventure-feed-top"><i className={`adventure-status-art status-art-${item.kind==="referral"?"excused":item.kind==="note"?"note":"warning"}`} aria-hidden="true"/><div><span>{item.kind==="referral"?"المرشد الطلابي":item.kind==="note"?"ملاحظة تعليمية":"تنبيه متابعة"}</span><strong>{item.subject}</strong></div><small>{feedDate(item.createdAt)}</small></header>
            <div className="adventure-feed-message"><h2>{item.title}</h2><p>{item.text}</p></div><footer><span>{item.meta}</span></footer>
          </article>)}</div>:<div className="ob-empty adventure-empty">{feedFilter==="all"?"لا توجد ملاحظات أو تنبيهات أو إحالات مسجلة حاليًا.":"لا توجد سجلات من النوع المحدد."}</div>}
        </section>
      </div>}

      {view==="certificate"&&<div className="ob-page student-certificate-view adventure-detail-page adventure-certificate">
        <header className="ob-page-head adventure-detail-head"><div className="adventure-detail-title"><i className="adventure-detail-art art-certificate" aria-hidden="true"/><div><small>شهادتي</small><h1>شهادة {selectedMetric.match.subjectLabel}</h1></div></div>
          <div className="student-cert-actions">
            <button className="ob-print" onClick={()=>void runCertificateAction("print")} disabled={!certificateSections.length||!!certificateAction} aria-busy={certificateAction==="print"}>{certificateAction==="print"?"جارٍ تجهيز الطباعة…":"طباعة الشهادة"}</button>
            <button className="student-cert-pdf-button" onClick={()=>void runCertificateAction("pdf")} disabled={!certificateSections.length||!!certificateAction} aria-busy={certificateAction==="pdf"}>{certificateAction==="pdf"?"جارٍ تجهيز PDF…":"تحميل PDF"}</button>
          </div>
        </header>
        {certificateError&&<p className="ob-alert" role="alert">{certificateError}</p>}
        <section className="adventure-cert-controls"><header className="adventure-panel-head"><div><h2>اختر الوحدات للشهادة</h2></div><div className="adventure-panel-actions"><span>{ar(certificateSections.length)} مختارة</span><button type="button" disabled={!sections.length} onClick={()=>setCertificateSections(certificateAllSelected?[]:sections.map((section:any)=>section.id))}>{certificateAllSelected?"إلغاء التحديد":"تحديد الكل"}</button></div></header><div className="ob-cert-picks adventure-cert-picks">{sections.map((section:any,index:number)=><label key={section.id} className={`tone-${index%5} ${certificateSections.includes(section.id)?"chosen":""}`}>
          <i className={`adventure-station-art station-${index%5}`} aria-hidden="true"/>
          <span><strong>{section.label}</strong></span>
          <input type="checkbox" aria-label={`اختيار ${section.label}`} checked={certificateSections.includes(section.id)} onChange={e=>setCertificateSections(current=>e.target.checked?[...current,section.id]:current.filter(id=>id!==section.id))}/>
        </label>)}</div></section>
        {certificateSections.length>0&&<header className="adventure-cert-preview-heading"><i className="adventure-detail-art art-certificate" aria-hidden="true"/><div><h2>معاينة الشهادات</h2><small>كل شهادة في صفحة A4 مستقلة</small></div><span>{ar(certificateSections.length)} شهادة</span></header>}
        <div className="student-cert-print">{sections.filter((section:any)=>certificateSections.includes(section.id)).map((section:any)=><article className="student-cert-sheet" key={section.id} data-dense={section.items.length>12?"true":"false"} dir="rtl">
          <header className="student-cert-header">
            <img src="/icons/altahdheeb-school-logo.svg" alt="مدارس التهذيب"/>
            <div><small>مدارس التهذيب · منصة بيت الموهبة والإبداع</small><h2>شهادة التحصيل والانضباط</h2><p>{selectedMetric.match.subjectLabel} · {section.label}</p></div>
            <img src="/icons/bait-almawhiba-192.png" alt="شعار منصة بيت الموهبة والإبداع"/>
          </header>
          <div className="student-cert-identity">
            <div><small>اسم الطالب</small><b>{studentName}</b></div>
            <div><small>الصف / الفصل</small><b>{className}</b></div>
            <div><small>المادة</small><b>{selectedMetric.match.subjectLabel}</b></div>
            <div><small>المعلم</small><b>{selectedMetric.match.teacherName}</b></div>
          </div>
          <div className="student-cert-achievement">
            <div className="student-cert-percentage"><b dir="ltr">{section.recordedMaximum?pct(section.percentage):"—"}</b><small>نسبة التحصيل</small></div>
            <div className="student-cert-achievement-text"><h3>{section.recordedMaximum?gradeWord(section.percentage):"بانتظار الرصد"}</h3><div className="student-cert-grade-metrics"><div><small>الدرجة</small><b>{ar(section.earned)} من {ar(section.maximum)}</b></div><div><small>الدرجات المرصودة</small><b>{ar(section.recordedMaximum)} من {ar(section.maximum)}</b></div><div><small>خصومات المادة</small><b>{ar(selectedMetric.deducted)}</b></div></div></div>
          </div>
          <div className="student-cert-evaluation">
            <h3>عناصر التقييم</h3>
            <table className="student-cert-table"><colgroup><col className="cert-col-name"/><col className="cert-col-grade"/><col className="cert-col-max"/><col className="cert-col-percentage"/></colgroup><thead><tr><th scope="col">عنصر التقييم</th><th scope="col">الدرجة</th><th scope="col">من</th><th scope="col">النسبة</th></tr></thead><tbody>
              {section.items.map((item:any)=><tr key={item.key}><td>{item.item.label}</td><td>{item.recorded?ar(item.counted):"—"}</td><td>{ar(item.maximum)}</td><td dir="ltr">{item.recorded?pct(item.maximum?item.counted/item.maximum*100:0):"لم يرصد"}</td></tr>)}
            </tbody></table>
          </div>
          <div className="student-cert-attendance">
            <h3>الحضور والانضباط في المادة</h3>
            <div className="student-cert-attendance-grid">
              <div className="cert-present"><small>حضور</small><b>{ar(Number(attendance?.present||0))}</b></div>
              <div className="cert-absent"><small>غياب</small><b>{ar(Number(attendance?.absent||0))}</b></div>
              <div className="cert-late"><small>تأخر</small><b>{ar(Number(attendance?.late||0))}</b></div>
              <div className="cert-excused"><small>استئذان</small><b>{ar(Number(attendance?.excused||0))}</b></div>
              <div className="cert-escaped"><small>هروب</small><b>{ar(Number(attendance?.escaped||0))}</b></div>
            </div>
            {!attendance&&<small className="student-cert-no-attendance">لا يوجد سجل حضور مرصود لهذه المادة حتى الآن.</small>}
          </div>
          <footer className="student-cert-footer">
            <div className="student-cert-issue"><small>تاريخ الإصدار</small><b>{compactDate()}</b><p>وفق خطة التحصيل المعتمدة لدى المعلم.</p></div>
            <div className="student-cert-seal" aria-label="ختم منصة بيت الموهبة والإبداع"><span>ختم المنصة</span><img src="/icons/bait-almawhiba-192.png" alt=""/><b>منصة بيت الموهبة والإبداع</b><small>سجل الطالب</small></div>
            <div className="student-cert-teacher"><small>معلم المادة</small><b>{selectedMetric.match.teacherName}</b><span>{selectedMetric.match.subjectLabel}</span></div>
          </footer>
        </article>)}</div>
        {!certificateSections.length&&<div className="ob-empty">اختر وحدة أو فترة واحدة على الأقل لعرض الشهادة. تُطبع كل شهادة في صفحة A4 مستقلة.</div>}
      </div>}
      </section>

    </div>
  </main>;
}
