import { NextResponse } from "next/server";
import { FieldPath } from "firebase-admin/firestore";
import { requireSession } from "../../../lib/server/portal-auth";
import { adminDb } from "../../../lib/server/firebase-admin";
import { SCHOOL_STUDENTS_COLLECTION, classId, gradeNumber, normalizeStudentRecord } from "../../../lib/school-roster";
import { normalizeAssignments } from "../../../lib/teacher-assignments";
import { communicationAssignmentAllowed, communicationStage, readCommunicationClassIds } from "../../../lib/server/communication-scope";
import { guardianPhoneOf } from "../../../lib/server/guardian-phone";

const clean = (v: unknown) => String(v ?? "").trim();
const MAX_MESSAGE_LENGTH = 2400;

// Server-only history: separate from student/grade records and inaccessible to client Firestore.
const noStore = { "Cache-Control": "private, no-store" };
const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: noStore });
const logCollection = (teacherId: string, subjectId: string, grade: number, stage: string) =>
  adminDb().collection("portalV2CommunicationLog").doc(teacherId).collection("workspaces")
    .doc(`${encodeURIComponent(subjectId)}--${grade}--${stage}`).collection("messages");
const templates = new Set(["welcome","summary","grades","brief","note","allNotes","cases"]);
const statuses = new Set(["sent","delivered","failed"]);
const failureReasons = new Set(["no_whatsapp","not_sent","other"]);
const pageLimit = 40;

export async function GET(request: Request) {
  const session = await requireSession("teacher");
  if (!session?.user?.active) return reply({ok:false,message:"يلزم تسجيل دخول المعلم"},401);
  try {
    const params = new URL(request.url).searchParams;
    const subjectId = clean(params.get("subjectId")).split("--")[0];
    const grade = gradeNumber(params.get("grade")) || 0;
    const stage = communicationStage(params.get("stage"));
    if (!communicationAssignmentAllowed(normalizeAssignments(session.user.assignments,session.user.subjectIds),subjectId,grade,stage)) {
      return reply({ok:false,message:"المادة غير مسندة للمعلم"},403);
    }
    const ids = await readCommunicationClassIds(session.userId,subjectId,grade,stage);
    if (!ids.length) return reply({ok:true,entries:[],nextCursor:null});
    const allowed = new Set(ids);
    let query = logCollection(session.userId,subjectId,grade,stage).orderBy("createdAt","desc").orderBy(FieldPath.documentId(),"desc");
    const cursor = params.get("cursor");
    if (cursor) {
      const [date,id] = cursor.split("|");
      if (!date || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(date) || !id || !/^[A-Za-z0-9]{20}$/.test(id)) return reply({ok:false,message:"مؤشر الصفحة غير صالح"},400);
      query = query.startAfter(date,id);
    }
    const page = await query.limit(pageLimit + 1).get();
    const docs = page.docs.slice(0,pageLimit);
    const last = docs[docs.length - 1];
    return reply({ok:true,entries:docs.filter(doc=>allowed.has(clean(doc.data().classId))&&!(doc.data().status==="failed"&&doc.data().failureReason==="not_sent")).map(doc=>({...doc.data(),id:doc.id})),
      nextCursor:page.docs.length>pageLimit && last ? `${last.data().createdAt}|${last.id}` : null});
  } catch (error) {
    console.error("communication log unavailable",error);
    return reply({ok:false,message:"تعذر تحميل توثيق التواصل. حاول مرة أخرى."},503);
  }
}

export async function POST(request: Request) {
  const session = await requireSession("teacher");
  if (!session?.user?.active) return NextResponse.json({ ok: false, message: "يلزم تسجيل دخول المعلم" }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  try {
    if (body.action === "check") {
      // Availability is included in the scoped roster response. Old clients
      // must refresh rather than repeating a read for every student's phone.
      return NextResponse.json({ ok: false, message: "حدّث مركز الاتصالات للحصول على أرقام الفصول المختارة." }, { status: 409, headers: { "Cache-Control": "private, no-store" } });
    }
    const subjectId = clean(body.subjectId).split("--")[0];
    const grade = gradeNumber(body.grade) || 0;
    const stage = communicationStage(body.stage);
    const assignments = normalizeAssignments(session.user.assignments, session.user.subjectIds);
    if (!communicationAssignmentAllowed(assignments, subjectId, grade, stage)) {
      return reply({ok:false,message:"حدّث مركز الاتصالات واختر المادة أولًا."},403);
    }
    const ids = await readCommunicationClassIds(session.userId, subjectId, grade, stage);
    if (!ids.length) return reply({ok:false,message:"لم تُحدد فصول لهذه المادة."},403);
    const history = logCollection(session.userId,subjectId,grade,stage);
    if (body.action === "confirm") {
      const id = clean(body.id);
      const status = clean(body.status);
      const reason = clean(body.reason);
      if (!/^[A-Za-z0-9]{20}$/.test(id) || !statuses.has(status) || (status === "failed" && !failureReasons.has(reason))) {
        return reply({ok:false,message:"حالة التوثيق غير صالحة"},400);
      }
      const result = await adminDb().runTransaction(async tx => {
        const ref = history.doc(id);
        const snap = await tx.get(ref);
        const old = snap.data();
        // Cancel only a pending preparation; an already confirmed communication cannot be erased this way.
        if (status === "failed" && reason === "not_sent") {
          if (!snap.exists) return {status:200,entry:null,deleted:true};
          if (!old || !ids.includes(clean(old.classId))) return {status:404,entry:null};
          if (old.status !== "prepared" && !(old.status === "failed" && old.failureReason === "not_sent")) return {status:409,entry:null};
          tx.delete(ref);
          return {status:200,entry:null,deleted:true};
        }
        if (!snap.exists || !old || !ids.includes(clean(old.classId))) return {status:404,entry:null};
        if (old.status === status) return {status:200,entry:{...old,id}};
        if (old.status !== "prepared" && !(old.status === "sent" && status === "delivered")) return {status:409,entry:null};
        const now = new Date().toISOString();
        const update = {
          status, confirmedAt:now, confirmedBy:session.userId, verification:"manual",
          ...(status === "sent" ? {sentAt:now} : {}),
          ...(status === "delivered" ? {sentAt:old.sentAt || now, deliveredAt:now} : {}),
          ...(status === "failed" ? {failureReason:reason} : {}),
        };
        tx.update(ref,update);
        return {status:200,entry:{...old,...update,id}};
      });
      if ("deleted" in result && result.deleted) return reply({ok:true,deleted:true,id});
      return result.entry ? reply({ok:true,entry:result.entry}) : reply({ok:false,message:result.status === 404 ? "السجل غير متاح ضمن فصولك" : "حالة الرسالة تغيرت؛ حدّث سجل التوثيق."},result.status);
    }
    if (body.action && body.action !== "prepare") return reply({ok:false,message:"إجراء غير صالح"},400);
    const code = clean(body.code).toUpperCase();
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (text.length > MAX_MESSAGE_LENGTH) return NextResponse.json({ ok: false, message: `اختصر الرسالة إلى ${MAX_MESSAGE_LENGTH} حرفًا قبل فتح واتساب.` }, { status: 400 });
    if (!/^(TH|MT)[123][0-9]{3}$/.test(code) || !text) return NextResponse.json({ ok: false, message: "بيانات غير صالحة" }, { status: 400 });
    const snap = await adminDb().collection(SCHOOL_STUDENTS_COLLECTION).doc(code).get();
    if (!snap.exists) return NextResponse.json({ ok: false, message: "الطالب غير موجود" }, { status: 404 });
    const student = normalizeStudentRecord(snap.data() || {}, snap.id);
    if (!student || student.active === false || student.stage !== stage || student.grade !== grade || !ids.includes(classId(student.grade, student.section, student.stage))) {
      return NextResponse.json({ ok: false, message: "الطالب ليس ضمن الفصول المختارة لهذه المادة." }, { status: 403 });
    }
    const phone = guardianPhoneOf(snap.data() || {});
    if (!phone) return NextResponse.json({ ok: false, message: "رقم ولي الأمر غير مسجل في الإدارة" }, { status: 404 });
    // A preparation is never counted as sent. A teacher explicitly confirms the outcome afterward.
    const entry = {
      code, studentName: student.name, className: student.className,
      classId: classId(student.grade,student.section,student.stage),
      text, template: templates.has(clean(body.template)) ? clean(body.template) : "summary",
      source: body.source === "share" ? "share" : "whatsapp",
      attachmentIntended: body.attachmentIntended === true,
      phoneLast4: phone.slice(-4), status:"prepared", verification:"none",
      createdAt:new Date().toISOString()
    };
    const attemptId=clean(body.attemptId);
    if (attemptId && !/^[A-Za-z0-9]{20}$/.test(attemptId)) return reply({ok:false,message:"معرّف المحاولة غير صالح"},400);
    const ref = attemptId ? history.doc(attemptId) : history.doc();
    let stored: Record<string,unknown> = entry;
    try { await ref.create(entry); }
    catch(error) {
      if (!attemptId || (error as {code?:number})?.code !== 6) throw error;
      const old = (await ref.get()).data();
      if (!old || old.code!==code || old.classId!==entry.classId || old.text!==text || old.source!==entry.source || old.template!==entry.template || old.attachmentIntended!==entry.attachmentIntended) {
        return reply({ok:false,message:"تعذر مطابقة محاولة التوثيق السابقة"},409);
      }
      stored=old;
    }
    return reply({ok:true,url:`https://wa.me/${phone}?text=${encodeURIComponent(text)}`,entry:{...stored,id:ref.id}});
  } catch (error) {
    console.error("family bridge unavailable", error);
    return NextResponse.json({ ok: false, message: "تعذر تنفيذ الطلب مؤقتًا" }, { status: 503 });
  }
}


