"use client";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { setGradePlanCurrentTeacher } from "../../lib/grade-plan-local";
import { GRADE_PLAN_MODE_LABELS, GRADE_CATEGORY_LABELS, type GradePlan, type GradeCategory } from "../../lib/grade-plan";
import { signOut } from "firebase/auth";
import { auth } from "../../lib/firebase";
import "./leave-requests.css";
import "./bridge-login-full.css";
import "./bridge-operations-views.css";
import WelcomeCard, { STUDENT_PORTAL_URL, type WelcomeAttachment } from "./welcome-card";
import "./bridge-command-center.css";
import "./bridge-contact-queue.css";
import "./bridge-dispatch-studio.css";
import "./bridge-live-console.css";
import { OperationsRoom, CommunicationLog, ConfirmationControls, playContactRing, type ContactEntry, type ContactEvent, type ContactPhase, type ContactStatus } from "./bridge-operations";
import "./bridge-operations-room.css";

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
const filters = [["all", "الكل"], ["low", "تحصيل منخفض"], ["absent", "غياب / هروب"], ["cases", "حالات مرصودة"], ["notes", "ملاحظات وإحالات"], ["nophone", "بدون رقم"], ["ready","جاهز للتواصل"], ["prepared","محادثة جُهّزت"]] as const;
type BridgeView = "all" | "grades" | "attendance" | "notes" | "contacts" | "welcome" | "log";
type BridgeFilter = typeof filters[number][0];
type BridgeColumn = "student" | "grade" | "attendance" | "sections" | "events" | "notes" | "noteSummary" | "phone" | "context" | "welcomeCode" | "action";
const bridgeViews: { id: BridgeView; label: string; icon: string; columns: BridgeColumn[] }[] = [
  {id:"all",label:"المشهد الشامل",icon:"grid",columns:["student","grade","attendance","notes","phone","action"]},
  {id:"grades",label:"التحصيل الدراسي",icon:"chart",columns:["student","grade","sections","phone","action"]},
  {id:"attendance",label:"الحضور والانضباط",icon:"check",columns:["student","attendance","events","phone","action"]},
  {id:"notes",label:"الملاحظات والإحالات",icon:"note",columns:["student","noteSummary","notes","phone","action"]},
  {id:"contacts",label:"التواصل الأسري",icon:"phone",columns:["student","phone","context","action"]},
  {id:"welcome",label:"رسائل الترحيب",icon:"chat",columns:["student","welcomeCode","phone","action"]},
  {id:"log",label:"توثيق التواصل",icon:"note",columns:[]},
];
const columnLabels: Record<BridgeColumn,string> = {student:"الطالب",grade:"التحصيل والرصد",attendance:"الحضور والحالات",sections:"أقسام الدرجات",events:"آخر الحالات المرصودة",notes:"الملاحظات والإحالات",noteSummary:"ملخص الملاحظات",phone:"رقم ولي الأمر",context:"ملخص المتابعة",welcomeCode:"كود دخول الطالب",action:"التواصل"};
const incidentCount = (r: Row) => r.attendance.absent + r.attendance.late + r.attendance.escaped;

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
  if (type === "welcome") {
    return [
      "السلام عليكم ورحمة الله وبركاته،",
      "ولي أمر الطالب الكريم، أهلًا بكم في فصل دراسي جديد. نتمنى لابنكم رحلةً تعليميةً حافلة بالنجاح والتميّز.",
      "",
      "*بيانات دخول بوابة الطالب:*",
      `الطالب: ${r.name}`,
      `الفصل: ${r.className}`,
      `كود الدخول: *${r.code}*`,
      STUDENT_PORTAL_URL,
      "أدخلوا الحرفين ثم الأرقام الأربعة. عند تعذر الدخول يرجى التواصل مع إدارة المدرسة.",
      "",
      `معلم ${subject}: ${instructor}`,
      "مدارس التهذيب الأهلية",
      "منصة بيت الموهبة والإبداع | بوابة أستاذ لحوني التعليمية",
    ].join("\n");
  }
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
    volume:<><path d="M3 9h4l5-4v14l-5-4H3zM16 9a5 5 0 0 1 0 6M19 6a9 9 0 0 1 0 12"/></>,
    mute:<><path d="M3 9h4l5-4v14l-5-4H3zM16 9l5 6M21 9l-5 6"/></>,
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
  const [filter, setFilter] = useState<BridgeFilter>("all");
  const [view, setView] = useState<BridgeView>("all");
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
  const [welcomeAttachment,setWelcomeAttachment] = useState<WelcomeAttachment|null>(null);
  const [welcomeFeedback,setWelcomeFeedback] = useState("");
  const [preparedContacts,setPreparedContacts] = useState<Record<string,true>>({});
  const [composerMode,setComposerMode] = useState<"preview"|"edit">("preview");
  const [copyFeedback,setCopyFeedback] = useState("");
  const [sound,setSound] = useState(true);
  const [operationPhase,setOperationPhase] = useState<ContactPhase>("idle");
  const [operationTarget,setOperationTarget] = useState("");
  const [operationEvents,setOperationEvents] = useState<ContactEvent[]>([]);
  const [lastLoaded,setLastLoaded] = useState<number|null>(null);
  const [receipt,setReceipt] = useState<ContactEntry|null>(null);
  const [pendingShare,setPendingShare] = useState<{ws:Workspace;code:string;name:string;text:string;attemptId:string}|null>(null);
  const [logEntries,setLogEntries] = useState<ContactEntry[]>([]);
  const [logLoaded,setLogLoaded] = useState(false);
  const [logBusy,setLogBusy] = useState(false);
  const [logError,setLogError] = useState("");
  const [logCursor,setLogCursor] = useState<string|null>(null);
  const [confirming,setConfirming] = useState<string|null>(null);
  const activitySeq = useRef(0);
  const scopeEpoch = useRef(0);
  const logFlight = useRef(false);
  const confirmFlight = useRef(false);
  useEffect(()=>{try{setSound(localStorage.getItem("lahooni:bridge:sound")!=="off")}catch{}},[]);
  function toggleSound(){setSound(current=>{const next=!current;try{localStorage.setItem("lahooni:bridge:sound",next?"on":"off")}catch{}return next;});}
  function recordActivity(phase:ContactPhase,title:string,subtitle:string,target=""){
    setOperationPhase(phase);setOperationTarget(target);
    const event={id:++activitySeq.current,time:Date.now(),phase,title,subtitle};
    setOperationEvents(prev=>[event,...prev].slice(0,6));
  }
  function resetOperations(){
    scopeEpoch.current++;logFlight.current=false;confirmFlight.current=false;
    setOperationPhase("idle");setOperationTarget("");setOperationEvents([]);setLastLoaded(null);setReceipt(null);setPendingShare(null);
    setLogEntries([]);setLogLoaded(false);setLogBusy(false);setLogError("");setLogCursor(null);setConfirming(null);
  }
  const workspaceParams=(ws:Workspace)=>({subjectId:ws.subjectId,grade:ws.grade,stage:ws.stage || (ws.workspaceKey.includes("--middle")?"middle":"secondary")});
  async function fetchCommunicationPage(ws:Workspace,cursor?:string){
    const scope=workspaceParams(ws);
    const params=new URLSearchParams({subjectId:scope.subjectId,grade:String(scope.grade||""),stage:scope.stage});
    if(cursor)params.set("cursor",cursor);
    const res=await fetch(`/api/family-bridge?${params.toString()}`,{cache:"no-store"});
    const data=await res.json();
    if(!res.ok||!Array.isArray(data.entries))throw new Error(data.message||"تعذر تحميل توثيق التواصل");
    const entries=(data.entries as ContactEntry[]).filter(e=>!(e.status==="failed"&&e.failureReason==="not_sent"));
    return {entries,nextCursor:typeof data.nextCursor==="string"?data.nextCursor as string:null};
  }
  async function loadCommunicationLog(ws:Workspace,cursor?:string){
    if(logFlight.current||confirmFlight.current)return;
    const epoch=scopeEpoch.current;
    logFlight.current=true;setLogBusy(true);setLogError("");
    try{
      const data=await fetchCommunicationPage(ws,cursor);
      if(epoch!==scopeEpoch.current)return;
      setLogEntries(prev=>cursor?[...new Map([...prev,...data.entries].map(e=>[e.id,e])).values()]:data.entries);
      setLogCursor(data.nextCursor);setLogLoaded(true);
    }catch(e){if(epoch===scopeEpoch.current)setLogError(e instanceof Error?e.message:"تعذر تحميل السجل");}
    finally{if(epoch===scopeEpoch.current){logFlight.current=false;setLogBusy(false);}}
  }
  // Only a user-requested complete PDF loads the remaining pages. Reuse already
  // loaded history and never silently produce a partial report.
  async function collectCommunicationLog():Promise<ContactEntry[]>{
    if(!active||busy||logFlight.current||confirmFlight.current||sending)throw new Error("انتظر انتهاء العملية الحالية ثم أعد المحاولة.");
    const ws=active,epoch=scopeEpoch.current;
    logFlight.current=true;setLogBusy(true);setLogError("");
    const merged=new Map<string,ContactEntry>(logLoaded?logEntries.map(e=>[e.id,e]):[]);
    let cursor=logLoaded?logCursor:null;
    const seen=new Set<string>();
    try{
      if(!logLoaded){
        const first=await fetchCommunicationPage(ws);
        if(epoch!==scopeEpoch.current)throw new Error("تغيرت جلسة المعلم.");
        first.entries.forEach(e=>merged.set(e.id,e));cursor=first.nextCursor;
      }
      while(cursor){
        if(seen.has(cursor))throw new Error("تعذر استكمال صفحات السجل؛ حدّث السجل وأعد المحاولة.");
        seen.add(cursor);
        const next=await fetchCommunicationPage(ws,cursor);
        if(epoch!==scopeEpoch.current)throw new Error("تغيرت جلسة المعلم.");
        next.entries.forEach(e=>merged.set(e.id,e));cursor=next.nextCursor;
      }
      if(epoch!==scopeEpoch.current)throw new Error("تغيرت جلسة المعلم.");
      const entries=[...merged.values()].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));
      setLogEntries(entries);setLogLoaded(true);setLogCursor(null);return entries;
    }catch(e){if(epoch===scopeEpoch.current)setLogError(e instanceof Error?e.message:"تعذر جمع السجل الكامل");throw e;}
    finally{if(epoch===scopeEpoch.current){logFlight.current=false;setLogBusy(false);}}
  }
  function rememberEntry(entry:ContactEntry){
    setReceipt(entry);
    setLogEntries(prev=>[entry,...prev.filter(e=>e.id!==entry.id)]);
  }
  async function confirmContact(entry:ContactEntry,status:Exclude<ContactStatus,"prepared">,reason?:string){
    if(!active||busy||sending||logFlight.current||confirmFlight.current)return;
    const prompt=status==="delivered"?"هل تحققت من وصول الرسالة إلى ولي الأمر الصحيح (علامتا التسليم في واتساب)؟":status==="sent"?"هل أرسلت النص المجهز إلى ولي الأمر الصحيح في واتساب بالفعل؟":reason==="no_whatsapp"?"هل تحققت داخل واتساب من أن الرقم غير متاح في الخدمة؟":"هل تؤكد أنك لم ترسل هذه الرسالة؟ ستُحذف محاولة التجهيز من سجل التوثيق.";
    if(!window.confirm(prompt+(entry.attachmentIntended&&(status==="sent"||status==="delivered")?" تأكد أيضًا من إرفاق بطاقة الدخول.":"")))return;
    const epoch=scopeEpoch.current;
    confirmFlight.current=true;setConfirming(entry.id);setLogError("");setMessage("");
    try{
      const res=await fetch("/api/family-bridge",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"confirm",...workspaceParams(active),id:entry.id,status,reason})});
      const data=await res.json();
      if(!res.ok||(!data.entry&&data.deleted!==true))throw new Error(data.message||"تعذر حفظ التأكيد");
      if(epoch!==scopeEpoch.current)return;
      if(data.deleted===true){
        setReceipt(prev=>prev?.id===entry.id?null:prev);
        setLogEntries(prev=>prev.filter(e=>e.id!==entry.id));
        if(!logEntries.some(e=>e.id!==entry.id&&e.code===entry.code)){
          setPreparedContacts(prev=>{const next={...prev};delete next[`${active.workspaceKey}:${entry.code}`];return next;});
        }
        // Remove the discarded preparation from the session activity view as well.
        setOperationEvents(prev=>prev.filter(e=>!(e.subtitle===entry.studentName&&(e.phase==="preparing"||e.phase==="ready"))));
        setOperationPhase("idle");setOperationTarget("");setWelcomeFeedback("");
        return;
      }
      const updated=data.entry as ContactEntry;
      setReceipt(prev=>prev?.id===updated.id?updated:prev);
      setLogEntries(prev=>prev.map(e=>e.id===updated.id?updated:e));
      recordActivity(status==="failed"?"error":"confirmed",status==="failed"?"حُفظ تعذر التواصل":status==="sent"?"حُفظ تأكيد الإرسال":"حُفظ تأكيد الوصول",updated.studentName,updated.studentName);
    }catch(e){if(epoch===scopeEpoch.current){const msg=e instanceof Error?e.message:"تعذر حفظ التأكيد";setLogError(msg);setMessage(msg);}}
    finally{if(epoch===scopeEpoch.current){confirmFlight.current=false;setConfirming(null);}}
  }

  useEffect(() => { setPage(1); }, [q, cls, filter, view, sort, pageSize, active?.workspaceKey]);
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
    setOperationPhase("loading");setOperationTarget("");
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
      setLastLoaded(Date.now());
      recordActivity(data.hasPhone && typeof data.hasPhone==="object"?"idle":"error","تم تحميل بيانات المدرسة",`${list.length} طالبًا · ${data.hasPhone?"حالة الأرقام متاحة":"تعذر التحقق من الأرقام"}`);
    } catch (e) { setMessage(e instanceof Error ? e.message : "تعذر التحميل"); recordActivity("error","تعذر تحميل البيانات","أعد التحديث عند توفر الاتصال"); }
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
    if(pendingShare&&!window.confirm("هناك توثيق مشاركة لم يُحفظ. هل تريد الخروج دون حفظه؟"))return;
    setLogoutBusy(true);
    try { await Promise.allSettled([fetch("/api/teacher-logout", { method: "POST", cache: "no-store", credentials: "include" }), signOut(auth)]); }
    finally {
      try { sessionStorage.removeItem("lahooni:teacher-entry-complete"); } catch {}
      setSending(false);resetOperations();setTeacher(""); setSubjects([]); setActive(null); setRows([]); setPlan(null); setDrafts({}); setScopedClasses([]); setNeedsClassSelection(false); setHasPhone({}); setPhoneKnown(false); setCls("all"); setQ(""); setFilter("all"); setView("all"); setMsgType({}); setPreparedContacts({}); setSelected(null); setMessage(""); setNeedLogin(true); setBusy(false); setLogoutBusy(false);
    }
  }

  async function switchSubject(ws: Workspace) {
    if (busy || sending || confirming || logFlight.current || logoutBusy || ws.workspaceKey === active?.workspaceKey) return;
    if(pendingShare){setMessage("احفظ توثيق المشاركة السابقة قبل تغيير المادة.");return;}
    setBusy(true); setMessage(""); setSelected(null);
    try {
      const response = await fetch("/api/teacher-session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceKey: ws.workspaceKey }) });
      if (!response.ok) throw new Error("تعذر تبديل المادة. حاول مرة أخرى.");
      resetOperations();setActive(ws); setQ(""); setCls("all"); setFilter("all"); setView("all"); setMsgType({}); setPreparedContacts({});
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
    cases: matches.filter(r => incidentCount(r) > 0).length,
    notes: matches.filter(r => totalNotes(r) > 0).length,
    nophone: phoneKnown ? matches.filter(r => hasPhone[r.code] === false).length : 0,
    ready: phoneKnown ? matches.filter(r => hasPhone[r.code] === true).length : 0,
    prepared: matches.filter(r => preparedContacts[`${active?.workspaceKey || ""}:${r.code}`]).length,
  }), [matches, hasPhone, phoneKnown, preparedContacts, active?.workspaceKey]);
  const shown = useMemo(() => {
    const list = matches.filter((r) => filter === "all" ||
      (filter === "low" && r.grade.percentage < 65) ||
      (filter === "absent" && hasCases(r)) ||
      (filter === "cases" && incidentCount(r) > 0) ||
      (filter === "notes" && totalNotes(r) > 0) ||
      (filter === "nophone" && phoneKnown && hasPhone[r.code] === false) ||
      (filter === "ready" && phoneKnown && hasPhone[r.code] === true) ||
      (filter === "prepared" && preparedContacts[`${active?.workspaceKey || ""}:${r.code}`] === true));
    const need = (r: Row) => (r.attendance.absent + r.attendance.escaped) * 3 + r.attendance.late + totalNotes(r) * 2 + (r.grade.percentage < 65 ? 4 : 0);
    return [...list].sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name, "ar") :
      sort === "low" ? a.grade.percentage - b.grade.percentage :
      sort === "high" ? b.grade.percentage - a.grade.percentage :
      sort === "cases" ? (b.attendance.absent + b.attendance.late + b.attendance.escaped) - (a.attendance.absent + a.attendance.late + a.attendance.escaped) :
      need(b) - need(a));
  }, [matches, filter, hasPhone, sort, phoneKnown, preparedContacts, active?.workspaceKey]);
  const totalPages = pageSize ? Math.max(1, Math.ceil(shown.length / pageSize)) : 1;
  const currentPage = Math.min(page, totalPages);
  const startRow = pageSize ? (currentPage - 1) * pageSize : 0;
  const pageRows = pageSize ? shown.slice(startRow, startRow + pageSize) : shown;
  const resetFilters = () => { setQ(""); setCls("all"); setFilter("all"); setView("all"); setSort("priority"); setPage(1); };
  const currentView = bridgeViews.find(v => v.id === view) || bridgeViews[0];
  const visibleColumns = currentView.columns.filter(col=>col!=="student"&&col!=="phone"&&col!=="action");

  const detailPanel = view === "attendance" ? "attendance" : view === "notes" ? "notes" : "grades";
  function selectView(next: BridgeView, nextFilter: BridgeFilter = "all") { setView(next); setFilter(nextFilter); setPage(1); if(next==="log"&&active&&!logLoaded&&!logFlight.current)void loadCommunicationLog(active); }
  function selectQuickFilter(next: BridgeFilter) {
    const target: BridgeView = next === "low" ? "grades" : next === "absent" || next === "cases" ? "attendance" : next === "notes" ? "notes" : next === "nophone" || next === "ready" || next === "prepared" ? (view === "welcome" ? "welcome" : "contacts") : view;
    selectView(target, next);
  }
  const detail = rows.find((r) => r.code === selected) || null;
  const avg = classRows.length ? classRows.reduce((n, r) => n + r.grade.percentage, 0) / classRows.length : 0;
  const cases = classRows.reduce((n, r) => n + r.attendance.absent + r.attendance.late + r.attendance.escaped, 0);
  const studentsWithCases = new Set(classRows.filter(r => r.attendance.absent + r.attendance.late + r.attendance.escaped > 0).map(r => r.code)).size;
  const notesCount = classRows.reduce((n, r) => n + r.notes.length + r.alerts.length + (r.referrals?.length || 0), 0);
  const attendanceAvg = classRows.length ? classRows.reduce((n, r) => n + r.attendance.percentage, 0) / classRows.length : 0;
  const phoneReady = classRows.filter((r) => hasPhone[r.code]).length;

  function openStudent(r: Row, panel: "grades" | "attendance" | "notes" = "grades", template?: "welcome") {
    setMessage("");
    setWelcomeAttachment(null); setWelcomeFeedback(""); setCopyFeedback(""); setComposerMode("preview");
    setMsgType(prev => template === "welcome" ? {...prev,[r.code]:"welcome"} : prev[r.code] === "welcome" ? {...prev,[r.code]:"summary"} : prev);
    setDrawerPanel(panel);
    setSelected(r.code);
  }
  function openWelcome(r: Row) { openStudent(r, "grades", "welcome"); }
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
    setComposerMode("edit");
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
    setComposerMode("edit");
    document.getElementById("ws-message-editor")?.focus();
  }
  const editedText = detail ? buildText(detail) : "";
  useEffect(() => { if (selected && composerMode === "edit") document.getElementById("ws-message-editor")?.focus(); }, [selected,composerMode]);
  async function copyMessageText() {
    if(!editedText.trim()) return;
    try { if(!navigator.clipboard?.writeText) throw new Error("unsupported"); await navigator.clipboard.writeText(editedText); setCopyFeedback("تم نسخ نص الرسالة"); }
    catch { setCopyFeedback("تعذر النسخ تلقائيًا؛ استخدم وضع تحرير النص."); }
  }
  const messageTooLong = editedText.trim().length > MAX_MESSAGE_LENGTH;
  const welcomeSelected = !!detail && msgType[detail.code] === "welcome";
  const welcomeFile = welcomeSelected && detail && welcomeAttachment?.code === detail.code ? welcomeAttachment.file : null;
  const directShareAvailable = (() => { try { return !!welcomeFile && typeof navigator !== "undefined" && typeof navigator.share === "function" && !!navigator.canShare?.({files:[welcomeFile],text:editedText}); } catch { return false; } })();
  const clipboardAvailable = typeof navigator !== "undefined" && !!navigator.clipboard?.write && typeof ClipboardItem !== "undefined";
  const recordedBreakdown = detail ? recordedGradeText(detail) : "";
  const detailNotes = detail ? displayNotes(detail) : [];
  const sendableNotes = detail ? guardianNotes(detail) : [];
  const missingNoteCount = uniqueNoteLines(sendableNotes).filter(line => !editedText.includes(line)).length;
  const incidentLines = detail ? attendanceIncidentLines(detail.attendance) : [];

  function newAttemptId(){
    const digits="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    const values=crypto.getRandomValues(new Uint8Array(20));
    return Array.from(values,v=>digits[v%digits.length]).join("");
  }
  async function saveSharedAttempt(attempt:{ws:Workspace;code:string;name:string;text:string;attemptId:string},epoch:number){
    const res=await fetch("/api/family-bridge",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"prepare",...workspaceParams(attempt.ws),code:attempt.code,text:attempt.text,template:"welcome",source:"share",attachmentIntended:true,attemptId:attempt.attemptId})});
    const data=await res.json();
    if(!res.ok||!data.entry)throw new Error(data.message||"تعذر توثيق المشاركة");
    if(epoch!==scopeEpoch.current)return;
    rememberEntry(data.entry as ContactEntry);
    setPendingShare(null);
    setPreparedContacts(prev=>({...prev,[`${attempt.ws.workspaceKey}:${attempt.code}`]:true}));
    recordActivity("ready","حُفظت مشاركة بانتظار التأكيد",attempt.name,attempt.name);
    setWelcomeFeedback("تم إتاحة البطاقة والنص للمشاركة. بعد إرسالها لولي الأمر الصحيح، أكد النتيجة أدناه.");
  }
  async function retryShareDocumentation(){
    if(!pendingShare||sending||busy)return;
    const epoch=scopeEpoch.current;
    setSending(true);setWelcomeFeedback("");
    try{await saveSharedAttempt(pendingShare,epoch);}
    catch{if(epoch===scopeEpoch.current)setWelcomeFeedback("لم يُحفظ التوثيق بعد؛ أعد محاولة حفظ السجل فقط دون إعادة إرسال الرسالة.");}
    finally{if(epoch===scopeEpoch.current)setSending(false);}
  }
  async function shareWelcome(r: Row) {
    if (!welcomeFile || !directShareAvailable || !active || !phoneKnown || !hasPhone[r.code] || sending || busy || messageTooLong || !editedText.trim()) return;
    if(pendingShare){setWelcomeFeedback("احفظ توثيق المشاركة السابقة أولًا دون إعادة إرسالها.");return;}
    const text=editedText.trim(),epoch=scopeEpoch.current;
    const attempt={ws:active,code:r.code,name:r.name,text,attemptId:newAttemptId()};
    setWelcomeFeedback(""); setSending(true);
    recordActivity("preparing","تجهيز مشاركة البطاقة",r.name,r.name);
    let shared=false;
    try {
      const promise=navigator.share({files:[welcomeFile],text});
      if(sound)playContactRing();
      await promise;shared=true;
      if(epoch!==scopeEpoch.current)return;
      setPendingShare(attempt);
      await saveSharedAttempt(attempt,epoch);
    }catch(e){
      if(epoch!==scopeEpoch.current)return;
      if(e instanceof DOMException&&e.name==="AbortError"){setOperationPhase("idle");setOperationTarget("");}
      else{setWelcomeFeedback(shared?"تمت إتاحة المشاركة لكن تعذر حفظ توثيقها. استخدم زر حفظ التوثيق دون إعادة الإرسال.":"المشاركة المباشرة غير متاحة الآن؛ استخدم فتح المحادثة وإرفاق البطاقة.");recordActivity("error",shared?"تعذر حفظ توثيق المشاركة":"تعذر فتح المشاركة",r.name,r.name);}
    }finally{if(epoch===scopeEpoch.current)setSending(false);}
  }

  async function sendWhatsApp(r: Row, attachment?: File) {
    if (sending || busy || !active || !phoneKnown || !hasPhone[r.code]) return;
    const text = buildText(r).trim();
    if (!text || text.length > MAX_MESSAGE_LENGTH) {
      setMessage(!text ? "اكتب نص الرسالة أولًا." : `اختصر الرسالة إلى ${MAX_MESSAGE_LENGTH} حرفًا قبل فتح واتساب.`);
      return;
    }
    setMessage(""); setWelcomeFeedback("");
    // Start clipboard access and open the chat in the same explicit click. wa.me can prefill only text.
    let copied: Promise<boolean> = Promise.resolve(false);
    if (attachment && clipboardAvailable) { try { copied = navigator.clipboard.write([new ClipboardItem({"image/png":attachment})]).then(() => true, () => false); } catch {} }
    const popup = window.open("about:blank", "_blank");
    if (!popup) { setMessage("اسمح بفتح نافذة واتساب من المتصفح ثم أعد المحاولة."); recordActivity("error","منع المتصفح فتح واتساب",r.name,r.name);return; }
    popup.opener = null;
    const epoch=scopeEpoch.current;
    setSending(true);recordActivity("preparing","تجهيز الرسالة وحفظ التوثيق",r.name,r.name);if(sound)playContactRing();
    try {
      const res = await fetch("/api/family-bridge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action:"prepare",code: r.code, text, ...workspaceParams(active),template:msgType[r.code]||"summary",source:"whatsapp",attachmentIntended:!!attachment }) });
      const data = await res.json();
      if (!res.ok || !data.url || !data.entry) throw new Error(data.message || "تعذر تجهيز رسالة واتساب");
      if(epoch!==scopeEpoch.current){popup.close();return;}
      rememberEntry(data.entry as ContactEntry);
      const url = new URL(data.url);
      if (url.origin !== "https://wa.me") throw new Error("تعذر تجهيز رابط واتساب");
      if (attachment) {
        const didCopy = await copied;
        setWelcomeFeedback(didCopy ? "تم نسخ البطاقة وفتح محادثة ولي الأمر. الصق الصورة بـ Ctrl+V (أو لصق)، ثم أرسل." : "تعذر نسخ الصورة. احفظ البطاقة وأرفقها يدويًا في المحادثة المفتوحة.");
      }
      popup.location.replace(url.href);
      setPreparedContacts(prev=>({...prev,[`${active.workspaceKey}:${r.code}`]:true}));
      recordActivity("ready","حُفظت رسالة بانتظار التأكيد",r.name,r.name);
    } catch (e) {
      popup.close();
      if(epoch===scopeEpoch.current){setMessage(e instanceof Error ? e.message : "تعذر تجهيز الرسالة");recordActivity("error","تعذر تجهيز المحادثة",r.name,r.name);}
    } finally { if(epoch===scopeEpoch.current)setSending(false); }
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
                  {subjects.map((s) => <button key={s.workspaceKey} type="button" aria-pressed={active?.workspaceKey === s.workspaceKey} className={active?.workspaceKey === s.workspaceKey ? "active" : ""} disabled={busy || sending || logBusy || !!confirming || !!pendingShare} onClick={() => switchSubject(s)}><span><b>{s.subjectName}</b><small>{s.gradeLabel}</small></span></button>)}
                </div>
              </div>
              <button className="ws-refresh" onClick={() => { setBusy(true); void initSession(); }} disabled={busy || sending || !!confirming || !active}><Icon name="refresh" />{busy ? "جارٍ التحديث" : "تحديث"}</button>
            </div>

            {pendingShare&&<div className="ops-pending-retry" role="alert"><span>توثيق مشاركة {pendingShare.name} لم يُحفظ بعد.</span><button type="button" disabled={sending||busy} onClick={retryShareDocumentation}>حفظ التوثيق دون إعادة الإرسال</button></div>}
            <OperationsRoom Icon={Icon} busy={busy} phase={operationPhase} events={operationEvents} target={operationTarget} lastLoaded={lastLoaded} sound={sound} onSound={toggleSound} ready={phoneKnown?filterCounts.ready:null} missing={phoneKnown?filterCounts.nophone:null} notes={filterCounts.notes} prepared={filterCounts.prepared} total={matches.length} openReady={()=>selectView("contacts","ready")} openMissing={()=>selectView("contacts","nophone")} openNotes={()=>selectView("notes","notes")} openPrepared={()=>selectView("contacts","prepared")} openLog={()=>selectView("log")} openWelcome={()=>selectView("welcome")}/>
            <section className="ws-command ops-education" aria-label="المؤشرات التعليمية">
              <div className="ws-command-head"><div className="ws-command-heading"><span className="ws-command-icon"><Icon name="headset"/><i aria-hidden="true"/></span><div><h2>مؤشرات التحصيل والمتابعة</h2><p>{active?.subjectName} · {active?.gradeLabel} · {cls === "all" ? "جميع الفصول المسندة" : cls}</p></div></div><div className="ws-command-actions"><span className="ws-command-scope"><span className={`ws-signal ${busy || !phoneKnown ? "pending" : "ready"}`}/>{busy ? "جارٍ تحديث البيانات" : phoneKnown ? "حالة الأرقام متاحة" : "الأرقام غير متحققة"}</span><button type="button" className="ws-start-welcome" onClick={() => selectView("welcome")} disabled={busy} aria-pressed={view === "welcome"}><Icon name="chat"/><span><b>رسائل بداية الدراسة</b><small>ترحيب · كود · باركود</small></span><Icon name="chevron"/></button></div></div>
            <div className="ws-stats ws-command-stats" aria-label={cls === "all" ? "مؤشرات جميع فصول المادة" : `مؤشرات الفصل ${cls}`}>
              <button type="button" className="stat-card stat-students" disabled={busy} aria-pressed={view === "all" && filter === "all"} onClick={() => selectView("all", "all")}><div className="stat-top"><span>الطلاب</span><i><Icon name="users" /></i></div><strong>{busy ? "—" : classRows.length}<small>{busy ? "—" : cls === "all" ? `${classes.length} ${classes.length === 1 ? "فصل" : "فصول"}` : cls}</small></strong><span className="ws-stat-arrow" aria-hidden="true"><Icon name="chevron"/></span></button>
              <button type="button" className="stat-card stat-grade" disabled={busy} aria-pressed={view === "grades" && filter === "all"} onClick={() => selectView("grades", "all")}><div className="stat-top"><span>متوسط التحصيل</span><i><Icon name="chart" /></i></div><div className="stat-value"><strong dir="ltr">{busy || !classRows.length ? "—" : pct(avg)}</strong><div className="stat-track"><i style={{width: `${Math.max(0,Math.min(100,avg))}%`}} /></div></div><span className="ws-stat-arrow" aria-hidden="true"><Icon name="chevron"/></span></button>
              <button type="button" className="stat-card stat-att" disabled={busy} aria-pressed={view === "attendance" && filter === "all"} onClick={() => selectView("attendance", "all")}><div className="stat-top"><span>متوسط الحضور</span><i><Icon name="check" /></i></div><div className="stat-value"><strong dir="ltr">{busy || !classRows.length ? "—" : pct(attendanceAvg)}</strong><div className="stat-track"><i style={{width: `${Math.max(0,Math.min(100,attendanceAvg))}%`}} /></div></div><span className="ws-stat-arrow" aria-hidden="true"><Icon name="chevron"/></span></button>
              <button type="button" className="stat-card stat-cases" disabled={busy} aria-pressed={view === "attendance" && filter === "cases"} onClick={() => selectView("attendance", "cases")} title="عدد الطلاب الذين لديهم غياب أو تأخر أو هروب، وإجمالي مرات تسجيل هذه الحالات"><div className="stat-top"><span>طلاب لديهم حالات</span><i><Icon name="alert" /></i></div><strong>{busy ? "—" : studentsWithCases}<small>{busy ? "—" : cases} حالة مسجلة</small></strong><span className="ws-stat-arrow" aria-hidden="true"><Icon name="chevron"/></span></button>
              <button type="button" className="stat-card stat-notes" disabled={busy} aria-pressed={view === "notes" && filter === "notes"} onClick={() => selectView("notes", "notes")}><div className="stat-top"><span>ملاحظات وإحالات</span><i><Icon name="note" /></i></div><strong>{busy ? "—" : notesCount}</strong><span className="ws-stat-arrow" aria-hidden="true"><Icon name="chevron"/></span></button>
              <button type="button" className="stat-card stat-phone" disabled={busy} aria-pressed={view === "contacts" && filter === "all"} onClick={() => selectView("contacts", "all")}><div className="stat-top"><span>أرقام أولياء الأمور</span><i><Icon name="phone" /></i></div><strong>{busy || !phoneKnown ? "—" : phoneReady}<small> من {busy ? "—" : classRows.length}</small></strong><span className="ws-stat-arrow" aria-hidden="true"><Icon name="chevron"/></span></button>
            </div>

              {!busy && phoneKnown && classRows.length > 0 && <div className="ws-contact-readiness"><strong>جاهزية التواصل</strong><div className="ws-readiness-track" role="progressbar" aria-label="نسبة الطلاب الذين تتوفر أرقام أولياء أمورهم" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(phoneReady/classRows.length*100)}><i style={{width: pct(phoneReady/classRows.length*100)}}/></div><span className="ws-ready-label"><i/><b>{phoneReady}</b> جاهز</span><span className="ws-missing-label"><i/><b>{classRows.filter(r=>hasPhone[r.code]===false).length}</b> بدون رقم</span>{classRows.some(r=>typeof hasPhone[r.code]!=="boolean")&&<span>لم يُتحقق من بعض الأرقام</span>}</div>}
            </section>

            <section className={`ws-directory ws-view-${view}`} aria-labelledby="ws-directory-title">
              <div className="ws-directory-bar">
                <div className="ws-directory-head">
                  <h2 id="ws-directory-title"><Icon name={currentView.icon} /> {currentView.label}</h2>
                  <span className="ws-count" role="status"><b>{busy ? "—" : view==="log"?logEntries.length:shown.length}</b> {view==="log"?"سجل محمّل":"طالبًا"}</span>
                </div>
                <div className="ws-tools">
                  <label className="ws-search"><Icon name="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالاسم أو الكود…" aria-label="بحث باسم الطالب أو الكود" />{q && <button className="ws-clear" onClick={() => setQ("")} aria-label="مسح البحث"><Icon name="x" /></button>}</label>
                  <label className="ws-select"><span>الفصل</span><select value={cls} onChange={(e) => setCls(e.target.value)} aria-label="الفصل"><option value="all">كل فصولي</option>{classes.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
                  {view!=="log"&&<label className="ws-select"><span>الترتيب</span><select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="الترتيب">
                    <option value="priority">الأولوية للمتابعة</option><option value="name">الاسم</option><option value="low">التحصيل: الأقل أولًا</option><option value="high">التحصيل: الأعلى أولًا</option><option value="cases">الحالات: الأكثر أولًا</option>
                  </select></label>}
                  <button className="ws-reset" onClick={resetFilters} disabled={!q && cls === "all" && filter === "all" && sort === "priority" && view === "all"} title="إعادة ضبط الفلاتر">إعادة ضبط</button>
                </div>
              </div>
              <nav className="ws-view-tabs" aria-label="عروض مركز الاتصال">
                {bridgeViews.map(v => <button type="button" key={v.id} className={`ws-view-tab ws-tab-${v.id}${view === v.id ? " active" : ""}`} aria-pressed={view === v.id} onClick={() => selectView(v.id)}><span><Icon name={v.icon}/></span><b>{v.label}</b>{view === v.id && <Icon name="check"/>}</button>)}
              </nav>
              {view==="log"?<CommunicationLog key={active?.workspaceKey||"none"} Icon={Icon} entries={logEntries} loading={logBusy} loaded={logLoaded} error={logError} nextCursor={logCursor} onRefresh={()=>active&&void loadCommunicationLog(active)} onMore={()=>active&&logCursor&&void loadCommunicationLog(active,logCursor)} onConfirm={confirmContact} confirming={confirming||(logBusy?"loading":null)} query={q} cls={cls} teacher={teacher} subject={`${active?.subjectName||""} · ${active?.gradeLabel||""}`} collectEntries={collectCommunicationLog}/>:<>
              {view === "welcome" && <div className="ws-welcome-guide"><Icon name="chat"/><div><strong>ترحيب مخصص لكل ولي أمر</strong><span>اختر الطالب لمعاينة الرسالة وبطاقة الدخول باسمه وكوده، ثم أرسل بنفسك عبر واتساب.</span></div><b>{busy || !phoneKnown ? "—" : matches.filter(r=>hasPhone[r.code]===true).length} جاهز للتواصل</b></div>}
              <div className="ws-filters" aria-label="تصنيف الطلاب">
                <span className="ws-filter-label">تصفية:</span>
                {filters.filter(([v])=>view==="welcome" ? v==="all" || v==="nophone" || v==="ready" || v==="prepared" : view==="contacts" ? true : v!=="ready" && v!=="prepared").map(([v,l]) => <button key={v} className={`filter-${v} ${filter === v ? "active" : ""}`} aria-pressed={filter === v} disabled={busy || ((v === "nophone" || v==="ready") && !phoneKnown)} onClick={() => selectQuickFilter(v)}>{l}<span>{busy || ((v === "nophone" || v==="ready") && !phoneKnown) ? "—" : filterCounts[v]}</span></button>)}
                <div className="ws-page-quick"><button aria-label="الصفحة السابقة" disabled={busy || currentPage <= 1} onClick={() => setPage(currentPage - 1)}>السابق</button><span dir="ltr">{currentPage} / {totalPages}</span><button aria-label="الصفحة التالية" disabled={busy || currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>التالي</button></div>
              </div>

              {(view === "all" || view === "attendance") && <div className="ws-status-key" aria-label="دليل ألوان الحالات"><span>دليل الحالات</span><span className="key-present"><i/>حضور</span><span className="key-absent"><i/>غياب وهروب</span><span className="key-late"><i/>تأخر</span><span className="key-excused"><i/>استئذان</span></div>}
              <div className={`ws-list-head ws-queue-${view}`} aria-hidden="true"><div className="ws-list-head-student"><Icon name="users"/> الطالب والفصل</div>{visibleColumns.map(col=><div key={col} className={`ws-list-head-${col}`}>{columnLabels[col]}</div>)}<div className="ws-list-head-contact"><Icon name="phone"/> التواصل مع ولي الأمر</div></div>
              <ul className="ws-queue-list" aria-label="قائمة الطلاب وملفات التواصل" aria-busy={busy}>
                    {busy && <li className="ws-empty ws-queue-empty"><span className="bridge-spinner" />جارٍ تحميل بيانات المادة…</li>}
                    {!busy && !shown.length && <li className="ws-empty ws-queue-empty">
                      {needsClassSelection ? <><Icon name="book"/><strong>لم تُحدد فصول لهذه المادة</strong><small>حدد فصولك واحفظها من بوابة المعلم، ثم حدّث مركز الاتصالات.</small><Link className="ws-scope-link" href="/teacher/students"><Icon name="book"/>إدارة فصولي</Link></> : <><Icon name="search"/><strong>لا يوجد طلاب مطابقون</strong><small>جرّب تغيير البحث أو الفلاتر.</small><button className="ws-reset" onClick={resetFilters}>عرض جميع الطلاب</button></>}
                    </li>}
                    {!busy && pageRows.map((r,index) => {
                      const studentNotes = displayNotes(r);
                      const ready = phoneKnown && hasPhone[r.code] === true;
                      const numberChecked = phoneKnown && typeof hasPhone[r.code] === "boolean";
                      const events = (r.attendance.events || []).filter(e => e.status !== "present").slice().sort((a,b) => b.date.localeCompare(a.date) || (b.period || 0)-(a.period || 0));
                      const panel = view === "attendance" ? "attendance" : view === "notes" ? "notes" : view === "grades" ? "grades" : studentNotes.length ? "notes" : "grades";
                      const cells: Record<BridgeColumn, React.ReactNode> = {
                        student: <><span className="ws-student-seq" dir="ltr">{String(startRow+index+1).padStart(2,"0")}</span><button type="button" className="ws-student-button" onClick={() => view === "welcome" ? openWelcome(r) : openStudent(r, detailPanel)}><span className="ws-name"><b>{r.name}</b><small>{r.className}</small></span></button></>,
                        grade: <><div className="ws-grade-main"><span className={`ws-pct ${r.grade.completion > 0 ? tone(r.grade.percentage) : ""}`} dir="ltr">{r.grade.completion > 0 ? pct(r.grade.percentage) : "—"}</span><span className={`ws-bar ${tone(r.grade.percentage)}`}><i style={{width: r.grade.completion > 0 ? pct(Math.max(0,Math.min(100,r.grade.percentage))) : "0%"}}/></span></div><small className="ws-sub ws-grade-sub"><span>الدرجة <bdi>{r.grade.completion > 0 ? `${r.grade.earned}/${r.grade.maximum}` : "—"}</bdi></span><span>الرصد <bdi>{pct(r.grade.completion)}</bdi></span></small></>,
                        attendance: <div className="ws-attendance-cell"><div className="ws-attendance-top"><strong className={`ws-att ${tone(r.attendance.percentage)}`}>{r.attendance.total > 0 ? pct(r.attendance.percentage) : "—"}</strong><small>حضور {r.attendance.present} · {r.attendance.total} سجل</small></div><span className={`ws-bar ${tone(r.attendance.percentage)}`}><i style={{width: r.attendance.total > 0 ? pct(Math.max(0,Math.min(100,r.attendance.percentage))) : "0%"}}/></span><div className="ws-cases">{([["absent","غياب"],["late","تأخر"],["escaped","هروب"],["excused","استئذان"]] as const).map(([status,label])=><i key={status} className={`case-${status}${r.attendance[status] ? " has-case" : ""}`}><span>{label}</span><b>{r.attendance[status]}</b></i>)}</div></div>,
                        sections: <div className="ws-section-list">{r.grade.sections.length ? <>{r.grade.sections.slice(0,4).map((sec,i) => {const recorded = sec.items?.some(item => item.recorded === true);return <div key={i} className="ws-section-item"><span>{sec.label}</span><bdi>{recorded ? `${sec.earned}/${sec.maximum}` : "غير مرصود"}</bdi></div>})}{r.grade.sections.length > 4 && <button className="ws-inline-link" onClick={() => openStudent(r,"grades")}>عرض جميع الأقسام ({r.grade.sections.length})</button>}</> : <span className="ws-none">لا توجد أقسام درجات</span>}</div>,
                        events: <div className="ws-event-list">{events.length ? <>{events.slice(0,3).map((e,i) => <div className={`ws-event-item case-${e.status}`} key={i}><b>{caseLabel[e.status] || e.status}</b><span dir="ltr">{noteDate(e.date) || "—"}</span>{e.period ? <small>الحصة {e.period}</small> : null}</div>)}<button className="ws-inline-link" onClick={() => openStudent(r,"attendance")}>عرض سجل الحضور</button></> : <span className="ws-none">{incidentCount(r)+r.attendance.excused ? "لا تتوفر تفاصيل التواريخ" : "لا توجد حالات مرصودة"}</span>}</div>,
                        noteSummary: <div className="ws-note-summary">{(["note","alert","referral"] as const).map(kind => <span key={kind} className={kind}><b>{studentNotes.filter(n => n.kind === kind).length}</b>{noteKindLabel[kind]}</span>)}</div>,
                        notes: <div className="ws-note-compact">{studentNotes.length ? <ul className="ws-note-list" aria-label={`أحدث ملاحظات ${r.name}`}>{studentNotes.slice(0,view === "notes" ? 3 : 1).map((note,index) => <li key={index} className={`ws-note-entry ${note.kind}`}><button type="button" className="ws-note-item" onClick={() => openStudent(r,"notes")}><span className="ws-note-meta"><b>{noteKindLabel[note.kind]}{note.label && note.label !== note.message && note.label !== noteKindLabel[note.kind] ? ` · ${note.label}` : ""}</b>{noteDate(note.createdAt) && <time dateTime={noteDate(note.createdAt)}>{noteDate(note.createdAt)}</time>}</span><span className="ws-note-content">{note.message || note.label || "—"}</span>{note.status && note.kind === "referral" && <small className="ws-note-status">{note.status}</small>}</button></li>)}</ul> : <span className="ws-none">لا ملاحظات</span>}<button type="button" className="ws-note-open" onClick={() => openStudent(r,"notes")}><Icon name="note"/>{studentNotes.length ? "عرض وإدراج بالرسالة" : "عرض الملاحظات"}{studentNotes.length > 0 && <span>{studentNotes.length}</span>}</button></div>,
                        phone: <div className="ws-phone-cell"><span className={`ws-phone ${!numberChecked ? "unknown" : ready ? "ok" : "no"}`}><i/>{!numberChecked ? "غير متحقق" : ready ? "جاهز للتواصل" : "غير مسجل"}</span>{view === "contacts" && <small>{!numberChecked ? "حالة الرقم غير مؤكدة" : ready ? "يمكن معاينة رسالة ولي الأمر" : "يضاف الرقم من بوابة الإدارة"}</small>}</div>,
                        context: <div className="ws-context"><span className="context-grade"><small>التحصيل</small><b>{r.grade.completion > 0 ? pct(r.grade.percentage) : "—"}</b></span><span className="context-att"><small>الحضور</small><b>{r.attendance.total > 0 ? pct(r.attendance.percentage) : "—"}</b></span><span className="context-cases"><small>الحالات</small><b>{incidentCount(r)}</b></span><span className="context-note"><small>الملاحظات والإحالات</small><b>{studentNotes.length}</b></span></div>,
                        welcomeCode: <div className="ws-student-code"><bdi>{r.code}</bdi><small>كود الطالب وولي الأمر</small></div>,
                        action: <div className="ws-row-actions">{view === "welcome" ? <button type="button" className="ws-welcome-row-btn" onClick={() => openWelcome(r)}><Icon name="chat"/>{ready ? "تجهيز الترحيب" : "معاينة البطاقة"}</button> : <><button className="ws-detail-btn" onClick={() => openStudent(r,detailPanel)}><Icon name="note"/>التفاصيل</button><button className="ws-wa-btn" disabled={!ready} title={ready ? "معاينة رسالة واتساب لولي الأمر" : "رقم ولي الأمر غير متاح"} onClick={() => openStudent(r,panel)}><Icon name="chat"/>واتساب</button>{(view === "contacts" || view === "all") && <button type="button" className="ws-welcome-row-btn" onClick={() => openWelcome(r)}><Icon name="chat"/>ترحيب</button>}</>}</div>,
                      };
                      return <li key={r.code} className={`ws-queue-card ws-queue-${view}${selected === r.code ? " sel" : ""}`} data-contact={ready?"ready":numberChecked?"missing":"unknown"}>
                        <div className="ws-queue-identity">{cells.student}</div>
                        {visibleColumns.map(col=><div key={col} className={`ws-queue-module ws-q-${col}`}><span className="ws-queue-module-title">{columnLabels[col]}</span>{cells[col]}</div>)}
                        <div className="ws-queue-contact"><span className="ws-queue-module-title"><Icon name="phone"/> التواصل مع ولي الأمر</span>{cells.phone}{preparedContacts[`${active?.workspaceKey || ""}:${r.code}`] && <span className="ws-local-prepared"><Icon name="check"/> جُهّزت المحادثة · لا يعني الإرسال</span>}{cells.action}</div>
                      </li>;
                    })}
              </ul>
              <footer className="ws-pagination">
                <span>{busy ? "تحميل البيانات…" : shown.length ? `عرض ${startRow + 1}–${startRow + pageRows.length} من ${shown.length} طالبًا` : "0 طالب"}</span>
                <label>عدد الطلاب في الصفحة <select value={pageSize} onChange={e => setPageSize(Number(e.target.value))}>{pageSizes.map(size => <option key={size} value={size}>{size || "الكل"}</option>)}</select></label>
                <div className="ws-page-buttons"><button disabled={busy || currentPage <= 1} onClick={() => setPage(currentPage - 1)}>السابق</button><span dir="ltr">{currentPage} / {totalPages}</span><button disabled={busy || currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>التالي</button></div>
              </footer>
              </>}
            </section>

            {detail && (
              <>
                <button className="ws-backdrop" aria-label="إغلاق التفاصيل" onClick={() => setSelected(null)} />
                <aside className={`ws-drawer${welcomeSelected ? " ws-welcome-drawer" : ""}`} role="dialog" aria-modal="true" aria-labelledby="ws-drawer-title">
                  <header>
                    <span className="ws-avatar big">{detail.name.trim().charAt(0) || "ط"}</span>
                    <div><strong id="ws-drawer-title">{detail.name}</strong><small>{detail.className} · {active?.subjectName} · {active?.gradeLabel}</small></div>
                    <button id="ws-drawer-close" className="ws-close" onClick={() => setSelected(null)} aria-label="إغلاق"><Icon name="x"/></button>
                  </header>
                  <div className="ws-drawer-body" id="ws-drawer-detail">
                    {welcomeSelected ? <WelcomeCard key={detail.code} name={detail.name} code={detail.code} className={detail.className} teacher={teacher} subject={active?.subjectName || ""} onReady={setWelcomeAttachment} /> : <>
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
                    </>}
                  </div>
                  <footer className="ws-composer">
                    <div className="ws-studio-header"><span className="ws-studio-symbol"><Icon name="chat"/></span><div><h3>محرّر الرسائل</h3><p>ولي أمر الطالب · {detail.name}</p></div><span className={`ws-studio-status ${phoneKnown && hasPhone[detail.code] ? "ready" : "pending"}`}><i/>{phoneKnown&&hasPhone[detail.code]?"رقم متوفر":"الرقم غير متاح"}</span></div>
                    <label className="ws-studio-type">قالب الرسالة
                      <select disabled={sending} value={msgType[detail.code] || "summary"} onChange={(e) => {setWelcomeAttachment(null); setWelcomeFeedback(""); setCopyFeedback(""); setComposerMode("preview"); setMsgType({ ...msgType, [detail.code]: e.target.value });}}>
                        <option value="welcome">رسالة ترحيبية وبطاقة الدخول</option><option value="summary">التحصيل والحضور مع تفصيل الدرجات</option><option value="grades">الدرجات المرصودة حسب الخطة</option><option value="brief">ملخص مختصر</option><option value="note">آخر ملاحظة</option><option value="allNotes">جميع الملاحظات والتنبيهات</option><option value="cases">الحالات (غياب/تأخر/هروب)</option>
                      </select>
                    </label>
                    <div className="ws-composer-tools">
                      {!welcomeSelected && <><button type="button" className="ws-insert-grade" disabled={!recordedBreakdown || editedText.includes(recordedBreakdown) || sending} onClick={() => addToMessage(detail, recordedBreakdown)}>+ كل الدرجات المرصودة</button>
                      <button type="button" className="ws-insert-grade" disabled={!missingNoteCount || sending} onClick={() => addNotesToMessage(detail, sendableNotes)}>+ بقية الملاحظات{missingNoteCount > 0 ? ` (${missingNoteCount})` : ""}</button></>}
                      <button type="button" className="ws-reset" disabled={drafts[draftKey(detail)] === undefined || sending} onClick={() => restoreText(detail)}>استعادة القالب</button>
                    </div>
                    {sendableNotes.length > 2 && (msgType[detail.code] || "summary") === "summary" && <small className="ws-note-template-hint">الملخص يبدأ بأحدث ملاحظتين. أضف البقية بالزر أو اختر ملاحظات بعينها.</small>}
                    <div className="ws-message-studio">
                      <div className="ws-message-studio-tabs" aria-label="طريقة عرض الرسالة"><button type="button" className={composerMode==="preview"?"active":""} aria-pressed={composerMode==="preview"} onClick={()=>setComposerMode("preview")}><Icon name="chat"/> معاينة واتساب</button><button type="button" className={composerMode==="edit"?"active":""} aria-pressed={composerMode==="edit"} onClick={()=>setComposerMode("edit")}><Icon name="note"/> تحرير النص</button><button type="button" className="ws-message-copy" disabled={!editedText.trim()} onClick={copyMessageText}><Icon name="note"/> نسخ</button></div>
                      {composerMode==="edit" ? <label className="ws-editor-label" htmlFor="ws-message-editor"><span>نص الرسالة <small>عدّل النص قبل الإرسال</small></span><textarea id="ws-message-editor" className="ws-preview ws-message-editor" dir="rtl" value={editedText} onChange={e => editText(detail,e.target.value)} disabled={sending} aria-invalid={messageTooLong} aria-describedby="ws-message-length" spellCheck={false}/></label> : <div className="ws-chat-preview" aria-label="معاينة الرسالة قبل الإرسال">
                        <div className="ws-chat-preview-top"><span className="ws-chat-recipient"><Icon name="users"/></span><div><strong>ولي أمر {detail.name}</strong><small>{detail.className} · {active?.subjectName}</small></div></div>
                        <div className="ws-chat-area"><span className="ws-chat-date">معاينة · لم تُرسل</span><div className="ws-chat-bubble" dir="rtl">{editedText.trim() ? editedText.split(/(\*[^*\n]+\*)/g).map((part,i)=>part.startsWith("*")&&part.endsWith("*")&&part.length>2?<strong key={i}>{part.slice(1,-1)}</strong>:<span key={i}>{part}</span>) : <span className="ws-chat-empty">اكتب نص الرسالة من تبويب تحرير النص.</span>}</div>{welcomeSelected && <div className="ws-chat-attachment"><Icon name="note"/><div><b>بطاقة دخول الطالب</b><small>{welcomeFile?"جاهزة للمشاركة أو الإرفاق":"جارٍ التجهيز"}</small></div><bdi>{detail.code}</bdi></div>}</div>
                      </div>}
                      {copyFeedback && <p className="ws-copy-feedback" role="status">{copyFeedback}</p>}
                    </div>
                    <div id="ws-message-length" className={`ws-message-length ${messageTooLong ? "over" : ""}`}><span dir="ltr">{editedText.trim().length} / {MAX_MESSAGE_LENGTH}</span><span>{messageTooLong ? "اختصر النص قبل فتح واتساب؛ لن تُحذف أي أحرف تلقائيًا." : "تعديلاتك مؤقتة حتى تحديث البيانات أو تبديل المادة."}</span></div>
                    {message && <p className="bridge-message" role="alert">{message}</p>}
                    <div className="ws-studio-delivery-label"><Icon name="phone"/> <b>إجراء التواصل</b><span>يُحفظ التجهيز، ثم تؤكد الإرسال أو الوصول بنفسك</span></div>
                    {pendingShare&&<div className="ops-pending-retry"><span>توثيق المشاركة السابقة بانتظار الحفظ</span><button type="button" disabled={busy||sending} onClick={retryShareDocumentation}>حفظ التوثيق فقط</button></div>}
                    {receipt?.code===detail.code&&<ConfirmationControls Icon={Icon} entry={receipt} onConfirm={confirmContact} confirming={!!confirming||logBusy}/>}
                    {sending&&<div className="ops-sending-feedback" role="status"><span className="ops-live"><i/></span> جاري تجهيز المحادثة وحفظ سجل التوثيق…</div>}
                    {welcomeSelected ? <div className="ws-welcome-delivery">
                      <div className="ws-delivery-title"><Icon name="chat"/><b>إرسال الترحيب والباركود</b><span>{welcomeFile ? "البطاقة جاهزة" : "جارٍ إعداد البطاقة"}</span></div>
                      {directShareAvailable && <button type="button" className="ws-wa-send ws-share-combined" disabled={!phoneKnown || !hasPhone[detail.code] || sending || busy || !editedText.trim() || messageTooLong || !welcomeFile} onClick={()=>shareWelcome(detail)}><Icon name="chat"/>مشاركة الصورة والرسالة معًا<small>اختر واتساب ثم ولي أمر الطالب بنفسك</small></button>}
                      {clipboardAvailable && <button type="button" className="ws-wa-send ws-copy-open" disabled={!phoneKnown || !hasPhone[detail.code] || sending || busy || !editedText.trim() || messageTooLong || !welcomeFile} onClick={()=>welcomeFile && sendWhatsApp(detail,welcomeFile)}><Icon name="chat"/>{sending ? "جارٍ تجهيز المحادثة…" : "نسخ البطاقة وفتح واتساب ولي الأمر"}<small>الصق الصورة في المحادثة قبل الإرسال</small></button>}
                      <button type="button" className={clipboardAvailable || directShareAvailable ? "ws-text-only" : "ws-wa-send"} disabled={!phoneKnown || !hasPhone[detail.code] || sending || busy || !editedText.trim() || messageTooLong} onClick={()=>sendWhatsApp(detail)}>{!phoneKnown || typeof hasPhone[detail.code] !== "boolean" ? "تعذر التحقق من الرقم" : !hasPhone[detail.code] ? "رقم ولي الأمر غير مسجل" : "فتح المحادثة بالنص فقط"}</button>
                      {welcomeFeedback && <p className="ws-delivery-feedback" role="status">{welcomeFeedback}</p>}
                      <small>المشاركة تدعم إرفاق الصورة والنص حسب الجهاز؛ فتح رقم ولي الأمر مباشرة يدعم النص فقط، لذا الصق البطاقة أو أرفقها قبل الإرسال.</small>
                    </div> : <><button className="ws-wa-send" disabled={!phoneKnown || !hasPhone[detail.code] || sending || busy || !editedText.trim() || messageTooLong} onClick={() => sendWhatsApp(detail)}>
                      {sending ? "جارٍ تجهيز الرسالة…" : (!phoneKnown || typeof hasPhone[detail.code] !== "boolean") ? "تعذر التحقق من الرقم" : hasPhone[detail.code] ? "فتح واتساب بالرسالة" : "رقم ولي الأمر غير مسجل"}
                    </button><small>الرقم محمي. تفتح الرسالة في واتساب لتراجعها وترسلها بنفسك.</small></>}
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




