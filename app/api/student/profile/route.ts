import { schoolClosureReason } from "../../../../lib/school-calendar";
import { studentAccessAllowed } from "../../../../lib/server/student-access-scope";
import { NextResponse } from "next/server";
import { calculateGradePlanResult, type GradeStudentLike } from "../../../../lib/grade-plan";
import { adminDb } from "../../../../lib/server/firebase-admin";
import { readStudentAccessToken } from "../../../../lib/server/portal-auth";
import { readSubjectAttendance, readSubjectTimetable, readSubjectTimetableHistory } from "../../../../lib/server/shared-read-cache";
import { readActiveGradePlanForSubject } from "../../../../lib/server/grade-plan-store";
import { normalizeClass } from "../../../../lib/unified-roster";
import { normalizeStudentRecord, SCHOOL_STUDENTS_COLLECTION } from "../../../../lib/school-roster";
import { sameReferralStudent, visibleReferral } from "../../../../lib/referral-cleanup";

type AttendanceStatus = "present" | "absent" | "late" | "excused" | "escaped";
type AttendanceEntry = { status: AttendanceStatus; updatedAt: string; period?: number };
type TimetableLesson = { className?: unknown; subject?: unknown; notes?: unknown };
type HistoricalTimetable = { lessons?: Record<string, TimetableLesson> };
type ReferralRow = Record<string, unknown> & { id: string };
type StudentSnapshot = { id: string; exists: boolean; data(): unknown };

// Show every teacher-saved historical attendance date, including records entered retroactively.
const SCHOOL_WEEKDAYS = [0, 1, 2, 3, 4] as const;
const DAY_INDEX: Record<string, number> = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4 };
const DAY_LABELS: Record<string, string> = { sunday: "الأحد", monday: "الاثنين", tuesday: "الثلاثاء", wednesday: "الأربعاء", thursday: "الخميس" };
const MASTERY_THRESHOLD = 80;

function riyadhDateInput(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
function dateObject(value: string) { return new Date(`${value}T12:00:00Z`); }
function validStatus(value: unknown): value is AttendanceStatus { return value === "present" || value === "absent" || value === "late" || value === "excused" || value === "escaped"; }
function clean(value: unknown) { return String(value || "").trim(); }
function studentRichness(data: Record<string, unknown>) {
  let score = 0;
  const notes = Array.isArray(data.teacherNotes) ? data.teacherNotes.length : 0;
  const deductions = Array.isArray(data.gradeDeductions) ? (data.gradeDeductions as Array<Record<string, unknown>>).filter(item => !item?.reversedAt).length : 0;
  score += notes * 30;
  score += deductions * 40;
  if (clean(data.teacherNote)) score += 25;
  if (data.gradeValues && typeof data.gradeValues === "object") score += 12;
  if (data.gradePlanValues && typeof data.gradePlanValues === "object") score += 12;
  if (data.parentCounselorLastNotice && typeof data.parentCounselorLastNotice === "object") score += 20;
  if (clean(data.updatedAt)) score += 2;
  return score;
}

export async function GET(request: Request) {
  const header = request.headers.get("authorization") || "";
  const access = readStudentAccessToken(header.startsWith("Bearer ") ? header.slice(7) : "");
  if (!access) return NextResponse.json({ ok: false, message: "انتهت جلسة الطالب." }, { status: 401 });

  // The administrator's live central roster is authoritative even for an existing student token.
  // Do not allow a deleted student to keep viewing stale teacher-side records.
  const officialSnapshot = await adminDb().collection(SCHOOL_STUDENTS_COLLECTION).doc(access.studentId).get();
  const official = officialSnapshot.exists ? normalizeStudentRecord(officialSnapshot.data() as Record<string, unknown>, officialSnapshot.id) : null;
  if (!official || official.active === false) {
    return NextResponse.json({ ok: false, message: "الطالب غير موجود في قائمة الإدارة الحالية." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  if (!await studentAccessAllowed(access, official)) return NextResponse.json({ok:false,message:"لم تعد هذه المادة مرتبطة بفصل الطالب. سجّل الدخول مجددًا."},{status:403,headers:{"Cache-Control":"no-store"}});
  const root = `portalV2Data/${access.teacherId}/subjects/${access.subjectId}`;
  const students = adminDb().collection(`${root}/students`);
  const candidateMap = new Map<string, StudentSnapshot>();
  const direct = await students.doc(access.studentId).get();
  if (direct.exists) {
    candidateMap.set(direct.id, direct as StudentSnapshot);
  } else {
    for (const field of ["code", "accessCode", "studentCode"] as const) {
      const hits = await students.where(field, "==", access.studentId).limit(8).get();
      hits.docs.forEach(doc => candidateMap.set(doc.id, doc as StudentSnapshot));
      if (candidateMap.size) break;
    }
  }
  const candidates = [...candidateMap.values()].filter(doc => doc.exists);
  if (!candidates.length) return NextResponse.json({ ok: false, message: "لم يعد سجل الطالب متاحًا." }, { status: 404 });
  const student = [...candidates].sort((a, b) => studentRichness((b.data() || {}) as Record<string, unknown>) - studentRichness((a.data() || {}) as Record<string, unknown>))[0]!;
  const studentData = student.data() as Record<string, unknown>;
  // Keep the official student identity and class current; preserve teacher assessment fields.
  const officialClass = `${official.grade} ${official.section}`;
  const studentClass = normalizeClass(officialClass);
  const studentStage = official.stage;
  const classMatchesStudent = (value: unknown) => { const raw = String(value || ""); const lessonStage = /المتوسط|middle/i.test(raw) ? "middle" : /الثانوي|secondary/i.test(raw) ? "secondary" : ""; return Boolean(studentClass) && normalizeClass(value) === studentClass && !(studentStage && lessonStage && studentStage !== lessonStage); };

  const aliases = new Set<string>([access.studentId, student.id]);
  candidates.forEach(doc => {
    aliases.add(doc.id);
    const data = (doc.data() || {}) as Record<string, unknown>;
    [data.code, data.accessCode, data.studentCode].map(clean).filter(Boolean).forEach(value => aliases.add(value));
  });
  [studentData.code, studentData.accessCode, studentData.studentCode].map(clean).filter(Boolean).forEach(value => aliases.add(value));
  const aliasList = [...aliases].filter(Boolean).slice(0, 10);

  // Read attendance records from the same subject cloud collection used by the teacher.
  // Filter class after normalization so legacy/canonical class spellings cannot hide saved attendance.
  const referralQuery = aliasList.length
    ? adminDb().collection(`${root}/counselorReferrals`).where("studentId", "in", aliasList)
    : adminDb().collection(`${root}/counselorReferrals`).where("studentId", "==", access.studentId);
  const [attendance, timetable, gradePlanState, referralSnapshot, timetableHistory] = await Promise.all([
    readSubjectAttendance(access.teacherId, access.subjectId),
    readSubjectTimetable(access.teacherId, access.subjectId),
    readActiveGradePlanForSubject(access.teacherId, access.subjectId),
    referralQuery.get(),
    readSubjectTimetableHistory(access.teacherId, access.subjectId).catch(() => null),
  ]);

  const normalizedAliases=new Set([...aliases].map(value=>value.toUpperCase()));
  const matchesReferral=(item:ReferralRow)=>visibleReferral(item,access.teacherId,access.subjectId.split("--")[0])&&sameReferralStudent(item,normalizedAliases);
  const referralView=(item:ReferralRow)=>({ id: clean(item.id), referralType: clean(item.referralType) || "other", referralTypeLabel: clean(item.referralTypeLabel) || "إحالة للمرشد الطلابي", reason: clean(item.reason) || "إحالة للمتابعة مع المرشد الطلابي", status: clean(item.status) || "جديدة", teacherName: clean(item.teacherName), subject: clean(item.subject), createdAt: clean(item.createdAt), severity: clean(item.severity) || "high", teacherCreated: true, source: "teacher_action" });
  const counselorReferrals = referralSnapshot.docs
    .map(document => ({ ...(document.data() as Record<string, unknown>), id: document.id }) as ReferralRow)
    .filter(matchesReferral).map(referralView)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 20);

  const storedNotice = studentData.parentCounselorLastNotice && typeof studentData.parentCounselorLastNotice === "object" ? studentData.parentCounselorLastNotice as Record<string, unknown> : null;
  const storedNoticeExplicit = storedNotice && (storedNotice.teacherCreated === true || storedNotice.explicitTeacherAction === true || clean(storedNotice.source) === "teacher_action");
  const noticeId=clean(storedNotice?.referralId);
  // A linked notice is only a projection, never an independent referral. Verify
  // a legacy alias pointer if the normal studentId query missed it. Deleted
  // referrals must not revive through an old projection or cached student data.
  if(!counselorReferrals.length&&storedNoticeExplicit&&/^[A-Za-z0-9_-]{1,128}$/.test(noticeId)){
    const linked=await adminDb().collection(`${root}/counselorReferrals`).doc(noticeId).get();
    if(linked.exists){
      const item={...(linked.data() as Record<string,unknown>),id:linked.id} as ReferralRow;
      if(matchesReferral(item))counselorReferrals.push(referralView(item));
    }
  }
  const latestExplicitReferral = counselorReferrals[0];
  const parentCounselorLastNotice = latestExplicitReferral ? { title: "إحالة للمرشد الطلابي", message: latestExplicitReferral.reason, referralType: latestExplicitReferral.referralType, subject: latestExplicitReferral.subject, teacherName: latestExplicitReferral.teacherName, teacherCreated: true, source: "teacher_action", referralId: latestExplicitReferral.id, createdAt: latestExplicitReferral.createdAt } : storedNoticeExplicit&&!noticeId ? storedNotice : undefined;

  // Recover old and current attendance records using every known student identifier.
  // This reads the existing records in place; it does not rename, migrate or delete attendance data.
  const explicitEntries: Array<{date:string;status:AttendanceStatus;updatedAt:string;period?:number;className?:string;docId?:string}> = [];
  for (const record of attendance) {
    const data = record.data as Record<string, any>;
    const date = typeof data.date === "string" ? data.date : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const recordClass = normalizeClass(data.class || data.className || "");
    // Do not discard a saved student event merely because the student moved class later.
    // Student aliases are the durable link; class is only descriptive historical metadata.
    const recordMap = data?.records && typeof data.records === "object" ? data.records as Record<string, unknown> : {};
    let status: unknown;
    for (const alias of aliasList) {
      if (validStatus(recordMap[alias])) { status = recordMap[alias]; break; }
      const upper = alias.toUpperCase();
      if (validStatus(recordMap[upper])) { status = recordMap[upper]; break; }
      const lower = alias.toLowerCase();
      if (validStatus(recordMap[lower])) { status = recordMap[lower]; break; }
    }
    if (!validStatus(status)) continue;
    const updatedAt = typeof data.updatedAt === "string" ? data.updatedAt : "";
    const rawPeriod = Number(data.period || data.lesson || data.periodNumber || 0);
    const period = Number.isFinite(rawPeriod) && rawPeriod > 0 ? rawPeriod : undefined;
    const idPeriodMatch = record.id.match(/(?:^|[_-])(?:p|period|lesson|h|ح)?([1-7])(?:$|[_-])/i);
    const idPeriod = idPeriodMatch ? Number(idPeriodMatch[1]) : undefined;
    explicitEntries.push({ date, status, updatedAt, period: period || idPeriod, className: recordClass, docId: record.id });
  }

  const timetableWeekdays = new Set<number>();
  const lessons = timetable as Record<string, TimetableLesson>;
  const timetableLessons: Array<{ dayKey: string; dayLabel: string; dayIndex: number; period: number; className: string; subject: string; notes: string }> = [];
  Object.entries(lessons).forEach(([cell, lesson]) => {
    const match = cell.match(/^(sunday|monday|tuesday|wednesday|thursday)-([1-7])$/);
    if (!match || !studentClass) return;
    const lessonClass = normalizeClass(lesson?.className);
    if (!classMatchesStudent(lesson?.className)) return;
    timetableWeekdays.add(DAY_INDEX[match[1]]);
    timetableLessons.push({ dayKey: match[1], dayLabel: DAY_LABELS[match[1]] || match[1], dayIndex: DAY_INDEX[match[1]], period: Number(match[2]), className: lessonClass, subject: String(lesson?.subject || "").trim(), notes: String(lesson?.notes || "").trim() });
  });
  timetableLessons.sort((a, b) => a.dayIndex - b.dayIndex || a.period - b.period);

  // Build a historical class/day -> periods index. Old attendance rows did not always persist
  // the period, so recover it from every timetable snapshot we still have instead of only the current timetable.
  const historicalPeriods = new Map<string, number[]>();
  const addLessonsToHistory = (source: Record<string, TimetableLesson> | undefined) => {
    Object.entries(source || {}).forEach(([cell, lesson]) => {
      const match = cell.match(/^(sunday|monday|tuesday|wednesday|thursday)-([1-7])$/); if (!match) return;
      const cls = normalizeClass(lesson?.className); if (!cls) return;
      const key = cls + "|" + DAY_INDEX[match[1]]; const period = Number(match[2]);
      const values = historicalPeriods.get(key) || []; if (!values.includes(period)) values.push(period);
      historicalPeriods.set(key, values.sort((a,b)=>a-b));
    });
  };
  addLessonsToHistory(lessons);
  timetableHistory?.forEach(doc => { const data=doc.data as HistoricalTimetable; addLessonsToHistory(data.lessons); });

  const expectedWeekdays = timetableWeekdays.size ? timetableWeekdays : new Set<number>(SCHOOL_WEEKDAYS);
  const attendanceSource = "teacher_saved_with_scheduled_default";
  const counts = { present: 0, absent: 0, late: 0, excused: 0, escaped: 0, total: 0 };
  const today = riyadhDateInput(new Date());
  const startDate = "2026-08-23";
  const recordedSlots = new Set<string>();
  const historicalSlots = new Map<number, number[]>();
  for (const [key, periods] of historicalPeriods) {
    const [className, day] = key.split("|");
    if (!classMatchesStudent(className)) continue;
    const weekday = Number(day);
    historicalSlots.set(weekday, [...new Set([...(historicalSlots.get(weekday) || []), ...periods])]);
  }
  const currentSlots = new Map<number, number[]>();
  timetableLessons.forEach(lesson => currentSlots.set(lesson.dayIndex, [...new Set([...(currentSlots.get(lesson.dayIndex) || []), lesson.period])]));
  const slotsByDay = new Map<number, number[]>();
  for (const weekday of SCHOOL_WEEKDAYS) {
    const periods = currentSlots.get(weekday)?.length ? currentSlots.get(weekday)! : historicalSlots.get(weekday) || [];
    if (periods.length) slotsByDay.set(weekday, periods);
  }
  const attendanceEvents = explicitEntries.filter(entry=>entry.status!=="present").sort((a,b)=>b.date.localeCompare(a.date)||Number(a.period||0)-Number(b.period||0)).map(entry=>{ const weekday=dateObject(entry.date).getUTCDay(); const historical=historicalPeriods.get(`${entry.className||studentClass}|${weekday}`)||[]; const current=timetableLessons.filter(lesson=>lesson.dayIndex===weekday).map(lesson=>lesson.period); const candidates=[...new Set([...historical,...current])].sort((a,b)=>a-b); const timetablePeriod=entry.period||(candidates.length===1?candidates[0]:undefined); return {date:entry.date,status:entry.status,period:timetablePeriod||null}; });
  let latestDate = "";
  // Teacher edits take precedence over automatically calculated attendance, including older dates.
  for (const entry of explicitEntries) {
    const weekday = dateObject(entry.date).getUTCDay();
    const periods = slotsByDay.get(weekday) || [];
    const period = entry.period || (periods.length === 1 ? periods[0] : 0);
    const slot = `${entry.date}|${period || "day"}`;
    if (recordedSlots.has(slot)) continue;
    recordedSlots.add(slot);
    counts[entry.status]++; counts.total++;
    if (entry.date > latestDate) latestDate = entry.date;
  }
  let automaticPresent = 0;
  if (slotsByDay.size && today >= startDate) {
    for (let cursor = dateObject(startDate); riyadhDateInput(cursor) <= today; cursor = new Date(cursor.getTime() + 86400000)) {
      const date = riyadhDateInput(cursor);
      if (schoolClosureReason(date)) continue;
      const periods = slotsByDay.get(cursor.getUTCDay()) || [];
      for (const period of periods) {
        if (recordedSlots.has(`${date}|${period}`) || recordedSlots.has(`${date}|day`)) continue;
        automaticPresent++;
      }
    }
  }
  counts.present += automaticPresent;
  counts.total += automaticPresent;
  const latestEntry = latestDate ? explicitEntries.filter(entry=>entry.date===latestDate).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))[0] : undefined;
  const latestDayCounts = { present: 0, absent: 0, late: 0, excused: 0, escaped: 0, total: latestEntry ? 1 : 0 };
  if (latestEntry) latestDayCounts[latestEntry.status] = 1;
  const disciplineRate = counts.total ? Math.max(0, Math.round(((counts.present + counts.excused + counts.late * 0.5) / counts.total) * 100)) : 100;

  const activePlan = gradePlanState.activePlan;
  const masteryResult = activePlan ? calculateGradePlanResult(activePlan, studentData as GradeStudentLike) : null;
  const masteryCompletion = Math.round(masteryResult?.completion || 0);
  const masteryPerformance = Math.round(masteryResult?.percentage || 0);
  const masteryFinalScore = masteryResult?.finalScore === null || masteryResult?.finalScore === undefined ? null : Math.round(masteryResult.finalScore);
  const followUpSummary = {
    threshold: MASTERY_THRESHOLD,
    completion: masteryCompletion,
    performance: masteryPerformance,
    finalScore: masteryFinalScore,
    status: !activePlan ? "بانتظار خطة التقييم" : masteryCompletion < 100 ? "الرصد غير مكتمل" : Number(masteryFinalScore || 0) >= MASTERY_THRESHOLD ? "متقن" : "يحتاج دعمًا",
    mastered: Boolean(activePlan && masteryCompletion === 100 && Number(masteryFinalScore || 0) >= MASTERY_THRESHOLD),
    needsSupport: Boolean(activePlan && masteryCompletion === 100 && Number(masteryFinalScore || 0) < MASTERY_THRESHOLD),
    referralCount: counselorReferrals.length,
  };

  return NextResponse.json({ ok: true, data: { ...studentData, name: official.name, code: official.code, accessCode: official.code, studentCode: official.code, grade: official.grade, section: official.section, stage: official.stage, class: officialClass, className: officialClass, counselorReferrals, parentCounselorLastNotice, parentCounselorNoticeCount: counselorReferrals.length || (parentCounselorLastNotice ? 1 : 0), absences: counts.absent, late: counts.late, attendanceSummary: { ...counts, automaticPresent, disciplineRate, latestDate, latestDayCounts, events: attendanceEvents, automaticThrough: today, attendanceMode: "scheduled_default_with_teacher_override", attendanceSource }, timetableLessons, gradePlan: activePlan, gradePlanSource: gradePlanState.source, followUpSummary }, attendanceSource, expectedWeekdays: [...expectedWeekdays], timetableLessons, updatedAt: new Date().toISOString() }, { headers: { "Cache-Control": "no-store, max-age=0, must-revalidate" } });
}