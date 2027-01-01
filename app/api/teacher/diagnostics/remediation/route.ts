import { NextResponse } from "next/server";
import { adminDb } from "../../../../../lib/server/firebase-admin";
import { requireSession } from "../../../../../lib/server/portal-auth";
import { readActiveGradePlanForSubject, teacherOwnsGradePlanSubject } from "../../../../../lib/server/grade-plan-store";
import { communicationAssignmentAllowed, readCommunicationClassIds } from "../../../../../lib/server/communication-scope";
import { expireReadTag, gradeDataTag } from "../../../../../lib/server/shared-read-cache";
import { classId, SCHOOL_STUDENTS_COLLECTION, normalizeStudentRecord } from "../../../../../lib/school-roster";
import { normalizeAssignments } from "../../../../../lib/teacher-assignments";
import { calculateGradePlanResult } from "../../../../../lib/grade-plan";
import { buildRemediationSnapshot, remediationTarget, treatmentKey, type RemediationRecord, type RemediationDiagnostic, type RemediationStudent, type RemediationLearningPlan, type RemediationQuestion } from "../../../../../lib/grade-remediation";

export const runtime="nodejs";
export const maxDuration=60;
const clean=(value:unknown,limit=160)=>String(value??"").trim().slice(0,limit);
class Rejection extends Error {}
function fail(message:string):never { throw new Rejection(message); }
function learningPlan(value:unknown):RemediationLearningPlan{
  const raw=value&&typeof value==="object"?value as Record<string,unknown>:{};
  const list=(v:unknown)=>Array.isArray(v)?v.map(item=>clean(item,450)).filter(Boolean).slice(0,4):[];
  const plan={objectives:list(raw.objectives),review:list(raw.review),practice:list(raw.practice),followUp:clean(raw.followUp,600)};
  if(!plan.objectives.length||!plan.review.length||!plan.practice.length||!plan.followUp)fail("لم تكتمل الخطة التعليمية المولدة.");
  return plan;
}
function questionsOf(value:unknown):RemediationQuestion[]{
  if(!Array.isArray(value)||value.length<3||value.length>30)fail("لم يكتمل الاختبار المولَّد.");
  return value.map((item,index)=>{
    const q=item&&typeof item==="object"?item as Record<string,unknown>:{};
    const options=Array.isArray(q.options)?q.options.map(option=>clean(option,450)):[];
    const text=clean(q.text,850),skill=clean(q.skill,200),correctIndex=Number(q.correctIndex);
    if(!text||!skill||options.length!==4||options.some(option=>!option)||new Set(options).size!==4||!Number.isInteger(correctIndex)||correctIndex<0||correctIndex>=4)fail("يوجد سؤال غير مكتمل أو خيارات متكررة. أعد إنشاء الاختبار.");
    return {id:"q"+(index+1),text,options,skill,correctIndex};
  });
}
function planText(meta:RemediationDiagnostic["remediation"]){
  const p=meta.learningPlan;
  return ["الخطة العلاجية: "+meta.scopeLabel,"الهدف: "+meta.targetPercent+"٪، بحد "+meta.targetEarned+" من "+meta.maximum+" درجة.","الأهداف التعليمية: "+p.objectives.join("؛ "),"المراجعة: "+p.review.join("؛ "),"التدريب: "+p.practice.join("؛ "),"المتابعة: "+p.followUp].join("\n").slice(0,2000);
}
export async function POST(request:Request){
  const session=await requireSession("teacher");
  if(!session?.user)return NextResponse.json({ok:false,message:"سجّل الدخول بحساب المعلم."},{status:401});
  try{
    const body=await request.json() as Record<string,unknown>;
    const subjectId=clean(body.subjectId,80),workspaceKey=clean(body.workspaceKey,120),scopeId=clean(body.scopeId,100),requestedPlanId=clean(body.planId,160);
    if(!teacherOwnsGradePlanSubject(session.user,subjectId)||workspaceKey.split("--")[0]!==subjectId)return NextResponse.json({ok:false,message:"هذه المادة غير مسندة إليك."},{status:403});
    const {activePlan:plan}=await readActiveGradePlanForSubject(session.userId,subjectId);
    if(!plan||plan.id!==requestedPlanId||plan.version!==Number(body.planVersion))fail("تغيرت خطة الرصد. حدّث التحصيل ثم حاول مجددًا.");
    const section=plan.sections.find(item=>scopeId==="section-"+item.id);
    const aggregate=scopeId==="total"&&plan.sections.length>1;
    const maximum=aggregate?100:section?.max||0;
    const scopeLabel=aggregate?(plan.mode==="units"?"مجموع الوحدات":plan.mode==="periods"?"مجموع الفترتين":"مجموع الخطة"):section?.label||"";
    if(!maximum||!scopeLabel)fail("اختر وحدة أو فترة صحيحة من الخطة المعتمدة.");
    const key=treatmentKey(plan,scopeId);
    const selected=Array.isArray(body.students)?body.students:[];
    if(!selected.length||selected.length>300)fail("حدد من طالب واحد إلى ٣٠٠ طالب في هذه المجموعة.");
    const rows=selected.map(item=>{
      const value=item&&typeof item==="object"?item as Record<string,unknown>:{};
      const code=clean(value.code,40).toUpperCase(),beforeEarned=Number(value.beforeEarned),beforeMaximum=Number(value.beforeMaximum);
      if(!/^[A-Z0-9_-]{1,40}$/.test(code)||!Number.isFinite(beforeEarned)||beforeEarned<0||beforeMaximum!==maximum||beforeEarned*100>=maximum*60)fail("توجد حالة غير مستوفية لحد العلاج أو تغيرت درجة الوحدة. حدّث التحصيل.");
      return {code,beforeEarned,beforeMaximum};
    });
    if(new Set(rows.map(row=>row.code)).size!==rows.length)fail("قائمة الطلاب تحتوي أسماء مكررة.");
    const db=adminDb(),root="portalV2Data/"+session.userId+"/subjects/"+subjectId;
    const officialDocs=await db.getAll(...rows.map(row=>db.collection(SCHOOL_STUDENTS_COLLECTION).doc(row.code)));
    const roster=officialDocs.map(doc=>doc.exists?normalizeStudentRecord(doc.data() as Record<string,unknown>,doc.id):null);
    const assignments=normalizeAssignments(session.user.assignments,session.user.subjectIds);
    const grade=Number(body.activeGrade);
    const stage=body.stage==="middle"?"middle":"secondary";
    if(![1,2,3].includes(grade)||!communicationAssignmentAllowed(assignments,subjectId,grade,stage))fail("الصف أو المرحلة غير مسندين للمعلم.");
    const allowed=new Set(await readCommunicationClassIds(session.userId,subjectId,grade,stage));
    if(roster.some((student,index)=>!student||!student.active||student.code!==rows[index].code||student.grade!==grade||student.stage!==stage||!allowed.has(classId(student.grade,student.section,student.stage))))fail("بعض الطلاب غير موجودين ضمن فصولك المعتمدة. حدّث كشف التحصيل.");
    const existingId=clean(body.existingDiagnosticId,100);
    const requestId=clean(body.requestId,80);
    if(existingId?!/^remedial-[a-z0-9-]{20,80}$/i.test(existingId):!/^[-a-z0-9]{20,80}$/i.test(requestId))fail("معرف الاختبار غير صالح.");
    const diagnosticId=existingId||"remedial-"+requestId;
    const testRef=db.collection(root+"/diagnostics").doc(diagnosticId);
    const gradeRefs=rows.map(row=>db.collection(root+"/students").doc(row.code));
    const now=new Date().toISOString();
    const output=await db.runTransaction(async tx=>{
      const testDoc=await tx.get(testRef);
      const gradeDocs=await tx.getAll(...gradeRefs);
      let diagnostic:RemediationDiagnostic;
      if(testDoc.exists){
        diagnostic={...testDoc.data(),id:diagnosticId} as RemediationDiagnostic;
        const meta=diagnostic.remediation;
        if(!meta||meta.planId!==plan.id||meta.planVersion!==plan.version||meta.scopeId!==scopeId||meta.maximum!==maximum||diagnostic.workspaceKey!==workspaceKey||meta.targetPercent<60||meta.targetPercent>80||diagnostic.published!==true)fail("الاختبار المحفوظ لا يطابق القسم الحالي أو الخطة المعتمدة.");
      }else{
        if(existingId)fail("لم يعد الاختبار المحفوظ متاحًا.");
        const targetPercent=Number(body.targetPercent);
        if(!Number.isInteger(targetPercent)||targetPercent<60||targetPercent>80)fail("النسبة المستهدفة يجب أن تكون بين ٦٠ و٨٠٪.");
        const meta={planId:plan.id,planVersion:plan.version,scopeId,scopeLabel,maximum,targetPercent,targetEarned:remediationTarget(maximum,targetPercent),sourceName:clean(body.sourceName,160),learningPlan:learningPlan(body.learningPlan)};
        if(!meta.sourceName)fail("ارفع ملف دروس الوحدة.");
        const questions=questionsOf(body.questions);
        const base=planText(meta);
        diagnostic={id:diagnosticId,title:"اختبار علاجي — "+scopeLabel,instructions:"نفّذ أنشطة المراجعة والتدريب ثم أجب عن الأسئلة.\n"+base+"\nستُعرض النتيجة للمعلم لاعتماد الدرجة بعد تطبيق الخطة.",published:true,questions,
          plans:{low:base+"\nراجع المهارات التي لم تتقنها وأعد التقييم مع المعلم.",medium:base+"\nاستكمل التدريبات وفق المهارات التي تحتاج دعمًا.",high:base+"\nتحقق من الإتقان مع المعلم؛ الحد المستهدف للدرجة لا يتجاوز "+meta.targetPercent+"٪."},targetStudentCodes:[],remediation:meta,workspaceKey,activeGrade:grade,teacherId:session.userId,subjectKey:subjectId,createdAt:now,updatedAt:now};
      }
      const target=diagnostic.remediation;
      if(diagnostic.targetStudentCodes?.length>400)fail("بلغت مجموعة هذا الاختبار الحد المسموح.");
      const targetStudentCodes=[...new Set([...(diagnostic.targetStudentCodes||[]),...rows.map(row=>row.code)])];
      if(targetStudentCodes.length>400)fail("يتجاوز عدد الطلاب الحد المسموح لهذا الاختبار.");
      const updates=rows.map((row,index)=>{
        const stored=gradeDocs[index].data()||{};
        const old=stored.gradeRemediation?.[key] as RemediationRecord|undefined;
        if(old?.diagnosticId&&old.diagnosticId!==diagnosticId)fail("يوجد طالب مرتبط بخطة واختبار آخر. استبعده من التحديد ثم أعد المحاولة.");
        // Check the latest canonical grade when available. Legacy marks may exist
        // in merged documents; the submitted baseline is from the gradebook's
        // already-loaded merged record, and is used only for the intervention.
        const calculated=calculateGradePlanResult(plan,stored);
        const complete=aggregate?calculated.complete:calculated.sections.find(item=>item.id===section?.id)?.complete;
        if(complete&&!old?.diagnosticId){
          const student={...stored,id:row.code,code:row.code,name:roster[index]!.name,class:roster[index]!.className} as RemediationStudent;
          const current=buildRemediationSnapshot(plan,[student]).cases.find(item=>item.scopeId===scopeId);
          if(!current?.low||Math.abs(current.earned-row.beforeEarned)>0.005)fail("تغيرت درجة أحد الطلاب منذ فتح التحصيل. حدّث السجل ثم حاول مجددًا.");
        }
        const validBaseline=old&&old.beforeMaximum===row.beforeMaximum&&Number.isFinite(old.beforeEarned)&&old.beforeEarned>=0;
        const record:RemediationRecord={planId:plan.id,planVersion:plan.version,scopeId,scopeLabel,beforeEarned:validBaseline?old!.beforeEarned:row.beforeEarned,beforeMaximum:maximum,createdAt:old?.createdAt||now,updatedAt:now,text:planText(target),diagnosticId,targetPercent:target.targetPercent,targetEarned:target.targetEarned};
        return {code:row.code,key,record,index};
      });
      diagnostic={...diagnostic,targetStudentCodes,updatedAt:now};
      tx.set(testRef,diagnostic,{merge:true});
      for(const update of updates){
        const student=roster[update.index]!;
        tx.set(gradeRefs[update.index],{code:update.code,name:student.name,class:student.className,className:student.className,active:true,rosterActive:true,teacherId:session.userId,subjectKey:subjectId,gradeRemediation:{[key]:update.record},updatedAt:now},{merge:true});
      }
      return {diagnostic,updates:updates.map(({code,key,record})=>({code,key,record}))};
    });
    expireReadTag(gradeDataTag(session.userId,subjectId));
    return NextResponse.json({ok:true,...output});
  }catch(error){
    if(error instanceof Rejection)return NextResponse.json({ok:false,message:error.message},{status:400});
    console.error("remedial diagnostic assignment failed",error);
    return NextResponse.json({ok:false,message:"تعذر اعتماد الخطة والاختبار. لم تُعدّل أي درجة؛ حاول مرة أخرى."},{status:500});
  }
}
