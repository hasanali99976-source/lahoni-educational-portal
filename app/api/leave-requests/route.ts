import { NextResponse } from "next/server";
import { adminDb } from "../../../lib/server/firebase-admin";
import { requireSession } from "../../../lib/server/portal-auth";

// Leave requests (الاستئذان) were cancelled by the school on 21 Dec 2026.
// Guardian entry and new submissions are closed (410). Existing records in
// studentLeaveRequests are preserved untouched; admin can still read/review
// the historical records below. The family bridge communication center at
// /leave-requests is a separate feature and is unaffected.
const COLLECTION = "studentLeaveRequests";
const clean = (value: unknown, max = 300) => String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
const GONE = { status: 410, headers: { "Cache-Control": "private, no-store" } };

function publicRequest(id: string, data: Record<string, unknown>) {
  return {
    id,
    studentCode: clean(data.studentCode, 20),
    studentName: clean(data.studentName, 120),
    className: clean(data.className, 80),
    guardianName: clean(data.guardianName, 120),
    guardianPhone: clean(data.guardianPhone, 30),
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

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    if (url.searchParams.get("code")) {
      return NextResponse.json(
        { ok: false, message: "خدمة الاستئذان ملغاة؛ تواصل المدرسة مع ولي الأمر عبر جسر الأسرة والمعلم واتساب" },
        GONE,
      );
    }
    const session = await requireSession("admin");
    if (!session) return NextResponse.json({ ok: false, message: "يلزم تسجيل دخول الإدارة" }, { status: 401 });
    const snapshot = await adminDb().collection(COLLECTION).orderBy("createdAt", "desc").limit(200).get();
    return NextResponse.json(
      { ok: true, requests: snapshot.docs.map((doc) => publicRequest(doc.id, doc.data() as Record<string, unknown>)) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("leave requests load failed", error);
    return NextResponse.json({ ok: false, message: "تعذر تحميل سجل الاستئذان الآن" }, { status: 500 });
  }
}

export async function POST() {
  return NextResponse.json({ ok: false, message: "خدمة الاستئذان ملغاة؛ لا تُقبل طلبات جديدة" }, GONE);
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
    return NextResponse.json({
      ok: true,
      request: publicRequest(id, { ...(snapshot.data() as Record<string, unknown>), status, adminNote, reviewedBy: session.name, updatedAt: now }),
    });
  } catch (error) {
    console.error("leave request review failed", error);
    return NextResponse.json({ ok: false, message: "تعذر حفظ القرار الآن" }, { status: 500 });
  }
}
