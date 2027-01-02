"use client";

import { KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useTeacherClient } from "../../../lib/teacher-client";
import { type ClientTenant } from "../../../lib/firestore-tenant-client";
import {
  calculateGradePlanResult,
  gradeEntryKey,
  readGradeEntry,
  roundGrade,
  type GradePlanItem,
  type GradeStudentLike,
  type GradeValueMap,
} from "../../../lib/grade-plan";
import { useGradePlan } from "../../../lib/use-grade-plan";
import "./gradebook-workspace.css";
import { buildRemediationSnapshot, type RemediationRecord } from "../../../lib/grade-remediation";
import { remediationScope, setRemediationSnapshot } from "../../../lib/grade-remediation-client";

type GradeDeduction={
  id:string;planId?:string;scope?:"plan"|"section"|"item";
  sectionId?:string;sectionLabel?:string;itemId?:string;itemLabel?:string;
  amount?:number;reason?:string;note?:string;reversedAt?:string;
};
type Student=GradeStudentLike&{
  id:string;code:string;name:string;class:string;className:string;
  gradeValues?:GradeValueMap;gradePlanValues?:Record<string,GradeValueMap>;gradeDeductions?:GradeDeduction[];gradeRemediation?:Record<string,RemediationRecord>;
};
type LocalValues=Record<string,GradeValueMap>;
type DeductionDraft={amount:number;reason:string;note:string};
type LocalDeductions=Record<string,DeductionDraft>;

const DEDUCTION_REASONS=[
  "عدم تسليم المهمة",
  "تأخر في التسليم",
  "نقص في متطلبات المهمة",
  "عدم إكمال النشاط",
  "ضعف المشاركة في التقييم",
  "مخالفة تعليمات التقييم",
  "سبب آخر",
] as const;
const QUICK_DEDUCTIONS=[0.5,1,2] as const;
const normalizeGradeSearch=(value:string)=>value.toLowerCase().normalize("NFKC").replace(/[\u064B-\u065F\u0670\u0640]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-0x660)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-0x6f0)).replace(/\s+/g," ").trim();

function clamp(value:number,maximum:number){const number=Number.isFinite(value)?value:0;return roundGrade(Math.max(0,Math.min(maximum,number)));}
function uniqueReasons(items:GradeDeduction[]){return [...new Set(items.map(item=>String(item.reason||"").trim()).filter(Boolean))].join("، ");}
function uniqueNotes(items:GradeDeduction[]){return [...new Set(items.map(item=>String(item.note||"").trim()).filter(Boolean))].join("، ");}
function draftFromDeductions(items:GradeDeduction[]):DeductionDraft{
  const amount=roundGrade(items.reduce((sum,item)=>sum+Number(item.amount||0),0));
  const reasons=[...new Set(items.map(item=>String(item.reason||"").trim()).filter(Boolean))];
  const directReason=reasons.length===1&&DEDUCTION_REASONS.includes(reasons[0] as typeof DEDUCTION_REASONS[number])?reasons[0]:"";
  const reason=amount>0?(directReason||"سبب آخر"):"";
  const note=uniqueNotes(items)||(amount>0&&!directReason?uniqueReasons(items):"");
  return{amount,reason,note};
}

function SaveIcon(){return <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M17 21v-8H7v8M7 3v5h8"/></svg>}
function ChartIcon(){return <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h16M6 16V9m6 7V5m6 11v-5"/><path d="m5 6 5-3 4 2 5-2"/></svg>}
function GradebookIcon({name,size=19}:{name:"students"|"target"|"trend"|"check"|"support"|"search"|"filter"|"reset"|"units"|"report";size?:number}){
 const paths:Record<typeof name,React.ReactNode>={
 students:<><circle cx="9" cy="7" r="3"/><path d="M3 21v-4a6 6 0 0 1 12 0v4M16 4a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5v2"/></>,
 target:<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
 trend:<><path d="M3 4v17h18M5 16l6-6 4 4 6-8M16 6h5v5"/></>,
 check:<><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M8 13l3 3 5-6"/></>,
 support:<><rect x="3" y="4" width="18" height="16" rx="4"/><path d="M5 12h4l2-4 3 8 2-4h3M18 6v4M16 8h4"/></>,
 search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
 filter:<><path d="M4 5h16l-6 7v6l-4 2v-8z"/></>,
 reset:<><path d="M3 11a9 9 0 1 1 3 7m-3-7V4m0 7h7"/></>,
 units:<><path d="M3 5h6a3 3 0 0 1 3 3v13a3 3 0 0 0-3-3H3zM21 5h-6a3 3 0 0 0-3 3v13a3 3 0 0 1 3-3h6zM6 9h3m6 0h3"/></>,
 report:<><path d="M5 3h10l4 4v14H5zM14 3v5h5M8 13h8M8 17h8"/></>
 };
 return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}
function DeductionDialog({children,onClose}:{children:React.ReactNode;onClose:()=>void}){const ref=useRef<HTMLDialogElement>(null);useEffect(()=>{const el=ref.current;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close()}},[]);return <dialog ref={ref} className="gb-dialog" dir="rtl" aria-labelledby="gb-deduction-title" onCancel={event=>{event.preventDefault();onClose()}}>{children}</dialog>}
export default function GradesPage(){
  const session=useTeacherClient();
  const {activePlan,loading:planLoading,error:planError}=useGradePlan(true);
  const tenant=useMemo<ClientTenant|null>(()=>session.teacherId&&session.subjectKey?{teacherId:session.teacherId,teacherName:session.teacherName||"",subjectKey:session.subjectKey as never}:null,[session.teacherId,session.teacherName,session.subjectKey]);
  const [students,setStudents]=useState<Student[]>([]);
  const scopeKey=remediationScope(session);
  const [loadedScope,setLoadedScope]=useState("");
  const linkedStudent=useRef(false);
  const [selectedClass,setSelectedClass]=useState("");
  const [selectedSection,setSelectedSection]=useState("");
  const [localValues,setLocalValues]=useState<LocalValues>({});
  const [localDeductions,setLocalDeductions]=useState<LocalDeductions>({});
  const [deductionDirty,setDeductionDirty]=useState<Record<string,boolean>>({});
  const [search,setSearch]=useState("");
  const [loading,setLoading]=useState(false);
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState("");
  const [dirty,setDirty]=useState(false);
  const [gradeDirty,setGradeDirty]=useState<Record<string,boolean>>({});
  const [studentFilter,setStudentFilter]=useState("all");
  const [deductionEditor,setDeductionEditor]=useState<{studentId:string;draft:DeductionDraft}|null>(null);
  const [deductionError,setDeductionError]=useState("");

  useEffect(()=>{
    if(!tenant)return;
    setLoadedScope("");linkedStudent.current=false;setRemediationSnapshot(scopeKey,null);
    let controller:AbortController|null=null;
    let refreshing=false;
    let disposed=false;

    const refreshFromCloud=async()=>{
      if(disposed||refreshing||dirty||Object.values(deductionDirty).some(Boolean))return;
      refreshing=true;
      controller?.abort();
      controller=new AbortController();
      const params=new URLSearchParams({subjectId:tenant.subjectKey,fresh:"1"});
      if(session.activeGrade)params.set("grade",String(session.activeGrade));
      params.set("stage",String(session.workspaceKey||"").includes("--middle")||(session.activeGradeLabel||"").includes("المتوسط")?"middle":"secondary");
      setLoading(true);setMessage("");
      try{
        const [data,academicData]=await Promise.all([
          fetch(`/api/teacher/students?${params.toString()}`,{signal:controller.signal}).then(async response=>{const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.message||"تعذر تحميل الطلاب");return data;}),
          fetch(`/api/teacher/grade-data?subjectId=${encodeURIComponent(tenant.subjectKey)}`,{signal:controller.signal,cache:"no-store"}).then(async response=>{const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.message||"تعذر تحميل التحصيل المحفوظ");return data;}),
        ]);
        if(disposed)return;
        const byCode=academicData.byCode&&typeof academicData.byCode==="object"?academicData.byCode as Record<string,Record<string,unknown>>:{};
        const list:Student[]=(data.scopeCustomized===true&&Array.isArray(data.students)?data.students:[]).map((value:Record<string,unknown>)=>{
          const code=String(value.code||value.id||"").trim().toUpperCase();
          const className=String(value.className||value.class||"").trim();
          const academic=byCode[code]||{};
          const gradeValues=academic.gradeValues&&typeof academic.gradeValues==="object"?academic.gradeValues as GradeValueMap:value.gradeValues&&typeof value.gradeValues==="object"?value.gradeValues as GradeValueMap:{};
          const gradePlanValues=academic.gradePlanValues&&typeof academic.gradePlanValues==="object"?academic.gradePlanValues as Record<string,GradeValueMap>:value.gradePlanValues&&typeof value.gradePlanValues==="object"?value.gradePlanValues as Record<string,GradeValueMap>:{};
          const gradeDeductions=Array.isArray(academic.gradeDeductions)?academic.gradeDeductions as GradeDeduction[]:Array.isArray(value.gradeDeductions)?value.gradeDeductions as GradeDeduction[]:[];
          const gradeRemediation=academic.gradeRemediation&&typeof academic.gradeRemediation==="object"&&!Array.isArray(academic.gradeRemediation)?academic.gradeRemediation as Record<string,RemediationRecord>:{};
          return{...(value as unknown as Student),id:code,code,name:String(value.name||"").trim(),class:className,className,gradeValues,gradePlanValues,gradeDeductions,gradeRemediation};
        }).filter((student:Student)=>Boolean(student.id&&student.name&&student.class));
        list.sort((a,b)=>a.class.localeCompare(b.class,"ar",{numeric:true})||a.name.localeCompare(b.name,"ar"));
        setStudents(list);setLoadedScope(scopeKey);
      }catch(error){if((error as Error)?.name!=="AbortError"&&!disposed)setMessage(error instanceof Error?error.message:"تعذر تحميل طلاب المادة الحالية");}
      finally{refreshing=false;if(!disposed)setLoading(false);}
    };

    // Load once for the active teacher/subject/grade. Do not refetch on focus,
    // visibility changes, or local grade/deduction state changes: those state
    // updates previously created a request loop between students and grade-data.
    void refreshFromCloud();
    return()=>{disposed=true;controller?.abort();};
  },[tenant,session.activeGrade,scopeKey]);

  const savedSnapshot=useMemo(()=>loadedScope===scopeKey&&scopeKey&&activePlan&&activePlan.teacherId===session.teacherId&&!planLoading?buildRemediationSnapshot(activePlan,students):null,[loadedScope,scopeKey,activePlan,planLoading,students,session.teacherId]);
  useEffect(()=>{if(scopeKey)setRemediationSnapshot(scopeKey,savedSnapshot);},[scopeKey,savedSnapshot]);


  const classes=useMemo(()=>[...new Set(students.map(student=>student.class))].sort((a,b)=>a.localeCompare(b,"ar",{numeric:true})),[students]);
  const classStudents=useMemo(()=>students.filter(student=>student.class===selectedClass),[students,selectedClass]);
  const section=useMemo(()=>activePlan?.sections.find(item=>item.id===selectedSection)||activePlan?.sections[0]||null,[activePlan,selectedSection]);
  const planMaximum=useMemo(()=>activePlan?.sections.reduce((sum,item)=>sum+Number(item.max||0),0)||100,[activePlan]);

  useEffect(()=>{if(!classes.length){setSelectedClass("");return;}if(!selectedClass||!classes.includes(selectedClass))setSelectedClass(classes[0]);},[classes,selectedClass]);
  useEffect(()=>{if(!activePlan?.sections.length){setSelectedSection("");return;}if(!selectedSection||!activePlan.sections.some(item=>item.id===selectedSection))setSelectedSection(activePlan.sections[0].id);},[activePlan,selectedSection]);
  useEffect(()=>{
    if(!savedSnapshot||linkedStudent.current)return;
    linkedStudent.current=true;const params=new URLSearchParams(window.location.search);const code=params.get("student");if(!code)return;
    const student=students.find(item=>item.code===code);if(!student)return;
    setSelectedClass(student.class);setSearch(student.code);setStudentFilter("all");
    const sectionId=params.get("section");if(sectionId&&activePlan?.sections.some(item=>item.id===sectionId))setSelectedSection(sectionId);
  },[savedSnapshot,students,activePlan]);
  useEffect(()=>{
    if(!section){setLocalValues({});return;}
    const next:LocalValues={};
    classStudents.forEach(student=>{const row:GradeValueMap={};section.items.forEach(item=>{const entry=readGradeEntry(studentForPlan(student),section,item);if(entry.recorded)row[entry.key]=clamp(entry.value,item.max);});next[student.id]=row;});
    setLocalValues(next);setDirty(false);setGradeDirty({});
  },[classStudents,section?.id,activePlan?.id]);
  useEffect(()=>{
    if(!activePlan||!section){setLocalDeductions({});setDeductionDirty({});return;}
    const next:LocalDeductions={};
    classStudents.forEach(student=>{next[student.id]=draftFromDeductions(sectionDeductions(student));});
    setLocalDeductions(next);setDeductionDirty({});
  },[classStudents,activePlan?.id,section?.id]);

  function itemKey(item:GradePlanItem){return section?gradeEntryKey(section.id,item.id):"";}
  function valuesForPlan(student:Student){if(!activePlan)return student.gradeValues||{};return student.gradePlanValues?.[activePlan.id]||student.gradeValues||{};}
  function studentForPlan(student:Student){return{...student,gradeValues:valuesForPlan(student)};}
  function effectiveStudent(student:Student){const values={...valuesForPlan(student),...(localValues[student.id]||{})};return{...student,gradeValues:values,gradePlanValues:activePlan?{...(student.gradePlanValues||{}),[activePlan.id]:values}:student.gradePlanValues};}
  function activePlanDeductions(student:Student){if(!activePlan)return[];return(Array.isArray(student.gradeDeductions)?student.gradeDeductions:[]).filter(item=>!item.reversedAt&&(!item.planId||item.planId===activePlan.id));}
  function sectionDeductions(student:Student){if(!section)return[];return activePlanDeductions(student).filter(item=>(item.scope||"plan")==="section"&&String(item.sectionId||"")===section.id);}
  function currentSectionItemDeductions(student:Student){if(!section)return[];return activePlanDeductions(student).filter(item=>item.scope==="item"&&String(item.sectionId||"")===section.id);}
  function deductionFor(student:Student){const draft=localDeductions[student.id];if(draft)return draft;return draftFromDeductions(sectionDeductions(student));}
  function totalDeductionFor(student:Student){
    const persisted=activePlanDeductions(student);
    const other=persisted.filter(item=>!section||!((item.scope||"plan")==="section"&&String(item.sectionId||"")===section.id));
    return roundGrade(other.reduce((sum,item)=>sum+Number(item.amount||0),0)+deductionFor(student).amount);
  }
  function adjustedResult(student:Student){const result=calculateGradePlanResult(activePlan!,effectiveStudent(student));const deduction=totalDeductionFor(student);const earned=Math.max(0,roundGrade(result.earned-deduction));const maximum=Math.max(0,roundGrade(result.maximum));const percentage=maximum?Math.round((earned/maximum)*100):0;return{result,earned,percentage,deduction,maximum};}
  function setGradeValue(studentId:string,item:GradePlanItem,value:number){const key=itemKey(item);setLocalValues(current=>({...current,[studentId]:{...(current[studentId]||{}),[key]:clamp(value,item.max)}}));setDirty(true);setGradeDirty(current=>({...current,[studentId]:true}));}
  function openDeduction(student:Student){setDeductionError("");setDeductionEditor({studentId:student.id,draft:{...deductionFor(student)}});}
  function editDeduction(patch:Partial<DeductionDraft>){setDeductionEditor(current=>current?{...current,draft:{...current.draft,...patch}}:current);setDeductionError("");}
  function commitDeduction(){if(!deductionEditor)return;const{studentId,draft}=deductionEditor;if(draft.amount>0&&!draft.reason.trim()){setDeductionError("اختر سبب الخصم.");return;}if(draft.amount>0&&draft.reason==="سبب آخر"&&!draft.note.trim()){setDeductionError("اكتب ملاحظة توضح السبب.");return;}setLocalDeductions(current=>({...current,[studentId]:draft.amount>0?{...draft,note:draft.note.slice(0,500)}:{amount:0,reason:"",note:""}}));setDeductionDirty(current=>({...current,[studentId]:true}));setDeductionEditor(null);}
  function applyFullGrade(item:GradePlanItem){if(!classStudents.length||!window.confirm(`رصد الدرجة كاملة (${item.max}) لجميع طلاب الفصل في بند ${item.label}؟`))return;const key=itemKey(item);setLocalValues(current=>{const next={...current};classStudents.forEach(student=>{next[student.id]={...(next[student.id]||{}),[key]:item.max};});return next;});setDirty(true);setGradeDirty(current=>({...current,...Object.fromEntries(classStudents.map(student=>[student.id,true]))}));}
  function sectionTotal(student:Student){if(!activePlan||!section)return 0;const raw=calculateGradePlanResult(activePlan,effectiveStudent(student)).sections.find(item=>item.id===section.id)?.earned||0;const itemDeduction=currentSectionItemDeductions(student).reduce((sum,item)=>sum+Number(item.amount||0),0);return Math.max(0,roundGrade(raw-itemDeduction-deductionFor(student).amount));}
  function handleCellKey(event:KeyboardEvent<HTMLInputElement>,studentIndex:number,itemIndex:number){if(event.key!=="Enter")return;event.preventDefault();const next=document.querySelector<HTMLInputElement>(`[data-grade-cell="${studentIndex+1}-${itemIndex}"]`)||document.querySelector<HTMLInputElement>(`[data-grade-cell="0-${itemIndex+1}"]`);next?.focus();next?.select();}

  const hasDeductionChanges=Object.values(deductionDirty).some(Boolean);
  const hasChanges=dirty||hasDeductionChanges;
  const changedCount=classStudents.filter(student=>gradeDirty[student.id]||deductionDirty[student.id]).length;
  function recordedItems(student:Student){return section?section.items.filter(item=>readGradeEntry(effectiveStudent(student),section,item).recorded).length:0;}
  const gradeSearchIndex=useMemo(()=>new Map(classStudents.map(student=>[student.id,normalizeGradeSearch(student.name+" "+student.code)] as const)),[classStudents]);
  const gradeSearchTerms=useMemo(()=>normalizeGradeSearch(search).split(" ").filter(Boolean),[search]);
  const visibleStudents=useMemo(()=>classStudents.filter(student=>gradeSearchTerms.every(term=>(gradeSearchIndex.get(student.id)||"").includes(term))&&(studentFilter==="all"||(studentFilter==="deducted"?deductionFor(student).amount>0:recordedItems(student)<(section?.items.length||0)))),[classStudents,gradeSearchTerms,gradeSearchIndex,studentFilter,section,localValues,localDeductions,activePlan?.id]);
  function canLeave(){return !saving&&(!hasChanges||window.confirm("هناك رصد غير محفوظ. هل تريد الانتقال دون حفظ التغييرات؟"));}
  function chooseClass(value:string){if(value===selectedClass||!canLeave())return;setSelectedClass(value);setSearch("");setStudentFilter("all");setMessage("");}
  function chooseSection(value:string){if(value===section?.id||!canLeave())return;setSelectedSection(value);setStudentFilter("all");setMessage("");}

  const classAnalytics=useMemo(()=>{
    if(!activePlan)return{average:0,recorded:0,complete:0,support:0,excellent:0,completion:0};
    const results=classStudents.map(student=>adjustedResult(student));
    const recorded=results.filter(item=>item.result.recordedMaximum>0);
    return{
      average:recorded.length?Math.round(recorded.reduce((sum,item)=>sum+item.percentage,0)/recorded.length):0,
      recorded:recorded.length,
      complete:results.filter(item=>item.result.complete).length,
      support:savedSnapshot?.cases.filter(item=>item.low&&item.student.class===selectedClass&&item.scopeId==="section-"+section?.id).length||0,
      excellent:recorded.filter(item=>item.percentage>=90).length,
      completion:results.length?Math.round(results.reduce((sum,item)=>sum+item.result.completion,0)/results.length):0,
    };
  },[activePlan,classStudents,localValues,localDeductions,section?.id,savedSnapshot,selectedClass]);

  const sectionAnalytics=useMemo(()=>{
    if(!activePlan||!section||!classStudents.length)return{average:0,recorded:0};
    const recorded=classStudents.filter(student=>recordedItems(student)>0).map(student=>sectionTotal(student));
    return{average:recorded.length?Math.round((recorded.reduce((sum,value)=>sum+value,0)/recorded.length)*10)/10:0,recorded:recorded.length};
  },[activePlan,section,classStudents,localValues,localDeductions]);

  const aiInsight=classAnalytics.support
    ? `${classAnalytics.support} طالب في القسم المحدد تحت 60٪ بعد اكتمال الرصد المحفوظ. افتح تنبيهات التحصيل في الخطة العلاجية لتحديد التدخل المناسب.`
    : classAnalytics.completion<100
      ? `اكتمال الرصد للفصل ${classAnalytics.completion}٪. ركز على الخانات الناقصة قبل الحكم على مستوى الطالب.`
      : "الرصد مكتمل. خصم كل وحدة يبقى مرتبطًا بها ويظهر في سجل الطالب داخل نفس الوحدة.";

  async function saveRegister(){
    if(!tenant||!selectedClass||!activePlan||!section)return setMessage("اختر الفصل والوحدة أولًا");
    if(saving||!hasChanges)return;
    const missingReason=classStudents.find(student=>deductionDirty[student.id]&&deductionFor(student).amount>0&&!deductionFor(student).reason.trim());
    if(missingReason)return setMessage(`اختر سبب الخصم للطالب ${missingReason.name}.`);
    const missingNote=classStudents.find(student=>deductionDirty[student.id]&&deductionFor(student).amount>0&&deductionFor(student).reason==="سبب آخر"&&!deductionFor(student).note.trim());
    if(missingNote)return setMessage(`اكتب ملاحظة توضح سبب الخصم للطالب ${missingNote.name}.`);
    setSaving(true);
    try{
      const now=new Date().toISOString();
      const changedStudents=classStudents.filter(student=>gradeDirty[student.id]||deductionDirty[student.id]);
      if(!changedStudents.length)return;
      const gradeRows=changedStudents.map(student=>{
        const mergedValues={...valuesForPlan(student),...(localValues[student.id]||{})};
        return {id:student.id,code:student.code,name:student.name,className:student.class,gradeValues:mergedValues,gradePlanValues:{...(student.gradePlanValues||{}),[activePlan.id]:mergedValues},activeGradePlanId:activePlan.id,activeGradePlanVersion:activePlan.version,gradePlanUpdatedAt:now};
      });
      const gradeResponse=await fetch('/api/teacher/grade-data',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({subjectId:tenant.subjectKey,rows:gradeRows})});
      const gradeResult=await gradeResponse.json().catch(()=>({}));
      if(!gradeResponse.ok)throw new Error(gradeResult.message||'تعذر حفظ رصد الدرجات.');
      const changedIds:string[]=Object.entries(deductionDirty).filter(([,changed])=>changed).map(([studentId])=>studentId);
      const deductionRows=await Promise.all(changedIds.map(async (studentId:string)=>{
        const student=classStudents.find(item=>item.id===studentId)!;
        const draft=deductionFor(student);
        const response=await fetch("/api/teacher/grade-deductions",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({subjectId:tenant.subjectKey,studentCode:student.code,planId:activePlan.id,scope:"section",sectionId:section.id,sectionLabel:section.label,amount:draft.amount,reason:draft.reason.trim(),note:draft.note.trim()}),cache:"no-store"});
        const data=await response.json().catch(()=>({}));
        if(!response.ok)throw new Error(data.message||`تعذر حفظ خصم ${student.name}`);
        return[studentId,Array.isArray(data.deductions)?data.deductions as GradeDeduction[]:[]] as const;
      }));
      const deductionMap=new Map(deductionRows);

      setStudents(current=>current.map(student=>changedStudents.some(item=>item.id===student.id)?{...student,gradeValues:{...valuesForPlan(student),...(localValues[student.id]||{})},gradePlanValues:{...(student.gradePlanValues||{}),[activePlan.id]:{...valuesForPlan(student),...(localValues[student.id]||{})}},gradeDeductions:(deductionMap.get(student.id) as GradeDeduction[]|undefined)??student.gradeDeductions??[]}:student));
      setDirty(false);setGradeDirty({});setDeductionDirty({});setMessage(`تم حفظ ${section.label} وخصوماتها لفصل ${selectedClass}.`);
    }catch(error){console.error("gradebook-save-v11",error);setMessage(error instanceof Error?error.message:"تعذر حفظ الدرجات الآن.");}finally{setSaving(false);}
  }

  if(planLoading)return <main className="teacher-gradebook" dir="rtl"><section className="gb-state" role="status">جارٍ تحميل خطة الدرجات…</section></main>;
  if(!activePlan)return <main className="teacher-gradebook" dir="rtl"><section className="gb-state"><h2>لا توجد خطة درجات معتمدة</h2><p>اعتمد خطة الرصد أولًا. تبقى الدرجات السابقة محفوظة.</p>{planError&&<p>{planError}</p>}<Link className="gb-btn gb-primary" href="/teacher/grade-plan">فتح خطة رصد المعلم</Link></section></main>;
  const sectionCount=section?.items.length||0;
  const sectionComplete=classStudents.filter(student=>sectionCount>0&&recordedItems(student)===sectionCount).length;
  const sectionCompletion=classStudents.length&&sectionCount?Math.round(classStudents.reduce((sum,student)=>sum+recordedItems(student),0)/(classStudents.length*sectionCount)*100):0;
  const editedStudent=deductionEditor?classStudents.find(student=>student.id===deductionEditor.studentId):null;
  const modeLabel=activePlan.mode==="units"?"الوحدة":activePlan.mode==="periods"?"الفترة":"القسم";
  const scopeCounts=new Map((savedSnapshot?.scopes||[]).map(item=>[item.id,item.count] as const));
  const totalSupport=scopeCounts.get("total")||0;
  const sectionHasSupport=activePlan.sections.some(item=>(scopeCounts.get("section-"+item.id)||0)>0);
  const alertScope=sectionHasSupport||!totalSupport?(activePlan.sections.length>1?"all-sections":activePlan.sections[0]?"section-"+activePlan.sections[0].id:""):"total";
  const treatmentHref=(scope:string)=>"/teacher/diagnostics?source=grades"+(scope?"&scope="+encodeURIComponent(scope):"");
  const tone=(item:GradePlanItem,index:number)=>/حضور/.test(item.label)?"attendance":/مشارك/.test(item.label)?"participation":/واجب/.test(item.label)?"homework":/اختبار/.test(item.label)?"exam":/مشروع|مهمة/.test(item.label)?"project":String(index%5);
  return <main className="teacher-gradebook gb-academic-compact" dir="rtl">
    <header className="gb-header gb-compact-header">
     <div className="gb-heading"><span className="gb-heading-icon"><ChartIcon/></span><div><h1>التحصيل العلمي</h1><p>{session.subject||"المادة"} · {session.activeGradeLabel||selectedClass||"الصف الحالي"}</p></div></div>
     {savedSnapshot&&<div className="gb-treatment-summary" aria-label="تنبيه الإسعاف العلاجي"><Link prefetch={false} className={"gb-treatment-main"+(savedSnapshot.alertCount?" has-alert":" clear")} href={treatmentHref(alertScope)} onClick={event=>{if(!canLeave())event.preventDefault()}} title="مركز الإسعاف العلاجي · الحالات المحفوظة في جميع الفصول تحت 60٪ بعد الخصم"><span className="gb-treatment-icon"><GradebookIcon name="support" size={20}/></span><strong dir="ltr">{savedSnapshot.alertCount}</strong><span className="gb-treatment-text"><b>مركز الإسعاف العلاجي</b><small>{savedSnapshot.alertCount?"بحاجة لدعم · جميع الفصول":"لا توجد حالات دعم"}</small></span><span className="gb-treatment-arrow" aria-hidden="true">←</span></Link>{totalSupport>0&&sectionHasSupport&&<Link prefetch={false} className="gb-total-alert" href={treatmentHref("total")} onClick={event=>{if(!canLeave())event.preventDefault()}} title="حالات التحصيل الكلي في جميع الفصول">المجموع <b dir="ltr">{totalSupport}</b></Link>}</div>}
     <div className="gb-actions"><Link prefetch={false} className="gb-btn gb-print" href="/teacher/reports" onClick={event=>{if(!canLeave())event.preventDefault()}}><GradebookIcon name="report" size={17}/>إنشاء تقرير</Link><button type="button" className="gb-btn gb-primary" onClick={()=>void saveRegister()} disabled={!selectedClass||!hasChanges||saving}><SaveIcon/>{saving?"جارٍ الحفظ…":hasChanges?"حفظ الرصد":"الرصد محفوظ"}</button></div>
    </header>
    {message&&<p className="gb-message" role="status">{message}</p>}
    <section className="gb-panel gb-settings gb-workbench">
     <div className="gb-controlbar">
      <label><span><GradebookIcon name="students" size={16}/>الفصل الحالي</span><select value={selectedClass} disabled={saving||loading} onChange={event=>chooseClass(event.target.value)}>{!classes.length&&<option value="">لا توجد فصول معتمدة</option>}{classes.map(name=><option key={name} value={name}>{name}</option>)}</select></label>
      <label className="gb-search"><span><GradebookIcon name="search" size={16}/>بحث عن طالب</span><input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="اسم الطالب أو الكود" /></label>
      <label><span><GradebookIcon name="filter" size={16}/>تصفية القائمة</span><select value={studentFilter} onChange={event=>setStudentFilter(event.target.value)}><option value="all">جميع الطلاب</option><option value="missing">غير مكتمل الرصد</option><option value="deducted">لديهم خصم</option></select></label>
      <button className="gb-btn gb-outline gb-reset" type="button" disabled={!search&&studentFilter==="all"} onClick={()=>{setSearch("");setStudentFilter("all")}}><GradebookIcon name="reset" size={16}/>إعادة ضبط</button>
     </div>
     <nav className="gb-unit-nav" aria-label={"اختيار "+modeLabel}><span className="gb-unit-nav-label"><GradebookIcon name="units" size={17}/>{modeLabel}</span><div className="gb-unit-rail">{activePlan.sections.map((item,index)=>{
       const selected=item.id===section?.id,shortName=item.label.split(/\s+[-–—]\s+/)[0].trim()||item.label,caseCount=scopeCounts.get("section-"+item.id)||0;
       return <div className={"gb-unit-option"+(selected?" active":"")} data-unit-tone={index%5} key={item.id}><button type="button" className="gb-unit-select" aria-pressed={selected} aria-label={item.label+"، "+item.max+" درجة"} title={item.label} onClick={()=>chooseSection(item.id)} disabled={saving}><span className="gb-unit-label">{selected&&<span className="gb-selected-check" aria-hidden="true">✓</span>}<b>{shortName}</b></span><span className="gb-unit-max" title={"الدرجة القصوى "+item.max}><bdi dir="ltr">{item.max}</bdi> درجة</span></button>{caseCount>0&&<Link prefetch={false} className="gb-unit-support" href={treatmentHref("section-"+item.id)} onClick={event=>{if(!canLeave())event.preventDefault()}} title={item.label+" · "+caseCount+" حالة دعم في جميع الفصول"} aria-label={item.label+"، عرض "+caseCount+" حالة دعم في مركز الإسعاف العلاجي"}><GradebookIcon name="support" size={15}/><b dir="ltr">{caseCount}</b></Link>}</div>
     })}</div></nav>
     <section className="gb-quick-kpis" aria-label="إحصائيات الفصل والوحدة المحددة">
      <div className="gb-mini-stat tone-blue"><span className="gb-mini-icon"><GradebookIcon name="students"/></span><span className="gb-mini-label">طلاب الفصل</span><strong dir="ltr">{classStudents.length}</strong></div>
      <div className="gb-mini-stat tone-teal"><span className="gb-mini-icon"><GradebookIcon name="target"/></span><span className="gb-mini-label">متوسط {activePlan.mode==="units"?"الوحدة":activePlan.mode==="periods"?"الفترة":"القسم"}</span><strong dir="ltr">{sectionAnalytics.recorded?sectionAnalytics.average:"—"} <small>/ {section?.max||0}</small></strong></div>
      <div className="gb-mini-stat tone-gold" title="متوسط التحصيل الكلي بعد الخصم"><span className="gb-mini-icon"><GradebookIcon name="trend"/></span><span className="gb-mini-label">متوسط التحصيل الكلي</span><strong dir="ltr">{classAnalytics.recorded?classAnalytics.average+"%":"—"}</strong></div>
      <div className="gb-mini-stat tone-violet" title={"نسبة الخانات المرصودة · "+sectionComplete+" من "+classStudents.length+" طالب مكتمل الرصد"}><span className="gb-mini-icon"><GradebookIcon name="check"/></span><span className="gb-mini-label">اكتمال الرصد</span><strong dir="ltr">{sectionCompletion}%</strong><div className="gb-mini-progress" role="presentation"><i style={{width:sectionCompletion+"%"}}/></div></div>
      <div className="gb-mini-stat tone-rose" title="الرصد المحفوظ المكتمل للوحدة والفصل المحددين"><span className="gb-mini-icon"><GradebookIcon name="support"/></span><span className="gb-mini-label">دعم الفصل الحالي</span><strong dir="ltr">{classAnalytics.support}</strong></div>
     </section>
    </section>
    <section className="gb-panel gb-book">
      <header className="gb-book-head"><div><h2>{section?.label||"سجل الرصد"}</h2><p>{visibleStudents.length} من {classStudents.length} طالب · الدرجة القصوى {section?.max||0}</p></div>{hasChanges&&<div className="gb-book-status"><span className="gb-state-badge pending">{changedCount} طالب لديه تغييرات غير محفوظة</span></div>}</header>
      <div className="gb-table-hint"><span><b>—</b> غير مرصود</span><span>زر «الكل» يرصد الدرجة الكاملة لجميع طلاب الفصل.</span></div>
      {!classes.length&&!loading?<div className="gb-empty"><strong>لا توجد فصول معتمدة للمادة.</strong><Link href="/teacher/students" className="gb-btn gb-outline">إدارة فصولي</Link></div>:<div className="gb-table-wrap" tabIndex={0} aria-label="جدول الرصد والتقييم">
      <table className="gb-table" style={{minWidth:Math.max(760,480+sectionCount*100)}}><colgroup><col className="gb-col-number"/><col className="gb-col-name"/>{section?.items.map(item=><col className="gb-col-grade" key={item.id}/>)}<col className="gb-col-deduction"/><col className="gb-col-total"/><col className="gb-col-status"/></colgroup>
       <thead><tr><th scope="col" className="gb-number">م</th><th scope="col" className="gb-name">اسم الطالب</th>{section?.items.map((item,i)=><th key={item.id} scope="col" className="gb-score-head" data-category={tone(item,i)}><div className="gb-score-title">{item.label}</div><div className="gb-score-controls"><span>{item.max} درجة</span><button type="button" className="gb-fill" onClick={()=>applyFullGrade(item)} disabled={saving||!classStudents.length} title={`رصد ${item.max} لجميع طلاب الفصل`}>✓ الكل</button></div></th>)}<th scope="col" className="gb-deduction-head">الخصم</th><th scope="col" className="gb-total-head">المجموع<br/><small>بعد الخصم</small></th><th scope="col" className="gb-status-head">الرصد</th></tr></thead>
       <tbody>{visibleStudents.map((student,studentIndex)=>{const deduction=deductionFor(student);const source=effectiveStudent(student);const recorded=recordedItems(student);const total=sectionTotal(student);const pct=section?.max?Math.round((total/section.max)*1000)/10:0;const changed=gradeDirty[student.id]||deductionDirty[student.id];return <tr key={student.id} className={changed?"gb-row-changed":""}>
        <td className="gb-number">{studentIndex+1}</td><td className="gb-name"><strong>{student.name}</strong><small dir="ltr">{student.code}</small></td>
        {section?.items.map((item,itemIndex)=>{const entry=readGradeEntry(source,section,item);return <td key={item.id} className="gb-grade-cell" data-category={tone(item,itemIndex)}><input aria-label={`${item.label} للطالب ${student.name}`} className={entry.recorded?"gb-grade-value recorded":"gb-grade-value missing"} data-grade-cell={`${studentIndex}-${itemIndex}`} type="number" inputMode="decimal" placeholder="—" min="0" max={item.max} step="0.5" value={entry.recorded?clamp(entry.value,item.max):""} disabled={saving} onFocus={event=>event.currentTarget.select()} onKeyDown={event=>handleCellKey(event,studentIndex,itemIndex)} onChange={event=>{if(event.target.value!=="")setGradeValue(student.id,item,Number(event.target.value))}}/></td>})}
        <td className="gb-deduction-cell"><button type="button" className={deduction.amount>0?"gb-deduct-button has-deduction":"gb-deduct-button"} aria-label={`تعديل خصم ${student.name}`} title={deduction.reason||"إضافة خصم للقسم المحدد"} disabled={saving} onClick={()=>openDeduction(student)}>{deduction.amount>0?`−${deduction.amount}`:"＋ خصم"}</button>{deduction.amount>0&&<small>{deduction.reason}</small>}</td>
        <td className="gb-total-cell">{recorded>0?<><strong className={pct>=90?"gb-total good":pct>=60?"gb-total fair":"gb-total low"}>{pct}٪</strong><small>{total} / {section?.max||0}</small></>:<span className="gb-total empty">—</span>}</td>
        <td className="gb-status-cell"><span className={changed?"gb-row-badge pending":recorded===sectionCount&&sectionCount>0?"gb-row-badge saved":"gb-row-badge missing"}>{changed?"لم يحفظ":recorded===sectionCount&&sectionCount>0?"مكتمل":`${recorded} / ${sectionCount}`}</span></td></tr>})}
       {!visibleStudents.length&&<tr><td colSpan={sectionCount+5} className="gb-empty">{loading?"جارٍ تحميل الطلاب…":"لا توجد أسماء مطابقة."}</td></tr>}</tbody>
      </table></div>}
      <footer className="gb-book-foot"><div><span className="gb-inline-key"><i className="complete"/> رصد مكتمل</span><span className="gb-inline-key"><i className="pending"/> تعديلات غير محفوظة</span><span className="gb-inline-key"><i className="missing"/> غير مرصود</span></div><small>الخصم مرتبط بالقسم المحدد فقط.</small>{hasChanges&&<button className="gb-btn gb-primary gb-small-save" type="button" onClick={()=>void saveRegister()} disabled={saving}><SaveIcon/>{saving?"جارٍ الحفظ…":"حفظ الرصد"}</button>}</footer>
    </section>
    {deductionEditor&&editedStudent&&<DeductionDialog onClose={()=>setDeductionEditor(null)}><header className="gb-dialog-head"><div><h2 id="gb-deduction-title">خصم الدرجة</h2><p>{editedStudent.name} · {section?.label}</p></div><button type="button" className="gb-close" aria-label="إغلاق" onClick={()=>setDeductionEditor(null)}>×</button></header><div className="gb-dialog-body"><label><span>مقدار الخصم من {section?.max||planMaximum}</span><input type="number" min="0" max={section?.max||planMaximum} step="0.5" value={deductionEditor.draft.amount||""} placeholder="0" onChange={event=>editDeduction({amount:clamp(Number(event.target.value),section?.max||planMaximum)})}/></label><div className="gb-quick-deductions">{QUICK_DEDUCTIONS.map(value=><button type="button" key={value} className={deductionEditor.draft.amount===value?"active":""} onClick={()=>editDeduction({amount:clamp(value,section?.max||planMaximum)})}>−{value}</button>)}<button type="button" onClick={()=>editDeduction({amount:0,reason:"",note:""})}>إلغاء الخصم</button></div><label><span>سبب الخصم</span><select value={deductionEditor.draft.reason} onChange={event=>editDeduction({reason:event.target.value})}><option value="">اختر السبب</option>{DEDUCTION_REASONS.map(reason=><option key={reason} value={reason}>{reason}</option>)}</select></label><label><span>ملاحظة المعلم {deductionEditor.draft.reason==="سبب آخر"?"(مطلوبة)":"(اختيارية)"}</span><textarea value={deductionEditor.draft.note} maxLength={500} onChange={event=>editDeduction({note:event.target.value})} placeholder="وضح سبب الخصم عند الحاجة"/></label>{deductionError&&<p className="gb-dialog-error" role="alert">{deductionError}</p>}</div><footer className="gb-dialog-foot"><button type="button" className="gb-btn gb-outline" onClick={()=>setDeductionEditor(null)}>إلغاء</button><button type="button" className="gb-btn gb-primary" onClick={commitDeduction}>تطبيق الخصم</button></footer></DeductionDialog>}
  </main>;
}
