import { NextResponse } from "next/server";
import { adminDb } from "../../../lib/server/firebase-admin";
import { requireSession } from "../../../lib/server/portal-auth";
import { normalizeStudentRecord, SCHOOL_STUDENTS_COLLECTION } from "../../../lib/school-roster";

const COLLECTION = "studentLeaveRequests";
const CODE_PATTERN = /^(TH|MT)[123][0-9]{3}$/;
const TYPES = new Set(["early-leave", "absence", "late-arrival"]);
const clean = (value: unknown, max = 300) => String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`));

async function studentByCode(code: string) {
  const snapshot = await adminDb().collection(SCHOOL_STUDENTS_COLLECTION).doc(code).get();
  if (!snapshot.exists) return null;
  const student = normalizeStudentRecord(snapshot.data() as Record<string, unknown>, snapshot.id);
  return student && student.active !== false ? student : null;
}

const phoneKey = (value: unknown) => String(value || "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/\D/g, "").slice(-9);
function guardianPhones(student: Record<string, unknown>) {
  return [student.guardianPhone, student.parentPhone, student.parentPhone2, student.emergencyPhone].map(phoneKey).filter((phone) => phone.length === 9);
}
function verifyGuardian(student: Record<string, unknown>, phone: unknown) {
  const phones = guardianPhones(student);
  if (!phones.length) return { ok: false, status: 409, message: "رقم ولي الأمر غير مسجل عند المدرسة، تواصل مع الإدارة لتحديثه قبل استخدام الاستئذان" };
  if (!phones.includes(phoneKey(phone))) return { ok: false, status: 403, message: "كود الطالب أو رقم جوال ولي الأمر غير مطابق لسجلات المدرسة" };
  return { ok: true, status: 200, message: "" };
}

function publicRequest(id: string, data: Record<string, unknown>, includeGuardian = false) {
  return {
    id,
    studentCode: clean(data.studentCode, 20),
    studentName: clean(data.studentName, 120),
    className: clean(data.className, 80),
    guardianName: includeGuardian ? clean(data.guardianName, 120) : "",
    guardianPhone: includeGuardian ? clean(data.guardianPhone, 30) : "",
    type: clean(data.type, 30),
    date: clean(data.date, 20),
    time: clean(data.time, 20),
    reason: clean(data.reason, 500),
    pickupPerson: clean(data.pickupPerson, 120),
    status: clean(data.status, 30) || "pending",
    adminNote: clean(data.adminNote, 500),
    createdAt: clean(data.createdAt, 40),
    updatedAt: clean(data.updatedAt, 40),
    reviewedBy: clean(data.reviewedBy, 120),
  };
}

async function absenceHistory(code: string) {
  const snapshot = await adminDb().collection("secondaryDailyAbsence").orderBy("date", "desc").limit(90).get();
  return snapshot.docs.flatMap((doc) => {
    const data = doc.data() as Record<string, unknown>;
    const records = data.records && typeof data.records === "object" ? data.records as Record<string, { status?: unknown }> : {};
    return records[code]?.status === "absent" ? [{ date: clean(data.date, 20), className: clean(data.className, 80), status: "absent" }] : [];
  });
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const code = clean(url.searchParams.get("code"), 20).toUpperCase();
    if (code) {
      if (!CODE_PATTERN.test(code)) return NextResponse.json({ ok: false, message: "كود الطالب غير صحيح" }, { status: 400 });
      const student = await studentByCode(code);
      if (!student) return NextResponse.json({ ok: false, message: "لم نجد طالبًا نشطًا بهذا الكود" }, { status: 404 });
      const verified = verifyGuardian(student as Record<string, unknown>, request.headers.get("x-guardian-phone"));
      if (!verified.ok) return NextResponse.json({ ok: false, message: verified.message }, { status: verified.status });
      const [requestsSnapshot, absences] = await Promise.all([
        adminDb().collection(COLLECTION).where("studentCode", "==", code).limit(50).get(),
        absenceHistory(code),
      ]);
      const requests = requestsSnapshot.docs
        .map((doc) => publicRequest(doc.id, doc.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return NextResponse.json({ ok: true, student: { code: student.code, name: student.name, className: student.className }, requests, absences }, { headers: { "Cache-Control": "private, no-store" } });
    }

    const session = await requireSession("admin");
    if (!session) return NextResponse.json({ ok: false, message: "يلزم تسجيل دخول الإدارة" }, { status: 401 });
    const snapshot = await adminDb().collection(COLLECTION).orderBy("createdAt", "desc").limit(200).get();
    return NextResponse.json({ ok: true, requests: snapshot.docs.map((doc) => publicRequest(doc.id, doc.data() as Record<string, unknown>, true)) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("leave requests load failed", error);
    return NextResponse.json({ ok: false, message: "تعذر تحميل طلبات الاستئذان الآن" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const code = clean(body.studentCode, 20).toUpperCase();
    const guardianName = clean(body.guardianName, 120);
    const guardianPhone = clean(body.guardianPhone, 30).replace(/[^\d+]/g, "");
    const type = clean(body.type, 30);
    const date = clean(body.date, 20);
    const time = clean(body.time, 20);
    const reason = clean(body.reason, 500);
    const pickupPerson = clean(body.pickupPerson, 120);
    if (!CODE_PATTERN.test(code) || guardianName.length < 3 || guardianPhone.length < 9 || !TYPES.has(type) || !validDate(date) || reason.length < 3) {
      return NextResponse.json({ ok: false, message: "أكمل كود الطالب واسم ولي الأمر ورقم الجوال ونوع الطلب والتاريخ والسبب" }, { status: 400 });
    }
    if (type === "early-leave" && !/^\d{2}:\d{2}$/.test(time)) {
      return NextResponse.json({ ok: false, message: "حدد وقت الاستئذان" }, { status: 400 });
    }
    const student = await studentByCode(code);
    if (!student) return NextResponse.json({ ok: false, message: "لم نجد طالبًا نشطًا بهذا الكود" }, { status: 404 });
    const verified = verifyGuardian(student as Record<string, unknown>, guardianPhone);
    if (!verified.ok) return NextResponse.json({ ok: false, message: verified.message }, { status: verified.status });
    const now = new Date().toISOString();
    const reference = adminDb().collection(COLLECTION).doc();
    const data = {
      studentCode: student.code,
      studentName: student.name,
      className: student.className,
      stage: student.stage,
      grade: student.grade,
      section: student.section,
      guardianName,
      guardianPhone,
      type,
      date,
      time,
      reason,
      pickupPerson,
      status: "pending",
      adminNote: "",
      createdAt: now,
      updatedAt: now,
    };
    await reference.set(data);
    return NextResponse.json({ ok: true, request: publicRequest(reference.id, data) }, { status: 201 });
  } catch (error) {
    console.error("leave request create failed", error);
    return NextResponse.json({ ok: false, message: "تعذر إرسال الطلب الآن" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireSession("admin");
    if (!session) return NextResponse.json({ ok: false, message: "يلزم تسجيل دخول الإدارة" }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    const id = clean(body.id, 80);
    const status = clean(body.status, 30);
    const adminNote = clean(body.adminNote, 500);
    if (!id || !["approved", "rejected", "pending"].includes(status)) {
      return NextResponse.json({ ok: false, message: "اختر طلبًا وقرارًا صحيحًا" }, { status: 400 });
    }
    const reference = adminDb().collection(COLLECTION).doc(id);
    const snapshot = await reference.get();
    if (!snapshot.exists) return NextResponse.json({ ok: false, message: "الطلب غير موجود" }, { status: 404 });
    const now = new Date().toISOString();
    await reference.set({ status, adminNote, reviewedBy: session.name, reviewedAt: now, updatedAt: now }, { merge: true });
    return NextResponse.json({ ok: true, request: publicRequest(id, { ...(snapshot.data() as Record<string, unknown>), status, adminNote, reviewedBy: session.name, updatedAt: now }, true) });
  } catch (error) {
    console.error("leave request review failed", error);
    return NextResponse.json({ ok: false, message: "تعذر حفظ القرار الآن" }, { status: 500 });
  }
}
