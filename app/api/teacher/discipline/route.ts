import { NextResponse } from "next/server";
import { ATTENDANCE_START_DATE, readDisciplineAttendance } from "../../../../lib/server/discipline-attendance";
import { requireSession } from "../../../../lib/server/portal-auth";
import { normalizeAssignments } from "../../../../lib/teacher-assignments";
import { isSubjectKey } from "../../../../lib/subject-config";

export async function GET(request: Request) {
  const session = await requireSession("teacher");
  if (!session?.user) return NextResponse.json({ ok: false, message: "انتهت جلسة المعلم." }, { status: 401 });

  const url = new URL(request.url);
  const subjectId = String(url.searchParams.get("subjectId") || "").split("--")[0];
  if (!isSubjectKey(subjectId)) return NextResponse.json({ ok: false, message: "المادة غير صحيحة." }, { status: 400 });

  const assignments = normalizeAssignments(session.user.assignments, session.user.subjectIds);
  if (!assignments.some(item => item.subjectId === subjectId)) return NextResponse.json({ ok: false, message: "المادة غير مسندة إلى الحساب." }, { status: 403 });

  try {
    const attendance = await readDisciplineAttendance(session.userId, subjectId);
    return NextResponse.json(
      { ok: true, attendance, attendanceStartDate: ATTENDANCE_START_DATE, source: "teacher_saved_attendance", countingMode: "one_saved_record_per_class_date" },
      { headers: { "Cache-Control": "private, max-age=0, must-revalidate" } },
    );
  } catch (error) {
    console.error("teacher discipline attendance read failed", error);
    return NextResponse.json(
      { ok: false, attendance: [], attendanceStartDate: ATTENDANCE_START_DATE, source: "teacher_saved_attendance", message: "تعذر تحميل بيانات الانضباط الآن." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
