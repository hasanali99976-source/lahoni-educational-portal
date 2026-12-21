import { NextResponse } from "next/server";
import { requireSession } from "../../../lib/server/portal-auth";
import { adminDb } from "../../../lib/server/firebase-admin";
import { SCHOOL_STUDENTS_COLLECTION } from "../../../lib/school-roster";

const clean = (v: unknown) => String(v ?? "").trim();
function phoneOf(data: Record<string, unknown>) {
  const raw = clean(data.guardianPhone || data.parentPhone || data.guardianPhone2 || data.parentPhone2 || data.emergencyPhone)
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/\D/g, "");
  return raw.startsWith("966") ? raw : raw.startsWith("0") ? "966" + raw.slice(1) : raw.length === 9 ? "966" + raw : raw;
}

export async function POST(request: Request) {
  const session = await requireSession("teacher");
  if (!session?.user?.active) return NextResponse.json({ ok: false, message: "يلزم تسجيل دخول المعلم" }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  try {
    if (body.action === "check") {
      const codes = (Array.isArray(body.codes) ? body.codes : []).map((c: unknown) => clean(c).toUpperCase()).filter((c: string) => /^TH[123][0-9]{3}$/.test(c)).slice(0, 400);
      const refs = codes.map((code: string) => adminDb().collection(SCHOOL_STUDENTS_COLLECTION).doc(code));
      const snaps = refs.length ? await adminDb().getAll(...refs) : [];
      const hasPhone: Record<string, boolean> = {};
      snaps.forEach((snap, i) => { hasPhone[codes[i]] = snap.exists && phoneOf(snap.data() || {}).length >= 11; });
      return NextResponse.json({ ok: true, hasPhone }, { headers: { "Cache-Control": "private, no-store" } });
    }
    const code = clean(body.code).toUpperCase();
    const text = clean(body.text).slice(0, 1200);
    if (!/^TH[123][0-9]{3}$/.test(code) || !text) return NextResponse.json({ ok: false, message: "بيانات غير صالحة" }, { status: 400 });
    const snap = await adminDb().collection(SCHOOL_STUDENTS_COLLECTION).doc(code).get();
    if (!snap.exists) return NextResponse.json({ ok: false, message: "الطالب غير موجود" }, { status: 404 });
    const phone = phoneOf(snap.data() || {});
    if (phone.length < 11) return NextResponse.json({ ok: false, message: "رقم ولي الأمر غير مسجل في الإدارة" }, { status: 404 });
    return NextResponse.json({ ok: true, url: `https://wa.me/${phone}?text=${encodeURIComponent(text)}` }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("family bridge unavailable", error);
    return NextResponse.json({ ok: false, message: "تعذر تنفيذ الطلب مؤقتًا" }, { status: 503 });
  }
}
