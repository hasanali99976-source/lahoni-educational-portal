"use client";
import { useEffect, useState, useRef, type ReactNode } from "react";
import Link from "next/link";
import { useTeacherClient } from "../../lib/teacher-client";
import { remediationScope, saveRemediationBatchInSnapshot, useRemediationSnapshot } from "../../lib/grade-remediation-client";
import { remediationTarget, type RemediationCase, type RemediationDiagnostic, type RemediationLearningPlan, type RemediationQuestion, type RemediationRecord } from "../../lib/grade-remediation";
import { DIAGNOSTIC_UPLOAD_MAX, DIAGNOSTIC_UPLOAD_PART, diagnosticUploadParts } from "../../lib/diagnostic-upload";
import "./grade-remediation.css";
import "./grade-remediation-center.css";

const number = (value:number) => value.toLocaleString("en-US",{maximumFractionDigits:2});
function gradeLink(item:RemediationCase) {
  const query=new URLSearchParams({student:item.student.code,class:item.student.class});
  if(item.scopeId.startsWith("section-"))query.set("section",item.scopeId.slice(8));
  return "/teacher/grades?"+query.toString();
}
export function GradeRemediationNotice({canLeave}:{canLeave:()=>boolean}) {
  const snapshot=useRemediationSnapshot(remediationScope(useTeacherClient()));
  if(!snapshot)return null;
  return <section dir="rtl" className="gr-notice" aria-label="تنبيهات التحصيل"><div className="gr-notice-main"><span className="gr-bell" aria-hidden="true">!</span><div><strong>{snapshot.alertCount?number(snapshot.alertCount)+" طالب يحتاجون إلى تدخل علاجي":"لا توجد تنبيهات علاجية في الرصد المكتمل"}</strong><small>أقل من ٦٠٪ بعد الخصم · الدرجات المحفوظة فقط</small></div><Link prefetch={false} className="gr-action" href="/teacher/diagnostics?source=grades" onClick={event=>{if(!canLeave())event.preventDefault()}}>عرض الحالات ←</Link></div><div className="gr-scope-strip">{snapshot.scopes.map(scope=><Link prefetch={false} key={scope.id} href={"/teacher/diagnostics?source=grades&scope="+encodeURIComponent(scope.id)} onClick={event=>{if(!canLeave())event.preventDefault()}} className={scope.count?"gr-scope gr-low":"gr-scope"}><span>{scope.label}</span><b>{number(scope.count)}</b></Link>)}</div></section>;
}


type Draft={requestId:string;existingId?:string;sourceName:string;questions:RemediationQuestion[];learningPlan:RemediationLearningPlan;targetPercent:number;scopeId:string;planId:string};
function BookIcon(){return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 5h6a3 3 0 0 1 3 3v13a3 3 0 0 0-3-3H3zM21 5h-6a3 3 0 0 0-3 3v13a3 3 0 0 1 3-3h6zM6 9h3m6 0h3m-12 4h3m6 0h3"/></svg>}
function UploadIcon(){return <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" fill="none" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/></svg>}
type CenterIconName="alert"|"clock"|"check"|"trend"|"grid"|"list"|"search"|"file"|"spark"|"target"|"students"|"arrow"|"recovery";
function CenterIcon({name,size=20}:{name:CenterIconName;size?:number}){
  const paths:Record<CenterIconName,ReactNode>={
    alert:<><path d="M10.3 4.8 3.1 18a1.3 1.3 0 0 0 1.1 2h15.6a1.3 1.3 0 0 0 1.1-2L13.7 4.8a1.9 1.9 0 0 0-3.4 0Z"/><path d="M12 9v4m0 3h.01"/></>,
    clock:<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    check:<><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M8 12l3 3 5-5"/></>,
    trend:<><path d="M3 17l6-6 4 4 8-8M15 7h6v6M3 4v17h18"/></>,
    grid:<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    list:<><path d="M8 5h13M8 12h13M8 19h13M3 5h1M3 12h1M3 19h1"/></>,
    search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
    file:<><path d="M5 3h9l5 5v13H5zM14 3v5h5M8 13h8M8 17h8"/></>,
    spark:<><path d="m12 2 2.1 6.9L21 11l-6.9 2.1L12 20l-2.1-6.9L3 11l6.9-2.1L12 2ZM19 3v4m-2-2h4"/></>,
    target:<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
    students:<><circle cx="9" cy="7" r="3"/><path d="M3 21v-4a6 6 0 0 1 12 0v4M16 4a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5v2"/></>,
    arrow:<><path d="M20 12H4m6 6-6-6 6-6"/></>,
    recovery:<><path d="M3 11a9 9 0 1 1 3 7m-3-7V4m0 7h7M12 7v5l4 2"/></>,
  };
  return <svg viewBox="0 0 24 24" width={size} height={size} stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
const fileSize=(bytes:number)=>number(bytes/(1024*1024))+" MB";
function unitTitle(label:string){const parts=label.split(/\s*[-–—]\s*/);return {short:parts[0]||label,detail:parts.slice(1).join(" - ")};}
export default function GradeRemediationAlerts({tests,onPublished,onResults}:{tests:RemediationDiagnostic[];onPublished:(item:RemediationDiagnostic)=>void;onResults:(testId:string)=>void}){
  const session=useTeacherClient(),scope=remediationScope(session);
  const snapshot=useRemediationSnapshot(scope);
  const [selected,setSelected]=useState("");
  const [className,setClassName]=useState("all");
  const [status,setStatus]=useState("low");
  const [search,setSearch]=useState("");
  const [viewMode,setViewMode]=useState<"cards"|"list">("cards");
  const [stage,setStage]=useState<"upload"|"analyze"|"save"|"">("");
  const [uploadPercent,setUploadPercent]=useState(0);
  const [dragging,setDragging]=useState(false);
  const uploadedRef=useRef<{file:File;id:string;nextPart:number}|null>(null);
  const [checked,setChecked]=useState<string[]>([]);
  const [file,setFile]=useState<File|null>(null);
  const [target,setTarget]=useState(80);
  const [draft,setDraft]=useState<Draft|null>(null);
  const [preview,setPreview]=useState(false);
  const [busy,setBusy]=useState<"generate"|"save"|"">("");
  const [message,setMessage]=useState("");
  const [error,setError]=useState(false);
  const uploadRef=useRef<HTMLDivElement>(null);
  const fileRef=useRef<HTMLInputElement>(null);
  const modalRef=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const params=new URLSearchParams(window.location.search);setSelected(params.get("scope")||"");setClassName(params.get("class")||"all");setChecked([]);setDraft(null);setFile(null);setPreview(false);setMessage("");setSearch("");setStatus("low");setStage("");setUploadPercent(0);uploadedRef.current=null;},[scope]);
  useEffect(()=>{const dialog=modalRef.current;if(!dialog)return;if(preview&&!dialog.open)dialog.showModal();if(!preview&&dialog.open)dialog.close();},[preview]);
  if(!snapshot)return <section className="gr-workspace gr-empty-workspace" dir="rtl"><header className="gr-header"><div><h2>مركز التدخل العلاجي</h2><p>حمّل التحصيل المحفوظ للمادة الحالية أولًا، حتى تُحدد الحالات بدقة من خطة الرصد.</p></div><Link prefetch={false} href="/teacher/grades" className="gr-action">فتح التحصيل ←</Link></header></section>;
  const chosen=snapshot.scopes.find(item=>item.id===selected)||snapshot.scopes.find(item=>item.count>0)||snapshot.scopes[0];
  const selectedScope=chosen?.id||"";
  const maximum=selectedScope==="total"?100:snapshot.plan.sections.find(item=>"section-"+item.id===selectedScope)?.max||0;
  const classes=[...new Set(snapshot.students.map(item=>item.class))];
  const classFilter=classes.includes(className)?className:"all";
  const scopedCases=snapshot.cases.filter(item=>item.scopeId===selectedScope&&(classFilter==="all"||item.student.class===classFilter));
  const waiting=scopedCases.filter(item=>item.low&&!item.record?.diagnosticId).length;
  const working=scopedCases.filter(item=>item.low&&!!item.record?.diagnosticId).length;
  const achieved=scopedCases.filter(item=>!item.low&&!!item.record).length;
  const lowCount=scopedCases.filter(item=>item.low).length;
  const eligible=(item:RemediationCase)=>item.low&&!item.record?.diagnosticId;
  const searchTerm=search.trim().toLocaleLowerCase("ar");
  const visible=scopedCases.filter(item=>(status==="all"||(status==="low"?item.low:status==="new"?eligible(item):status==="working"?item.low&&!!item.record?.diagnosticId:!item.low&&!!item.record))&&(!searchTerm||item.student.name.toLocaleLowerCase("ar").includes(searchTerm)||item.student.code.toLocaleLowerCase("ar").includes(searchTerm))).sort((a,b)=>a.percentage-b.percentage||a.student.name.localeCompare(b.student.name,"ar"));
  const available=visible.filter(eligible),selectedCases=available.filter(item=>checked.includes(item.student.code));
  const allChecked=available.length>0&&selectedCases.length===available.length;
  const savedTests=tests.filter(test=>test.remediation?.planId===snapshot.plan.id&&test.remediation.planVersion===snapshot.plan.version&&test.remediation.scopeId===selectedScope&&test.remediation.maximum===maximum);
  const currentDraft=draft?.scopeId===selectedScope&&draft.planId===snapshot.plan.id?draft:null;
  const goal=currentDraft?.targetPercent??target;
  const goalGrade=remediationTarget(maximum,goal);
  const notify=(text:string,isError=false)=>{setMessage(text);setError(isError)};
  function switchScope(id:string){if(busy||id===selectedScope)return;setSelected(id);setChecked([]);setStatus("low");setSearch("");setFile(null);setDraft(null);setPreview(false);setMessage("");setUploadPercent(0);uploadedRef.current=null;if(fileRef.current)fileRef.current.value="";}
  function toggle(studentCode:string){setChecked(current=>current.includes(studentCode)?current.filter(code=>code!==studentCode):[...current,studentCode]);}
  function selectRow(item:RemediationCase){
    if(item.record?.diagnosticId){const test=tests.find(value=>value.id===item.record?.diagnosticId);if(test){openSaved(test);return;}notify("الاختبار المرتبط بالخطة غير متاح. افتح الاختبارات المحفوظة للتحقق.",true);return;}
    setChecked([item.student.code]);uploadRef.current?.scrollIntoView({behavior:"smooth",block:"center"});
    if(currentDraft)setPreview(true);else if(savedTests[0])openSaved(savedTests[0]);
    else notify("تم تحديد الطالب. ارفع ملف دروس القسم لإنشاء الاختبار والخطة.");
  }
  function openSaved(test:RemediationDiagnostic){setDraft({existingId:test.id,requestId:test.id,scopeId:test.remediation.scopeId,planId:test.remediation.planId,sourceName:test.remediation.sourceName,questions:test.questions,learningPlan:test.remediation.learningPlan,targetPercent:test.remediation.targetPercent});setPreview(true);setMessage("");}
  function acceptFile(next:File|null){
    if(busy)return;
    uploadedRef.current=null;setUploadPercent(0);setDraft(null);setPreview(false);setMessage("");
    if(!next){setFile(null);return;}
    if(!/\.(pdf|txt|md|csv|json)$/i.test(next.name)){setFile(null);notify("اختر ملف PDF أو ملفًا نصيًا مدعومًا.",true);return;}
    if(!next.size||next.size>DIAGNOSTIC_UPLOAD_MAX){setFile(null);notify("الحجم المدعوم حتى 20 MB. اختر ملفًا أصغر.",true);return;}
    setFile(next);notify("تم اختيار الملف. يمكنك إنشاء الخطة مباشرة.");
  }
  async function generate(){
    if(!file||busy||!session.subjectKey||!chosen||!snapshot)return;
    if(file.size>DIAGNOSTIC_UPLOAD_MAX){notify("حجم الملف يتجاوز 20 MB.",true);return;}
    const selectedFile=file,subject=session.subjectKey;
    const form=new FormData();form.set("subjectId",subject);form.set("sourceType","file");form.set("purpose","remediation");form.set("count",selectedScope==="total"?"15":"10");form.set("difficulty","متدرج من المهارات الأساسية إلى التطبيق");form.set("grade",session.activeGradeLabel||"الثانوي");form.set("conditions","القسم: "+chosen.label+". هدف العلاج حتى "+target+"٪ من القسم. أنشئ أسئلة دقيقة من جميع دروس الملف وركز على الاستيعاب والمفاهيم الأساسية، مع خطة مراجعة وتدريب وإعادة تقييم.");
    setBusy("generate");setStage("upload");notify("جارٍ تجهيز ملف الدروس…");
    try{
      if(selectedFile.size>DIAGNOSTIC_UPLOAD_PART){
        let upload=uploadedRef.current;
        if(!upload||upload.file!==selectedFile){upload={file:selectedFile,id:crypto.randomUUID(),nextPart:0};uploadedRef.current=upload;}
        const parts=diagnosticUploadParts(selectedFile.size);
        for(let index=upload.nextPart;index<parts.length;index++){
          const part=parts[index],chunk=new FormData();
          chunk.set("action","upload_part");chunk.set("purpose","remediation");chunk.set("subjectId",subject);chunk.set("uploadId",upload.id);chunk.set("sourceName",selectedFile.name);chunk.set("sourceSize",String(selectedFile.size));chunk.set("partIndex",String(index));chunk.set("file",selectedFile.slice(part.start,part.end),"part.bin");
          const response=await fetch("/api/teacher/diagnostics/generate",{method:"POST",body:chunk,credentials:"same-origin"}),data=await response.json().catch(()=>({}));
          if(!response.ok)throw new Error(data.message||"لم يكتمل رفع الملف. أعد المحاولة لاستكماله.");
          upload.nextPart=index+1;setUploadPercent(Math.round(part.end/selectedFile.size*100));
        }
        form.set("uploadId",upload.id);form.set("sourceName",selectedFile.name);form.set("sourceSize",String(selectedFile.size));
      }else form.set("file",selectedFile);
      setStage("analyze");notify("جارٍ تحليل دروس "+chosen.label+" وبناء الاختبار والخطة…");
      const response=await fetch("/api/teacher/diagnostics/generate",{method:"POST",body:form,credentials:"same-origin"}),data=await response.json().catch(()=>({}));
      if(!response.ok){if(data.code==="upload_expired"){uploadedRef.current=null;setUploadPercent(0);}throw new Error(data.message||"تعذر إنشاء الاختبار حاليًا.");}
      if(!Array.isArray(data.questions)||!data.learningPlan)throw new Error("لم تكتمل الخطة والاختبار. حاول مرة أخرى.");
      uploadedRef.current=null;setUploadPercent(100);
      setDraft({requestId:crypto.randomUUID(),scopeId:selectedScope,planId:snapshot.plan.id,sourceName:selectedFile.name,questions:data.questions.map((question:RemediationQuestion,index:number)=>({...question,id:"q"+(index+1)})),learningPlan:data.learningPlan,targetPercent:target});
      setPreview(true);notify("تم تجهيز الاختبار والخطة. راجع المعاينة واعتمدها للمحددين.");
    }catch(e){notify(e instanceof Error?e.message:"تعذر الاتصال بخدمة الإنشاء الذكي.",true);}finally{setBusy("");setStage("");}
  }
  async function approve(){
    if(!currentDraft||!snapshot||!selectedCases.length||busy||!session.subjectKey)return;
    setBusy("save");setStage("save");notify("جارٍ اعتماد اختبار واحد وتوزيع الخطة على الطلاب المحددين…");
    try{
      const response=await fetch("/api/teacher/diagnostics/remediation",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({subjectId:session.subjectKey,workspaceKey:session.workspaceKey||session.subjectKey,activeGrade:session.activeGrade,stage:String(session.workspaceKey||"").includes("--middle")||(session.activeGradeLabel||"").includes("المتوسط")?"middle":"secondary",planId:snapshot.plan.id,planVersion:snapshot.plan.version,scopeId:selectedScope,requestId:currentDraft.requestId,existingDiagnosticId:currentDraft.existingId,sourceName:currentDraft.sourceName,targetPercent:currentDraft.targetPercent,questions:currentDraft.questions,learningPlan:currentDraft.learningPlan,students:selectedCases.map(item=>({code:item.student.code,beforeEarned:item.earned,beforeMaximum:item.maximum}))})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.message||"تعذر اعتماد الخطط الآن.");
      const test=data.diagnostic as RemediationDiagnostic,updates=data.updates as {code:string;key:string;record:RemediationRecord}[];
      if(!test||!Array.isArray(updates))throw new Error("تعذر تأكيد الاعتماد.");
      saveRemediationBatchInSnapshot(scope,updates);onPublished(test);setChecked([]);setPreview(false);setDraft({requestId:test.id,existingId:test.id,scopeId:test.remediation.scopeId,planId:test.remediation.planId,sourceName:test.remediation.sourceName,questions:test.questions,learningPlan:test.remediation.learningPlan,targetPercent:test.remediation.targetPercent});notify("تم اعتماد ونشر اختبار واحد وخطة علاجية لـ "+number(updates.length)+" طالب. لم تتغير درجات التحصيل.");
    }catch(e){notify(e instanceof Error?e.message:"تعذر الحفظ. حاول مرة أخرى.",true);}finally{setBusy("");setStage("");}
  }
  const changeStatus=(next:string)=>{setStatus(next);setChecked([])};
  const countAllCases=waiting+working+achieved;
  const coverage=countAllCases?Math.round((working+achieved)/countAllCases*100):0;
  const cards:{label:string;value:number;icon:CenterIconName;tone:string;filter:string}[]=[
    {label:"بحاجة إلى علاج",value:lowCount,icon:"alert",tone:"rose",filter:"low"},
    {label:"بانتظار الخطة",value:waiting,icon:"clock",tone:"amber",filter:"new"},
    {label:"خطط معتمدة",value:working,icon:"check",tone:"blue",filter:"working"},
    {label:"تحسنوا إلى 60% فأكثر",value:achieved,icon:"trend",tone:"green",filter:"achieved"}
  ];
  function actions(item:RemediationCase){return <div className="gc-card-actions"><button type="button" className={item.record?.diagnosticId?"gc-btn gc-btn-light":"gc-btn gc-btn-primary"} disabled={!!busy||(!eligible(item)&&!item.record?.diagnosticId)} onClick={()=>selectRow(item)}><BookIcon/>{item.record?.diagnosticId?"عرض الخطة":"خطة علاجية"}</button>{item.record?.diagnosticId&&<button type="button" className="gc-btn gc-btn-light" onClick={()=>onResults(item.record!.diagnosticId!)}>النتائج</button>}{item.record&&<Link prefetch={false} className="gc-btn gc-btn-link" href={gradeLink(item)}>الرصد <CenterIcon name="arrow" size={13}/></Link>}</div>;}
  function caseStatus(item:RemediationCase){return item.low?item.record?.diagnosticId?"معتمدة":"بانتظار التدخل":"تحسن";}
  return <section className="gr-workspace gr-smart gr-center" dir="rtl" aria-label="مركز العلاج والإتقان">
    <header className="gc-hero">
      <div className="gc-hero-main"><div className="gc-hero-symbol"><CenterIcon name="recovery" size={29}/></div><div><h2>مركز العلاج والإتقان</h2><p>{session.subject||"المادة"} <span>·</span> {session.activeGradeLabel||"الصف الحالي"} <span>·</span> متابعة التحصيل</p></div></div>
      <div className="gc-hero-alert"><CenterIcon name="alert" size={19}/><div><strong>{number(snapshot.alertCount)}</strong><small>طالب يحتاجون دعمًا في المادة</small></div>{snapshot.alertCount>0&&<i className="gc-live-dot" aria-hidden="true"/>}</div>
      <Link prefetch={false} href="/teacher/grades" className="gc-hero-link">التحصيل العلمي <CenterIcon name="arrow" size={17}/></Link>
    </header>
    <nav className="gc-units" aria-label="اختر الوحدة أو الفترة">{snapshot.scopes.map((item,index)=>{const label=unitTitle(item.label);return <button key={item.id} type="button" data-tone={index%4} className={item.id===selectedScope?"active":""} aria-pressed={item.id===selectedScope} title={item.label} disabled={!!busy} onClick={()=>switchScope(item.id)}><span className="gc-unit-text"><b>{label.short}</b>{label.detail&&<small>{label.detail}</small>}</span><span className={"gc-unit-count "+(item.count?"pending":"")}>{number(item.count)}</span></button>})}</nav>
    <div className="gc-scope-heading"><div><span className="gc-scope-dot"/><h3>{chosen?.label}</h3><span className="gc-weight">من {number(maximum)} درجة</span></div><span>التحصيل المحفوظ · {number(lowCount)} حالة تحتاج متابعة</span></div>
    <div className="gc-kpis">{cards.map(card=><button key={card.tone} type="button" data-tone={card.tone} className={status===card.filter?"selected":""} aria-pressed={status===card.filter} disabled={!!busy} onClick={()=>changeStatus(card.filter)}><span className="gc-kpi-icon"><CenterIcon name={card.icon} size={23}/></span><div><small>{card.label}</small><strong>{number(card.value)}</strong></div><span className="gc-kpi-arrow"><CenterIcon name="arrow" size={16}/></span></button>)}</div>
    <div className="gc-layout">
      <div className="gc-roster gc-panel">
        <header className="gc-panel-head"><div><span className="gc-panel-icon"><CenterIcon name="students" size={23}/></span><div><h3>قائمة الطلاب</h3><p>{number(visible.length)} حالة معروضة · أقل من 60% يحتاج تدخلاً</p></div></div><div className="gc-view-toggle" aria-label="طريقة العرض"><button type="button" className={viewMode==="cards"?"active":""} aria-pressed={viewMode==="cards"} onClick={()=>setViewMode("cards")} title="عرض البطاقات"><CenterIcon name="grid" size={18}/><span>بطاقات</span></button><button type="button" className={viewMode==="list"?"active":""} aria-pressed={viewMode==="list"} onClick={()=>setViewMode("list")} title="عرض القائمة"><CenterIcon name="list" size={18}/><span>قائمة</span></button></div></header>
        <div className="gc-filters"><label className="gc-search"><CenterIcon name="search" size={17}/><input value={search} placeholder="ابحث بالاسم أو الرمز" aria-label="البحث عن طالب" disabled={!!busy} onChange={event=>{setSearch(event.target.value);setChecked([])}}/></label><label><span>الفصل</span><select value={classFilter} disabled={!!busy} onChange={event=>{setClassName(event.target.value);setChecked([])}}><option value="all">جميع الفصول</option>{classes.map(item=><option key={item} value={item}>{item}</option>)}</select></label><label><span>الحالة</span><select value={status} disabled={!!busy} onChange={event=>changeStatus(event.target.value)}><option value="low">يحتاجون علاجًا</option><option value="new">بانتظار خطة</option><option value="working">خطة معتمدة</option><option value="achieved">تحسنوا</option><option value="all">جميع الحالات</option></select></label></div>
        <div className="gc-selectbar"><label><input type="checkbox" checked={allChecked} disabled={!!busy||!available.length} onChange={()=>setChecked(allChecked?[]:available.map(item=>item.student.code))}/><b>تحديد الكل</b><span>({number(available.length)})</span></label><span className="gc-selected-count"><CenterIcon name="check" size={17}/><b>{number(selectedCases.length)}</b> محدد</span>{selectedCases.length>0&&<button type="button" className="gc-btn gc-btn-primary" disabled={!!busy} onClick={()=>{if(currentDraft)setPreview(true);else if(savedTests[0])openSaved(savedTests[0]);else uploadRef.current?.scrollIntoView({behavior:"smooth",block:"center"})}}>علاج المحددين <CenterIcon name="arrow" size={16}/></button>}</div>
        {!visible.length?<div className="gc-empty"><span><CenterIcon name={status==="achieved"?"trend":"check"} size={31}/></span><strong>لا توجد حالات مطابقة</strong><small>جرّب تغيير الوحدة أو الفصل أو تصفية الحالات.</small></div>:viewMode==="cards"?<div className="gc-students">{visible.map(item=>{const active=checked.includes(item.student.code)&&eligible(item),targetGrade=item.record?.targetEarned??goalGrade,targetPercent=item.record?.targetPercent??goal;const gap=Math.max(0,Math.round((targetGrade-item.earned)*100)/100);const tone=item.low?item.record?.diagnosticId?"blue":"rose":"green";return <article key={item.student.code+":"+item.key} className={"gc-student "+(active?"picked":"")} data-tone={tone}>
          <div className="gc-student-top"><label className="gc-check"><input type="checkbox" checked={active} disabled={!eligible(item)||!!busy} onChange={()=>toggle(item.student.code)} aria-label={"تحديد "+item.student.name}/></label><span className="gc-student-avatar"><CenterIcon name="students" size={20}/></span><div className="gc-student-name"><strong>{item.student.name}</strong><small>{item.student.class} <span>·</span> <b dir="ltr">{item.student.code}</b></small></div><span className="gc-status">{caseStatus(item)}</span></div>
          <div className="gc-score-pair"><div><small>الدرجة الحالية</small><strong className="gc-current">{number(item.earned)} <small>/ {number(item.maximum)}</small></strong><span className="gc-percent">{number(item.percentage)}%</span></div><CenterIcon name="arrow" size={19}/><div><small>الهدف العلاجي</small><strong className="gc-target-grade">{number(targetGrade)} <small>/ {number(item.maximum)}</small></strong><span className="gc-percent">{number(targetPercent)}%</span></div><span className={"gc-gap "+(gap?"":"done")}>{gap?"+"+number(gap)+" درجة":"بلغ الهدف"}</span></div>
          <div className="gc-score-track" role="img" aria-label={"الدرجة الحالية "+number(item.percentage)+" بالمئة، الهدف "+number(targetPercent)+" بالمئة"}><i style={{width:Math.max(0,Math.min(100,item.percentage))+"%"}}/><span className="gc-threshold" title="حد التدخل 60%"/><span className="gc-goal-mark" style={{insetInlineStart:Math.max(0,Math.min(100,targetPercent))+"%"}} title={"الهدف "+number(targetPercent)+"%"}/></div>
          <div className="gc-card-footer"><span>{item.record?"قبل العلاج: "+number(item.record.beforeEarned)+" / "+number(item.record.beforeMaximum):"الرصد مكتمل"}</span>{actions(item)}</div>
        </article>})}</div>:<div className="gc-table-wrap"><table className="gc-table"><thead><tr><th>تحديد</th><th>الطالب</th><th>الحالية</th><th>الهدف</th><th>قبل العلاج</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{visible.map(item=><tr key={item.student.code+":"+item.key} className={checked.includes(item.student.code)?"picked":""}><td><input type="checkbox" checked={checked.includes(item.student.code)&&eligible(item)} disabled={!eligible(item)||!!busy} onChange={()=>toggle(item.student.code)} aria-label={"تحديد "+item.student.name}/></td><td><b>{item.student.name}</b><small>{item.student.class} · {item.student.code}</small></td><td><strong className={item.low?"gc-low-text":"gc-good-text"}>{number(item.earned)} / {number(item.maximum)}</strong><small>{number(item.percentage)}%</small></td><td>{number(item.record?.targetEarned??goalGrade)} / {number(item.maximum)}</td><td>{item.record?number(item.record.beforeEarned)+" / "+number(item.record.beforeMaximum):"—"}</td><td><span className={"gc-status gc-table-status "+(item.low?item.record?.diagnosticId?"blue":"rose":"green")}>{caseStatus(item)}</span></td><td>{actions(item)}</td></tr>)}</tbody></table></div>}
      </div>
      <div className="gc-side">
        <div className="gc-panel gc-builder" ref={uploadRef}>
          <header className="gc-builder-head"><span className="gc-builder-symbol"><CenterIcon name="spark" size={24}/></span><div><h3>استوديو الخطة العلاجية</h3><p>ملف واحد · اختبار وخطة للمجموعة</p></div></header>
          <div className="gc-step"><span className="gc-step-index"><CenterIcon name="file" size={16}/></span><div><b>محتوى الدروس</b><small>{chosen?.label}</small></div>{file&&<span className="gc-step-ok">✓</span>}</div>
          <div className={"gc-dropzone "+(file?"has-file ":"")+(dragging?"dragging":"")} onDragOver={event=>{event.preventDefault();if(!busy)setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={event=>{event.preventDefault();setDragging(false);if(!busy)acceptFile(event.dataTransfer.files?.[0]||null)}}>
            <label htmlFor="gc-file"><span className="gc-upload-symbol">{file?<CenterIcon name="file" size={25}/>:<UploadIcon/>}</span><div><strong dir="auto">{file?file.name:"اسحب ملف الوحدة هنا"}</strong><small>{file?fileSize(file.size)+" · جاهز للإنشاء":"PDF أو نص · حتى 20 MB"}</small></div><span className="gc-upload-button">{file?"تغيير":"اختيار"}</span></label><input ref={fileRef} id="gc-file" type="file" accept=".pdf,.txt,.md,.csv,.json" disabled={!!busy} onChange={event=>acceptFile(event.target.files?.[0]||null)}/>
          </div>
          {stage==="upload"&&<div className="gc-upload-progress"><div><span>رفع ملف المحتوى</span><b>{number(uploadPercent)}%</b></div><div><i style={{width:uploadPercent+"%"}}/></div></div>}
          {stage==="analyze"&&<div className="gc-analyze-progress"><span><CenterIcon name="spark" size={16}/> تحليل المحتوى وبناء الاختبار…</span><div><i/></div></div>}
          <div className="gc-step gc-step-target"><span className="gc-step-index"><CenterIcon name="target" size={16}/></span><div><b>الهدف العلاجي</b><small>سقف التحسين 80% من درجة القسم</small></div></div>
          <div className="gc-target-options" aria-label="اختيار النسبة العلاجية">{[60,65,70,75,80].map(value=><button key={value} type="button" className={goal===value?"active":""} aria-pressed={goal===value} disabled={!!busy||!!currentDraft?.existingId} onClick={()=>{setTarget(value);setDraft(null);setPreview(false)}}>{number(value)}%</button>)}</div>
          <div className="gc-target-display"><div className="gc-target-ring" style={{background:"conic-gradient(#1d9c83 "+goal+"%,#daebe9 0)"}}><span><b>{number(goal)}%</b></span></div><div><small>الدرجة المستهدفة</small><strong>{number(goalGrade)} <small>/ {number(maximum)}</small></strong><p>لا يُعدّل الرصد الأصلي تلقائيًا</p></div></div>
          <div className="gc-step"><span className="gc-step-index"><CenterIcon name="students" size={17}/></span><div><b>مجموعة الطلاب</b><small>{number(selectedCases.length)} طالب محدد من {number(available.length)} متاح</small></div></div>
          <button type="button" className="gc-generate" disabled={!!busy||(!file&&!currentDraft)} onClick={()=>currentDraft?setPreview(true):void generate()}><CenterIcon name={currentDraft?"check":"spark"} size={21}/><span>{stage==="upload"?"جارٍ رفع الملف…":stage==="analyze"?"جارٍ بناء الخطة…":currentDraft?"معاينة الخطة والاختبار":"إنشاء خطة واختبار علاجي"}</span><CenterIcon name="arrow" size={18}/></button>
          {message&&<div role="status" className={"gc-message "+(error?"error":"")}><CenterIcon name={error?"alert":"check"} size={19}/><span>{message}</span></div>}
          {savedTests.length>0&&<div className="gc-saved-tests"><h4>الاختبارات المحفوظة</h4>{savedTests.map(test=><button key={test.id} type="button" disabled={!!busy} onClick={()=>openSaved(test)}><CenterIcon name="file" size={18}/><div><b>{test.remediation.scopeLabel}</b><small>{number(test.targetStudentCodes?.length||0)} طالب · هدف {number(test.remediation.targetPercent)}%</small></div><CenterIcon name="arrow" size={16}/></button>)}</div>}
        </div>
        <section className="gc-panel gc-followup"><header><div><h3>مؤشر التدخل</h3><p>لحالات القسم والفصل المختار</p></div><strong>{number(coverage)}%</strong></header><div className="gc-coverage" aria-label="نسبة الحالات التي لها خطة أو تحسنت">{countAllCases>0?<><i className="wait" style={{width:waiting/countAllCases*100+"%"}}/><i className="work" style={{width:working/countAllCases*100+"%"}}/><i className="done" style={{width:achieved/countAllCases*100+"%"}}/></>:null}</div><div className="gc-legend"><span><i className="wait"/>بانتظار خطة <b>{number(waiting)}</b></span><span><i className="work"/>معتمدة <b>{number(working)}</b></span><span><i className="done"/>تحسن <b>{number(achieved)}</b></span></div></section>
      </div>
    </div>
    <dialog ref={modalRef} className="gr-preview" dir="rtl" onCancel={event=>{event.preventDefault();if(!busy)setPreview(false)}} aria-label="معاينة الخطة والاختبار">
      {preview&&currentDraft&&<><header><div><small>معاينة قبل الاعتماد</small><h2>{chosen?.label}</h2><p>{currentDraft.sourceName} · {number(currentDraft.questions.length)} أسئلة · الهدف {number(goalGrade)} / {number(maximum)}</p></div><button type="button" className="gr-close" disabled={!!busy} onClick={()=>setPreview(false)} aria-label="إغلاق">×</button></header><div className="gr-preview-body"><section className="gr-steps"><article><b>الأهداف التعليمية</b><ul>{currentDraft.learningPlan.objectives.map((item,index)=><li key={index}>{item}</li>)}</ul></article><article><b>مراجعة مركزة</b><ul>{currentDraft.learningPlan.review.map((item,index)=><li key={index}>{item}</li>)}</ul></article><article><b>أنشطة علاجية</b><ul>{currentDraft.learningPlan.practice.map((item,index)=><li key={index}>{item}</li>)}</ul></article><article><b>إعادة التقييم والمتابعة</b><p>{currentDraft.learningPlan.followUp}</p></article></section><div className="gr-preview-test"><h3>الاختبار العلاجي من محتوى الملف</h3><p>معاينة المعلم · الإجابة الصحيحة مميزة بالأخضر.</p>{currentDraft.questions.map((question,index)=><article key={question.id}><small>س {number(index+1)} · {question.skill}</small><strong>{question.text}</strong><div>{question.options.map((option,optionIndex)=><span key={optionIndex} className={question.correctIndex===optionIndex?"correct":""}>{question.correctIndex===optionIndex?"✓ ":""}{option}</span>)}</div></article>)}</div></div><footer><div><b>{number(selectedCases.length)} طالب محدد</b><small>{selectedCases.length?"سيظهر الاختبار لهؤلاء الطلاب فقط":"حدد الطلاب في الكشف لاعتماد الخطة"}</small>{error&&<p className="gr-error" role="alert">{message}</p>}</div><button type="button" className="gr-action" disabled={!!busy||!selectedCases.length} onClick={()=>void approve()}>{busy==="save"?"جارٍ الاعتماد…":"اعتماد ونشر للمحددين"}</button><button type="button" className="gr-action gr-secondary" disabled={!!busy} onClick={()=>setPreview(false)}>العودة للكشف</button></footer></>}
    </dialog>
  </section>;
}
