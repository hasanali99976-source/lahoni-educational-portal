import { NextResponse } from "next/server";
import { requireSession } from "../../../lib/server/portal-auth";
import { adminDb } from "../../../lib/server/firebase-admin";
import { SCHOOL_STUDENTS_COLLECTION, classId, gradeNumber, normalizeStudentRecord } from "../../../lib/school-roster";
import { normalizeAssignments } from "../../../lib/teacher-assignments";
import { communicationAssignmentAllowed, communicationStage, readCommunicationClassIds } from "../../../lib/server/communication-scope";
import { guardianPhoneOf } from "../../../lib/server/guardian-phone";

const clean = (v: unknown) => String(v ?? "").trim();
const MAX_MESSAGE_LENGTH = 2400;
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
    const code = clean(body.code).toUpperCase();
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (text.length > MAX_MESSAGE_LENGTH) return NextResponse.json({ ok: false, message: `اختصر الرسالة إلى ${MAX_MESSAGE_LENGTH} حرفًا قبل فتح واتساب.` }, { status: 400 });
    if (!/^TH[123][0-9]{3}$/.test(code) || !text) return NextResponse.json({ ok: false, message: "بيانات غير صالحة" }, { status: 400 });
    const subjectId = clean(body.subjectId).split("--")[0];
    const grade = gradeNumber(body.grade) || 0;
    const stage = communicationStage(body.stage);
    const assignments = normalizeAssignments(session.user.assignments, session.user.subjectIds);
    if (!communicationAssignmentAllowed(assignments, subjectId, grade, stage)) {
      return NextResponse.json({ ok: false, message: "حدّث مركز الاتصالات واختر المادة أولًا." }, { status: 403 });
    }
    const ids = await readCommunicationClassIds(session.userId, subjectId, grade, stage);
    if (!ids.length) return NextResponse.json({ ok: false, message: "لم تُحدد فصول لهذه المادة." }, { status: 403 });
    const snap = await adminDb().collection(SCHOOL_STUDENTS_COLLECTION).doc(code).get();
    if (!snap.exists) return NextResponse.json({ ok: false, message: "الطالب غير موجود" }, { status: 404 });
    const student = normalizeStudentRecord(snap.data() || {}, snap.id);
    if (!student || student.active === false || student.stage !== stage || student.grade !== grade || !ids.includes(classId(student.grade, student.section, student.stage))) {
      return NextResponse.json({ ok: false, message: "الطالب ليس ضمن الفصول المختارة لهذه المادة." }, { status: 403 });
    }
    const phone = guardianPhoneOf(snap.data() || {});
    if (phone.length < 11) return NextResponse.json({ ok: false, message: "رقم ولي الأمر غير مسجل في الإدارة" }, { status: 404 });
    return NextResponse.json({ ok: true, url: `https://wa.me/${phone}?text=${encodeURIComponent(text)}` }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("family bridge unavailable", error);
    return NextResponse.json({ ok: false, message: "تعذر تنفيذ الطلب مؤقتًا" }, { status: 503 });
  }
}


