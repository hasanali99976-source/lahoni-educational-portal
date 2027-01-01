"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useTeacherClient } from "../../lib/teacher-client";
import { remediationScope, saveRemediationBatchInSnapshot, useRemediationSnapshot } from "../../lib/grade-remediation-client";
import { remediationTarget, type RemediationCase, type RemediationDiagnostic, type RemediationLearningPlan, type RemediationQuestion, type RemediationRecord } from "../../lib/grade-remediation";
import "./grade-remediation.css";

const number = (value:number) => value.toLocaleString("ar-SA",{maximumFractionDigits:2});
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
export default function GradeRemediationAlerts({tests,onPublished,onResults}:{tests:RemediationDiagnostic[];onPublished:(item:RemediationDiagnostic)=>void;onResults:(testId:string)=>void}){
  const session=useTeacherClient(),scope=remediationScope(session);
  const snapshot=useRemediationSnapshot(scope);
  const [selected,setSelected]=useState("");
  const [className,setClassName]=useState("all");
  const [status,setStatus]=useState("low");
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
  useEffect(()=>{const params=new URLSearchParams(window.location.search);setSelected(params.get("scope")||"");setClassName(params.get("class")||"all");setChecked([]);setDraft(null);setFile(null);setPreview(false);setMessage("");},[scope]);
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
  const visible=scopedCases.filter(item=>status==="all"||(status==="low"?item.low:status==="new"?eligible(item):status==="working"?item.low&&!!item.record?.diagnosticId:!item.low&&!!item.record)).sort((a,b)=>a.percentage-b.percentage||a.student.name.localeCompare(b.student.name,"ar"));
  const available=visible.filter(eligible),selectedCases=available.filter(item=>checked.includes(item.student.code));
  const allChecked=available.length>0&&selectedCases.length===available.length;
  const savedTests=tests.filter(test=>test.remediation?.planId===snapshot.plan.id&&test.remediation.planVersion===snapshot.plan.version&&test.remediation.scopeId===selectedScope&&test.remediation.maximum===maximum);
  const currentDraft=draft?.scopeId===selectedScope&&draft.planId===snapshot.plan.id?draft:null;
  const goal=currentDraft?.targetPercent??target;
  const goalGrade=remediationTarget(maximum,goal);
  const notify=(text:string,isError=false)=>{setMessage(text);setError(isError)};
  function switchScope(id:string){if(busy||id===selectedScope)return;setSelected(id);setChecked([]);setStatus("low");setFile(null);setDraft(null);setPreview(false);setMessage("");if(fileRef.current)fileRef.current.value="";}
  function toggle(studentCode:string){setChecked(current=>current.includes(studentCode)?current.filter(code=>code!==studentCode):[...current,studentCode]);}
  function selectRow(item:RemediationCase){
    if(item.record?.diagnosticId){const test=tests.find(value=>value.id===item.record?.diagnosticId);if(test){openSaved(test);return;}notify("الاختبار المرتبط بالخطة غير متاح. افتح الاختبارات المحفوظة للتحقق.",true);return;}
    setChecked([item.student.code]);uploadRef.current?.scrollIntoView({behavior:"smooth",block:"center"});
    if(currentDraft)setPreview(true);else if(savedTests[0])openSaved(savedTests[0]);
    else notify("تم تحديد الطالب. ارفع ملف دروس القسم لإنشاء الاختبار والخطة.");
  }
  function openSaved(test:RemediationDiagnostic){setDraft({existingId:test.id,requestId:test.id,scopeId:test.remediation.scopeId,planId:test.remediation.planId,sourceName:test.remediation.sourceName,questions:test.questions,learningPlan:test.remediation.learningPlan,targetPercent:test.remediation.targetPercent});setPreview(true);setMessage("");}
  async function generate(){
    if(!file||busy||!session.subjectKey||!chosen)return;
    if(file.size>4*1024*1024){notify("حجم الملف يتجاوز ٤ ميجابايت. ارفع ملف PDF مضغوطًا أو ملفًا نصيًا.",true);return;}
    const form=new FormData();form.set("subjectId",session.subjectKey);form.set("sourceType","file");form.set("purpose","remediation");form.set("file",file);form.set("count",selectedScope==="total"?"15":"10");form.set("difficulty","متدرج من المهارات الأساسية إلى التطبيق");form.set("grade",session.activeGradeLabel||"الثانوي");form.set("conditions","القسم: "+chosen.label+". هدف العلاج حتى "+target+"٪ من القسم. أنشئ أسئلة دقيقة من جميع دروس الملف وركز على الاستيعاب والمفاهيم الأساسية، مع خطة مراجعة وتدريب وإعادة تقييم.");
    setBusy("generate");notify("جارٍ تحليل دروس "+chosen.label+" وإنشاء خطة واختبار واحد لجميع الطلاب…");
    try{
      const response=await fetch("/api/teacher/diagnostics/generate",{method:"POST",body:form,credentials:"same-origin"}),data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.message||"تعذر إنشاء الاختبار حاليًا.");
      if(!Array.isArray(data.questions)||!data.learningPlan)throw new Error("لم تكتمل الخطة والاختبار. حاول مرة أخرى.");
      setDraft({requestId:crypto.randomUUID(),scopeId:selectedScope,planId:snapshot!.plan.id,sourceName:file.name,questions:data.questions.map((question:RemediationQuestion,index:number)=>({...question,id:"q"+(index+1)})),learningPlan:data.learningPlan,targetPercent:target});
      setPreview(true);notify("تم تجهيز الاختبار والخطة من الملف. راجع الناتج واعتمده للطلاب المحددين.");
    }catch(e){notify(e instanceof Error?e.message:"تعذر الاتصال بخدمة الإنشاء الذكي.",true);}finally{setBusy("");}
  }
  async function approve(){
    if(!currentDraft||!snapshot||!selectedCases.length||busy||!session.subjectKey)return;
    setBusy("save");notify("جارٍ اعتماد اختبار واحد وتوزيع الخطة على الطلاب المحددين…");
    try{
      const response=await fetch("/api/teacher/diagnostics/remediation",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({subjectId:session.subjectKey,workspaceKey:session.workspaceKey||session.subjectKey,activeGrade:session.activeGrade,stage:String(session.workspaceKey||"").includes("--middle")||(session.activeGradeLabel||"").includes("المتوسط")?"middle":"secondary",planId:snapshot.plan.id,planVersion:snapshot.plan.version,scopeId:selectedScope,requestId:currentDraft.requestId,existingDiagnosticId:currentDraft.existingId,sourceName:currentDraft.sourceName,targetPercent:currentDraft.targetPercent,questions:currentDraft.questions,learningPlan:currentDraft.learningPlan,students:selectedCases.map(item=>({code:item.student.code,beforeEarned:item.earned,beforeMaximum:item.maximum}))})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.message||"تعذر اعتماد الخطط الآن.");
      const test=data.diagnostic as RemediationDiagnostic,updates=data.updates as {code:string;key:string;record:RemediationRecord}[];
      if(!test||!Array.isArray(updates))throw new Error("تعذر تأكيد الاعتماد.");
      saveRemediationBatchInSnapshot(scope,updates);onPublished(test);setChecked([]);setPreview(false);setDraft({requestId:test.id,existingId:test.id,scopeId:test.remediation.scopeId,planId:test.remediation.planId,sourceName:test.remediation.sourceName,questions:test.questions,learningPlan:test.remediation.learningPlan,targetPercent:test.remediation.targetPercent});notify("تم اعتماد ونشر اختبار واحد وخطة علاجية لـ "+number(updates.length)+" طالب. لم تتغير درجات التحصيل.");
    }catch(e){notify(e instanceof Error?e.message:"تعذر الحفظ. حاول مرة أخرى.",true);}finally{setBusy("");}
  }
  return <section className="gr-workspace gr-smart" dir="rtl" aria-label="مركز التدخل العلاجي">
    <header className="gr-smart-head"><div><span className="gr-head-icon"><BookIcon/></span><div><h2>مركز التدخل العلاجي</h2><p>{session.subject||"المادة"} · {session.activeGradeLabel||"الصف الحالي"}</p></div></div><Link prefetch={false} href="/teacher/grades" className="gr-action gr-secondary">التحصيل العلمي ←</Link></header>
    <nav className="gr-section-tabs" aria-label="اختر الوحدة أو الفترة">{snapshot.scopes.map(item=><button key={item.id} type="button" className={item.id===selectedScope?"active":""} aria-pressed={item.id===selectedScope} disabled={!!busy} onClick={()=>switchScope(item.id)}><span>{item.label}</span><b className={item.count?"has-cases":""}>{number(item.count)}</b></button>)}</nav>
    <div className="gr-metrics"><article className="gr-metric gr-red"><small>بحاجة للعلاج</small><strong>{number(lowCount)}</strong></article><article className="gr-metric gr-gold"><small>بانتظار خطة</small><strong>{number(waiting)}</strong></article><article className="gr-metric gr-blue"><small>خطة واختبار معتمدان</small><strong>{number(working)}</strong></article><article className="gr-metric gr-green"><small>تحسن إلى ٦٠٪ فأكثر</small><strong>{number(achieved)}</strong></article></div>
    <div className="gr-builder" ref={uploadRef}>
      <div className="gr-builder-title"><span className="gr-builder-icon"><BookIcon/></span><div><h3>إنشاء خطة واختبار علاجي</h3><p>{chosen?.label} · من {number(maximum)} درجة حسب خطة الرصد المعتمدة</p></div></div>
      <div className="gr-builder-grid">
        <div className="gr-upload"><label htmlFor="gr-file-input"><UploadIcon/><span><b>{file?file.name:"رفع ملف دروس القسم"}</b><small>PDF أو ملف نصي · حتى ٤ ميجابايت</small></span><span className="gr-upload-label">اختيار ملف</span></label><input ref={fileRef} id="gr-file-input" type="file" accept=".pdf,.txt,.md,.csv,.json" disabled={!!busy} onChange={event=>{setFile(event.target.files?.[0]||null);setDraft(null);setPreview(false);setMessage("");}}/></div>
        <div className="gr-target"><label htmlFor="gr-target-percent">الهدف العلاجي <select id="gr-target-percent" value={goal} disabled={!!busy||!!currentDraft?.existingId} onChange={event=>{setTarget(Number(event.target.value));setDraft(null);setPreview(false);}}>{[60,65,70,75,80].map(value=><option key={value} value={value}>{number(value)}٪</option>)}</select></label><strong>{number(goalGrade)} <small>/ {number(maximum)}</small></strong><div className="gr-target-track"><i style={{width:goal+"%"}}/></div><small>الحد الأعلى ٨٠٪ · الرصد الأصلي محفوظ</small></div>
        <div className="gr-build-actions"><div><strong>{number(selectedCases.length)}</strong><span> طالب محدد</span></div><button className="gr-action" type="button" disabled={!!busy||(!file&&!currentDraft)} onClick={()=>currentDraft?setPreview(true):void generate()}><BookIcon/>{busy==="generate"?"جارٍ إنشاء الاختبار…":currentDraft?"معاينة الخطة والاختبار":"إنشاء خطة علاجية"}</button><small>مرة واحدة للمجموعة، وليس لكل طالب.</small></div>
      </div>
      {savedTests.length>0&&<div className="gr-saved-test"><BookIcon/><div><b>اختبارات علاجية محفوظة لهذا القسم</b><small>يمكن إعادة استخدامها لطلاب جدد دون رفع الملف أو إعادة التوليد.</small></div>{savedTests.map(test=><button key={test.id} type="button" className="gr-action gr-secondary" disabled={!!busy} onClick={()=>openSaved(test)}>عرض الاختبار · {number(test.targetStudentCodes?.length||0)} طالب</button>)}</div>}
    </div>
    <div className="gr-roster-head"><div><h3>الطلاب المستهدفون</h3><small>يظهر من أكمل الرصد وأقل من ٦٠٪ فقط ضمن الحالات الجديدة</small></div><div className="gr-filters"><label>الفصل <select value={classFilter} disabled={!!busy} onChange={event=>{setClassName(event.target.value);setChecked([])}}><option value="all">جميع الفصول</option>{classes.map(item=><option key={item} value={item}>{item}</option>)}</select></label><label>الحالة <select value={status} disabled={!!busy} onChange={event=>{setStatus(event.target.value);setChecked([])}}><option value="low">يحتاجون علاجًا</option><option value="new">بانتظار خطة</option><option value="working">خطة معتمدة</option><option value="achieved">تحسنوا</option><option value="all">جميع الحالات</option></select></label></div></div>
    <div className="gr-selection"><label><input type="checkbox" checked={allChecked} disabled={!!busy||!available.length} onChange={()=>setChecked(allChecked?[]:available.map(item=>item.student.code))}/><b>تحديد الكل</b> <span>({number(available.length)} متاح)</span></label><span>{number(selectedCases.length)} محدد</span>{selectedCases.length>0&&<button type="button" className="gr-action gr-secondary" disabled={!!busy} onClick={()=>{if(currentDraft)setPreview(true);else if(savedTests[0])openSaved(savedTests[0]);else uploadRef.current?.scrollIntoView({behavior:"smooth",block:"center"})}}><BookIcon/> خطة علاجية للمحددين</button>}</div>
    <div className="gr-table-wrap"><table className="gr-table"><thead><tr><th aria-label="تحديد">✓</th><th>الطالب / الفصل</th><th>الدرجة الحالية</th><th>قبل العلاج</th><th>الهدف العلاجي</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{visible.map(item=><tr key={item.student.code+":"+item.key} className={checked.includes(item.student.code)?"gr-row-selected":""}><td><input type="checkbox" checked={checked.includes(item.student.code)&&eligible(item)} disabled={!eligible(item)||!!busy} onChange={()=>toggle(item.student.code)} aria-label={"تحديد "+item.student.name}/></td><td><b>{item.student.name}</b><small>{item.student.class} · {item.student.code}</small></td><td><b className={item.low?"gr-score-low":"gr-score-good"}>{number(item.percentage)}٪</b><small>{number(item.earned)} / {number(item.maximum)}</small></td><td>{item.record?number(item.record.beforeEarned)+" / "+number(item.record.beforeMaximum):"—"}</td><td><b className="gr-goal-score">{number(item.record?.targetEarned??goalGrade)} / {number(item.maximum)}</b><small>{number(item.record?.targetPercent??goal)}٪</small></td><td><span className={"gr-status "+(item.low?item.record?.diagnosticId?"working":"new":"done")}>{item.low?item.record?.diagnosticId?"خطة معتمدة":"بحاجة إلى علاج":"تحسن"}</span></td><td><div className="gr-row-actions"><button type="button" disabled={!!busy||(!eligible(item)&&!item.record?.diagnosticId)} onClick={()=>selectRow(item)}><BookIcon/>{item.record?.diagnosticId?"عرض الخطة":"خطة علاجية"}</button>{item.record?.diagnosticId&&<button type="button" className="gr-secondary" onClick={()=>onResults(item.record!.diagnosticId!)}>النتائج</button>}{item.record&&<Link prefetch={false} href={gradeLink(item)}>الرصد</Link>}</div></td></tr>)}</tbody></table>{!visible.length&&<p className="gr-empty">لا توجد حالات مطابقة في الدرجات المحفوظة المكتملة.</p>}</div>
    {message&&<p role="status" className={"gr-message "+(error?"gr-error":"")}>{message}</p>}
    <small className="gr-foot">لا تُرفع درجات الطلاب تلقائيًا. اعتمد النتيجة بعد أداء الاختبار من التحصيل؛ الحد المستهدف لا يتجاوز ٨٠٪ من درجة القسم.</small>
    <dialog ref={modalRef} className="gr-preview" dir="rtl" onCancel={event=>{event.preventDefault();if(!busy)setPreview(false)}} aria-label="معاينة الخطة والاختبار">
      {preview&&currentDraft&&<><header><div><small>معاينة قبل الاعتماد</small><h2>{chosen?.label}</h2><p>{currentDraft.sourceName} · {number(currentDraft.questions.length)} أسئلة · الهدف {number(goalGrade)} / {number(maximum)}</p></div><button type="button" className="gr-close" disabled={!!busy} onClick={()=>setPreview(false)} aria-label="إغلاق">×</button></header><div className="gr-preview-body"><section className="gr-steps"><article><b>الأهداف التعليمية</b><ul>{currentDraft.learningPlan.objectives.map((item,index)=><li key={index}>{item}</li>)}</ul></article><article><b>مراجعة مركزة</b><ul>{currentDraft.learningPlan.review.map((item,index)=><li key={index}>{item}</li>)}</ul></article><article><b>أنشطة علاجية</b><ul>{currentDraft.learningPlan.practice.map((item,index)=><li key={index}>{item}</li>)}</ul></article><article><b>إعادة التقييم والمتابعة</b><p>{currentDraft.learningPlan.followUp}</p></article></section><div className="gr-preview-test"><h3>الاختبار العلاجي من محتوى الملف</h3><p>معاينة المعلم · الإجابة الصحيحة مميزة بالأخضر.</p>{currentDraft.questions.map((question,index)=><article key={question.id}><small>س {number(index+1)} · {question.skill}</small><strong>{question.text}</strong><div>{question.options.map((option,optionIndex)=><span key={optionIndex} className={question.correctIndex===optionIndex?"correct":""}>{question.correctIndex===optionIndex?"✓ ":""}{option}</span>)}</div></article>)}</div></div><footer><div><b>{number(selectedCases.length)} طالب محدد</b><small>{selectedCases.length?"سيظهر الاختبار لهؤلاء الطلاب فقط":"حدد الطلاب في الكشف لاعتماد الخطة"}</small>{error&&<p className="gr-error" role="alert">{message}</p>}</div><button type="button" className="gr-action" disabled={!!busy||!selectedCases.length} onClick={()=>void approve()}>{busy==="save"?"جارٍ الاعتماد…":"اعتماد ونشر للمحددين"}</button><button type="button" className="gr-action gr-secondary" disabled={!!busy} onClick={()=>setPreview(false)}>العودة للكشف</button></footer></>}
    </dialog>
  </section>;
}
