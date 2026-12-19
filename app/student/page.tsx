"use client";

import { FormEvent, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { preload } from "react-dom";
import { calculateGradePlanResult, normalizeGradePlan, type GradePlan, type GradeValueMap } from "../../lib/grade-plan";
import "./student-design-c.css";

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
const AVATAR="/student/student-avatar.svg";
const ar=(value:number)=>new Intl.NumberFormat("ar-SA-u-nu-latn",{maximumFractionDigits:2}).format(Number.isFinite(value)?value:0);
const pct=(v:number)=>`${ar(Math.round(v))}%`;
const gradeWord=(value:number)=>value>=90?"ممتاز":value>=80?"جيد جدًا":value>=70?"جيد":value>=60?"مقبول":"يحتاج دعمًا";
const PROFILE_CACHE_TTL_MS=60*1000;
const profileCache=new Map<string,{expiresAt:number;match:Match}>();
const profileInflight=new Map<string,Promise<Match>>();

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
function compactDate(){return new Intl.DateTimeFormat("ar-SA-u-nu-latn",{year:"numeric",month:"long",day:"numeric",timeZone:"Asia/Riyadh"}).format(new Date());}
function feedDate(value:string){if(!value)return"بدون تاريخ";const date=new Date(value);if(Number.isNaN(date.getTime()))return value;return new Intl.DateTimeFormat("ar-SA-u-nu-latn",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Riyadh"}).format(date);}

export default function StudentPage(){
  preload("/student-login-background.png.png",{as:"image",fetchPriority:"high"});
  const [accessCode,setAccessCode]=useState("");const [message,setMessage]=useState("");const [loading,setLoading]=useState(false);
  const [matches,setMatches]=useState<Match[]>([]);const [selectedKey,setSelectedKey]=useState("");const [subjectGate,setSubjectGate]=useState(false);const [view,setView]=useState<StudentView>("home");const [certificateSections,setCertificateSections]=useState<string[]>([]);const automaticLoginStarted=useRef(false);const stageRef=useRef<HTMLElement>(null);

  async function hydrate(match:Match,force=false){const key=`${match.teacherId}:${match.subjectKey}:${match.id}`;const cached=profileCache.get(key);if(!force&&cached&&cached.expiresAt>Date.now())return cached.match;const pending=profileInflight.get(key);if(pending)return pending;const request=(async()=>{try{const response=await fetch("/api/student/profile",{headers:{Authorization:`Bearer ${match.accessToken}`},cache:"default"});const payload=await response.json().catch(()=>({}));const next=response.ok&&payload.data?{...match,data:payload.data as StudentRecord}:match;profileCache.set(key,{expiresAt:Date.now()+PROFILE_CACHE_TTL_MS,match:next});return next;}catch{return match;}finally{profileInflight.delete(key);}})();profileInflight.set(key,request);return request;}
  function speakWelcome(name:string){try{if(!("speechSynthesis" in window))return;window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(`مرحبًا ${name}. أهلًا بك في بوابة أستاذ لحوني التعليمية. نتمنى لك يومًا دراسيًا مميزًا.`);utterance.lang="ar-SA";utterance.rate=.94;utterance.pitch=1;window.speechSynthesis.speak(utterance);}catch{}}
  async function hydrateAll(raw:Match[],force=false){const enriched=await Promise.all(raw.map(match=>hydrate(match,force)));setMatches(current=>current.length?enriched:current);}
  async function lookup(value:string,allowVoice=true){const code=normalizeStudentCode(value);setMessage("");if(!CODE_PATTERN.test(code))return setMessage("أدخل كود الطالب الصحيح: TH للثانوي أو MT للمتوسط.");setLoading(true);try{const response=await fetch("/api/student/lookup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({accessCode:code}),cache:"default"});const payload=await response.json().catch(()=>({}));if(!response.ok){setMessage(payload.message||"تعذر الدخول بكود الطالب.");return;}const raw=Array.isArray(payload.matches)?payload.matches as Match[]:[];if(!raw.length)return setMessage("لا توجد مواد مرتبطة بهذا الطالب حتى الآن.");setAccessCode(code);const cachedRaw=raw.map(match=>{const key=`${match.teacherId}:${match.subjectKey}:${match.id}`;const cached=profileCache.get(key);return cached&&cached.expiresAt>Date.now()?cached.match:match;});setMatches(cachedRaw);setSelectedKey("");setView("home");setSubjectGate(true);setLoading(false);const knownName=cachedRaw[0]?.data?.name||"طالبنا";if(allowVoice)window.setTimeout(()=>speakWelcome(knownName),120);void hydrateAll(cachedRaw);}catch{setMessage("تعذر الاتصال بالبوابة الآن.");}finally{setLoading(false);}}
  function submit(event:FormEvent){event.preventDefault();void lookup(accessCode,true);}
  function chooseSubject(key:string){setSelectedKey(key);setCertificateSections([]);setSubjectGate(false);setView("home");window.scrollTo({top:0,behavior:"auto"});const match=matches.find(item=>item.subjectKey===key);if(match)void hydrate(match,false).then(next=>setMatches(current=>current.map(item=>item.subjectKey===key?next:item)));}
  function logout(){try{window.speechSynthesis?.cancel();}catch{}setMatches([]);setSelectedKey("");setSubjectGate(false);setView("home");setAccessCode("");setMessage("");}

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

  if(!matches.length)return <main className="student-current-login" dir="rtl"><div className="student-scene"/><section className="scl-frame"><header className="scl-brand"><div className="scl-brand-lock"><img src={LOGO} alt="بوابة أستاذ لحوني التعليمية"/><span><small>بوابة أستاذ لحوني التعليمية</small><strong>بوابة الطالب وولي الأمر</strong></span></div></header><div className="scl-grid"><section className="proposed-intro"><h1>نتعلّم اليوم<br/><em>لنصنع غدًا أفضل</em></h1><p>بوابتك الذكية لمتابعة درجاتك وتقدمك الدراسي بكل سهولة.</p><div className="scl-features"><article><i>🛡</i><b>بيئة آمنة</b><span>بياناتك محمية</span></article><article><i>👥</i><b>متابعة ولي الأمر</b><span>لنتائج أبنائكم</span></article><article><i>🎧</i><b>دعم فني</b><span>نسعد بخدمتكم</span></article></div></section><form className="scl-card" onSubmit={submit}><div className="scl-card-glow"/><div className="scl-logos"><img src="/icons/altahtheeb-bait-almawhiba-logo.svg" alt="مدارس التهذيب"/><img src={LOGO} alt="لحوني التعليمية"/></div><strong className="scl-platform">منصة بيت الموهبة والإبداع</strong><small>دخول آمن وسريع</small><h2>أهلًا بك في <span>بوابتك التحصيلية</span></h2><div className="scl-chips"><span>📊 تحصيلي</span><span>🎯 خطتي</span><span>🏆 شهادتي</span></div><p>سجّل دخولك لمتابعة درجاتك وتقدمك الدراسي</p><label><span>كود الطالب</span><div className="scl-input"><b>◈</b><input value={accessCode} onChange={e=>setAccessCode(normalizeStudentCode(e.target.value))} placeholder="أدخل كود الطالب" autoCapitalize="characters" autoComplete="off" inputMode="text" autoFocus/></div></label>{message?<p className="scl-error">{message}</p>:null}<button type="submit" disabled={loading}><span>{loading?"جارٍ التحقق…":"تسجيل الدخول"}</span><b>←</b></button><em>ليس لديك كود؟ تواصل مع إدارة المدرسة</em></form></div><footer><b>أستاذ لحوني</b> • تعليم أذكى، متابعة أوضح</footer></section></main>;

  if(subjectGate||!selectedKey)return <main className={`student-current-gate ${accessCode.startsWith("MT")?"middle-girls-theme":""}`} dir="rtl"><div className="student-scene"/><section className="scg-shell"><header><div className="scg-brand scg-brand-lock"><img src={LOGO} alt="هوية البوابة"/><span><small>بوابة أستاذ لحوني التعليمية</small><strong>اختر مسارك الدراسي</strong></span></div><div className="scg-student"><img src={AVATAR} alt="طالب"/><span><small>مرحبًا</small><strong>{studentName}</strong><b>{className}</b></span><button onClick={()=>speakWelcome(studentName)} title="تشغيل الترحيب">🔊</button></div></header>{scored.length>0&&<section className="lahoni-student-awards" aria-label="أوسمة التحفيز التعليمي"><strong>🏆 أوسمة تقدمك الدراسي</strong><div>{scored.filter(item=>item.completion>=80&&item.percentage>=90).map(item=><span key={item.match.subjectKey} title={item.match.subjectLabel}>🥇 وسام التفوق · {item.match.subjectLabel}</span>)}{scored.filter(item=>item.completion>=80&&item.percentage>=75&&item.percentage<90).map(item=><span key={item.match.subjectKey}>⭐ وسام الإنجاز · {item.match.subjectLabel}</span>)}{!scored.some(item=>item.completion>=80&&item.percentage>=75)&&<small>استمر في التعلم ورصد أعمالك لتظهر أوسمتك عند تحقيقها.</small>}</div></section>}<section className="scg-title"><span>موادك المرتبطة</span><h1>اختر المادة وابدأ متابعة تقدمك</h1><p>كل بطاقة تعرض قراءة سريعة للتحصيل، وبعد الدخول تظهر لك الإحصائيات التفصيلية وخطة المعلم.</p></section><div className="scg-subjects">{metrics.map((item,index)=><button key={item.match.subjectKey} onClick={()=>chooseSubject(item.match.subjectKey)} style={{"--delay":`${index*55}ms`} as CSSProperties}><i>{subjectSymbol(item.match.subjectKey)}</i><span><small>المادة</small><b>{item.match.subjectLabel}</b><em>{item.match.teacherName}</em></span><div className="scg-score"><strong>{item.hasData?`${ar(item.percentage)}٪`:"—"}</strong><small>{statusLabel(item)}</small></div><u style={{"--p":`${item.percentage}%`} as CSSProperties}/></button>)}</div><footer><button onClick={logout}>تسجيل الخروج</button></footer></section></main>;

  if(!selectedMetric)return null;
  const plan=selectedMetric.plan;const result=selectedMetric.result;const sections=result?.sections||[];const dimensions=result?.dimensions||[];
  const nav:Array<{key:StudentView;label:string;hint:string;icon:string;count?:number}>=[{key:"home",label:"الرئيسية",hint:"موجز تقدمي",icon:"🏠"},{key:"grades",label:"تحصيلي",hint:"درجاتي وتقريري",icon:"📘"},{key:"discipline",label:"انضباطي",hint:"حضوري وغيابي",icon:"🏆"},{key:"notes",label:"ملاحظاتي",hint:"المعلم والمرشد",icon:"💬",count:feed.length},{key:"certificate",label:"شهادتي",hint:"اطبع إنجازي",icon:"🎓"}];
  const bestSubject=[...metrics].filter(m=>m.hasData).sort((a,b)=>b.percentage-a.percentage)[0];
  const attendance=selectedMetric.match.data.attendanceSummary;

  const firstName=studentName.split(" ")[0];
  const weakSection=[...sections].filter((x:any)=>x.recordedMaximum>0).sort((a:any,b:any)=>a.percentage-b.percentage)[0];
  const strongSection=[...sections].filter((x:any)=>x.recordedMaximum>0).sort((a:any,b:any)=>b.percentage-a.percentage)[0];
  const go=(key:StudentView)=>{setView(key);requestAnimationFrame(()=>stageRef.current?.querySelectorAll(".ob-home,.ob-page").forEach(el=>{el.scrollTop=0}));};
  return <main className="dc-shell" dir="rtl">
    <div className="dc-scene" aria-hidden="true"/>
    <aside className="dc-sidebar">
      <div className="dc-brand">
        <span className="dc-logos"><img src="/icons/altahtheeb-bait-almawhiba-logo.svg" alt="مدارس التهذيب"/><img src={LOGO} alt="لحوني التعليمية"/></span>
        <span className="dc-brand-text"><strong>منصتي</strong><small>بوابة الطالب الأكاديمية</small></span>
      </div>
      <nav className="dc-nav" aria-label="أقسام بوابة الطالب">
        {nav.map(item=><button key={item.key} className={`dc-tab tab-${item.key} ${view===item.key?"active":""}`} onClick={()=>go(item.key)}><i>{item.icon}</i><span>{item.label}</span>{typeof item.count==="number"&&item.count>0?<em>{ar(item.count)}</em>:null}</button>)}
        <button className="dc-tab plain" onClick={()=>setSubjectGate(true)}><i>📚</i><span>المواد</span></button>
        <button className="dc-tab plain" onClick={logout}><i>↪</i><span>خروج</span></button>
      </nav>
      <div className="dc-help">
        <span className="dc-help-icon">🎓</span>
        <strong>تحتاج مساعدة؟</strong>
        <small>شهادتك وإنجازك في مكان واحد</small>
        <button onClick={()=>go("certificate")}>شهادتي ‹</button>
      </div>
    </aside>
    <div className="dc-main">
      <header className="dc-top">
        <div className="dc-welcome"><h1>مرحبًا، {firstName} 👋</h1><small>📅 {compactDate()} • {selectedMetric.match.subjectLabel} • المعلم: {selectedMetric.match.teacherName}</small></div>
        <div className="dc-student"><img src={AVATAR} alt="صورة الطالب"/><span><strong>{studentName}</strong><small>{className}</small></span></div>
      </header>
      <section className="ob-stage" ref={stageRef}>
      {view==="home"&&<div className="dc-home">
        <section className="dc-hero">
          <div className="dc-hero-text">
            <h2>أكمل رحلتك التعليمية</h2>
            <p>أنجزت <b dir="ltr">{pct(selectedMetric.completion)}</b> من خطة {selectedMetric.match.subjectLabel}، واصل التقدم!</p>
            <button onClick={()=>go("grades")}>عرض الخطة الكاملة ←</button>
          </div>
          <div className="dc-ring" style={{"--p":`${selectedMetric.percentage}%`} as CSSProperties}><span><b dir="ltr">{selectedMetric.hasData?pct(selectedMetric.percentage):"—"}</b><small>تقدمك في المادة</small></span></div>
          <div className="dc-hero-art" aria-hidden="true"><span className="cap">🎓</span><span className="books">📚</span><em>✨ {strongSection?`أقوى وحدة ${pct(strongSection.percentage)}`:"إنجازك قادم"}</em></div>
        </section>

        <section className="dc-indicators">
          <article><i className="violet">⭐</i><span>تحصيل المادة</span><b dir="ltr">{selectedMetric.hasData?pct(selectedMetric.percentage):"—"}</b><small><em className="up">▲ {gradeWord(selectedMetric.percentage)}</em> {ar(selectedMetric.earned)} / {ar(selectedMetric.maximum)}</small></article>
          <article><i className="blue">⚡</i><span>اكتمال الرصد</span><b dir="ltr">{pct(selectedMetric.completion)}</b><small><em className="up">▲ خطة المعلم</em> {bestSubject?`أفضل مادة: ${bestSubject.match.subjectLabel}`:"بانتظار الرصد"}</small></article>
          <article><i className="pink">✓</i><span>نسبة الحضور والانضباط</span><b dir="ltr">{pct(Number(attendance?.disciplineRate??100))}</b><small><em className="up">▲ حضور {ar(Number(attendance?.present||0))}</em> غياب {ar(Number(attendance?.absent||0))} • تأخر {ar(Number(attendance?.late||0))}</small></article>
          <article><i className="teal">💬</i><span>ملاحظات جديدة</span><b>{ar(feed.length)}</b><small><em className="warn">{feed[0]?feed[0].subject:"سجل نظيف"}</em> {feed[0]?feed[0].title:"لا ملاحظات جديدة 🌟"}</small></article>
        </section>

        <div className="dc-mid">
          <section className="dc-card dc-journey-card">
            <header><div><h3>رحلة التقدم</h3><small>مسارك الأكاديمي في {selectedMetric.match.subjectLabel}</small></div><button onClick={()=>go("grades")}>عرض التفاصيل ←</button></header>
            <div className="dc-journey">
              {(sections.length?sections:[{id:"none",label:"بانتظار اعتماد الخطة",percentage:0,recordedMaximum:0}]).map((section:any,index:number)=><div key={section.id} className={section.recordedMaximum>0?(section.percentage>=80?"done":"current"):"todo"}>
                <span>{section.recordedMaximum>0&&section.percentage>=80?"✓":section.recordedMaximum>0?"🎓":ar(index+1)}</span>
                <strong>{section.label}</strong>
                <small>{section.recordedMaximum>0?(section.percentage>=80?"مكتمل":`جارية الآن ${pct(section.percentage)}`):"قادمة"}</small>
              </div>)}
            </div>
            <div className="dc-journey-bar"><u><b style={{width:`${Math.min(100,selectedMetric.completion)}%`}}/></u><small>اكتمال رصد الخطة <b dir="ltr">{pct(selectedMetric.completion)}</b></small></div>
          </section>

          <section className="dc-card dc-units-card">
            <header><div><h3>وحدات {selectedMetric.match.subjectLabel}</h3><small>درجاتك في كل وحدة</small></div><button onClick={()=>go("grades")}>الكل ←</button></header>
            <div className="dc-unit-list">
              {(sections.length?sections:[{id:"none",label:"بانتظار اعتماد الخطة",percentage:0,earned:0,maximum:0}]).map((section:any,index:number)=><div key={section.id} className={`tone-${index%5}`}>
                <i>{["🏛️","📘","🌟","🗺️","🎓"][index%5]}</i>
                <div><strong>{section.label}</strong><u><b style={{width:`${Math.min(100,section.percentage||0)}%`}}/></u></div>
                <em dir="ltr">{pct(section.percentage||0)}</em>
              </div>)}
            </div>
          </section>
        </div>

        <div className="dc-bottom">
          <section className="dc-card dc-mini">
            <header><h3>✓ انضباطي</h3><button onClick={()=>go("discipline")}>السجل ←</button></header>
            <div className="dc-mini-stats"><span className="teal">حضور <b>{ar(Number(attendance?.present||0))}</b></span><span className="red">غياب <b>{ar(Number(attendance?.absent||0))}</b></span><span className="gold">تأخر <b>{ar(Number(attendance?.late||0))}</b></span><span className="violet">استئذان <b>{ar(Number(attendance?.excused||0))}</b></span></div>
          </section>
          <section className="dc-card dc-mini">
            <header><h3>🔔 آخر ملاحظة</h3><button onClick={()=>go("notes")}>الكل ←</button></header>
            {feed[0]?<div className="dc-latest"><strong>{feed[0].title}</strong><p>{feed[0].text}</p><small>{feedDate(feed[0].createdAt)} • {feed[0].meta}</small></div>:<p className="dc-empty">لا ملاحظات جديدة، سجلك نظيف 🌟</p>}
          </section>
          <section className="dc-achieve">
            <span className="gift">🎁</span>
            <div><strong>✨ {strongSection?`أقوى وحدة: ${strongSection.label}`:"استمر، إنجازك قادم"}</strong><small>{weakSection&&weakSection!==strongSection?`ركّز على: ${weakSection.label} (${pct(weakSection.percentage)})`:"واصل التقدم نحو شهادتك"}</small>
            <u><b style={{width:`${Math.min(100,selectedMetric.percentage)}%`}}/></u></div>
            <button onClick={()=>go("certificate")}>شهادتي</button>
          </section>
        </div>
      </div>}

      {view==="grades"&&<div className="ob-page">
        <header className="ob-page-head"><div><small>تحصيلي • درجاتي وتقريري</small><h1>{selectedMetric.match.subjectLabel} مع المعلم {selectedMetric.match.teacherName}</h1></div><div className="ob-orb"><b dir="ltr">{selectedMetric.hasData?ar(selectedMetric.earned):"—"}</b><span>من {ar(selectedMetric.maximum)} • {pct(selectedMetric.percentage)}</span></div></header>
        {!plan?<div className="ob-empty">لم يعتمد المعلم خطة تحصيل لهذه المادة حتى الآن.</div>:
        <div className="ob-grade-grid">{sections.map((section:any,index:number)=><article key={section.id} className={`ob-tile tone-${index%5}`}>
          <header><div><small>محور التحصيل {ar(index+1)}</small><h2>{section.label}</h2></div><em dir="ltr">{ar(section.earned)}/{ar(section.maximum)} • {pct(section.percentage)}</em></header>
          <u className="ob-meter"><b style={{width:`${Math.min(100,section.percentage)}%`}}/></u>
          <div className="ob-items">{section.items.map((item:any)=><div key={item.key} className={item.recorded?"recorded":"pending"}>
            <span><i>{item.recorded?"✓":"•"}</i><b>{item.item.label}</b><small>{item.recorded?"تم الرصد":"بانتظار الرصد"}</small></span>
            <strong dir="ltr">{item.recorded?ar(item.value):"—"} <em>/ {ar(item.maximum)}</em></strong>
            <u><b style={{width:`${item.maximum?Math.min(100,item.counted/item.maximum*100):0}%`}}/></u>
          </div>)}</div>
        </article>)}</div>}
        {selectedMetric.deducted>0&&<aside className="ob-alert">خصم معتمد: تم تطبيق خصم قدره {ar(selectedMetric.deducted)} درجة على النتيجة الحالية.</aside>}
        {dimensions.length>0&&<section className="ob-tile ob-dimensions"><header><h2>📊 مؤشرات عناصر التقييم</h2></header><div>{dimensions.map((d:any)=><article key={d.key}><span>{d.label}</span><b dir="ltr">{pct(d.percentage)}</b><u><b style={{width:`${Math.min(100,d.percentage)}%`}}/></u><small>{ar(d.earned)} من {ar(d.maximum)}</small></article>)}</div></section>}
      </div>}

      {view==="discipline"&&<div className="ob-page">
        <header className="ob-page-head"><div><small>انضباطي • حضوري وغيابي</small><h1>سجل الحضور والانضباط</h1></div><div className="ob-orb"><b dir="ltr">{pct(Number(attendance?.disciplineRate??100))}</b><span>مؤشر الانضباط</span></div></header>
        <section className="ob-stat-row">
          <article className="teal"><i>✓</i><span>حضور</span><b>{ar(Number(attendance?.present||0))}</b></article>
          <article className="red"><i>×</i><span>غياب</span><b>{ar(Number(attendance?.absent||0))}</b></article>
          <article className="gold"><i>↗</i><span>تأخر</span><b>{ar(Number(attendance?.late||0))}</b></article>
          <article className="violet"><i>↪</i><span>استئذان</span><b>{ar(Number(attendance?.excused||0))}</b></article>
          <article className="pink"><i>!</i><span>هروب</span><b>{ar(Number(attendance?.escaped||0))}</b></article>
        </section>
        <section className="ob-tile ob-events">
          <header><h2>🗓️ سجل الحالات</h2><span>إجمالي الحصص: {ar(Number(attendance?.total||0))} • آخر تحديث: {attendance?.latestDate||"لا يوجد سجل بعد"}</span></header>
          <div className="ob-table">
            <div className="head"><span>اليوم</span><span>التاريخ</span><span>الحصة</span><span>الحالة</span></div>
            {(attendance?.events||[]).length?(attendance?.events||[]).map((event,index)=>{const labels:Record<AttendanceEvent["status"],string>={absent:"غياب",late:"تأخر",excused:"استئذان",escaped:"هروب"};const d=new Date(`${event.date}T12:00:00`);const day=Number.isNaN(d.getTime())?"—":new Intl.DateTimeFormat("ar-SA-u-nu-latn",{weekday:"long",timeZone:"Asia/Riyadh"}).format(d);return <div key={`${event.date}-${index}`}><span>{day}</span><span dir="ltr">{event.date}</span><span>{event.period?`الحصة ${ar(event.period)}`:"—"}</span><span className={`status-${event.status}`}>{labels[event.status]}</span></div>}):<p className="ob-empty">لا توجد حالات غياب أو تأخر أو استئذان أو هروب مسجلة.</p>}
          </div>
        </section>
      </div>}

      {view==="notes"&&<div className="ob-page">
        <header className="ob-page-head"><div><small>ملاحظاتي • المعلم والمرشد</small><h1>مركز المتابعة الخاص بك</h1></div><div className="ob-orb"><b>{ar(feed.length)}</b><span>إجمالي السجل</span></div></header>
        <section className="ob-stat-row three">
          <article className="violet"><i>◆</i><span>إحالات المرشد</span><b>{ar(feed.filter(i=>i.kind==="referral").length)}</b></article>
          <article className="teal"><i>✎</i><span>ملاحظات المعلمين</span><b>{ar(feed.filter(i=>i.kind==="note").length)}</b></article>
          <article className="gold"><i>!</i><span>تنبيهات المتابعة</span><b>{ar(feed.filter(i=>i.kind==="alert").length)}</b></article>
        </section>
        {feed.length?<div className="ob-feed">{feed.map(item=><article key={item.id} className={`ob-tile ${item.tone}`}>
          <i>{item.kind==="referral"?"◆":item.kind==="note"?"✎":"!"}</i>
          <div><header><span>{item.subject}</span><small>{feedDate(item.createdAt)}</small></header><h2>{item.title}</h2><p>{item.text}</p><footer><b>{item.kind==="referral"?"المرشد الطلابي":item.kind==="note"?"ملاحظة تعليمية":"تنبيه متابعة"}</b><span>{item.meta}</span></footer></div>
        </article>)}</div>:<div className="ob-empty">لا توجد ملاحظات أو تنبيهات أو إحالات مسجلة حاليًا.</div>}
      </div>}

      {view==="certificate"&&<div className="ob-page">
        <header className="ob-page-head"><div><small>شهادتي • اطبع إنجازي</small><h1>شهادة {selectedMetric.match.subjectLabel}</h1></div>
        <button className="ob-print" onClick={()=>window.print()} disabled={!certificateSections.length}>🖨 طباعة المحدد</button></header>
        <div className="ob-cert-picks">{sections.map((section:any,index:number)=><label key={section.id} className={certificateSections.includes(section.id)?"chosen":""}>
          <span>{["📘","🏛️","🌟","🗺️","🎓","📚"][index%6]}</span>
          <span><small>الوحدة {ar(index+1)}</small><strong>{section.label}</strong></span>
          <input type="checkbox" aria-label={`اختيار ${section.label}`} checked={certificateSections.includes(section.id)} onChange={e=>setCertificateSections(current=>e.target.checked?[...current,section.id]:current.filter(id=>id!==section.id))}/>
        </label>)}</div>
        <div className="student-cert-print">{sections.filter((section:any)=>certificateSections.includes(section.id)).map((section:any)=><article className="ob-certificate student-cert-sheet" key={section.id}>
          <header><img src="/icons/altahtheeb-bait-almawhiba-logo.svg" alt="مدارس التهذيب"/><div><small>منصة بيت الموهبة والإبداع • بوابة أستاذ لحوني التعليمية</small><h2>شهادة التحصيل والانضباط</h2><span>{selectedMetric.match.subjectLabel} • {section.label}</span></div><img src={LOGO} alt="لحوني التعليمية"/></header>
          <section className="ob-cert-student">
            <div><small>اسم الطالب</small><b>{studentName}</b></div>
            <div><small>الصف / الفصل</small><b>{className}</b></div>
            <div><small>المادة</small><b>{selectedMetric.match.subjectLabel}</b></div>
            <div><small>المعلم</small><b>{selectedMetric.match.teacherName}</b></div>
          </section>
          <section className="ob-cert-summary">
            <div className="ob-ring small" style={{"--p":`${section.percentage}%`} as CSSProperties}><span><b dir="ltr">{pct(section.percentage)}</b></span></div>
            <div><small>تحصيل {section.label}</small><h3>{section.recordedMaximum?gradeWord(section.percentage):"بانتظار الرصد"}</h3><p>الدرجة {ar(section.earned)} من {ar(section.maximum)} • المسجل {ar(section.recordedMaximum)} من {ar(section.maximum)} • خصومات المادة {ar(selectedMetric.deducted)}</p></div>
          </section>
          <section className="ob-cert-items">
            <div className="head"><span>عنصر التقييم</span><span>الدرجة</span><span>من</span><span>النسبة</span></div>
            {section.items.map((item:any)=><div key={item.key}><b>{item.item.label}</b><span>{item.recorded?ar(item.counted):"—"}</span><span>{ar(item.maximum)}</span><strong dir="ltr">{item.recorded?pct(item.maximum?item.counted/item.maximum*100:0):"لم يرصد"}</strong></div>)}
          </section>
          <section className="ob-cert-attendance">
            <div><small>حضور</small><b>{ar(Number(attendance?.present||0))}</b></div>
            <div><small>غياب</small><b>{ar(Number(attendance?.absent||0))}</b></div>
            <div><small>تأخر</small><b>{ar(Number(attendance?.late||0))}</b></div>
            <div><small>استئذان</small><b>{ar(Number(attendance?.excused||0))}</b></div>
            <div><small>هروب</small><b>{ar(Number(attendance?.escaped||0))}</b></div>
          </section>
          <footer><p>شهادة خاصة بـ {section.label} وفق خطة المعلم المعتمدة. تاريخ الإصدار: {compactDate()}.</p><div className="ob-cert-seal"><span>ختم البوابة</span><b>أستاذ لحوني</b><small>معتمد إلكترونيًا</small></div><div><small>المعلم</small><b>{selectedMetric.match.teacherName}</b><span>{selectedMetric.match.subjectLabel}</span></div></footer>
        </article>)}</div>
        {!certificateSections.length&&<div className="ob-empty">اختر وحدة أو فترة واحدة على الأقل لعرضها وطباعتها.</div>}
      </div>}
      </section>

    </div>
  </main>;
}
