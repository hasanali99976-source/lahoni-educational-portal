"use client";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { setGradePlanCurrentTeacher } from "../../lib/grade-plan-local";
import { GRADE_PLAN_MODE_LABELS, GRADE_CATEGORY_LABELS, type GradePlan, type GradeCategory } from "../../lib/grade-plan";
import { signOut } from "firebase/auth";
import { auth } from "../../lib/firebase";
import "./leave-requests.css";
import "./bridge-login-full.css";

type Workspace = { workspaceKey: string; subjectId: string; subjectName: string; grade: number | null; gradeLabel: string; stage?: "middle" | "secondary" };
type Note = { label: string; message: string; createdAt: string; type?: string; status?: string };
type GradeItem = { label: string; category?: string; earned: number; maximum: number; recorded?: boolean; percentage: number };
type GradeSection = { label: string; earned: number; maximum: number; percentage: number; items?: GradeItem[] };
type CaseEvent = { date: string; period: number | null; status: string };
type Row = {
  code: string; name: string; className: string;
  grade: { earned: number; maximum: number; percentage: number; completion: number; deductions?: number; sections: GradeSection[] };
  attendance: { present: number; absent: number; late: number; excused: number; escaped: number; total: number; percentage: number; events?: CaseEvent[] };
  notes: Note[]; alerts: Note[]; referrals?: Note[];
};
const pct = (n: number) => `${Math.round(n)}%`;
const tone = (n: number) => n >= 85 ? "good" : n >= 65 ? "mid" : "low";
const filters = [["all", "الكل"], ["low", "تحصيل منخفض"], ["absent", "غياب / هروب"], ["notes", "ملاحظات وإحالات"], ["nophone", "بدون رقم"]] as const;
const totalNotes = (r: Row) => r.notes.length + r.alerts.length + (r.referrals?.length || 0);
const hasCases = (r: Row) => r.attendance.absent + r.attendance.escaped > 0;
type DisplayNote = Note & { kind: "note" | "alert" | "referral" };
const noteIdentity = (note: Note) => JSON.stringify([note.label || "", note.message || "", note.createdAt || ""]);
const isReferralNote = (note: Note) => ["referral", "refer", "إحالة", "احالة"].includes((note.type || "").toLowerCase()) || /إحالة|احالة/.test(note.label || "");
const noteKindLabel: Record<DisplayNote["kind"], string> = { note: "ملاحظة", alert: "تنبيه", referral: "إحالة" };
function displayNotes(r: Row): DisplayNote[] {
  const referrals = r.referrals || [];
  const linkedKeys = new Set(referrals.map(noteIdentity));
  return [
    ...r.notes.filter(n => !linkedKeys.has(noteIdentity(n))).map(n => ({ ...n, kind: isReferralNote(n) ? "referral" as const : "note" as const })),
    ...r.alerts.map(n => ({ ...n, kind: isReferralNote(n) ? "referral" as const : "alert" as const })),
    ...referrals.map(n => ({ ...n, kind: "referral" as const })),
  ].sort((a,b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}
const noteDate = (date: string) => /^\d{4}-\d{2}-\d{2}/.test(date || "") ? date.slice(0, 10) : "";
const guardianNotes = (r: Row) => displayNotes(r).filter(n => n.kind !== "referral" && (n.message || n.label || "").trim());
const guardianNoteLine = (n: Note) => `• ${(n.message || n.label || "").trim()}${noteDate(n.createdAt) ? ` (${noteDate(n.createdAt)})` : ""}`;
const uniqueNoteLines = (notes: Note[]) => [...new Set(notes.map(guardianNoteLine))];
function attendanceDay(value: string) {
  const day = noteDate(value);
  if (!day) return "";
  const date = new Date(day + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day ? day : "";
}
// The existing report counts lesson records. Only call them days when every event has a valid date.
function attendanceIncidentLines(a: Row["attendance"]) {
  const statuses = [["absent", "الغياب"], ["late", "التأخر"], ["escaped", "الخروج دون إذن (الهروب)"], ["excused", "الاستئذان"]] as const;
  return statuses.flatMap(([status, label]) => {
    const count = a[status];
    if (!count || count < 0) return [];
    const events = (a.events || []).filter(e => e.status === status);
    const dates = events.map(e => attendanceDay(e.date));
    const complete = events.length === count && dates.every(Boolean);
    if (complete) {
      const days = new Set(dates).size;
      return [`• ${label}: عدد الأيام ${days}، عدد الحصص ${count}.`];
    }
    return [`• ${label}: ${count} حالة مسجلة (لا تتوفر تواريخ كاملة لحصر الأيام).`];
  });
}
function attendanceIncidentText(a: Row["attendance"]) {
  const lines = attendanceIncidentLines(a);
  return lines.length ? ["الحالات المسجلة في حصص المادة:", ...lines].join("\n") : "";
}
function notesText(notes: Note[], heading: string) {
  const lines = uniqueNoteLines(notes);
  return lines.length ? [heading, ...lines].join("\n") : "";
}

const MAX_MESSAGE_LENGTH = 2400;
const MESSAGE_SIGNOFF = "شاكرًا لكم تعاونكم ودعمكم، ومتطلعًا إلى مزيد من التقدم لابنكم.";
const scoreText = (item: GradeItem) => item.recorded === true ? `${item.earned} من ${item.maximum}` : "غير مرصود";
function recordedGradeText(r: Row) {
  const sections = r.grade.sections.map(section => {
    const items = (section.items || []).filter(item => item.recorded === true);
    return items.length ? [section.label + ":", ...items.map(item => `• ${item.label}: ${scoreText(item)}`)].join("\n") : "";
  }).filter(Boolean);
  return sections.length ? ["الدرجات المرصودة حسب خطة المعلم:", ...sections].join("\n") : "";
}
function insertMessageText(current: string, addition: string) {
  if (!addition.trim() || current.includes(addition)) return current;
  const signoff = current.indexOf(MESSAGE_SIGNOFF);
  if (signoff < 0) return [current.trimEnd(), addition].filter(Boolean).join("\n\n");
  return [current.slice(0, signoff).trimEnd(), addition, current.slice(signoff)].filter(Boolean).join("\n\n");
}
function buildGuardianMessage(r: Row, type: string, teacher: string, subject: string, plan?: GradePlan | null) {
  const teacherName = teacher.trim();
  const instructor = teacherName ? (/^(?:الأستاذ|أستاذ|أ\s*[./])/.test(teacherName) ? teacherName : `الأستاذ ${teacherName}`) : "معلم المادة";
  const head = [
    "السلام عليكم ورحمة الله وبركاته،",
    "ولي أمر الطالب الكريم، حفظكم الله.",
    "",
    "حرصًا على تعزيز الشراكة بين المدرسة والأسرة، أضع بين أيديكم متابعة ابنكم في المادة.",
    "",
    `الطالب: ${r.name}`,
    `الفصل: ${r.className}`,
    `المادة: ${subject}`,
    `معلم المادة: ${instructor}`,
  ].join("\n");
  const footer = MESSAGE_SIGNOFF + "\nمع خالص التقدير والاحترام،\nمدارس التهذيب | مركز الاتصالات";
  const a = r.attendance;
  const gradeRecorded = r.grade.maximum > 0 && r.grade.completion > 0;
  let body: string;
  const notes = guardianNotes(r);
  const incidents = attendanceIncidentText(a);
  if (type === "allNotes") {
    body = [notesText(notes, "الملاحظات والتنبيهات المسجلة في المادة:") || "لا توجد ملاحظات أو تنبيهات مسجلة حاليًا.", "نأمل تعاونكم في متابعة ابنكم وتشجيعه على تطوير أدائه، بما يدعم نجاحه وتقدمه."].join("\n\n");
  } else if (type === "note") {
    const note = notes[0];
    body = [note ? notesText([note], "آخر ملاحظة مسجلة في المادة:") : "لا توجد ملاحظة مسجلة حاليًا.", note ? "نأمل تعاونكم في متابعة هذه الملاحظة وتشجيع ابنكم على تطوير أدائه، بما يدعم نجاحه وتقدمه." : "نثمّن دعمكم المستمر لابنكم."].join("\n\n");
  } else if (type === "cases") {
    body = [incidents || (a.total > 0 ? "لا توجد حالات غياب أو تأخر أو خروج دون إذن أو استئذان مسجلة في حصص المادة." : "لم تُسجّل بيانات حضور في حصص المادة حتى الآن."), "نأمل تعاونكم في تعزيز الانتظام والالتزام بمواعيد الحصص، لما لذلك من أثر إيجابي في التحصيل الدراسي."].join("\n\n");
  } else {
    const guidance = gradeRecorded && r.grade.completion >= 100 && r.grade.percentage < 65
      ? "نأمل تشجيع ابنكم على مراجعة ما تمت دراسته ومتابعة الواجبات، وسنعمل معًا لدعم تقدمه."
      : a.total > 0 && a.percentage < 85
        ? "نأمل دعم ابنكم في الانتظام في الحصص ومتابعة ما فاته، بما يعزز تحصيله الدراسي."
        : "نأمل مواصلة تشجيع ابنكم على الاجتهاد والانتظام في الحصص.";
    const gradeSummary = gradeRecorded ? `• الدرجة الحالية وفق الخطة: ${r.grade.earned} من ${r.grade.maximum} (اكتمال الرصد: ${pct(r.grade.completion)})` : "• التحصيل: لم تُرصد درجات بعد.";
    const breakdown = recordedGradeText(r);
    const planSummary = plan ? `خطة تقييم المادة: ${GRADE_PLAN_MODE_LABELS[plan.mode]}` : "";
    const attendanceLine = a.total > 0 ? `• الحضور في حصص المادة: ${pct(a.percentage)}` : "• الحضور: لم تُسجّل بيانات حضور بعد.";
    const lines = [type === "grades" ? "متابعة التحصيل الدراسي:" : "ملخص المتابعة في المادة:", ...(planSummary ? [planSummary] : []), gradeSummary];
    if (type !== "grades") lines.push(attendanceLine);
    if (type !== "brief" && breakdown) lines.push("", breakdown);
    if (type === "grades" && !breakdown) lines.push("لا توجد درجات تفصيلية مرصودة حاليًا.");
    const recentNotes = notesText(notes.slice(0, type === "brief" ? 1 : 2), "أحدث الملاحظات والتنبيهات:");
    if (recentNotes) lines.push("", recentNotes);
    body = [...lines, "", guidance].join("\n");
  }
  return [head, type === "cases" ? "" : incidents, body, footer].filter(Boolean).join("\n\n");
}
const pageSizes = [20, 40, 80, 0];
const caseLabel: Record<string,string> = { absent:"غياب", late:"تأخر", excused:"استئذان", escaped:"هروب", present:"حضور" };
function Icon({name}:{name:string}) {
  const paths: Record<string, React.ReactNode> = {
    users:<><circle cx="9" cy="8" r="3.5"/><path d="M3.5 20v-1.5A4.5 4.5 0 0 1 8 14h2a4.5 4.5 0 0 1 4.5 4.5V20M16 5.2a3.5 3.5 0 0 1 0 6.1M17.5 14.3A4.5 4.5 0 0 1 20.5 18.5V20"/></>,
    chart:<><path d="M4 20V10M10 20V4M16 20v-8M21 20H3"/></>,
    alert:<><path d="M12 3 2.8 20h18.4L12 3Z"/><path d="M12 9v5M12 17.5v.1"/></>,
    note:<><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h5"/></>,
    phone:<><path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/></>,
    logout:<><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M15 8l4 4-4 4M19 12H9"/></>,
    refresh:<><path d="M20 12a8 8 0 1 1-2.3-5.7M20 3v5h-5"/></>,
    book:<><path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 1 2-2h14"/></>,
    check:<><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.5 2.5L16 9.5"/></>,
    clock:<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    chat:<><path d="M21 12a8 8 0 0 1-8 8H4l-1 1V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z"/><path d="M8.5 11h7M8.5 14.5h4"/></>,
    search:<><circle cx="10.8" cy="10.8" r="6.5"/><path d="m16 16 4.2 4.2"/></>,
    headset:<><path d="M3 13v-1a9 9 0 0 1 18 0v1M3 13h3a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2v-4ZM21 13h-3a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h1a2 2 0 0 0 2-2v-4ZM17 19c0 2-2 2-5 2"/></>,
    chevron:<path d="m14 6-6 6 6 6"/>,
    x:<path d="m6 6 12 12M18 6 6 18"/>,
    home:<><path d="m3 11 9-8 9 8"/><path d="M5 9.5V21h14V9.5M10 21v-6h4v6"/></>,
    grid:<><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></>,
  };
  return <svg className="bridge-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.note}</svg>;
}

function BridgeFlow({compact=false}:{compact?:boolean}) {
  const steps=[["users","المعلم"],["chart","بيانات الطالب"],["chat","واتساب"],["home","ولي الأمر"]];
  return <div className={`bridge-flow${compact?" compact":""}`} aria-label="مسار التواصل من المعلم إلى ولي الأمر">
    {steps.map(([icon,label],i)=><span className="bridge-flow-step" key={label}><span className="bridge-flow-icon"><Icon name={icon}/></span><b>{label}</b>{i<steps.length-1&&<i className="bridge-flow-arrow">←</i>}</span>)}
  </div>;
}

export default function FamilyBridgePage() {
  const [teacher, setTeacher] = useState("");
  const [subjects, setSubjects] = useState<Workspace[]>([]);
  const [active, setActive] = useState<Workspace | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [plan, setPlan] = useState<GradePlan | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [scopedClasses, setScopedClasses] = useState<string[]>([]);
  const [needsClassSelection, setNeedsClassSelection] = useState(false);
  const [hasPhone, setHasPhone] = useState<Record<string, boolean>>({});
  const [cls, setCls] = useState("all");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [msgType, setMsgType] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(true);
  const [needLogin, setNeedLogin] = useState<boolean | null>(null);
  const [loginName, setLoginName] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [drawerPanel, setDrawerPanel] = useState<"grades" | "attendance" | "notes">("grades");
  const [sort, setSort] = useState("priority");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [phoneKnown, setPhoneKnown] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => { setPage(1); }, [q, cls, filter, sort, pageSize, active?.workspaceKey]);
  useEffect(() => {
    if (!selected) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
      if (event.key === "Tab") {
        const items = Array.from(document.querySelectorAll<HTMLElement>(".ws-drawer button:not(:disabled), .ws-drawer select:not(:disabled), .ws-drawer textarea:not(:disabled), .ws-drawer summary, .ws-drawer a[href]"));
        const first = items[0], last = items[items.length - 1];
        if (first && last && event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (first && last && !event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", close);
    document.getElementById("ws-drawer-close")?.focus();
    return () => {
      document.body.style.overflow = oldOverflow;
      document.removeEventListener("keydown", close);
      previous?.focus();
    };
  }, [selected]);

  async function loadData(ws: Workspace) {
    setBusy(true); setMessage(""); setSelected(null); setRows([]); setPlan(null); setDrafts({}); setScopedClasses([]); setNeedsClassSelection(false); setHasPhone({}); setPhoneKnown(false); setPage(1);
    try {
      const stage = ws.stage || (ws.workspaceKey.includes("--middle") ? "middle" : "secondary");
      const res = await fetch(`/api/teacher/certificates?subjectId=${encodeURIComponent(ws.subjectId)}&grade=${ws.grade || ""}&stage=${stage}&scope=communications`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "تعذر تحميل بيانات الطلاب");
      if (!Array.isArray(data.selectedClassNames)) throw new Error("تعذر التحقق من الفصول المختارة؛ حدّث الصفحة وحاول مجددًا.");
      const names: string[] = data.selectedClassNames.filter((name: unknown): name is string => typeof name === "string");
      const allowed = new Set(names);
      const list: Row[] = Array.isArray(data.rows) ? data.rows.filter((row: Row) => allowed.has(row.className)) : [];
      setScopedClasses(names); setNeedsClassSelection(data.needsClassSelection === true);
      setRows(list); setPlan(data.plan && Array.isArray(data.plan.sections) ? data.plan as GradePlan : null); setCls(current => allowed.has(current) ? current : "all");
      if (data.hasPhone && typeof data.hasPhone === "object") {
        setHasPhone(data.hasPhone);
        setPhoneKnown(true);
      } else {
        setMessage("تعذر التحقق من أرقام أولياء الأمور. حدّث البيانات للمحاولة مرة أخرى.");
        setFilter(current => current === "nophone" ? "all" : current);
      }
    } catch (e) { setMessage(e instanceof Error ? e.message : "تعذر التحميل"); }
    finally { setBusy(false); }
  }

  async function initSession(attempt = 0): Promise<boolean> {
    try {
      const res = await fetch(`/api/teacher-session?t=${Date.now()}`, { cache: "no-store", credentials: "include" });
      const data = await res.json().catch(() => ({}));
      // Only a real 401 means logged out. A transient 503/network hiccup on
      // refresh must not throw the teacher back to the login form: retry
      // while keeping the checking state (or the open center) on screen.
      if (res.status === 401 || (res.ok && !data.authenticated)) { setNeedLogin(true); setBusy(false); return false; }
      if (!res.ok) {
        if (attempt < 5) { await new Promise((r) => setTimeout(r, 700 * (attempt + 1))); return initSession(attempt + 1); }
        setMessage("تعذر التحقق من الجلسة مؤقتًا؛ حدّث الصفحة بعد قليل ولن تحتاج تسجيل الدخول من جديد.");
        setBusy(false); return false;
      }
      setNeedLogin(false);
      setTeacher(data.teacherName || "");
      const list: Workspace[] = data.subjects || [];
      setSubjects(list);
      const current = list.find((s) => s.workspaceKey === data.workspaceKey) || list[0] || null;
      setActive(current);
      if (current) await loadData(current); else setBusy(false);
      return true;
    } catch {
      if (attempt < 5) { await new Promise((r) => setTimeout(r, 700 * (attempt + 1))); return initSession(attempt + 1); }
      setMessage("تعذر التحقق من الجلسة مؤقتًا؛ حدّث الصفحة بعد قليل ولن تحتاج تسجيل الدخول من جديد.");
      setBusy(false); return false;
    }
  }

  useEffect(() => {
    try { const remembered = sessionStorage.getItem("lahooni:last-teacher-name"); if (remembered) setLoginName(remembered); } catch {}
    void initSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submitLogin(e: FormEvent) {
    e.preventDefault();
    if (loginBusy) return;
    const name = loginName.trim();
    if (name.includes("صادق") && name.includes("الخلف")) { setLoginError("مركز الاتصالات لمعلمي المواد؛ معلم الغياب يدخل بوابة الغياب"); return; }
    setLoginError(""); setLoginBusy(true);
    try {
      const res = await fetch("/api/teacher-login", { method: "POST", credentials: "include", cache: "no-store", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ name, password: loginPassword }) });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setLoginError(data?.message || "اسم المعلم أو الرقم السري غير صحيح"); return; }
      if (data?.isAbsenceOfficer) { setLoginError("مركز الاتصالات لمعلمي المواد؛ معلم الغياب يدخل بوابة الغياب"); return; }
      if (data?.teacherId) setGradePlanCurrentTeacher(data.teacherId);
      try { sessionStorage.setItem("lahooni:last-teacher-name", name); sessionStorage.setItem("lahooni:teacher-entry-complete", "1"); } catch {}
      setLoginPassword("");
      const ok = await initSession();
      if (!ok) setLoginError("تم التحقق من الدخول لكن تعذر فتح المركز؛ حدّث الصفحة وحاول مرة أخرى");
    } catch { setLoginError("تعذر تسجيل الدخول الآن. تحقق من الاتصال ثم حاول مرة أخرى."); }
    finally { setLoginBusy(false); }
  }

  async function logout() {
    if (logoutBusy) return;
    setLogoutBusy(true);
    try { await Promise.allSettled([fetch("/api/teacher-logout", { method: "POST", cache: "no-store", credentials: "include" }), signOut(auth)]); }
    finally {
      try { sessionStorage.removeItem("lahooni:teacher-entry-complete"); } catch {}
      setTeacher(""); setSubjects([]); setActive(null); setRows([]); setPlan(null); setDrafts({}); setScopedClasses([]); setNeedsClassSelection(false); setHasPhone({}); setPhoneKnown(false); setCls("all"); setQ(""); setFilter("all"); setMsgType({}); setSelected(null); setMessage(""); setNeedLogin(true); setBusy(false); setLogoutBusy(false);
    }
  }

  async function switchSubject(ws: Workspace) {
    if (busy || ws.workspaceKey === active?.workspaceKey) return;
    setBusy(true); setMessage(""); setSelected(null);
    try {
      const response = await fetch("/api/teacher-session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceKey: ws.workspaceKey }) });
      if (!response.ok) throw new Error("تعذر تبديل المادة. حاول مرة أخرى.");
      setActive(ws); setQ(""); setCls("all"); setFilter("all"); setMsgType({});
      await loadData(ws);
    } catch (e) { setMessage(e instanceof Error ? e.message : "تعذر تبديل المادة"); setBusy(false); }
  }

  const classes = useMemo(() => [...new Set(scopedClasses)].sort((a,b) => a.localeCompare(b,"ar",{numeric:true})), [scopedClasses]);
  const classRows = useMemo(() => cls === "all" ? rows : rows.filter(r => r.className === cls), [rows, cls]);
  const matches = useMemo(() => classRows.filter(r => !q.trim() || r.name.includes(q.trim()) || r.code.toLowerCase().includes(q.trim().toLowerCase())), [classRows, q]);
  const filterCounts = useMemo(() => ({
    all: matches.length,
    low: matches.filter(r => r.grade.percentage < 65).length,
    absent: matches.filter(hasCases).length,
    notes: matches.filter(r => totalNotes(r) > 0).length,
    nophone: phoneKnown ? matches.filter(r => hasPhone[r.code] === false).length : 0,
  }), [matches, hasPhone, phoneKnown]);
  const shown = useMemo(() => {
    const list = matches.filter((r) => filter === "all" ||
      (filter === "low" && r.grade.percentage < 65) ||
      (filter === "absent" && hasCases(r)) ||
      (filter === "notes" && totalNotes(r) > 0) ||
      (filter === "nophone" && phoneKnown && hasPhone[r.code] === false));
    const need = (r: Row) => (r.attendance.absent + r.attendance.escaped) * 3 + r.attendance.late + totalNotes(r) * 2 + (r.grade.percentage < 65 ? 4 : 0);
    return [...list].sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name, "ar") :
      sort === "low" ? a.grade.percentage - b.grade.percentage :
      sort === "high" ? b.grade.percentage - a.grade.percentage :
      sort === "cases" ? (b.attendance.absent + b.attendance.late + b.attendance.escaped) - (a.attendance.absent + a.attendance.late + a.attendance.escaped) :
      need(b) - need(a));
  }, [matches, filter, hasPhone, sort, phoneKnown]);
  const totalPages = pageSize ? Math.max(1, Math.ceil(shown.length / pageSize)) : 1;
  const currentPage = Math.min(page, totalPages);
  const startRow = pageSize ? (currentPage - 1) * pageSize : 0;
  const pageRows = pageSize ? shown.slice(startRow, startRow + pageSize) : shown;
  const resetFilters = () => { setQ(""); setCls("all"); setFilter("all"); setSort("priority"); setPage(1); };
  const detail = rows.find((r) => r.code === selected) || null;
  const avg = classRows.length ? classRows.reduce((n, r) => n + r.grade.percentage, 0) / classRows.length : 0;
  const cases = classRows.reduce((n, r) => n + r.attendance.absent + r.attendance.late + r.attendance.escaped, 0);
  const studentsWithCases = new Set(classRows.filter(r => r.attendance.absent + r.attendance.late + r.attendance.escaped > 0).map(r => r.code)).size;
  const notesCount = classRows.reduce((n, r) => n + r.notes.length + r.alerts.length + (r.referrals?.length || 0), 0);
  const attendanceAvg = classRows.length ? classRows.reduce((n, r) => n + r.attendance.percentage, 0) / classRows.length : 0;
  const phoneReady = classRows.filter((r) => hasPhone[r.code]).length;

  function openStudent(r: Row, panel: "grades" | "attendance" | "notes" = "grades") {
    setMessage("");
    setDrawerPanel(panel);
    setSelected(r.code);
  }
  function switchDrawerPanel(panel: "grades" | "attendance" | "notes") {
    setDrawerPanel(panel);
    document.getElementById("ws-drawer-detail")?.scrollTo({ top: 0 });
  }
  const draftKey = (r: Row) => `${r.code}:${msgType[r.code] || "summary"}`;
  const automaticText = (r: Row) => buildGuardianMessage(r, msgType[r.code] || "summary", teacher, active?.subjectName || "المادة", plan);
  function buildText(r: Row) {
    return drafts[draftKey(r)] ?? automaticText(r);
  }
  function editText(r: Row, value: string) {
    const key = draftKey(r);
    setDrafts(prev => ({ ...prev, [key]: value }));
  }
  function restoreText(r: Row) {
    if (!window.confirm("استعادة النص التلقائي؟ سيُستبدل النص الذي عدّلته لهذا القالب.")) return;
    const key = draftKey(r);
    setDrafts(prev => { const next = { ...prev }; delete next[key]; return next; });
  }
  function addToMessage(r: Row, text: string) {
    const key = draftKey(r);
    const initial = automaticText(r);
    setDrafts(prev => ({ ...prev, [key]: insertMessageText(prev[key] ?? initial, text) }));
    document.getElementById("ws-message-editor")?.focus();
  }
  function addNotesToMessage(r: Row, notes: DisplayNote[]) {
    const lines = uniqueNoteLines(notes.filter(n => n.kind !== "referral" && (n.message || n.label || "").trim()));
    const key = draftKey(r);
    const initial = automaticText(r);
    setDrafts(prev => {
      const current = prev[key] ?? initial;
      const missing = lines.filter(line => !current.includes(line));
      const addition = current.includes("ملاحظات إضافية:") ? missing.join("\n") : ["ملاحظات إضافية:", ...missing].join("\n");
      return missing.length ? { ...prev, [key]: insertMessageText(current, addition) } : prev;
    });
    document.getElementById("ws-message-editor")?.focus();
  }
  const editedText = detail ? buildText(detail) : "";
  const messageTooLong = editedText.trim().length > MAX_MESSAGE_LENGTH;
  const recordedBreakdown = detail ? recordedGradeText(detail) : "";
  const detailNotes = detail ? displayNotes(detail) : [];
  const sendableNotes = detail ? guardianNotes(detail) : [];
  const missingNoteCount = uniqueNoteLines(sendableNotes).filter(line => !editedText.includes(line)).length;
  const incidentLines = detail ? attendanceIncidentLines(detail.attendance) : [];

  async function sendWhatsApp(r: Row) {
    if (sending || busy || !active || !phoneKnown || !hasPhone[r.code]) return;
    const text = buildText(r).trim();
    if (!text || text.length > MAX_MESSAGE_LENGTH) {
      setMessage(!text ? "اكتب نص الرسالة أولًا." : `اختصر الرسالة إلى ${MAX_MESSAGE_LENGTH} حرفًا قبل فتح واتساب.`);
      return;
    }
    setMessage("");
    const popup = window.open("about:blank", "_blank");
    if (!popup) { setMessage("اسمح بفتح نافذة واتساب من المتصفح ثم أعد المحاولة."); return; }
    popup.opener = null;
    setSending(true);
    try {
      const res = await fetch("/api/family-bridge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: r.code, text, subjectId: active.subjectId, grade: active.grade, stage: active.stage || (active.workspaceKey.includes("--middle") ? "middle" : "secondary") }) });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.message || "تعذر تجهيز رسالة واتساب");
      const url = new URL(data.url);
      if (url.origin !== "https://wa.me") throw new Error("تعذر تجهيز رابط واتساب");
      popup.location.replace(url.href);
    } catch (e) {
      popup.close();
      setMessage(e instanceof Error ? e.message : "تعذر تجهيز الرسالة");
    } finally { setSending(false); }
  }

  return (
    <main dir="rtl" className={`bridge-page${needLogin === true ? " bridge-login-page" : ""}`}>
      <header className="bridge-hero">
        <div className="bridge-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/altahdheeb-school-logo.svg" alt="مدارس التهذيب" />
          <div className="bridge-title">
            <h1>مركز الاتصالات</h1>
            <span>{needLogin === true ? "مدارس التهذيب · منصة بيت الموهبة والإبداع" : "مدارس التهذيب · جسر الأسرة والمعلم"}</span>
          </div>
        </div>
        <nav className="bridge-topnav" aria-label="التنقل">
          <Link href="/teacher/dashboard" prefetch={false}><Icon name="book" />بوابة المعلم</Link>
          <Link href="/portal" prefetch={false}><Icon name="grid" />البوابات</Link>
          {needLogin === false && <button className="bridge-logout" onClick={logout} disabled={logoutBusy}><Icon name="logout" />{logoutBusy ? "جارٍ الخروج…" : "خروج"}</button>}
        </nav>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="bridge-portal-logo" src="/icons/bait-almawhiba-192.png" alt="شعار منصة بيت الموهبة والإبداع" />
      </header>

      {message && !detail && <p className="bridge-message" role="status">{message}</p>}

      {needLogin === null ? (
        <section className="bridge-checking" role="status"><span className="bridge-spinner" aria-hidden="true" /><strong>جارٍ فتح مركز الاتصالات…</strong><small>نتحقق من جلستك، لن تحتاج تسجيل الدخول من جديد.</small></section>
      ) : needLogin ? (
        <section className="bridge-login-wrap">
          <div className="bridge-login-visual">
            <div className="bridge-login-visual-content">
            <span className="bridge-login-kicker"><Icon name="headset" /> مركز الاتصالات المدرسية</span>
            <h2>جسر الأسرة <em>والمعلم</em></h2>
            <p>تواصل تربوي فعّال مع ولي الأمر، انطلاقًا من درجات الطالب وحضوره وملاحظاته المسجلة في بوابة المعلم.</p>
            <BridgeFlow />
            <div className="bridge-chat">
              <div className="chat-bubble school"><b>من المعلم</b><span>درجات الطالب وملاحظاته وحالاته من بوابة المعلم.</span></div>
              <div className="chat-bubble family"><b>إلى ولي الأمر</b><span>تصله رسالة واتساب جاهزة، دون دخول أو حساب.</span></div>
            </div>
            </div>
          </div>
          <form className="bridge-login" onSubmit={submitLogin}>
            <div className="bridge-login-logos">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icons/altahdheeb-school-logo.svg" alt="مدارس التهذيب" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icons/bait-almawhiba-192.png" alt="شعار منصة بيت الموهبة والإبداع" />
            </div>
            <h2>تسجيل دخول المعلم</h2>
            <p>سجّل الدخول ببيانات حسابك في بوابة المعلم للوصول إلى مركز الاتصالات.</p>
            <label>اسم المعلم<input value={loginName} onChange={(e) => { setLoginName(e.target.value); setLoginError(""); }} autoComplete="username" autoFocus required placeholder="اكتب اسم المعلم" /></label>
            <label>الرقم السري<span className="bridge-password"><input type={showPassword ? "text" : "password"} value={loginPassword} onChange={(e) => { setLoginPassword(e.target.value); setLoginError(""); }} autoComplete="current-password" required placeholder="اكتب الرقم السري" /><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "إخفاء" : "إظهار"}</button></span></label>
            {loginError && <p className="bridge-login-error" role="alert">{loginError}</p>}
            <button className="bridge-login-submit" disabled={loginBusy || !loginName.trim() || !loginPassword}>{loginBusy ? "جارٍ فتح مركز الاتصالات…" : "دخول مركز الاتصالات"}</button>
            <small>هذا الدخول للمعلمين فقط. يستقبل ولي الأمر الرسائل عبر واتساب.</small>
          </form>
        </section>
      ) : (
        <>
          <section className="bridge-workspace" aria-busy={busy}>
            <div className="ws-toolbar">
              <div className="ws-greeting"><span className="ws-teacher-icon"><Icon name="users" /></span><span>المعلم <strong>{teacher || "—"}</strong></span></div>
              <div className="ws-subject-area">
                <span>المادة</span>
                <div className="ws-subjects">
                  {subjects.map((s) => <button key={s.workspaceKey} type="button" aria-pressed={active?.workspaceKey === s.workspaceKey} className={active?.workspaceKey === s.workspaceKey ? "active" : ""} disabled={busy} onClick={() => switchSubject(s)}><span><b>{s.subjectName}</b><small>{s.gradeLabel}</small></span></button>)}
                </div>
              </div>
              <button className="ws-refresh" onClick={() => { setBusy(true); void initSession(); }} disabled={busy || !active}><Icon name="refresh" />{busy ? "جارٍ التحديث" : "تحديث"}</button>
            </div>

            <div className="ws-stats" aria-label={cls === "all" ? "مؤشرات جميع فصول المادة" : `مؤشرات الفصل ${cls}`}>
              <article className="stat-card stat-students"><div className="stat-top"><span>الطلاب</span><i><Icon name="users" /></i></div><strong>{busy ? "—" : classRows.length}<small>{busy ? "—" : cls === "all" ? `${classes.length} ${classes.length === 1 ? "فصل" : "فصول"}` : cls}</small></strong></article>
              <article className="stat-card stat-grade"><div className="stat-top"><span>متوسط التحصيل</span><i><Icon name="chart" /></i></div><div className="stat-value"><strong dir="ltr">{busy || !classRows.length ? "—" : pct(avg)}</strong><div className="stat-track"><i style={{width: `${Math.max(0,Math.min(100,avg))}%`}} /></div></div></article>
              <article className="stat-card stat-att"><div className="stat-top"><span>متوسط الحضور</span><i><Icon name="check" /></i></div><div className="stat-value"><strong dir="ltr">{busy || !classRows.length ? "—" : pct(attendanceAvg)}</strong><div className="stat-track"><i style={{width: `${Math.max(0,Math.min(100,attendanceAvg))}%`}} /></div></div></article>
              <article className="stat-card stat-cases" title="عدد الطلاب الذين لديهم غياب أو تأخر أو هروب، وإجمالي مرات تسجيل هذه الحالات"><div className="stat-top"><span>طلاب لديهم حالات</span><i><Icon name="alert" /></i></div><strong>{busy ? "—" : studentsWithCases}<small>{busy ? "—" : cases} حالة مسجلة</small></strong></article>
              <article className="stat-card stat-notes"><div className="stat-top"><span>ملاحظات وإحالات</span><i><Icon name="note" /></i></div><strong>{busy ? "—" : notesCount}</strong></article>
              <article className="stat-card stat-phone"><div className="stat-top"><span>أرقام أولياء الأمور</span><i><Icon name="phone" /></i></div><strong>{busy || !phoneKnown ? "—" : phoneReady}<small> من {busy ? "—" : classRows.length}</small></strong></article>
            </div>

            <section className="ws-directory" aria-labelledby="ws-directory-title">
              <div className="ws-directory-bar">
                <div className="ws-directory-head">
                  <h2 id="ws-directory-title"><Icon name="users" /> قائمة الطلاب</h2>
                  <span className="ws-count" role="status"><b>{busy ? "—" : shown.length}</b> طالبًا</span>
                </div>
                <div className="ws-tools">
                  <label className="ws-search"><Icon name="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالاسم أو الكود…" aria-label="بحث باسم الطالب أو الكود" />{q && <button className="ws-clear" onClick={() => setQ("")} aria-label="مسح البحث"><Icon name="x" /></button>}</label>
                  <label className="ws-select"><span>الفصل</span><select value={cls} onChange={(e) => setCls(e.target.value)} aria-label="الفصل"><option value="all">كل فصولي</option>{classes.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
                  <label className="ws-select"><span>الترتيب</span><select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="الترتيب">
                    <option value="priority">الأولوية للمتابعة</option><option value="name">الاسم</option><option value="low">التحصيل: الأقل أولًا</option><option value="high">التحصيل: الأعلى أولًا</option><option value="cases">الحالات: الأكثر أولًا</option>
                  </select></label>
                  <button className="ws-reset" onClick={resetFilters} disabled={!q && cls === "all" && filter === "all" && sort === "priority"} title="إعادة ضبط الفلاتر">إعادة ضبط</button>
                </div>
              </div>
              <div className="ws-filters" aria-label="تصنيف الطلاب">
                <span className="ws-filter-label">تصفية:</span>
                {filters.map(([v,l]) => <button key={v} className={`filter-${v} ${filter === v ? "active" : ""}`} aria-pressed={filter === v} disabled={busy || (v === "nophone" && !phoneKnown)} onClick={() => setFilter(v)}>{l}<span>{busy || (v === "nophone" && !phoneKnown) ? "—" : filterCounts[v]}</span></button>)}
                <div className="ws-page-quick"><button aria-label="الصفحة السابقة" disabled={busy || currentPage <= 1} onClick={() => setPage(currentPage - 1)}>السابق</button><span dir="ltr">{currentPage} / {totalPages}</span><button aria-label="الصفحة التالية" disabled={busy || currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>التالي</button></div>
              </div>

              <div className="ws-table-wrap" tabIndex={0} aria-label="جدول الطلاب">
                <table className="ws-table">
                  <colgroup><col className="w-student"/><col className="w-grade"/><col className="w-att"/><col className="w-cases"/><col className="w-note"/><col className="w-phone"/><col className="w-action"/></colgroup>
                  <thead><tr><th scope="col">الطالب</th><th scope="col">التحصيل</th><th scope="col">الحضور</th><th scope="col">حالات الطالب</th><th scope="col">ملاحظات الطالب</th><th scope="col">ولي الأمر</th><th scope="col">التواصل</th></tr></thead>
                  <tbody>
                    {busy && <tr className="ws-empty-row"><td colSpan={7} className="ws-empty"><span className="bridge-spinner" />جارٍ تحميل بيانات المادة…</td></tr>}
                    {!busy && !shown.length && <tr className="ws-empty-row"><td colSpan={7} className="ws-empty">
                      {needsClassSelection ? <><Icon name="book"/><strong>لم تُحدد فصول لهذه المادة</strong><small>حدد فصولك واحفظها من بوابة المعلم، ثم حدّث مركز الاتصالات.</small><Link className="ws-scope-link" href="/teacher/students"><Icon name="book"/>إدارة فصولي</Link></> : <><Icon name="search"/><strong>لا يوجد طلاب مطابقون</strong><small>جرّب تغيير البحث أو الفلاتر.</small><button className="ws-reset" onClick={resetFilters}>عرض جميع الطلاب</button></>}
                    </td></tr>}
                    {!busy && pageRows.map((r) => {
                      const studentNotes = displayNotes(r);
                      const ready = phoneKnown && hasPhone[r.code] === true;
                      const numberChecked = phoneKnown && typeof hasPhone[r.code] === "boolean";
                      return (
                        <tr key={r.code} className={selected === r.code ? "sel" : ""}>
                          <td className="col-student"><button type="button" className="ws-student-button" onClick={() => openStudent(r)}><span className="ws-name"><b>{r.name}</b><small>{r.className}</small></span></button></td>
                          <td data-label="التحصيل"><div className="ws-grade-main"><span className={`ws-pct ${tone(r.grade.percentage)}`} dir="ltr">{pct(r.grade.percentage)}</span><span className={`ws-bar ${tone(r.grade.percentage)}`}><i style={{ width: `${Math.max(0,Math.min(100,r.grade.percentage))}%` }} /></span></div><small className="ws-sub ws-grade-sub"><span>الدرجة <bdi>{r.grade.earned}/{r.grade.maximum}</bdi></span><span>الرصد <bdi>{pct(r.grade.completion)}</bdi></span></small></td>
                          <td data-label="الحضور"><b className={`ws-att ${tone(r.attendance.percentage)}`}>{pct(r.attendance.percentage)}</b><small className="ws-sub">حاضر {r.attendance.present}</small></td>
                          <td data-label="الحالات"><span className="ws-cases">
                            <i className={r.attendance.absent ? "bad" : ""}>غياب <b>{r.attendance.absent}</b></i>
                            <i className={r.attendance.late ? "warn" : ""}>تأخر <b>{r.attendance.late}</b></i>
                            <i className={r.attendance.escaped ? "bad" : ""}>هروب <b>{r.attendance.escaped}</b></i>
                            <i>استئذان <b>{r.attendance.excused}</b></i>
                          </span></td>
                          <td className="col-notes" data-label="ملاحظات الطالب">{studentNotes.length ? <div className="ws-note-compact"><div className="ws-note-scroll" tabIndex={0} role="region" aria-label={`ملاحظات ${r.name}، مرّر لعرض الجميع`}><ul className="ws-note-list" aria-label={`جميع ملاحظات ${r.name}`}>{studentNotes.map((note, index) => <li key={index} className={`ws-note-entry ${note.kind}`}><button type="button" className="ws-note-item" onClick={() => openStudent(r, "notes")}><span className="ws-note-meta"><b>{noteKindLabel[note.kind]}{note.label && note.label !== note.message && note.label !== noteKindLabel[note.kind] ? ` · ${note.label}` : ""}</b>{noteDate(note.createdAt) && <time dateTime={noteDate(note.createdAt)}>{noteDate(note.createdAt)}</time>}</span><span className="ws-note-content">{note.message || note.label || "—"}</span>{note.status && note.kind === "referral" && <small className="ws-note-status">{note.status}</small>}</button></li>)}</ul></div><button type="button" className="ws-note-open" onClick={() => openStudent(r, "notes")}><Icon name="note" /> عرض الكل وإضافة <span>{studentNotes.length}</span></button></div> : <span className="ws-none">لا ملاحظات</span>}</td>
                          <td data-label="ولي الأمر"><span className={`ws-phone ${!numberChecked ? "unknown" : ready ? "ok" : "no"}`}><i />{!numberChecked ? "غير متحقق" : ready ? "جاهز" : "غير مسجل"}</span></td>
                          <td className="col-act"><div className="ws-row-actions">
                            <button className="ws-detail-btn" onClick={() => openStudent(r)}><Icon name="note" />التفاصيل</button>
                            <button className="ws-wa-btn" disabled={!ready} title={ready ? "معاينة رسالة واتساب لولي الأمر" : "رقم ولي الأمر غير متاح"} onClick={() => openStudent(r, studentNotes.length ? "notes" : "grades")}><Icon name="chat" />واتساب</button>
                          </div></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <footer className="ws-pagination">
                <span>{busy ? "تحميل البيانات…" : shown.length ? `عرض ${startRow + 1}–${startRow + pageRows.length} من ${shown.length} طالبًا` : "0 طالب"}</span>
                <label>عدد الطلاب في الصفحة <select value={pageSize} onChange={e => setPageSize(Number(e.target.value))}>{pageSizes.map(size => <option key={size} value={size}>{size || "الكل"}</option>)}</select></label>
                <div className="ws-page-buttons"><button disabled={busy || currentPage <= 1} onClick={() => setPage(currentPage - 1)}>السابق</button><span dir="ltr">{currentPage} / {totalPages}</span><button disabled={busy || currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>التالي</button></div>
              </footer>
            </section>

            {detail && (
              <>
                <button className="ws-backdrop" aria-label="إغلاق التفاصيل" onClick={() => setSelected(null)} />
                <aside className="ws-drawer" role="dialog" aria-modal="true" aria-labelledby="ws-drawer-title">
                  <header>
                    <span className="ws-avatar big">{detail.name.trim().charAt(0) || "ط"}</span>
                    <div><strong id="ws-drawer-title">{detail.name}</strong><small>{detail.className} · {active?.subjectName} · {active?.gradeLabel}</small></div>
                    <button id="ws-drawer-close" className="ws-close" onClick={() => setSelected(null)} aria-label="إغلاق"><Icon name="x"/></button>
                  </header>
                  <div className="ws-drawer-body" id="ws-drawer-detail">
                    <nav className="ws-drawer-tabs" aria-label="تفاصيل الطالب">
                      <button type="button" className={drawerPanel === "grades" ? "active" : ""} aria-pressed={drawerPanel === "grades"} onClick={() => switchDrawerPanel("grades")}><Icon name="chart" />الدرجات</button>
                      <button type="button" className={drawerPanel === "attendance" ? "active" : ""} aria-pressed={drawerPanel === "attendance"} onClick={() => switchDrawerPanel("attendance")}><Icon name="check" />الحضور</button>
                      <button type="button" className={drawerPanel === "notes" ? "active" : ""} aria-pressed={drawerPanel === "notes"} onClick={() => switchDrawerPanel("notes")}><Icon name="note" />الملاحظات <span>{detailNotes.length}</span></button>
                    </nav>
                    <section hidden={drawerPanel !== "grades"}>
                      <h3><Icon name="chart" />خطة المعلم والدرجات المرصودة</h3>
                      {plan ? <div className="ws-plan-info"><div><Icon name="book" /><strong>{GRADE_PLAN_MODE_LABELS[plan.mode]}</strong></div><span>الخطة المعتمدة · الإصدار {plan.version} · {plan.sections.length} {plan.sections.length === 1 ? "قسم" : "أقسام"}</span></div> : <p className="ws-plan-missing">لا توجد خطة درجات معتمدة محمّلة لهذه المادة. راجع خطة المادة في <Link href="/teacher/grade-plan">بوابة المعلم</Link>.</p>}
                      <div className="ws-kpis">
                        <span>النسبة الحالية<b className={detail.grade.completion > 0 ? tone(detail.grade.percentage) : ""}>{detail.grade.completion > 0 ? pct(detail.grade.percentage) : "—"}</b></span>
                        <span>الدرجة الحالية<b dir="ltr">{detail.grade.completion > 0 ? `${detail.grade.earned}/${detail.grade.maximum}` : "—"}</b></span>
                        <span>اكتمال الرصد<b>{pct(detail.grade.completion)}</b></span>
                        <span>الخصم<b>{detail.grade.deductions || 0}</b></span>
                      </div>
                      <span className="ws-bar big"><i style={{ width: `${Math.min(100, detail.grade.percentage)}%` }} /></span>
                      {detail.grade.sections.length ? detail.grade.sections.map((sec, sectionIndex) => {
                        const items = sec.items || [];
                        const recorded = items.filter(item => item.recorded === true);
                        return <details key={`${sec.label}-${sectionIndex}`} className="ws-unit ws-plan-unit" open>
                          <summary><span><Icon name="book" />{sec.label}<small>{recorded.length} من {items.length} مرصود</small></span><b dir="ltr">{recorded.length ? `${sec.earned}/${sec.maximum}` : "—"}</b></summary>
                          {!!items.length && <div className="ws-grade-grid">
                            <div className="ws-grade-grid-head"><span>عنصر التقييم</span><span>الدرجة المرصودة</span><span>الرسالة</span></div>
                            {items.map((item, i) => <div key={i} className="ws-grade-grid-row">
                              <span className="ws-grade-label"><strong>{item.label}</strong>{item.category && GRADE_CATEGORY_LABELS[item.category as GradeCategory] && GRADE_CATEGORY_LABELS[item.category as GradeCategory] !== item.label && <small>{GRADE_CATEGORY_LABELS[item.category as GradeCategory]}</small>}</span>
                              <span className={`ws-grade-score ${item.recorded === true ? "recorded" : "missing"}`}>{item.recorded === true ? <bdi>{item.earned}/{item.maximum}</bdi> : <><b>غير مرصود</b><small>من {item.maximum}</small></>}</span>
                              <button className="ws-insert-grade" disabled={item.recorded !== true || sending} onClick={() => addToMessage(detail, `${sec.label} — ${item.label}: ${scoreText(item)}`)} aria-label={`إدراج ${sec.label} ${item.label} في الرسالة`}>+ إدراج</button>
                            </div>)}
                          </div>}
                        </details>;
                      }) : <p className="ws-none">لم تتوفر عناصر تقييم مرصودة لهذه المادة.</p>}
                      <p className="ws-grade-help">الدرجة الحالية ليست نهائية قبل اكتمال الرصد. الدرجة الصفرية المرصودة تظهر 0، وغير المرصود يظهر مستقلًا.</p>
                    </section>
                    <section hidden={drawerPanel !== "attendance"}>
                      <h3><Icon name="check" />الحضور والحالات</h3>
                      <div className="ws-kpis">
                        <span>الحضور<b>{pct(detail.attendance.percentage)}</b></span>
                        <span>حاضر<b>{detail.attendance.present}</b></span>
                        <span>غائب<b>{detail.attendance.absent}</b></span>
                        <span>متأخر<b>{detail.attendance.late}</b></span>
                        <span>هروب<b>{detail.attendance.escaped}</b></span>
                        <span>استئذان<b>{detail.attendance.excused}</b></span>
                      </div>
                      {incidentLines.length > 0 && <div className="ws-incident-summary"><strong>الأيام والحصص المرصودة</strong>{incidentLines.map((line,i) => <span key={i}>{line}</span>)}</div>}
                      {!!detail.attendance.events?.length && <ul className="ws-events">{[...detail.attendance.events].reverse().map((e, i) => <li key={i}><span className={e.status === "absent" || e.status === "escaped" ? "bad" : e.status === "late" ? "warn" : ""}>{caseLabel[e.status] || e.status}</span><b>{e.date}{e.period ? ` · الحصة ${e.period}` : ""}</b></li>)}</ul>}
                    </section>
                    <section hidden={drawerPanel !== "notes"}>
                      <div className="ws-note-panel-heading"><h3><Icon name="note" />الملاحظات والتنبيهات والإحالات</h3><button type="button" className="ws-insert-grade" disabled={!missingNoteCount || sending} onClick={() => addNotesToMessage(detail, sendableNotes)}>+ إضافة الكل للرسالة{missingNoteCount > 0 ? ` (${missingNoteCount})` : ""}</button></div>
                      <p className="ws-grade-help">اختر الملاحظات المناسبة لإدراجها في الرسالة. الإحالات الداخلية تُعرض للمعلم فقط.</p>
                      {detailNotes.map((n, i) => {
                        const included = editedText.includes(guardianNoteLine(n));
                        return <article className={`ws-note-entry ws-note-full-row ${n.kind}`} key={i}>
                          <div className="ws-note-meta"><b>{noteKindLabel[n.kind]}{n.label && n.label !== n.message && n.label !== noteKindLabel[n.kind] ? ` · ${n.label}` : ""}</b>{noteDate(n.createdAt) && <time dateTime={noteDate(n.createdAt)}>{noteDate(n.createdAt)}</time>}</div>
                          <p>{n.message || n.label || "—"}</p>
                          <div className="ws-note-actions">{n.kind === "referral" ? <small>إحالة داخلية{n.status ? ` · ${n.status}` : ""}</small> : <button type="button" className="ws-insert-grade" disabled={included || sending || !(n.message || n.label || "").trim()} onClick={() => addNotesToMessage(detail, [n])}>{included ? "✓ مضافة إلى الرسالة" : "+ إضافة إلى الرسالة"}</button>}</div>
                        </article>;
                      })}
                      {!detailNotes.length && <p className="ws-none">لا ملاحظات أو إحالات مسجلة في المادة.</p>}
                    </section>
                  </div>
                  <footer className="ws-composer">
                    <h3><Icon name="chat"/> تجهيز رسالة ولي الأمر</h3>
                    <label>نوع الرسالة
                      <select disabled={sending} value={msgType[detail.code] || "summary"} onChange={(e) => setMsgType({ ...msgType, [detail.code]: e.target.value })}>
                        <option value="summary">التحصيل والحضور مع تفصيل الدرجات</option><option value="grades">الدرجات المرصودة حسب الخطة</option><option value="brief">ملخص مختصر</option><option value="note">آخر ملاحظة</option><option value="allNotes">جميع الملاحظات والتنبيهات</option><option value="cases">الحالات (غياب/تأخر/هروب)</option>
                      </select>
                    </label>
                    <div className="ws-composer-tools">
                      <button type="button" className="ws-insert-grade" disabled={!recordedBreakdown || editedText.includes(recordedBreakdown) || sending} onClick={() => addToMessage(detail, recordedBreakdown)}>+ كل الدرجات المرصودة</button>
                      <button type="button" className="ws-insert-grade" disabled={!missingNoteCount || sending} onClick={() => addNotesToMessage(detail, sendableNotes)}>+ بقية الملاحظات{missingNoteCount > 0 ? ` (${missingNoteCount})` : ""}</button>
                      <button type="button" className="ws-reset" disabled={drafts[draftKey(detail)] === undefined || sending} onClick={() => restoreText(detail)}>استعادة القالب</button>
                    </div>
                    {sendableNotes.length > 2 && (msgType[detail.code] || "summary") === "summary" && <small className="ws-note-template-hint">الملخص يبدأ بأحدث ملاحظتين. أضف البقية بالزر أو اختر ملاحظات بعينها.</small>}
                    <label className="ws-editor-label" htmlFor="ws-message-editor"><span>نص رسالة واتساب <small>يمكنك التعديل والإضافة والحذف بحرية</small></span>
                      <textarea id="ws-message-editor" className="ws-preview ws-message-editor" dir="rtl" value={editedText} onChange={e => editText(detail, e.target.value)} disabled={sending} aria-invalid={messageTooLong} aria-describedby="ws-message-length" spellCheck={false}/>
                    </label>
                    <div id="ws-message-length" className={`ws-message-length ${messageTooLong ? "over" : ""}`}><span dir="ltr">{editedText.trim().length} / {MAX_MESSAGE_LENGTH}</span><span>{messageTooLong ? "اختصر النص قبل فتح واتساب؛ لن تُحذف أي أحرف تلقائيًا." : "تعديلاتك مؤقتة حتى تحديث البيانات أو تبديل المادة."}</span></div>
                    {message && <p className="bridge-message" role="alert">{message}</p>}
                    <button className="ws-wa-send" disabled={!phoneKnown || !hasPhone[detail.code] || sending || busy || !editedText.trim() || messageTooLong} onClick={() => sendWhatsApp(detail)}>
                      {sending ? "جارٍ تجهيز الرسالة…" : (!phoneKnown || typeof hasPhone[detail.code] !== "boolean") ? "تعذر التحقق من الرقم" : hasPhone[detail.code] ? "فتح واتساب بالرسالة" : "رقم ولي الأمر غير مسجل"}
                    </button>
                    <small>الرقم محمي. تفتح الرسالة في واتساب لتراجعها وترسلها بنفسك.</small>
                  </footer>
                </aside>
              </>
            )}
          </section>
        </>
      )}
    </main>
  );
}




