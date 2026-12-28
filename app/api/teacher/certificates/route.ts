import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { adminDb } from "../../../../lib/server/firebase-admin";
import { guardQuery } from "../../../../lib/server/drain-guard";
import { requireSession } from "../../../../lib/server/portal-auth";
import { readActiveGradePlanForSubject } from "../../../../lib/server/grade-plan-store";
import { calculateGradePlanResult, type GradeStudentLike } from "../../../../lib/grade-plan";
import { normalizeAssignments } from "../../../../lib/teacher-assignments";
import { gradeNumber, canonicalClassName, classId, SCHOOL_STUDENTS_COLLECTION, normalizeStudentRecord, type SchoolStage } from "../../../../lib/school-roster";
import { communicationAssignmentAllowed, communicationStage, readCommunicationClassIds } from "../../../../lib/server/communication-scope";
import { guardianPhoneOf } from "../../../../lib/server/guardian-phone";
import { readCentralRosterDocuments, gradeDataTag, attendanceTag } from "../../../../lib/server/shared-read-cache";
import { readDisciplineAttendance } from "../../../../lib/server/discipline-attendance";
import { gradePlanTag } from "../../../../lib/server/grade-plan-store";
import { referralActive } from "../../../../lib/referral-cleanup";
type CommunicationsScope = { stage: SchoolStage; selectedClassIds: string[] };
const clean=(v:unknown)=>String(v??"").trim(); const STATUS=["present","absent","late","excused","escaped"] as const; type Status=typeof STATUS[number];
function status(v:unknown):Status{return STATUS.includes(v as Status)?v as Status:"present"}
async function buildCertificates(session:NonNullable<Awaited<ReturnType<typeof requireSession>>>,subjectId:string,requestedGrade:number,scope?:CommunicationsScope){const root=`portalV2Data/${session.userId}/subjects/${subjectId}`;const[gradeSnap,attendanceSnap,referralSnap,planState,officialSnap]=await Promise.all([guardQuery("certificate-subject-students",JSON.stringify(["certificate-students",session.userId,subjectId]),()=>adminDb().collection(`${root}/students`).get()),readDisciplineAttendance(session.userId,subjectId),guardQuery("certificate-referrals",JSON.stringify(["certificate-referrals",session.userId,subjectId]),()=>adminDb().collection(`${root}/counselorReferrals`).get()),readActiveGradePlanForSubject(session.userId,subjectId),readCentralRosterDocuments("students")]);const assignments=normalizeAssignments(session.user!.assignments,session.user!.subjectIds).filter(a=>a.subjectId===subjectId);const allowedGrades=new Set(assignments.map(a=>gradeNumber(a.grade)).filter(Boolean));const allowedClasses=new Set(assignments.flatMap(a=>{const g=gradeNumber(a.grade),section=String(a.section||"").replace(/[^0-9]/g,"");return g&&section?[canonicalClassName(g,section)]:[]}));
const official=new Map<string,{name:string;className:string}>();
const scopedIds = scope ? new Set(scope.selectedClassIds) : null;
const hasPhone: Record<string, boolean> = {};
officialSnap.forEach(doc=>{
  const raw = doc.data;
  const student=normalizeStudentRecord(raw,doc.id);if(!student||student.active===false)return;
  const grade=gradeNumber(student.grade);if(!grade||!allowedGrades.has(grade)||requestedGrade&&grade!==requestedGrade)return;
  if(scope && (student.stage !== scope.stage || !scopedIds?.has(classId(grade,student.section,student.stage)))) return;
  const className=canonicalClassName(grade,student.section,student.stage);if(!className)return;
  const code = clean(student.code).toUpperCase();
  official.set(code,{name:student.name,className});
  // Reuse the roster document that was already read. The WhatsApp endpoint
  // supports TH student codes; do not claim a number is usable for another code.
  if (scope && /^(TH|MT)[123][0-9]{3}$/.test(code)) hasPhone[code] = hasPhone[code] === true || (doc.id === code && Boolean(guardianPhoneOf(raw)));
});
const grades=new Map<string,Record<string,unknown>>();
const gradeDocuments=new Map<string,Array<{id:string;data:Record<string,unknown>}>>();
gradeSnap.docs.forEach(doc=>{const data=doc.data() as Record<string,unknown>;if((data.active===false||data.rosterActive===false)&&data.transferred!==true)return;const code=clean(data.code||data.accessCode||data.studentCode||doc.id).toUpperCase();if(!official.has(code))return;const group=gradeDocuments.get(code)||[];group.push({id:doc.id,data});gradeDocuments.set(code,group)});
official.forEach((identity,code)=>{const documents=gradeDocuments.get(code)||[];documents.sort((a,b)=>Number(a.id.toUpperCase()===code)-Number(b.id.toUpperCase()===code)||clean(a.data.updatedAt).localeCompare(clean(b.data.updatedAt)));const merged:Record<string,unknown>={};
for(const {data} of documents){const previousGrades=merged.gradeValues&&typeof merged.gradeValues==="object"?merged.gradeValues as Record<string,unknown>:{};const previousPlans=merged.gradePlanValues&&typeof merged.gradePlanValues==="object"?merged.gradePlanValues as Record<string,unknown>:{};Object.assign(merged,data);merged.gradeValues={...previousGrades,...(data.gradeValues&&typeof data.gradeValues==="object"?data.gradeValues as Record<string,unknown>:{})};const nextPlans:Record<string,unknown>={...previousPlans};const plans=data.gradePlanValues&&typeof data.gradePlanValues==="object"?data.gradePlanValues as Record<string,unknown>:{};for(const [id,values] of Object.entries(plans)){const previous=nextPlans[id];nextPlans[id]=previous&&typeof previous==="object"&&values&&typeof values==="object"?{...(previous as Record<string,unknown>),...(values as Record<string,unknown>)}:values}merged.gradePlanValues=nextPlans;}
grades.set(code,{...merged,code,name:identity.name,className:identity.className,class:identity.className})});
const att=new Map<string,{present:number;absent:number;late:number;excused:number;escaped:number;total:number;events:Array<{date:string;period:number|null;status:Status}>}>();attendanceSnap.forEach(d=>{const x=d as Record<string,unknown>,date=clean(x.date),period=Number(x.period||0)||null,records=x.records&&typeof x.records==="object"?x.records as Record<string,unknown>:{};Object.entries(records).forEach(([rawCode,v])=>{const code=clean(rawCode).toUpperCase();if(!official.has(code)||!STATUS.includes(v as Status))return;const st=status(v),a=att.get(code)||{present:0,absent:0,late:0,excused:0,escaped:0,total:0,events:[]};a[st]++;a.total++;if(st!=="present")a.events.push({date,period,status:st});att.set(code,a)})});const counselorReferrals=new Map<string,Array<{id:string;label:string;message:string;status:string;createdAt:string}>>();referralSnap.docs.forEach(d=>{const x=d.data() as Record<string,unknown>;if(!referralActive(x))return;const referral={id:d.id,label:clean(x.referralTypeLabel||"إحالة إلى المرشد الطلابي"),message:clean(x.reason||x.message||""),status:clean(x.status||"جديدة"),createdAt:clean(x.createdAt||x.date)};for(const alias of [x.studentCode,x.studentId,x.accessCode].map(v=>clean(v).toUpperCase()).filter(Boolean)){const list=counselorReferrals.get(alias)||[];list.push(referral);counselorReferrals.set(alias,list)}});const rows=[...grades.entries()].map(([code,x])=>{const gradeValues=x.gradeValues&&typeof x.gradeValues==="object"?x.gradeValues as Record<string,number>:{},gradePlanValues=x.gradePlanValues&&typeof x.gradePlanValues==="object"?x.gradePlanValues as Record<string,Record<string,number>>:{},deductionRows=Array.isArray(x.gradeDeductions)?x.gradeDeductions as Array<Record<string,unknown>>:[];const result=calculateGradePlanResult(planState.activePlan,{gradeValues,gradePlanValues,units:x.units&&typeof x.units==="object"?x.units as GradeStudentLike["units"]:undefined,research:typeof x.research==="number"?x.research:undefined,researchScore:typeof x.researchScore==="number"?x.researchScore:undefined} as GradeStudentLike),deductions=deductionRows.filter(v=>!v.reversedAt).reduce((n,v)=>n+Number(v.amount||0),0),earned=Math.max(0,Math.round((result.earned-deductions)*100)/100),percentage=result.maximum?Math.round(earned/result.maximum*10000)/100:0,a=att.get(code)||{present:0,absent:0,late:0,excused:0,escaped:0,total:0,events:[]};const sections=result.sections.map(section=>({label:section.label,earned:section.earned,maximum:section.maximum,percentage:section.percentage,items:section.items.map(entry=>({label:entry.item.label,category:entry.item.category,earned:entry.counted,maximum:entry.maximum,recorded:entry.recorded,percentage:entry.maximum?Math.round(entry.counted/entry.maximum*10000)/100:0}))}));const notes=Array.isArray(x.teacherNotes)?(x.teacherNotes as Array<Record<string,unknown>>).map(n=>({id:clean(n.id),type:clean(n.type),label:clean(n.label),message:clean(n.message),createdAt:clean(n.createdAt)})):[];const referrals=Array.isArray(x.referrals)?(x.referrals as Array<Record<string,unknown>>).map(n=>({type:clean(n.type||n.kind),label:clean(n.label||n.title||"إحالة"),message:clean(n.message||n.note||n.reason),status:clean(n.status),createdAt:clean(n.createdAt||n.date)})):[];const referralNoteTypes=new Set(["referral","refer","إحالة","احالة"]);const referralNotes=notes.filter(n=>referralNoteTypes.has(n.type.toLowerCase())||/إحالة|احالة/.test(n.label)).map(n=>({label:n.label||"إحالة",message:n.message,status:"",createdAt:n.createdAt}));const linkedReferrals=[code,clean(x.code),clean(x.accessCode),clean(x.studentCode)].map(v=>clean(v).toUpperCase()).filter(Boolean).flatMap(alias=>counselorReferrals.get(alias)||[]);const allReferrals=[...linkedReferrals,...referrals,...referralNotes].filter((n,i,arr)=>arr.findIndex(m=>("id" in m&&"id" in n)?m.id===n.id:m.label===n.label&&m.message===n.message&&m.createdAt===n.createdAt)===i);const alerts=Array.isArray(x.alerts)?(x.alerts as Array<Record<string,unknown>>).map(n=>({label:clean(n.label||n.title||"تنبيه"),message:clean(n.message||n.note),createdAt:clean(n.createdAt||n.date)})):[];return{code,name:clean(x.name),className:clean(x.className||x.class),grade:{earned,maximum:result.maximum,percentage,deductions,completion:result.completion,sections},attendance:{...a,percentage:a.total?Math.round(a.present/a.total*10000)/100:0},notes,referrals:allReferrals,alerts}}).sort((a,b)=>a.className.localeCompare(b.className,"ar",{numeric:true})||a.name.localeCompare(b.name,"ar"));return {ok:true,teacherName:session.user!.name||"",subject:subjectId,plan:planState.activePlan,rows,...(scope?{hasPhone}: {})};}
export async function GET(request:Request){
  const session=await requireSession("teacher");
  if(!session?.user)return NextResponse.json({ok:false},{status:401});
  const url=new URL(request.url);
  const subjectId=clean(url.searchParams.get("subjectId")).split("--")[0];
  if(!subjectId)return NextResponse.json({ok:false,message:"المادة غير محددة"},{status:400});
  const grade=gradeNumber(url.searchParams.get("grade")||"")||0;
  if(!session.user.subjectIds.includes(subjectId)&&!normalizeAssignments(session.user.assignments,session.user.subjectIds).some(a=>a.subjectId===subjectId))return NextResponse.json({ok:false,message:"المادة غير مرتبطة بحسابك."},{status:403});
  try{
    if(url.searchParams.get("scope")==="communications"){
      const stage=communicationStage(url.searchParams.get("stage"));
      const assignments=normalizeAssignments(session.user.assignments,session.user.subjectIds);
      if(!grade || !communicationAssignmentAllowed(assignments,subjectId,grade,stage)){
        return NextResponse.json({ok:false,message:"المادة أو الصف غير مرتبط بحسابك."},{status:403});
      }
      const selectedClassIds=await readCommunicationClassIds(session.userId,subjectId,grade,stage);
      const selectedClassNames=selectedClassIds.map(id=>canonicalClassName(grade,id.split("-").at(-1)||"",stage));
      if(!selectedClassIds.length){
        return NextResponse.json({ok:true,rows:[],hasPhone:{},selectedClassNames:[],needsClassSelection:true},{headers:{"Cache-Control":"private, no-store"}});
      }
      const scope:CommunicationsScope={stage,selectedClassIds};
      const data=await unstable_cache(()=>buildCertificates(session,subjectId,grade,scope),
        ["teacher-certificates-communications-v4-referral-ids",session.userId,subjectId,String(grade),stage,selectedClassIds.join(",")],
        {revalidate:120,tags:["teacher-central-roster","teacher-class-scopes",gradeDataTag(session.userId,subjectId),attendanceTag(session.userId,subjectId),gradePlanTag(session.userId,subjectId),`teacher-report-notes:${session.userId}:${subjectId}`]})();
      return NextResponse.json({...data,teacherName:session.user.name,selectedClassNames,needsClassSelection:false},{headers:{"Cache-Control":"private, no-store"}});
    }
    const data=await unstable_cache(()=>buildCertificates(session,subjectId,grade),["teacher-certificates-v7-referral-ids",session.userId,subjectId,String(grade)],{revalidate:120,tags:["teacher-central-roster",gradeDataTag(session.userId,subjectId),attendanceTag(session.userId,subjectId),gradePlanTag(session.userId,subjectId),`teacher-report-notes:${session.userId}:${subjectId}`]})();
    return NextResponse.json({...data,teacherName:session.user.name},{headers:{"Cache-Control":"private, no-store"}});
  }catch(error){
    console.error("teacher certificates unavailable",error);
    return NextResponse.json({ok:false,message:"تعذر تحميل التقرير مؤقتًا"},{status:503});
  }
}
