import { unstable_cache } from "next/cache";
import { adminDb } from "./firebase-admin";
import { TEACHER_CLASS_SCOPES_COLLECTION, normalizeClassIds, teacherClassScopeId } from "../teacher-class-scope";
import { gradeNumber, type SchoolStage } from "../school-roster";
import type { TeacherAssignment } from "../teacher-assignments";

/** The same saved selection edited by the teacher's student/class management page. */
export const communicationStage = (value: unknown): SchoolStage => value === "middle" ? "middle" : "secondary";

export function communicationAssignmentAllowed(assignments: TeacherAssignment[], subjectId: string, grade: number, stage: SchoolStage) {
  return [1, 2, 3].includes(grade) && assignments.some(a =>
    a.subjectId === subjectId && gradeNumber(a.grade) === grade && communicationStage(a.stage) === stage
  );
}

export async function readCommunicationClassIds(teacherId: string, subjectId: string, grade: number, stage: SchoolStage): Promise<string[]> {
  if (![1, 2, 3].includes(grade)) return [];
  return unstable_cache(async () => {
    const snap = await adminDb().collection(TEACHER_CLASS_SCOPES_COLLECTION)
      .doc(teacherClassScopeId(teacherId, subjectId, grade, stage)).get();
    if (!snap.exists || snap.data()?.customized !== true) return [];
    const ids = normalizeClassIds(snap.data()?.selectedClassIds);
    const result: string[] = [];
    for (const id of ids) {
      const normalized = stage === "middle" && !id.startsWith("middle-") ? `middle-${id}` : id;
      const parts = normalized.match(/^(middle-)?([123])-(\d+)$/);
      if (!parts || Boolean(parts[1]) !== (stage === "middle") || Number(parts[2]) !== grade || Number(parts[3]) < 1) continue;
      result.push(normalized);
    }
    return [...new Set(result)].sort();
  }, ["communication-class-scope-v1", teacherId, subjectId, String(grade), stage], {
    revalidate: 300,
    tags: ["teacher-class-scopes"],
  })();
}
