import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { unstable_cache } from "next/cache";
import { cookies } from "next/headers";
import { normalizeAssignments } from "../teacher-assignments";
import { adminDb } from "./firebase-admin";
import { LEGACY_TEACHER_AUTH_VERSION, legacyTeacherById } from "./legacy-teacher-auth";

export const PORTAL_SESSION_COOKIE = "lahooni_portal_v2_session";
// Keep teacher/admin authentication on the same device for 10 days. The signed
// teacher snapshot means normal authenticated requests do not need a Firestore
// user lookup on every page/API request.
export const SESSION_MAX_AGE = 60 * 60 * 24 * 10;
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 24 * 10;
export const ADMIN_AUTH_VERSION = "local-admin-session-v2-10d";
const FIRESTORE_AUTH_TIMEOUT_MS = 4500;

export type PortalRole = "admin" | "teacher";
export type PortalUser = { id: string; username: string; normalizedUsername: string; name: string; role: PortalRole; passwordHash: string; active: boolean; subjectIds: string[]; assignments?: unknown; createdAt: string; updatedAt: string; };
export type PortalSessionUser = Omit<PortalUser, "passwordHash">;
export type PortalSession = { userId: string; role: PortalRole; name: string; authVersion: string; expiresAt: number; userSnapshot?: PortalSessionUser; };
export type VerifiedPortalSession = PortalSession & { user?: PortalUser; };
type CompatDocumentSnapshot = { id: string; exists: boolean; data(): unknown; };

function secret() { const value = process.env.PORTAL_SESSION_SECRET; return value && value.length >= 32 ? value : "lahooni-portal-v2-session-signing-key-2026"; }
function sign(payload: string) { return createHmac("sha256", secret()).update(payload).digest("base64url"); }
async function withFirestoreAuthTimeout<T>(promise: Promise<T>, milliseconds = FIRESTORE_AUTH_TIMEOUT_MS): Promise<T> { let timer: ReturnType<typeof setTimeout> | undefined; try { return await Promise.race([promise,new Promise<T>((_, reject) => { timer = setTimeout(() => reject(new Error("firestore_auth_timeout")), milliseconds); })]); } finally { if (timer) clearTimeout(timer); } }
export function createSessionToken(session: PortalSession) { const payload = Buffer.from(JSON.stringify(session)).toString("base64url"); return `${payload}.${sign(payload)}`; }
export type StudentAccess = { studentId: string; teacherId: string; subjectId: string; expiresAt: number };
export function createStudentAccessToken(access: StudentAccess) { const payload = Buffer.from(JSON.stringify(access)).toString("base64url"); return `${payload}.${sign(payload)}`; }
export function readStudentAccessToken(value?: string): StudentAccess | null { if (!value) return null; try { const [payload, signature] = value.split("."); if (!payload || !signature) return null; const expected = Buffer.from(sign(payload)); const received = Buffer.from(signature); if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null; const access = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as StudentAccess; return access.expiresAt > Date.now() && access.studentId && access.teacherId && access.subjectId ? access : null; } catch { return null; } }
export type DiagnosticRecoveryResult = { diagnosticId: string; studentId: string; teacherId: string; subjectId: string; score: number; total: number; percentage: number; plan: string; weakSkills: string[]; submittedAt: string; };
type DiagnosticRecoveryPayload = { version: 1; result: DiagnosticRecoveryResult; expiresAt: number; };
export function createDiagnosticRecoveryCode(result: DiagnosticRecoveryResult) { const recovery: DiagnosticRecoveryPayload = { version: 1, result, expiresAt: Date.now() + 1000 * 60 * 60 * 24 * 60 }; const payload = Buffer.from(JSON.stringify(recovery)).toString("base64url"); return `${payload}.${sign(payload)}`; }
export function readDiagnosticRecoveryCode(value?: string): DiagnosticRecoveryResult | null { if (!value) return null; try { const [payload, signature] = value.split("."); if (!payload || !signature) return null; const expected = Buffer.from(sign(payload)); const received = Buffer.from(signature); if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null; const recovery = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as DiagnosticRecoveryPayload; const result = recovery.result; if (recovery.version != 1 || recovery.expiresAt <= Date.now() || !result) return null; if (!result.diagnosticId || !result.studentId || !result.teacherId || !result.subjectId) return null; if (!Number.isFinite(result.score) || !Number.isFinite(result.total) || !Number.isFinite(result.percentage)) return null; return { ...result, plan: String(result.plan || "راجع المهارات التي لم تتقنها مع المعلم."), weakSkills: Array.isArray(result.weakSkills) ? result.weakSkills.map(String) : [], submittedAt: String(result.submittedAt || new Date().toISOString()) }; } catch { return null; } }
export function readSessionToken(value?: string): PortalSession | null { if (!value) return null; try { const [payload, signature] = value.split("."); if (!payload || !signature) return null; const expected = Buffer.from(sign(payload)); const received = Buffer.from(signature); if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null; const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as PortalSession; if (!session.userId || !session.role || !session.authVersion || session.expiresAt <= Date.now()) return null; if (session.role !== "admin" && session.role !== "teacher") return null; return session; } catch { return null; } }
export async function currentSession() { const store = await cookies(); return readSessionToken(store.get(PORTAL_SESSION_COOKIE)?.value); }
export async function requireSession(role?: PortalRole): Promise<VerifiedPortalSession | null> {
  const session = await currentSession();
  if (!session || (role && session.role !== role)) return null;
  if (session.role === "admin") {
    if (session.userId !== "primary-admin" || session.authVersion !== ADMIN_AUTH_VERSION) return null;
    return { ...session, name: session.name || "حسن علي" };
  }
  if (session.authVersion === LEGACY_TEACHER_AUTH_VERSION) {
    const fallbackUser = legacyTeacherById(session.userId) as PortalUser | null;
    if (!fallbackUser?.active) return null;
    return { ...session, name: fallbackUser.name, user: fallbackUser };
  }
  // Teacher assignments can be changed by administration while the teacher is
  // already signed in. Always read the current teacher record so assignment
  // changes are reflected immediately instead of serving the signed snapshot.
  let user: PortalUser | null = null;
  try { user = await findUserById(session.userId); }
  catch (error) {
    // Transient Firestore failure must not log the teacher out on refresh:
    // fall back to the signed snapshot embedded at login.
    if (session.userSnapshot?.active && session.userSnapshot.role === session.role) {
      const snapshot = session.userSnapshot as PortalUser;
      return { ...session, name: snapshot.name, user: snapshot };
    }
    throw error;
  }
  if (!user || !user.active || user.role !== session.role) return null;
  // Keep the authenticated session valid after an administrative assignment
  // edit. Password/account activation are still enforced by the live record.
  return { ...session, name: user.name, user };
}
export function normalizeUsername(value: string) { return value.trim().toLocaleLowerCase("ar").replace(/\s+/g, " "); }
function normalizePortalUser(document: CompatDocumentSnapshot): PortalUser | null { if (!document.exists) return null; const data = document.data() as Omit<PortalUser, "id"> & { role?: string }; if (data.role !== "admin" && data.role !== "teacher") return null; const storedSubjectIds = Array.isArray(data.subjectIds) ? data.subjectIds.map(String) : []; const assignments = normalizeAssignments(data.assignments, storedSubjectIds); const subjectIds = data.role === "teacher" && assignments.length ? [...new Set(assignments.map(item => item.subjectId))] : storedSubjectIds.map(item => item.split("--")[0]); return { id: document.id, ...data, role: data.role, subjectIds, assignments }; }
export async function findUserByUsername(username: string): Promise<PortalUser | null> { const snapshot = await withFirestoreAuthTimeout(adminDb().collection("portalV2Users").where("normalizedUsername", "==", normalizeUsername(username)).limit(1).get()); if (snapshot.empty) return null; return normalizePortalUser(snapshot.docs[0]!); }
export async function findUserById(id: string): Promise<PortalUser | null> { const document = await withFirestoreAuthTimeout(adminDb().collection("portalV2Users").doc(id).get()); return normalizePortalUser(document); }
const findUserByIdCached = unstable_cache(async (id: string) => findUserById(id), ["portal-session-user-v1"], { revalidate: 60 * 60 * 24 });