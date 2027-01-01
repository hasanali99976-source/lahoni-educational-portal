"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useTeacherClient } from "../../lib/teacher-client";
import { remediationScope, saveRemediationInSnapshot, useRemediationSnapshot } from "../../lib/grade-remediation-client";
import type { RemediationCase, RemediationRecord } from "../../lib/grade-remediation";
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

export default function GradeRemediationAlerts(){
  const session=useTeacherClient(), scope=remediationScope(session);
  const snapshot=useRemediationSnapshot(scope);
  const [selected,setSelected]=useState("all");
  const [className,setClassName]=useState("all");
  const [status,setStatus]=useState("low");
  const [editing,setEditing]=useState<RemediationCase|null>(null);
  const [note,setNote]=useState("");
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState("");
  useEffect(()=>{const params=new URLSearchParams(window.location.search);setSelected(params.get("scope")||"all");setClassName(params.get("class")||"all");setEditing(null);setMessage("");},[scope]);
  if(!snapshot)return <section className="gr-workspace" dir="rtl"><header className="gr-header"><div><h2>تنبيهات التحصيل العلمي</h2><p>حمّل سجل التحصيل لهذا الصف والمادة أولًا لاحتساب الحالات من الدرجات المحفوظة.</p></div><Link prefetch={false} href="/teacher/grades" className="gr-action">فتح التحصيل ←</Link></header></section>;
  const selectedScope=snapshot.scopes.some(item=>item.id===selected)?selected:"all";
  const students=snapshot.students;
  const classes=[...new Set(students.map(item=>item.class))];
  const classFilter=classes.includes(className)?className:"all";
  const scopedCases=snapshot.cases.filter(item=>(selectedScope==="all"||item.scopeId===selectedScope)&&(classFilter==="all"||item.student.class===classFilter));
  const visible=scopedCases.filter(item=>status==="all"||(status==="low"?item.low:status==="new"?item.low&&!item.record:status==="working"?item.low&&!!item.record:!item.low&&!!item.record)).sort((a,b)=>a.percentage-b.percentage||a.student.name.localeCompare(b.student.name,"ar"));
  const lowStudents=new Set(scopedCases.filter(item=>item.low).map(item=>item.student.code)).size;
  const waiting=scopedCases.filter(item=>item.low&&!item.record).length;
  const working=scopedCases.filter(item=>item.low&&item.record).length;
  const achieved=scopedCases.filter(item=>!item.low&&item.record).length;
  function open(item:RemediationCase){setEditing(item);setNote(item.record?.text||"");setMessage("");}
  async function save(){
    if(!editing||!snapshot||saving||!session.subjectKey||!note.trim())return;
    const current=snapshot.cases.find(item=>item.student.code===editing.student.code&&item.key===editing.key);
    if(!current){setMessage("تغيرت البيانات. افتح الحالة مرة أخرى.");return;}
    const now=new Date().toISOString();
    const record:RemediationRecord={planId:snapshot.plan.id,planVersion:snapshot.plan.version,scopeId:current.scopeId,scopeLabel:current.label,beforeEarned:current.record?.beforeEarned??current.earned,beforeMaximum:current.record?.beforeMaximum??current.maximum,createdAt:current.record?.createdAt||now,updatedAt:now,text:note.trim()};
    setSaving(true);setMessage("");
    try{
      const response=await fetch("/api/teacher/grade-data",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({subjectId:session.subjectKey,rows:[{code:current.student.code,name:current.student.name,className:current.student.class,gradeRemediation:{[current.key]:record}}]})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.message||"تعذر حفظ الخطة العلاجية.");
      saveRemediationInSnapshot(scope,current.student.code,current.key,record);
      setEditing(null);setMessage("تم حفظ الخطة. يمكنك الآن العودة لرصد الدرجة بعد إعادة التقييم.");
    }catch(error){setMessage(error instanceof Error?error.message:"تعذر حفظ التدخل.");}finally{setSaving(false);}
  }
  return <section className="gr-workspace" dir="rtl" aria-label="متابعة التحصيل والخطط العلاجية">
    <header className="gr-header"><div><h2><span className="gr-bell" aria-hidden="true">!</span> تنبيهات التحصيل العلمي</h2><p>الوحدات والفترات المكتملة فقط · الحد الأدنى ٦٠٪ · {session.subject||"المادة"}</p></div><Link prefetch={false} href="/teacher/grades" className="gr-action gr-secondary">فتح سجل التحصيل ←</Link></header>
    <div className="gr-metrics"><article className="gr-metric gr-red"><small>طلاب يحتاجون علاجًا</small><strong>{number(lowStudents)}</strong></article><article className="gr-metric gr-gold"><small>حالات جديدة</small><strong>{number(waiting)}</strong></article><article className="gr-metric gr-blue"><small>قيد العلاج</small><strong>{number(working)}</strong></article><article className="gr-metric gr-green"><small>بلغت ٦٠٪ فأكثر بعد العلاج</small><strong>{number(achieved)}</strong></article></div>
    <div className="gr-filters"><label>القسم <select value={selectedScope} onChange={event=>setSelected(event.target.value)}><option value="all">جميع الوحدات والفترات</option>{snapshot.scopes.map(item=><option key={item.id} value={item.id}>{item.label} ({number(item.count)})</option>)}</select></label><label>الفصل <select value={classFilter} onChange={event=>setClassName(event.target.value)}><option value="all">جميع الفصول</option>{classes.map(item=><option key={item} value={item}>{item}</option>)}</select></label><label>الحالة <select value={status} onChange={event=>setStatus(event.target.value)}><option value="low">يحتاجون علاجًا</option><option value="new">حالات جديدة</option><option value="working">قيد العلاج</option><option value="achieved">بلغوا ٦٠٪ فأكثر</option><option value="all">جميع الحالات</option></select></label></div>
    <div className="gr-table-wrap"><table className="gr-table"><thead><tr><th>الطالب / الفصل</th><th>القسم</th><th>الدرجة المحفوظة</th><th>قبل العلاج</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{visible.map(item=><tr key={item.student.code+":"+item.key}><td><b>{item.student.name}</b><small>{item.student.class} · {item.student.code}</small></td><td>{item.label}</td><td><b className={item.low?"gr-score-low":"gr-score-good"}>{number(item.percentage)}٪</b><small>{number(item.earned)} / {number(item.maximum)}</small></td><td>{item.record?number(item.record.beforeEarned/item.record.beforeMaximum*100)+"٪":"—"}</td><td><span className={"gr-status "+(item.low?item.record?"working":"new":"done")}>{item.low?item.record?"قيد العلاج":"بحاجة إلى علاج":"بلغ ٦٠٪"}</span></td><td><div className="gr-row-actions"><button type="button" disabled={saving} onClick={()=>open(item)}>{item.record?"عرض / تعديل الخطة":"بدء الخطة"}</button>{item.record&&<Link prefetch={false} href={gradeLink(item)}>تعديل الرصد ←</Link>}</div></td></tr>)}</tbody></table>{!visible.length&&<p className="gr-empty">لا توجد حالات مطابقة في الدرجات المكتملة المحفوظة.</p>}</div>
    {editing&&<div className="gr-editor"><div><h3>{editing.record?"تعديل الخطة العلاجية":"بدء خطة علاجية"} · {editing.student.name}</h3><p>{editing.label} · النسبة الحالية {number(editing.percentage)}٪</p></div><label>المهارات المستهدفة والإجراءات العلاجية والمتابعة<textarea value={note} onChange={event=>setNote(event.target.value)} maxLength={2000} rows={4} placeholder="حدد جوانب الضعف، نشاط العلاج، وأسلوب إعادة التقييم…"/></label><div className="gr-editor-actions"><button type="button" className="gr-action" onClick={()=>void save()} disabled={saving||!note.trim()}>{saving?"جارٍ الحفظ…":"حفظ الخطة العلاجية"}</button><button type="button" className="gr-cancel" disabled={saving} onClick={()=>setEditing(null)}>إلغاء</button></div></div>}
    {message&&<p role="status" className="gr-message">{message}</p>}
    <small className="gr-foot">المجموع يظهر بعد اكتمال جميع الأقسام. لا تُعدّل الدرجات تلقائيًا؛ بعد تنفيذ العلاج، أعد التقييم واحفظ الدرجة من التحصيل. يُحتفظ بالدرجة قبل بدء الخطة.</small>
  </section>;
}
