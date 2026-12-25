import "server-only";
import { findUserByIdCached, type StudentAccess } from "./portal-auth";
import { adminDb } from "./firebase-admin";
import { classId, normalizeStudentRecord, SCHOOL_STUDENTS_COLLECTION, type SchoolStudent } from "../school-roster";
import { normalizeAssignments } from "../teacher-assignments";
import { communicationAssignmentAllowed, readCommunicationClassIds } from "./communication-scope";

export async function studentAccessAllowed(access: StudentAccess, knownStudent?: SchoolStudent) {
  const student = knownStudent ?? await adminDb().collection(SCHOOL_STUDENTS_COLLECTION).doc(access.studentId).get().then(snap => snap.exists ? normalizeStudentRecord(snap.data() as Record<string, unknown>, snap.id) : null);
  if (!student || student.active === false || student.code !== access.studentId) return false;
  const teacher = await findUserByIdCached(access.teacherId);
  if (!teacher || teacher.role !== "teacher" || !teacher.active) return false;
  if (!communicationAssignmentAllowed(normalizeAssignments(teacher.assignments, teacher.subjectIds), access.subjectId, student.grade, student.stage)) return false;
  const selected = await readCommunicationClassIds(access.teacherId, access.subjectId, student.grade, student.stage);
  return selected.includes(classId(student.grade, student.section, student.stage));
}
