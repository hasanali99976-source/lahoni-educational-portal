import { randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { adminDb } from "../../../../lib/server/firebase-admin";
import { requireSession } from "../../../../lib/server/portal-auth";
import { normalizeAssignments } from "../../../../lib/teacher-assignments";
import { expireReadTag, gradeDataTag } from "../../../../lib/server/shared-read-cache";
import { referralActive, referralAliases, referralMirrorPatch, sameReferralStudent, visibleReferral } from "../../../../lib/referral-cleanup";

const COUNSELOR_PHONE = "966598353651";
type ReferralType = "mastery" | "other";
function clean(value: unknown, max = 500) { return String(value || "").replace(/\s+/g, " ").trim().slice(0, max); }
function studentAliases(id: string, data: Record<string, unknown>) { return [...new Set([id, clean(data.code, 40), clean(data.accessCode, 40), clean(data.studentCode, 40)].filter(Boolean))]; }
function allowedSubject(user: Record<string, unknown>, subjectId: string) { return normalizeAssignments(user.assignments, user.subjectIds).some(item => item.subjectId === subjectId); }

export async function GET(request: Request) {
  const session = await requireSession("teacher");
  if (!session?.user) return NextResponse.json({ ok:false, referrals:[], message:"انتهت جلسة المعلم." }, { status:401 });
  const url = new URL(request.url);
  const subjectId = clean(url.searchParams.get("subjectId"), 100).split("--")[0];
  if (!subjectId || !allowedSubject(session.user as Record<string, unknown>, subjectId)) return NextResponse.json({ ok:false, referrals:[], message:"المادة غير مسندة إلى الحساب." }, { status:403 });
  try {
    const root = `portalV2Data/${session.userId}/subjects/${subjectId}`;
    const snapshot = await adminDb().collection(`${root}/counselorReferrals`).get();
    const referrals = snapshot.docs.filter(document=>referralActive(document.data())).map(document => {
      const data = document.data() as Record<string, unknown>;
      const rawType = clean(data.referralType, 40);
      const type: ReferralType = rawType === "other" ? "other" : "mastery";
      return { ...data, id:document.id, referralType:type, referralTypeLabel:clean(data.referralTypeLabel,160) || (type === "other" ? "إحالة أخرى للمرشد" : "إحالة مرتبطة بالإتقان والتحصيل"), status:clean(data.status,80) || "جديدة", createdAt:clean(data.createdAt,80), studentName:clean(data.studentName,160), className:clean(data.className || data.class,120), reason:clean(data.reason,800) };
    }).sort((a,b) => String(b.createdAt||"").localeCompare(String(a.createdAt||"")));
    return NextResponse.json({ ok:true, referrals, count:referrals.length, masteryCount:referrals.filter(r=>r.referralType==="mastery").length, otherCount:referrals.filter(r=>r.referralType==="other").length, source:"historical_counselor_referrals" }, { headers:{ "Cache-Control":"private, max-age=0, must-revalidate" } });
  } catch (error) {
    console.error("counselor referrals read failed", error);
    return NextResponse.json({ ok:false, referrals:[], message:"تعذر تحميل الإحالات السابقة الآن." }, { status:503, headers:{"Cache-Control":"no-store"} });
  }
}

export async function POST(request: Request) {
  const session = await requireSession("teacher");
  if (!session?.user) return NextResponse.json({ ok:false, message:"انتهت جلسة المعلم." }, { status:401 });
  const user = session.user;
  const teacherName = session.name || user.name || "المعلم";
  try {
    const body = await request.json().catch(() => ({}));
    const subjectId = clean(body?.subjectId,100).split("--")[0];
    const referralType: ReferralType = body?.referralType === "mastery" || body?.referralType === "achievement" ? "mastery" : "other";
    const reason = clean(body?.reason,800);
    const notifyParent = body?.notifyParent !== false;
    const visibleToStudent = body?.visibleToStudent !== false;
    const requestedCodes = Array.isArray(body?.studentCodes) ? [...new Set(body.studentCodes.map((item:unknown)=>clean(item,50)).filter(Boolean))].slice(0,80) : [];
    if (!subjectId) return NextResponse.json({ok:false,message:"اختر المادة أولًا."},{status:400});
    if (!requestedCodes.length) return NextResponse.json({ok:false,message:"حدد طالبًا واحدًا على الأقل."},{status:400});
    if (reason.length < 3) return NextResponse.json({ok:false,message:"اكتب سبب الإحالة بوضوح."},{status:400});
    if (!allowedSubject(user as Record<string, unknown>, subjectId)) return NextResponse.json({ok:false,message:"هذه المادة ليست ضمن تكليف المعلم الحالي."},{status:403});
    const root=`portalV2Data/${session.userId}/subjects/${subjectId}`;
    const studentsCollection=adminDb().collection(`${root}/students`);
    const studentsSnapshot=await studentsCollection.get();
    const requested=new Set(requestedCodes);
    const matched=studentsSnapshot.docs.filter(document=>studentAliases(document.id,document.data() as Record<string,unknown>).some(alias=>requested.has(alias)));
    if(!matched.length)return NextResponse.json({ok:false,message:"تعذر مطابقة الطلاب المحددين مع سجل المادة."},{status:404});
    const now=new Date().toISOString();
    const typeLabel=referralType==="mastery"?"إحالة مرتبطة بالإتقان والتحصيل":"إحالة أخرى للمرشد";
    const batch=adminDb().batch(); const names:string[]=[];
    matched.forEach(document=>{ const data=document.data() as Record<string,unknown>; const studentName=clean(data.name,160)||clean(data.studentName,160)||"طالب"; const className=clean(data.className||data.class,120); const studentCode=clean(data.code||data.accessCode||data.studentCode||document.id,50); names.push(studentName); const referralId=randomUUID(); batch.set(adminDb().collection(`${root}/counselorReferrals`).doc(referralId),{id:referralId,studentId:document.id,studentCode,studentName,className,referralType,referralTypeLabel:typeLabel,masteryRelated:referralType==="mastery",reason,status:"جديدة",visibleToStudent,notifyParent,severity:"high",teacherCreated:true,source:"teacher_action",teacherId:session.userId,teacherName,subjectId,subject:clean(body?.subjectLabel,120)||subjectId,createdAt:now,updatedAt:now}); if(visibleToStudent){batch.set(studentsCollection.doc(document.id),{parentCounselorNoticeCount:Number(data.parentCounselorNoticeCount||0)+1,parentCounselorLastNotice:{title:"إحالة للمرشد الطلابي",message:reason,referralType,subject:clean(body?.subjectLabel,120)||subjectId,teacherName,teacherCreated:true,source:"teacher_action",referralId,createdAt:now},updatedAt:now},{merge:true});} });
    await batch.commit();
    expireReadTag(`teacher-report-notes:${session.userId}:${subjectId}`);
    expireReadTag(gradeDataTag(session.userId,subjectId));
    const subjectLabel=clean(body?.subjectLabel,120)||subjectId;
    const whatsappText=`السلام عليكم،\nإحالة للمرشد الطلابي — ${subjectLabel}\nالنوع: ${typeLabel}\nالسبب: ${reason}\n\n${names.map((name,index)=>`${index+1}. ${name}`).join("\n")}\n\nالمعلم: ${teacherName}`;
    return NextResponse.json({ok:true,count:matched.length,referralType,counselorPhone:COUNSELOR_PHONE,whatsappText,message:`تم تسجيل إحالة ${matched.length} طالب للمرشد.`},{headers:{"Cache-Control":"no-store"}});
  } catch(error){ console.error("counselor referral failed",error); return NextResponse.json({ok:false,message:"تعذر تسجيل الإحالة الآن."},{status:500}); }
}

/** Delete exactly one referral from the authenticated teacher's assigned subject.
 * This transaction removes the source and every explicitly linked student mirror
 * together. It does not delete whole student documents or touch unrelated records.
 */
export async function DELETE(request: Request) {
  const session=await requireSession("teacher");
  if(!session?.user)return NextResponse.json({ok:false,message:"انتهت جلسة المعلم."},{status:401});
  const body=await request.json().catch(()=>({}));
  const subjectId=clean(body?.subjectId,100).split("--")[0];
  const referralId=clean(body?.referralId,128);
  const studentCode=clean(body?.studentCode,100).toUpperCase();
  if(!subjectId||subjectId.includes("/")||!referralId||!/^[A-Za-z0-9_-]{1,128}$/.test(referralId)||!studentCode||studentCode==="."||studentCode===".."||studentCode.includes("/"))return NextResponse.json({ok:false,message:"بيانات الإحالة غير صالحة."},{status:400});
  if(!allowedSubject(session.user as Record<string,unknown>,subjectId))return NextResponse.json({ok:false,message:"المادة غير مسندة إلى الحساب."},{status:403});
  const teacherId=session.userId;
  const database=adminDb();
  const root=`portalV2Data/${teacherId}/subjects/${subjectId}`;
  const referrals=database.collection(`${root}/counselorReferrals`);
  const students=database.collection(`${root}/students`);
  const target=referrals.doc(referralId);
  try {
    const result=await database.runTransaction(async tx=>{
      const snapshot=await tx.get(target);
      if(!snapshot.exists)return {status:404,message:"الإحالة غير موجودة أو سبق حذفها. حدّث التقرير."};
      const data:Record<string,unknown>&{id:string}={...(snapshot.data() as Record<string,unknown>),id:snapshot.id};
      const ownedTeacher=clean(data.teacherId,100),ownedSubject=clean(data.subjectId,100).split("--")[0];
      if((ownedTeacher&&ownedTeacher!==teacherId)||(ownedSubject&&ownedSubject!==subjectId))return {status:403,message:"الإحالة ليست تابعة لهذا الحساب والمادة."};
      const aliases=referralAliases(data);
      const normalized=new Set(aliases.map(value=>value.toUpperCase()));
      if(!normalized.has(studentCode))return {status:409,message:"تعذر التحقق من ارتباط الإحالة بالطالب."};
      // Read only this student's referrals and the explicit notice pointers.
      // All reads precede writes so the transaction can retry safely.
      const keys=[...new Set([...aliases,studentCode])].filter(value=>value&&!value.includes("/"));
      const documentRefs=keys.filter(value=>value!=="."&&value!=="..").map(value=>students.doc(value));
      const [direct,byStudentId,byStudentCode,mirrors]=await Promise.all([
        tx.getAll(...documentRefs),
        tx.get(referrals.where("studentId","in",keys)),
        tx.get(referrals.where("studentCode","in",keys)),
        tx.get(students.where("parentCounselorLastNotice.referralId","==",referralId)),
      ]);
      const remainingMap=new Map<string,Record<string,unknown>&{id:string}>();
      for(const doc of [...byStudentId.docs,...byStudentCode.docs]){
        if(doc.id===referralId)continue;
        const item:Record<string,unknown>&{id:string}={...(doc.data() as Record<string,unknown>),id:doc.id};
        if(sameReferralStudent(item,normalized)&&visibleReferral(item,teacherId,subjectId))remainingMap.set(doc.id,item);
      }
      const remaining=[...remainingMap.values()];
      const targets=new Map([...direct,...mirrors.docs].filter(doc=>doc.exists).map(doc=>[doc.id,doc]));
      if(targets.size>100)return {status:409,message:"توجد نسخ متعددة غير معتادة للإحالة؛ لم يحذف أي سجل."};
      for(const doc of targets.values()){
        const current=doc.data() as Record<string,unknown>;
        const patch=referralMirrorPatch(current,data,remaining);
        if(patch.parentCounselorLastNotice===null)patch.parentCounselorLastNotice=FieldValue.delete();
        if(Object.keys(patch).length)tx.set(doc.ref,patch,{merge:true});
      }
      tx.delete(target);
      return {status:200,message:"تم حذف الإحالة من سجل المعلم والطالب والسجلات المرتبطة."};
    });
    if(result.status!==200)return NextResponse.json({ok:false,message:result.message},{status:result.status,headers:{"Cache-Control":"no-store"}});
    expireReadTag(`teacher-report-notes:${teacherId}:${subjectId}`);
    expireReadTag(gradeDataTag(teacherId,subjectId));
    expireReadTag(`student-link:${teacherId}:${subjectId}:${studentCode}`);
    return NextResponse.json({ok:true,referralId,message:result.message},{headers:{"Cache-Control":"no-store"}});
  }catch(error){
    console.error("counselor referral deletion failed",error);
    return NextResponse.json({ok:false,message:"تعذر حذف الإحالة. لم يكتمل الحذف؛ حاول مجددًا."},{status:500,headers:{"Cache-Control":"no-store"}});
  }
}
