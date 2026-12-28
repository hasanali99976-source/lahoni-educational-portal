import { schoolClosureReason } from "../school-calendar";
import "server-only";

import { revalidateTag, unstable_cache } from "next/cache";
import { adminDb } from "./firebase-admin";
import { guardQuery } from "./drain-guard";
import { readRuntimeRoster, expireRuntimeRoster } from "./roster-runtime-cache";
import { SCHOOL_STUDENTS_COLLECTION, SCHOOL_CLASSES_COLLECTION } from "../school-roster";

export type CachedDocument = { id: string; data: Record<string, unknown> };
function plain(value: FirebaseFirestore.DocumentData): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
}
function documents(snapshot: FirebaseFirestore.QuerySnapshot): CachedDocument[] {
  return snapshot.docs.map(doc => ({ id: doc.id, data: plain(doc.data()) }));
}

export function attendanceTag(teacherId: string, subjectId: string) { return `portal-attendance:${teacherId}:${subjectId}`; }
export function gradeDataTag(teacherId: string, subjectId: string) { return `portal-grade-data:${teacherId}:${subjectId}`; }
export function expireReadTag(tag: string) {
  // A failed cache invalidation must not turn an already committed save into a failed save.
  try { revalidateTag(tag, { expire: 0 }); } catch { console.warn("PORTAL_DRAIN_CACHE_INVALIDATION_FAILED"); }
}

export function readSubjectAttendance(teacherId: string, subjectId: string, from = "", to = "") {
  if (from && from === to && schoolClosureReason(from)) return Promise.resolve([] as CachedDocument[]);
  return unstable_cache(async () => {
    let query: FirebaseFirestore.Query = adminDb().collection(`portalV2Data/${teacherId}/subjects/${subjectId}/attendance`);
    if (from && from === to) query = query.where("date", "==", from);
    else {
      if (from) query = query.where("date", ">=", from);
      if (to) query = query.where("date", "<=", to);
    }
    const snapshot = await guardQuery("subject-attendance", JSON.stringify(["attendance", teacherId, subjectId, from, to]), () => query.get());
    return documents(snapshot);
  }, ["portal-subject-attendance-v1", teacherId, subjectId, from, to], { revalidate: 60, tags: [attendanceTag(teacherId, subjectId)] })().then(rows => rows.filter(row => !schoolClosureReason(String(row.data.date || ""))));
}

export function readSubjectTimetable(teacherId: string, subjectId: string) {
  return unstable_cache(async () => {
    const snap = await adminDb().doc(`portalV2Data/${teacherId}/subjects/${subjectId}/timetable/weekly`).get();
    const lessons = snap.data()?.lessons;
    return lessons && typeof lessons === "object" ? plain(lessons) : {};
  }, ["portal-subject-timetable-v1", teacherId, subjectId], { revalidate: 120, tags: [`teacher-timetable:${teacherId}:${subjectId}`] })();
}

export function readSubjectTimetableHistory(teacherId: string, subjectId: string) {
  return unstable_cache(async () => {
    const snapshot = await guardQuery("timetable-history", JSON.stringify(["timetable-history", teacherId, subjectId]), () => adminDb().collection(`portalV2Data/${teacherId}/subjects/${subjectId}/timetableHistory`).get());
    return documents(snapshot);
  }, ["portal-subject-timetable-history-v1", teacherId, subjectId], { revalidate: 120, tags: [`teacher-timetable:${teacherId}:${subjectId}`] })();
}

// One server-only cache shared by every roster consumer, including legacy records.
// Admin roster mutations call expireCentralRoster() for immediate invalidation.
async function loadRosterCollection(name: string, generationKey = "next-cache") {
  if (name !== SCHOOL_STUDENTS_COLLECTION && name !== SCHOOL_CLASSES_COLLECTION) throw new Error("unsupported roster collection");
  const snapshot = await guardQuery("central-roster", JSON.stringify(["school-roster", name, generationKey]), () => adminDb().collection(name).get());
  return documents(snapshot);
}
const readRosterCollection = unstable_cache(loadRosterCollection, ["portal-central-roster-shared-v1"], { revalidate: 3600, tags: ["teacher-central-roster", "admin-school-roster", "student-central-roster"] });

export function readCentralRosterDocuments(kind: "students" | "classes") {
  const name = kind === "students" ? SCHOOL_STUDENTS_COLLECTION : SCHOOL_CLASSES_COLLECTION;
  return readRuntimeRoster(kind, generationKey => loadRosterCollection(name, generationKey), () => readRosterCollection(name));
}

/** Every central student/class edit refreshes all portal views without polling. */
export async function expireCentralRoster() {
  for (const tag of ["teacher-central-roster", "admin-school-roster", "student-central-roster"]) expireReadTag(tag);
  await expireRuntimeRoster();
}
export function expireTeacherDirectory(teacherId: string) {
  for (const tag of ["teacher-directory", "teacher-class-scopes", "subject-class-owners", `portal-session-user:${teacherId}`]) expireReadTag(tag);
}
