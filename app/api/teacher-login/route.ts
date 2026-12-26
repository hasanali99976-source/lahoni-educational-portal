import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { adminDb } from "../../../lib/server/firebase-admin";
import { createSessionToken, findUserByUsername, PORTAL_SESSION_COOKIE, SESSION_MAX_AGE, type PortalUser } from "../../../lib/server/portal-auth";
import { verifyPassword } from "../../../lib/server/password";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const username = String(body?.name || body?.username || "").trim();
    const password = String(body?.password || "");

    let user: PortalUser | null = null;
    try {
      const databaseUser = await findUserByUsername(username);
      if (databaseUser?.role === "teacher" && databaseUser.active && databaseUser.updatedAt && verifyPassword(password, databaseUser.passwordHash)) user = databaseUser;
    } catch (error) {
      console.warn("central teacher login unavailable", error);
      return NextResponse.json({ ok: false, message: "تعذر الوصول إلى سجل المعلمين في الإدارة. حاول بعد قليل." }, { status: 503 });
    }

    if (!user || user.role !== "teacher" || !user.active || !user.updatedAt) {
      return NextResponse.json({ ok: false, message: "اسم المعلم أو الرقم السري غير صحيح" }, { status: 401 });
    }
    // A non-critical absence-officer settings read must never block ordinary teacher login.
    let configuredAbsenceTeacherId = "";
    try {
      const absenceSettings = await Promise.race([
        adminDb().collection("portalV2Settings").doc("secondaryDailyAbsence").get(),
        new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error("absence_settings_timeout")),2500)),
      ]);
      configuredAbsenceTeacherId = String(absenceSettings.data()?.teacherId || "").trim();
    } catch (error) {
      console.warn("absence settings unavailable during teacher login; continuing with regular teacher access",error);
    }
    const isAbsenceOfficer = configuredAbsenceTeacherId !== "" && configuredAbsenceTeacherId === user.id;
    const teachingSubjects = (user.subjectIds || []).filter(id => id !== "daily-absence");
    if (teachingSubjects.length === 0 && !isAbsenceOfficer) {
      return NextResponse.json({ ok: false, message: "هذا الحساب ليس له إسناد دراسي، ولم يُعتمد مسؤولًا للغياب. اطلب من مدير البوابة اختيار حسابك من: إدارة الغياب اليومي ← تعيين المعلم المسؤول ← حفظ المسؤول." }, { status: 403 });
    }

    const subjectId = isAbsenceOfficer ? "daily-absence" : teachingSubjects[0] || "";
    const expiresAt = Date.now() + SESSION_MAX_AGE * 1000;
    const response = NextResponse.json(
      { ok: true, teacherId: user.id, teacherName: user.name, subjectKey: subjectId, isAbsenceOfficer },
      { headers: { "Cache-Control": "no-store" } },
    );

    response.cookies.set(
      PORTAL_SESSION_COOKIE,
      createSessionToken({
        userId: user.id,
        role: "teacher",
        name: user.name,
        authVersion: user.updatedAt,
        expiresAt,
      }),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: SESSION_MAX_AGE,
      },
    );
    const previousSubject=(await cookies()).get("lahooni_active_subject")?.value||"";
    const rememberedSubject=teachingSubjects.find(id=>previousSubject===id||previousSubject.startsWith(id+"--"));
    response.cookies.set("lahooni_active_subject", !isAbsenceOfficer&&rememberedSubject?previousSubject:subjectId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE,
    });
    // Release the student-only device lock only after verified staff credentials.
    response.cookies.set("lahooni_student_qr_lock", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    return response;
  } catch (error) {
    console.error("teacher login failed", error);
    return NextResponse.json({ ok: false, message: "تعذر تسجيل الدخول الآن" }, { status: 500 });
  }
}
