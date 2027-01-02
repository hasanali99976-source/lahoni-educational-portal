"use client";
import { useEffect, useState, useRef, type ReactNode } from "react";
import Link from "next/link";
import { useTeacherClient } from "../../lib/teacher-client";
import { remediationScope, saveRemediationBatchInSnapshot, useRemediationSnapshot } from "../../lib/grade-remediation-client";
import { remediationTarget, remediationPriority, type RemediationPriority, type RemediationCase, type RemediationDiagnostic, type RemediationLearningPlan, type RemediationQuestion, type RemediationRecord } from "../../lib/grade-remediation";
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
  const sections=snapshot.scopes.filter(item=>item.id.startsWith("section-"));
  const total=snapshot.scopes.find(item=>item.id==="total");
  const displayScopes=total&&total.count>0?[...sections,total]:sections;
  const firstScope=sections.some(item=>item.count>0)||!total?.count?(sections.length>1?"all-sections":sections[0]?.id||""):(total?.id||"");
  const shortLabel=(label:string)=>label.split(/\s+[-–—]\s+/)[0].trim();
  const href=(id:string)=>"/teacher/diagnostics?source=grades"+(id?"&scope="+encodeURIComponent(id):"");
  return <section dir="rtl" className="gr-notice gr-notice-compact" data-alert={snapshot.alertCount>0} aria-label="تنبيهات التحصيل في جميع الفصول">
    <div className="gr-notice-main">
      <span className="gr-bell" aria-hidden="true"><TreatmentIcon level={snapshot.alertCount?"urgent":"improved"} size={24}/></span>
      <div className="gr-notice-title"><strong><b className="gr-notice-count" dir="ltr">{number(snapshot.alertCount)}</b><span>{snapshot.alertCount?"طلاب بحاجة إلى دعم":"لا توجد حالات تحتاج دعمًا"}</span></strong><small>جميع الفصول · أقل من 60٪ بعد الخصم</small></div>
    </div>
    <div className="gr-scope-strip" aria-label="الحالات حسب نطاق التحصيل">{displayScopes.map(scope=><Link prefetch={false} key={scope.id} href={href(scope.id)} onClick={event=>{if(!canLeave())event.preventDefault()}} className={scope.count?"gr-scope gr-low":"gr-scope"} title={scope.label+" · "+number(scope.count)+" حالة"} aria-label={scope.label+" · "+number(scope.count)+" حالة"}><span>{scope.id==="total"?"التحصيل الكلي":shortLabel(scope.label)}</span><b dir="ltr">{number(scope.count)}</b></Link>)}</div>
    <Link prefetch={false} className="gr-action" href={href(firstScope)} onClick={event=>{if(!canLeave())event.preventDefault()}}><TreatmentIcon level="high" size={18}/><span>مركز الإسعاف العلاجي</span><CenterIcon name="arrow" size={16}/></Link>
  </section>;
}


type Draft={generationMode?:"local"|"ai";requestId:string;existingId?:string;sourceName:string;questions:RemediationQuestion[];learningPlan:RemediationLearningPlan;targetPercent:number;scopeId:string;planId:string};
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
/** Distinct academic-treatment symbols; the levels use saved grades only. */
function TreatmentIcon({level,size=24}:{level:RemediationPriority;size?:number}){
  const paths:Record<RemediationPriority,ReactNode>={
    urgent:<><rect x="2.5" y="2.5" width="27" height="27" rx="8"/><path d="M5.5 16h5l3-6 4 12 3-6h6"/><path d="M23 6v5m-2.5-2.5h5"/></>,
    high:<><rect x="3.5" y="10" width="25" height="18" rx="4"/><path d="M11 10V7a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3M3.5 15h25M16 16.5v8m-4-4h8"/></>,
    support:<><path d="M16 7.5C12.5 4.5 7.4 4.3 3 6.7v18c4.4-2.5 9.5-2.1 13 1.3 3.5-3.4 8.6-3.8 13-1.3v-18c-4.4-2.4-9.5-2.2-13 1zm0 0V26M6.5 12h6m-6 4h6m-6 4h6M22.5 10v9m-4.5-4.5h9"/></>,
    improved:<><path d="M16 3.5c4 3.1 8.4 4.9 12 5.2v8.4c0 6.1-5.1 10.9-12 13-6.9-2.1-12-6.9-12-13V8.7c3.6-.3 8-2.1 12-5.2Z"/><path d="m10.5 16 4 4 7.5-8"/></>
  };
  return <svg className={"ec-treatment-symbol ec-symbol-"+level} width={size} height={size} viewBox="0 0 32 32" stroke="currentColor" fill="none" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[level]}</svg>;
}
function AcademicAmbulance({active}:{active:boolean}){
  return <svg className={"ec-ambulance "+(active?"in-motion":"")} viewBox="0 0 116 66" width="105" height="60" aria-hidden="true">
    <g fill="none" stroke="#75b7c0" strokeWidth="1.6" strokeLinecap="round" className="ec-ambulance-road"><path d="M4 59h108M5 53h11m-10-6h7m92 6h9"/></g>
    <g className="ec-ambulance-vehicle" strokeLinecap="round" strokeLinejoin="round">
      <path className="ec-ambulance-beacon-halo" d="M50 14c0-9 7-15 15-15s15 6 15 15" fill="#ffc1ca" opacity=".4"/>
      <path d="M24 18h58q9 0 9 9v22H16V27q0-9 8-9Z" fill="#f7ffff" stroke="#286b82" strokeWidth="2"/>
      <path d="M16 28h-3L3.5 38v10q0 4 4 4h15V28Z" fill="#d5f6f8" stroke="#286b82" strokeWidth="2"/>
      <path d="M6 40h12V30h-4L6 40Z" fill="#82c9d6" stroke="#286b82" strokeWidth="1.5"/>
      <path d="M24 39h66v8H24Z" fill="#dceff3"/>
      <path d="M39 39h14l4-8 6 13 5-5h12" fill="none" stroke="#cf3157" strokeWidth="2.7" className="ec-ambulance-pulse"/>
      <rect x="58" y="12" width="14" height="7" rx="3" fill="#dc3155" stroke="#b52348" strokeWidth="1.2"/>
      <path d="M65 9V5m-9 5-3-3m21 3 3-3" stroke="#ee4e6e" strokeWidth="2" className="ec-siren-rays"/>
      <path d="M91 47h5v5H7" fill="none" stroke="#286b82" strokeWidth="2"/>
      <circle cx="25" cy="52" r="8" fill="#254a63" stroke="#17384d" strokeWidth="1.4"/><circle cx="25" cy="52" r="3.3" fill="#d0edf0"/>
      <circle cx="78" cy="52" r="8" fill="#254a63" stroke="#17384d" strokeWidth="1.4"/><circle cx="78" cy="52" r="3.3" fill="#d0edf0"/>
      <rect x="35" y="24" width="15" height="12" rx="2" fill="#fce1e8"/><path d="M42.5 26v8m-4-4h8" stroke="#bb2c50" strokeWidth="2.1"/>
      <path d="M84 26v8" stroke="#96c5d0" strokeWidth="2"/>
    </g>
  </svg>;
}
function TickBox({checked,disabled,onChange,label,children}:{checked:boolean;disabled?:boolean;onChange:()=>void;label:string;children?:ReactNode}){
  return <button type="button" role="checkbox" aria-checked={checked} aria-label={label} disabled={disabled} className={"ec-tick-control "+(checked?"checked":"")} onClick={onChange}><span className="ec-tick-square" aria-hidden="true">{checked&&<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 8 3 3 7-7"/></svg>}</span>{children&&<span className="ec-tick-label">{children}</span>}</button>;
}

const fileSize=(bytes:number)=>number(bytes/(1024*1024))+" MB";

export default function GradeRemediationAlerts({tests,onPublished,onResults}:{tests:RemediationDiagnostic[];onPublished:(item:RemediationDiagnostic)=>void;onResults:(testId:string)=>void}){
  const session=useTeacherClient(),scope=remediationScope(session);
  const snapshot=useRemediationSnapshot(scope);
  const [selected,setSelected]=useState("");
  const [className,setClassName]=useState("all");
  const [status,setStatus]=useState("low");
  const [priority,setPriority]=useState<"all"|RemediationPriority>("all");
  const [search,setSearch]=useState("");
  const [roomOpen,setRoomOpen]=useState(false);
  const [filtersOpen,setFiltersOpen]=useState(false);
  const [unitMenuOpen,setUnitMenuOpen]=useState(false);
  const unitMenuRef=useRef<HTMLDivElement>(null);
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
  useEffect(()=>{const params=new URLSearchParams(window.location.search);setSelected(params.get("scope")||"");setClassName(params.get("class")||"all");setChecked([]);setDraft(null);setFile(null);setPreview(false);setMessage("");setSearch("");setStatus("low");setPriority("all");setStage("");setUploadPercent(0);setRoomOpen(false);setFiltersOpen(false);setUnitMenuOpen(false);uploadedRef.current=null;},[scope]);
  useEffect(()=>{const dialog=modalRef.current;if(!dialog)return;if(preview&&!dialog.open)dialog.showModal();if(!preview&&dialog.open)dialog.close();},[preview]);
  useEffect(()=>{if(roomOpen&&!preview&&window.matchMedia("(max-width: 1000px)").matches)uploadRef.current?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});},[roomOpen,preview]);
  useEffect(()=>{if(!unitMenuOpen)return;const close=(event:PointerEvent)=>{if(!unitMenuRef.current?.contains(event.target as Node))setUnitMenuOpen(false)};const escape=(event:KeyboardEvent)=>{if(event.key==="Escape")setUnitMenuOpen(false)};document.addEventListener("pointerdown",close);document.addEventListener("keydown",escape);return()=>{document.removeEventListener("pointerdown",close);document.removeEventListener("keydown",escape)}},[unitMenuOpen]);
  if(!snapshot)return <section className="gr-workspace gr-empty-workspace" dir="rtl"><header className="gr-header"><div><h2>مركز الإسعاف العلاجي</h2><p>حمّل التحصيل المحفوظ للمادة الحالية أولًا، حتى تُحدد الحالات بدقة من خطة الرصد.</p></div><Link prefetch={false} href="/teacher/grades" className="gr-action">فتح التحصيل ←</Link></header></section>;
  const sectionScopes=snapshot.scopes.filter(item=>item.id.startsWith("section-"));
  const allSectionOption={id:"all-sections",label:snapshot.plan.mode==="units"?"جميع الوحدات":snapshot.plan.mode==="periods"?"جميع الفترات":"جميع الأقسام",count:sectionScopes.reduce((sum,item)=>sum+item.count,0)};
  const scopeOptions=sectionScopes.length>1?[allSectionOption,...snapshot.scopes]:snapshot.scopes;
  const chosen=scopeOptions.find(item=>item.id===selected)||scopeOptions[0];
  const allSections=chosen?.id==="all-sections";
  const totalScope=snapshot.scopes.find(item=>item.id==="total");
  const shortUnit=(label:string)=>label.split(/\s+[-–—]\s+/)[0].trim();
  const selectedUnit=sectionScopes.find(item=>item.id===chosen?.id);
  const unitButtonLabel=selectedUnit?shortUnit(selectedUnit.label):snapshot.plan.mode==="units"?"اختر وحدة":snapshot.plan.mode==="periods"?"اختر فترة":"اختر قسمًا";
  const selectedScope=chosen?.id||"";
  const maximum=selectedScope==="total"?100:snapshot.plan.sections.find(item=>"section-"+item.id===selectedScope)?.max||0;
  const classes=[...new Set(snapshot.students.map(item=>item.class))];
  const classFilter=classes.includes(className)?className:"all";
  const scopedCases=snapshot.cases.filter(item=>(allSections?item.scopeId.startsWith("section-"):item.scopeId===selectedScope)&&(classFilter==="all"||item.student.class===classFilter));
  const waiting=scopedCases.filter(item=>item.low&&!item.record?.diagnosticId).length;
  const working=scopedCases.filter(item=>item.low&&!!item.record?.diagnosticId).length;
  const achieved=scopedCases.filter(item=>!item.low&&!!item.record).length;
  const lowCount=scopedCases.filter(item=>item.low).length;
  const eligible=(item:RemediationCase)=>item.low&&!item.record?.diagnosticId;
  const searchTerm=search.trim().toLocaleLowerCase("ar");
  const visible=scopedCases.filter(item=>(status==="all"||(status==="low"?item.low:status==="new"?eligible(item):status==="working"?item.low&&!!item.record?.diagnosticId:!item.low&&!!item.record))&&(priority==="all"||remediationPriority(item)===priority)&&(!searchTerm||item.student.name.toLocaleLowerCase("ar").includes(searchTerm)||item.student.code.toLocaleLowerCase("ar").includes(searchTerm))).sort((a,b)=>a.percentage-b.percentage||a.student.name.localeCompare(b.student.name,"ar"));
  const available=allSections?[]:visible.filter(eligible),selectedCases=available.filter(item=>checked.includes(item.student.code));
  const allChecked=available.length>0&&selectedCases.length===available.length;
  const savedTests=tests.filter(test=>test.remediation?.planId===snapshot.plan.id&&test.remediation.planVersion===snapshot.plan.version&&test.remediation.scopeId===selectedScope&&test.remediation.maximum===maximum);
  const currentDraft=draft?.scopeId===selectedScope&&draft.planId===snapshot.plan.id?draft:null;
  const goal=currentDraft?.targetPercent??target;
  const goalGrade=remediationTarget(maximum,goal);
  const notify=(text:string,isError=false)=>{setMessage(text);setError(isError)};
  function switchScope(id:string){setUnitMenuOpen(false);if(busy||id===selectedScope)return;setSelected(id);if(id==="all-sections")setRoomOpen(false);setChecked([]);setStatus("low");setPriority("all");setSearch("");setFile(null);setDraft(null);setPreview(false);setMessage("");setUploadPercent(0);uploadedRef.current=null;if(fileRef.current)fileRef.current.value="";}
  function toggle(studentCode:string){setChecked(current=>current.includes(studentCode)?current.filter(code=>code!==studentCode):[...current,studentCode]);}
  function selectRow(item:RemediationCase){
    if(!snapshot)return;
    if(allSections){
      switchScope(item.scopeId);
      setRoomOpen(true);
      if(item.record?.diagnosticId){
        const saved=tests.find(value=>value.id===item.record?.diagnosticId&&value.remediation.scopeId===item.scopeId);
        if(saved){openSaved(saved);return;}
        notify("الاختبار المرتبط بالخطة غير متاح. افتح الاختبارات المحفوظة للتحقق.",true);return;
      }
      setChecked([item.student.code]);
      const saved=tests.find(test=>test.remediation?.planId===snapshot.plan.id&&test.remediation.planVersion===snapshot.plan.version&&test.remediation.scopeId===item.scopeId&&test.remediation.maximum===item.maximum);
      if(saved)openSaved(saved);else notify("تم تحديد الطالب في "+item.label+". ارفع ملف دروس الوحدة لإنشاء الخطة.");
      return;
    }
    if(item.record?.diagnosticId){const test=tests.find(value=>value.id===item.record?.diagnosticId);if(test){openSaved(test);return;}setRoomOpen(true);notify("الاختبار المرتبط بالخطة غير متاح. افتح الاختبارات المحفوظة للتحقق.",true);return;}
    setChecked([item.student.code]);setRoomOpen(true);
    if(currentDraft)setPreview(true);else if(savedTests[0])openSaved(savedTests[0]);
    else notify("تم تحديد الطالب. ارفع ملف دروس القسم لإنشاء الاختبار والخطة.");
  }
  function openSaved(test:RemediationDiagnostic){setRoomOpen(true);setDraft({existingId:test.id,requestId:test.id,scopeId:test.remediation.scopeId,planId:test.remediation.planId,sourceName:test.remediation.sourceName,questions:test.questions,learningPlan:test.remediation.learningPlan,targetPercent:test.remediation.targetPercent});setPreview(true);setMessage("");}
  function acceptFile(next:File|null){
    if(busy)return;
    uploadedRef.current=null;setUploadPercent(0);setDraft(null);setPreview(false);setMessage("");
    if(!next){setFile(null);return;}
    if(!/\.(pdf|txt|md|csv|json)$/i.test(next.name)){setFile(null);notify("اختر ملف PDF أو ملفًا نصيًا مدعومًا.",true);return;}
    if(!next.size||next.size>DIAGNOSTIC_UPLOAD_MAX){setFile(null);notify("الحجم المدعوم حتى 20 MB. اختر ملفًا أصغر.",true);return;}
    setFile(next);notify("تم اختيار الملف. يمكنك إنشاء الخطة مباشرة.");
  }
  async function generate(){
    if(allSections||!file||busy||!session.subjectKey||!chosen||!snapshot)return;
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
      setDraft({generationMode:data.generationMode==="local"?"local":"ai",requestId:crypto.randomUUID(),scopeId:selectedScope,planId:snapshot.plan.id,sourceName:selectedFile.name,questions:data.questions.map((question:RemediationQuestion,index:number)=>({...question,id:"q"+(index+1)})),learningPlan:data.learningPlan,targetPercent:target});
      setPreview(true);notify(data.generationMode==="local"?"تم استخراج مسودة من نص الدروس محليًا. راجع الأسئلة قبل اعتمادها.":"تم تجهيز الاختبار والخطة. راجع المعاينة واعتمدها للمحددين.");
    }catch(e){notify(e instanceof Error?e.message:"تعذر الاتصال بخدمة الإنشاء الذكي.",true);}finally{setBusy("");setStage("");}
  }
  async function approve(){
    if(allSections||!currentDraft||!snapshot||!selectedCases.length||busy||!session.subjectKey)return;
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
  const changeStatus=(next:string)=>{setStatus(next);setPriority("all");setChecked([])};
  const changePriority=(next:RemediationPriority)=>{setPriority(current=>current===next?"all":next);setStatus("low");setChecked([])};
  const countAllCases=waiting+working+achieved;
  const filterCount=Number(classFilter!=="all")+Number(status!=="low");
  const coverage=countAllCases?Math.round((working+achieved)/countAllCases*100):0;
  const priorityLabels:Record<RemediationPriority,string>={urgent:"إسعاف تحصيلي",high:"علاج مكثف",support:"علاج داعم",improved:"تحسن تحصيلي"};
  const triage:{id:"urgent"|"high"|"support";name:string;range:string;icon:CenterIconName;count:number}[]=[
    {id:"urgent",name:"إسعاف عاجل",range:"أقل من 40%",icon:"alert",count:scopedCases.filter(item=>remediationPriority(item)==="urgent").length},
    {id:"high",name:"علاج مكثف",range:"40% – أقل من 50%",icon:"clock",count:scopedCases.filter(item=>remediationPriority(item)==="high").length},
    {id:"support",name:"علاج داعم",range:"50% – أقل من 60%",icon:"target",count:scopedCases.filter(item=>remediationPriority(item)==="support").length}
  ];
  function actions(item:RemediationCase){return <div className="ec-actions"><button type="button" className={item.record?.diagnosticId?"ec-btn ec-btn-light":"ec-btn ec-btn-primary"} disabled={!!busy||(!eligible(item)&&!item.record?.diagnosticId)} onClick={()=>selectRow(item)}><TreatmentIcon level={remediationPriority(item)} size={18}/>{item.record?.diagnosticId?"عرض الخطة":"بدء العلاج"}</button>{item.record?.diagnosticId&&<button type="button" className="ec-btn ec-btn-light" disabled={!!busy} onClick={()=>onResults(item.record!.diagnosticId!)}>النتائج</button>}{item.record&&<Link prefetch={false} className="ec-btn ec-btn-link" href={gradeLink(item)}>الرصد <CenterIcon name="arrow" size={14}/></Link>}</div>;}
  function caseStatus(item:RemediationCase){return item.low?item.record?.diagnosticId?"خطة معتمدة":"بانتظار خطة":"تحسن";}
  return <section className="gr-workspace gr-emergency" dir="rtl" aria-label="مركز الإسعاف العلاجي">
    <header className="ec-hero"><svg className="ec-hero-signal" viewBox="0 0 320 70" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path d="M0 35h68l13-7 11 10 17-27 15 49 20-27 13 7h36l13-10 12 9 14-27 15 47 20-26h43" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
      <div className="ec-hero-brand"><div className="ec-ambulance-bay"><AcademicAmbulance active={snapshot.alertCount>0}/></div><div><h2>مركز الإسعاف العلاجي</h2><p>{session.subject||"المادة"} <i/> {session.activeGradeLabel||"الصف الحالي"}</p></div></div>
      <div className="ec-hero-count"><span className="ec-hero-count-icon"><CenterIcon name="students" size={22}/></span><div><strong dir="ltr">{number(snapshot.alertCount)}</strong><small>طالبًا بحاجة للدعم</small></div></div>
      <div className="ec-hero-progress" aria-label={"تغطية التدخل في النطاق الحالي "+number(coverage)+" بالمئة"}><span className="ec-hero-progress-ring" style={{background:"conic-gradient(#81f2c9 "+coverage+"%,#ffffff24 0)"}}><CenterIcon name="recovery" size={20}/></span><div><b dir="ltr">{number(coverage)}%</b><small>تغطية التدخل</small></div></div>
      {!allSections&&<button type="button" className={"ec-room-trigger "+(roomOpen?"active":"")} aria-pressed={roomOpen} aria-expanded={roomOpen} aria-controls="ec-intervention-room" disabled={allSections||!!busy&&roomOpen} title={allSections?"اختر وحدة أو ابدأ العلاج من صف الطالب":undefined} onClick={()=>setRoomOpen(value=>!value)}><TreatmentIcon level="high" size={25}/><span>غرفة التدخل العلاجي</span>{selectedCases.length>0&&<b dir="ltr">{number(selectedCases.length)}</b>}<CenterIcon name="arrow" size={16}/></button>}
      <Link prefetch={false} href="/teacher/grades" className="ec-hero-link" aria-label="التحصيل العلمي" title="التحصيل العلمي"><CenterIcon name="trend" size={19}/><span>التحصيل</span></Link>
    </header>
    <div className={"ec-workspace "+(roomOpen?"room-open":"")}>
      <section className="ec-panel ec-roster">
        <div className="ec-control-deck">
          <div className="ec-scope-control" aria-label="نطاق التحصيل">
            {sectionScopes.length>1&&<button type="button" className={"ec-scope-all "+(allSections?"active":"")} aria-pressed={allSections} disabled={!!busy} onClick={()=>switchScope("all-sections")}><CenterIcon name="grid" size={18}/><span>{allSectionOption.label}</span><b dir="ltr">{number(allSectionOption.count)}</b></button>}
            <div className="ec-unit-menu" ref={unitMenuRef}>
              <button type="button" className={"ec-scope-unit "+(selectedUnit?"active":"")} aria-expanded={unitMenuOpen} aria-controls="ec-unit-options" disabled={!!busy} onClick={()=>setUnitMenuOpen(value=>!value)} title={selectedUnit?.label}><TreatmentIcon level="support" size={21}/><span>{unitButtonLabel}</span><svg className="ec-scope-chevron" viewBox="0 0 16 16" width="16" height="16" stroke="currentColor" fill="none" strokeWidth="1.8" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>
              {unitMenuOpen&&<div className="ec-unit-options" id="ec-unit-options" aria-label="الوحدات المتاحة">{sectionScopes.map(item=><button key={item.id} type="button" aria-pressed={selectedScope===item.id} disabled={!!busy} onClick={()=>switchScope(item.id)}><TreatmentIcon level="support" size={20}/><span><b>{shortUnit(item.label)}</b>{shortUnit(item.label)!==item.label&&<small>{item.label.slice(shortUnit(item.label).length).replace(/^\s*[-–—]\s*/,"")}</small>}</span><strong dir="ltr">{number(item.count)}</strong></button>)}</div>}
            </div>
          </div>
          <label className="ec-search"><CenterIcon name="search" size={17}/><input value={search} aria-label="البحث عن طالب" placeholder="ابحث عن طالب…" disabled={!!busy} onChange={event=>{setSearch(event.target.value);setChecked([])}}/></label>
          <button type="button" className={"ec-filter-trigger "+(filtersOpen||filterCount?"active":"")} aria-expanded={filtersOpen} aria-controls="ec-advanced-filters" disabled={!!busy} onClick={()=>setFiltersOpen(value=>!value)}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8z"/></svg><span>تصفية</span>{filterCount>0&&<b>{filterCount}</b>}</button>
        </div>
        <div className="ec-filters ec-advanced-filters" id="ec-advanced-filters" hidden={!filtersOpen}><label><span>الفصل</span><select value={classFilter} disabled={!!busy} onChange={event=>{setClassName(event.target.value);setChecked([])}}><option value="all">جميع الفصول</option>{classes.map(item=><option key={item} value={item}>{item}</option>)}</select></label><label><span>الحالة</span><select value={status} disabled={!!busy} onChange={event=>changeStatus(event.target.value)}><option value="low">يحتاجون علاجًا</option><option value="new">بانتظار خطة</option><option value="working">خطة معتمدة</option><option value="achieved">تحسنوا</option><option value="all">جميع الحالات</option></select></label>{totalScope&&<button className={"ec-total-control "+(selectedScope==="total"?"active":"")} type="button" aria-pressed={selectedScope==="total"} disabled={!!busy} onClick={()=>{switchScope("total");setFiltersOpen(false)}}><CenterIcon name="trend" size={17}/> التحصيل الكلي من 100 <b dir="ltr">{number(totalScope.count)}</b></button>}</div>
        <div className="ec-triage-grid" aria-label="فرز الحالة بحسب التحصيل">
          <button type="button" data-priority="all" aria-label="عرض جميع الأولويات العلاجية" aria-pressed={priority==="all"&&status==="low"} className={priority==="all"&&status==="low"?"active":""} disabled={!!busy} onClick={()=>{setPriority("all");setStatus("low");setChecked([])}}><span className="ec-triage-icon"><CenterIcon name="students" size={21}/></span><div className="ec-triage-label"><b>جميع الحالات</b><small>تحتاج تدخلًا</small></div><strong dir="ltr">{number(lowCount)}</strong></button>
          {triage.map(item=><button key={item.id} type="button" data-priority={item.id} className={priority===item.id?"active":""} aria-pressed={priority===item.id} title={item.range} disabled={!!busy} onClick={()=>changePriority(item.id)}><span className="ec-triage-icon"><TreatmentIcon level={item.id} size={25}/></span><div className="ec-triage-label"><b>{item.name}</b><small>{item.range}</small></div><strong dir="ltr">{number(item.count)}</strong>{item.id==="urgent"&&item.count>0&&<span className="ec-urgent-ping" aria-hidden="true"/>}</button>)}
        </div>
        <div className="ec-selection-bar"><span className="ec-roster-count"><CenterIcon name="list" size={18}/><b dir="ltr">{number(visible.length)}</b> حالة <i/> {allSections?<>{number(new Set(visible.map(item=>item.student.code)).size)} طالبًا</>:<span title={chosen?.label}>{selectedScope==="total"?"التحصيل الكلي":selectedUnit?shortUnit(selectedUnit.label):chosen?.label} · {number(maximum)} درجة</span>}</span>{allSections?null:<TickBox checked={allChecked} disabled={!!busy||!available.length} onChange={()=>setChecked(allChecked?[]:available.map(item=>item.student.code))} label="تحديد جميع الطلاب المتاحين">تحديد الكل</TickBox>}{selectedCases.length>0&&<><span className="ec-selected"><b dir="ltr">{number(selectedCases.length)}</b> محدد</span><button type="button" className="ec-btn ec-btn-primary" disabled={!!busy} onClick={()=>{setRoomOpen(true);if(currentDraft)setPreview(true);else if(savedTests[0])openSaved(savedTests[0])}}><TreatmentIcon level="high" size={19}/> تدخل جماعي</button></>}</div>
        {!visible.length?<div className="ec-empty"><span><CenterIcon name="check" size={30}/></span><strong>لا توجد حالات في هذا النطاق</strong><small>{selectedScope==="total"?"يُحتسب المجموع بعد اكتمال رصد جميع الوحدات أو الفترات فقط.":"غيّر الأولوية أو الفصل لعرض الطلاب المطابقين."}</small></div>:<div className="ec-table-wrap" tabIndex={0} role="region" aria-label="كشف الطلاب المحتاجين للتدخل العلاجي"><table className="ec-table ec-compact-table"><colgroup><col className="ec-col-student"/><col className="ec-col-current"/><col className="ec-col-target"/><col className="ec-col-status"/><col className="ec-col-actions"/></colgroup><thead><tr><th>الطالب</th><th>التحصيل الحالي</th><th>الهدف العلاجي</th><th>الأولوية والحالة</th><th>الإجراء</th></tr></thead><tbody>{visible.map(item=><tr key={item.student.code+":"+item.key} data-priority={remediationPriority(item)} className={!allSections&&checked.includes(item.student.code)?"selected":""}><td className="ec-name-cell"><div className="ec-student-inline">{!allSections&&<TickBox checked={checked.includes(item.student.code)&&eligible(item)} disabled={!eligible(item)||!!busy} onChange={()=>toggle(item.student.code)} label={"تحديد "+item.student.name}/>}<div className="ec-student-info"><b>{item.student.name}</b><small>{item.student.class} <i/> <span dir="ltr">{item.student.code}</span>{allSections&&<span className="ec-unit-context" title={item.label}><CenterIcon name="file" size={12}/>{shortUnit(item.label)}</span>}</small></div></div></td><td className="ec-score-cell"><div className="ec-score-readout" dir="ltr"><b className="ec-table-current">{number(item.earned)} <small>/ {number(item.maximum)}</small></b><span>{number(item.percentage)}%</span></div><div className="ec-score-track" dir="ltr" role="img" aria-label={"التحصيل الحالي "+number(item.percentage)+" بالمئة"}><span style={{width:Math.max(0,Math.min(100,item.percentage))+"%"}}/><i style={{left:Math.max(0,Math.min(100,item.record?.targetPercent??goal))+"%"}} title={"الهدف "+number(item.record?.targetPercent??goal)+"%"} /></div>{item.record&&<small className="ec-before-score">قبل التدخل: <b dir="ltr">{number(item.record.beforeEarned)} / {number(item.record.beforeMaximum)}</b></small>}</td><td className="ec-goal-cell"><span className="ec-goal-medal"><CenterIcon name="target" size={17}/><b dir="ltr">{number(item.record?.targetEarned??remediationTarget(item.maximum,goal))} / {number(item.maximum)}</b></span></td><td><div className="ec-case-stack"><span className="ec-priority-tag"><TreatmentIcon level={remediationPriority(item)} size={19}/>{priorityLabels[remediationPriority(item)]}</span><span className={"ec-case-status"+(!item.low&&item.record?" improved":item.record?.diagnosticId?" approved":"")}><i/>{caseStatus(item)}</span></div></td><td>{actions(item)}</td></tr>)}</tbody></table></div>}
      </section>
      <aside className="ec-side" id="ec-intervention-room" hidden={!roomOpen||allSections} aria-label="غرفة الإسعاف العلاجي">
        <div className="ec-panel ec-intervention" ref={uploadRef}>
          <header className="ec-intervention-head"><span><TreatmentIcon level="high" size={29}/></span><div><h3>غرفة الإسعاف</h3><p>الخطة والاختبار العلاجي</p></div><button type="button" aria-label="إغلاق غرفة الإسعاف" title="إغلاق" className="ec-room-close" disabled={!!busy} onClick={()=>setRoomOpen(false)}>×</button></header>
          <section className="ec-intervention-step" data-step="group"><div className="ec-step-heading"><span className="ec-step-icon"><CenterIcon name="students" size={20}/></span><div><h4>مجموعة العلاج</h4><p>{number(available.length)} طالب متاح</p></div><b className="ec-selected-big" dir="ltr">{number(selectedCases.length)}</b></div>
            {selectedCases.length>0?<div className="ec-selected-triage">{triage.map(item=><span key={item.id} data-priority={item.id}><TreatmentIcon level={item.id} size={15}/>{item.name} <b dir="ltr">{number(selectedCases.filter(student=>remediationPriority(student)===item.id).length)}</b></span>)}</div>:<p className="ec-step-note">حدد الطلاب من الكشف.</p>}
          </section>
          <section className="ec-intervention-step" data-step="content"><div className="ec-step-heading"><span className="ec-step-icon"><TreatmentIcon level="support" size={21}/></span><div><h4>محتوى الوحدة</h4></div>{file&&<b className="ec-step-checked">✓</b>}</div>
            <div className={"ec-dropzone "+(file?"has-file ":"")+(dragging?"dragging":"")} onDragOver={event=>{event.preventDefault();if(!busy)setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={event=>{event.preventDefault();setDragging(false);if(!busy)acceptFile(event.dataTransfer.files?.[0]||null)}}>
              <label htmlFor="ec-file"><span className="ec-upload-icon">{file?<CenterIcon name="file" size={23}/>:<UploadIcon/>}</span><div><strong dir="auto">{file?file.name:"رفع ملف الوحدة"}</strong><small>{file?fileSize(file.size)+" · جاهز":"PDF أو نص · حتى 20 MB"}</small></div><span className="ec-upload-button">{file?"تغيير":"اختيار"}</span></label><input ref={fileRef} id="ec-file" type="file" aria-label="رفع ملف دروس الوحدة" accept=".pdf,.txt,.md,.csv,.json" disabled={!!busy} onChange={event=>acceptFile(event.target.files?.[0]||null)}/>
            </div>
            {stage==="upload"&&<div className="ec-upload-progress"><div><span>رفع ملف المحتوى</span><b dir="ltr">{number(uploadPercent)}%</b></div><div><i style={{width:uploadPercent+"%"}}/></div></div>}
            {stage==="analyze"&&<div className="ec-analyze-progress"><span><CenterIcon name="spark" size={16}/> تحليل المحتوى وبناء الاختبار…</span><div><i/></div></div>}
          </section>
          <section className="ec-intervention-step" data-step="goal"><div className="ec-step-heading"><span className="ec-step-icon"><TreatmentIcon level="improved" size={21}/></span><div><h4>هدف العلاج</h4><p>الحد الأعلى 80%</p></div></div>
            <div className="ec-target-picker" aria-label="النسبة المستهدفة">{[60,65,70,75,80].map(value=><button key={value} type="button" className={goal===value?"active":""} aria-pressed={goal===value} disabled={!!busy||!!currentDraft?.existingId} onClick={()=>{setTarget(value);setDraft(null);setPreview(false)}} dir="ltr">{number(value)}%</button>)}</div>
            <div className="ec-target-result"><span className="ec-target-gauge" style={{background:"conic-gradient(#168a79 "+goal+"%,#cfdfdf 0)"}}><span><b dir="ltr">{number(goal)}%</b></span></span><div><small>الدرجة المستهدفة</small><strong dir="ltr">{number(goalGrade)}<span> / {number(maximum)}</span></strong><p>الرصد الأصلي محفوظ</p></div></div>
          </section>
          <div className="ec-builder-action"><button type="button" className="ec-generate" disabled={!!busy||(!file&&!currentDraft)} onClick={()=>currentDraft?setPreview(true):void generate()}>{currentDraft?<CenterIcon name="check" size={21}/>:<TreatmentIcon level="high" size={23}/> }<span>{stage==="upload"?"جارٍ رفع الملف…":stage==="analyze"?"جارٍ إنشاء التدخل…":currentDraft?"معاينة الخطة والاختبار":"إنشاء خطة واختبار علاجي"}</span><CenterIcon name="arrow" size={18}/></button>
          {message&&<div role="status" className={"ec-message "+(error?"error":"")}><CenterIcon name={error?"alert":"check"} size={19}/><span>{message}</span></div>}</div>
          {savedTests.length>0&&<div className="ec-saved-tests"><h4>الاختبارات المحفوظة</h4>{savedTests.map(test=><button key={test.id} type="button" disabled={!!busy} onClick={()=>openSaved(test)}><CenterIcon name="file" size={18}/><div><b>{test.remediation.scopeLabel}</b><small>{number(test.targetStudentCodes?.length||0)} طالب · هدف {number(test.remediation.targetPercent)}%</small></div><CenterIcon name="arrow" size={16}/></button>)}</div>}
        </div>
        <section className="ec-panel ec-followup"><header><div><h3><TreatmentIcon level="improved" size={22}/> متابعة التحسن</h3><p>التغطية بالخطة أو التحسن</p></div><strong dir="ltr">{number(coverage)}%</strong></header><div className="ec-coverage" role="img" aria-label={"نسبة الحالات التي لها خطة أو تحسنت "+number(coverage)+" بالمئة"}>{countAllCases>0?<><i className="wait" style={{width:waiting/countAllCases*100+"%"}}/><i className="work" style={{width:working/countAllCases*100+"%"}}/><i className="done" style={{width:achieved/countAllCases*100+"%"}}/></>:null}</div><div className="ec-legend"><span><i className="wait"/>بانتظار <b dir="ltr">{number(waiting)}</b></span><span><i className="work"/>معتمدة <b dir="ltr">{number(working)}</b></span><span><i className="done"/>تحسن <b dir="ltr">{number(achieved)}</b></span></div></section>
      </aside>
    </div>
    <dialog ref={modalRef} className="gr-preview" dir="rtl" onCancel={event=>{event.preventDefault();if(!busy)setPreview(false)}} aria-label="معاينة الخطة والاختبار">
      {preview&&currentDraft&&<><header><div><small>معاينة قبل الاعتماد</small><h2>{chosen?.label}</h2><p>{currentDraft.sourceName} · {number(currentDraft.questions.length)} أسئلة · الهدف {number(goalGrade)} / {number(maximum)}</p></div><button type="button" className="gr-close" disabled={!!busy} onClick={()=>setPreview(false)} aria-label="إغلاق">×</button></header><div className="gr-preview-body">{currentDraft.generationMode==="local"&&<div className="ec-local-draft" role="status"><CenterIcon name="file" size={21}/><div><b>مسودة نصية من محتوى الدروس</b><p>تم إعداد أسئلة استرجاع من النص دون خدمة خارجية. تحقق من قراءة النص والإجابات قبل الاعتماد.</p></div></div>}<section className="gr-steps"><article><b>الأهداف التعليمية</b><ul>{currentDraft.learningPlan.objectives.map((item,index)=><li key={index}>{item}</li>)}</ul></article><article><b>مراجعة مركزة</b><ul>{currentDraft.learningPlan.review.map((item,index)=><li key={index}>{item}</li>)}</ul></article><article><b>أنشطة علاجية</b><ul>{currentDraft.learningPlan.practice.map((item,index)=><li key={index}>{item}</li>)}</ul></article><article><b>إعادة التقييم والمتابعة</b><p>{currentDraft.learningPlan.followUp}</p></article></section><div className="gr-preview-test"><h3>الاختبار العلاجي من محتوى الملف</h3><p>معاينة المعلم · الإجابة الصحيحة مميزة بالأخضر.</p>{currentDraft.questions.map((question,index)=><article key={question.id}><small>س {number(index+1)} · {question.skill}</small><strong>{question.text}</strong><div>{question.options.map((option,optionIndex)=><span key={optionIndex} className={question.correctIndex===optionIndex?"correct":""}>{question.correctIndex===optionIndex?"✓ ":""}{option}</span>)}</div></article>)}</div></div><footer><div><b>{number(selectedCases.length)} طالب محدد</b><small>{selectedCases.length?"سيظهر الاختبار لهؤلاء الطلاب فقط":"حدد الطلاب في الكشف لاعتماد الخطة"}</small>{error&&<p className="gr-error" role="alert">{message}</p>}</div><button type="button" className="gr-action" disabled={!!busy||!selectedCases.length} onClick={()=>void approve()}>{busy==="save"?"جارٍ الاعتماد…":"اعتماد ونشر للمحددين"}</button><button type="button" className="gr-action gr-secondary" disabled={!!busy} onClick={()=>setPreview(false)}>العودة للكشف</button></footer></>}
    </dialog>
  </section>;
}
