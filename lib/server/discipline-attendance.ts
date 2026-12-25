import "server-only";
import { readSubjectAttendance } from "./shared-read-cache";
import { canonicalClassName, gradeNumber, sectionNumber, schoolStage } from "../school-roster";

export const ATTENDANCE_START_DATE = "2026-08-23";
const VALID_STATUSES = new Set(["present", "absent", "late", "excused", "escaped"]);
type AttendanceRow = Record<string, unknown> & { id: string; class: string; date: string };

function normalizedClass(value: unknown) {
  const raw = String(value || "").trim();
  const grade = gradeNumber(raw);
  const section = sectionNumber(undefined, raw);
  return grade && section ? canonicalClassName(grade, section, schoolStage(undefined,raw)) : raw;
}
function timestampValue(value: unknown) {
  if (typeof value === "string") return Date.parse(value) || 0;
  if (value && typeof value === "object" && "toMillis" in value && typeof (value as { toMillis?: unknown }).toMillis === "function") {
    try { return (value as { toMillis: () => number }).toMillis(); } catch { return 0; }
  }
  if (value && typeof value === "object") {
    const t=value as {seconds?:unknown;_seconds?:unknown;nanoseconds?:unknown;_nanoseconds?:unknown};
    const seconds=Number(t.seconds??t._seconds);if(Number.isFinite(seconds))return seconds*1000+Number(t.nanoseconds??t._nanoseconds??0)/1e6;
  }
  return 0;
}

export async function readDisciplineAttendance(teacherId: string, subjectId: string) {
    const snapshot = await readSubjectAttendance(teacherId, subjectId, ATTENDANCE_START_DATE);

    const raw: AttendanceRow[] = snapshot.map(document => {
      const data = document.data;
      return {
        id: document.id,
        ...data,
        class: normalizedClass(data.class || data.className),
        date: String(data.date || ""),
      } as AttendanceRow;
    }).filter(item => item.date >= ATTENDANCE_START_DATE);

    const grouped = new Map<string, AttendanceRow[]>();
    raw.forEach(item => {
      const key = `${normalizedClass(item.class)}|${item.date}`;
      const list = grouped.get(key) || [];
      list.push(item);
      grouped.set(key, list);
    });

    return [...grouped.values()].map(items => {
      const ordered = [...items].sort((a, b) => timestampValue(a.updatedAt) - timestampValue(b.updatedAt));
      const latest = ordered[ordered.length - 1];
      const records: Record<string, string> = {};
      ordered.forEach(item => {
        const source = item.records && typeof item.records === "object" ? item.records as Record<string, unknown> : {};
        Object.entries(source).forEach(([code, status]) => {
          const normalizedCode = String(code || "").trim().toUpperCase();
          const normalizedStatus = String(status || "").trim().toLowerCase();
          if (normalizedCode && VALID_STATUSES.has(normalizedStatus)) records[normalizedCode] = normalizedStatus;
        });
      });
      return { ...latest, class: normalizedClass(latest.class), date: latest.date, records, duplicateDocumentsMerged: items.length };
    }).sort((a, b) => a.date.localeCompare(b.date));
}

