"use client";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { setGradePlanCurrentTeacher } from "../../lib/grade-plan-local";
import { signOut } from "firebase/auth";
import { auth } from "../../lib/firebase";
import "./leave-requests.css";
import { LeavePanel } from "./leave-panel";

type Workspace = { workspaceKey: string; subjectId: string; subjectName: string; grade: number | null; gradeLabel: string };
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
  const [tab, setTab] = useState<"bridge" | "leave">("bridge");
  const [teacher, setTeacher] = useState("");
  const [subjects, setSubjects] = useState<Workspace[]>([]);
  const [active, setActive] = useState<Workspace | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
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
  const [sort, setSort] = useState("priority");

  async function loadData(ws: Workspace) {
    setBusy(true); setMessage("");
    try {
      const res = await fetch(`/api/teacher/certificates?subjectId=${encodeURIComponent(ws.subjectId)}&grade=${ws.grade || ""}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "تعذر تحميل بيانات الطلاب");
      const list: Row[] = data.rows || [];
      setRows(list); setCls("all");
      const check = await fetch("/api/family-bridge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "check", codes: list.map((r) => r.code) }) });
      const cd = await check.json().catch(() => ({}));
      setHasPhone(cd.hasPhone || {});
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
      setTeacher(""); setSubjects([]); setActive(null); setRows([]); setHasPhone({}); setCls("all"); setQ(""); setFilter("all"); setMsgType({}); setSelected(null); setMessage(""); setTab("bridge"); setNeedLogin(true); setBusy(false); setLogoutBusy(false);
    }
  }

  async function switchSubject(ws: Workspace) {
    setActive(ws);
    await fetch("/api/teacher-session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceKey: ws.workspaceKey }) }).catch(() => null);
    await loadData(ws);
  }

  const classes = useMemo(() => [...new Set(rows.map((r) => r.className).filter(Boolean))], [rows]);
  const shown = useMemo(() => {
    const list = rows.filter((r) =>
      (cls === "all" || r.className === cls) &&
      (!q || r.name.includes(q.trim())) &&
      (filter === "all" || (filter === "low" && r.grade.percentage < 65) || (filter === "absent" && (r.attendance.absent + r.attendance.escaped) > 0) || (filter === "notes" && (r.notes.length + r.alerts.length + (r.referrals?.length || 0)) > 0) || (filter === "nophone" && !hasPhone[r.code]))
    );
    const need = (r: Row) => (r.attendance.absent + r.attendance.escaped) * 3 + r.attendance.late + (r.notes.length + r.alerts.length + (r.referrals?.length || 0)) * 2 + (r.grade.percentage < 65 ? 4 : 0);
    return [...list].sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name, "ar") :
      sort === "low" ? a.grade.percentage - b.grade.percentage :
      sort === "high" ? b.grade.percentage - a.grade.percentage :
      sort === "cases" ? (b.attendance.absent + b.attendance.late + b.attendance.escaped) - (a.attendance.absent + a.attendance.late + a.attendance.escaped) :
      need(b) - need(a));
  }, [rows, cls, q, filter, hasPhone, sort]);
  const detail = rows.find((r) => r.code === selected) || null;
  const avg = rows.length ? rows.reduce((n, r) => n + r.grade.percentage, 0) / rows.length : 0;
  const cases = rows.reduce((n, r) => n + r.attendance.absent + r.attendance.late + r.attendance.escaped, 0);
  const notesCount = rows.reduce((n, r) => n + r.notes.length + r.alerts.length + (r.referrals?.length || 0), 0);
  const attendanceAvg = rows.length ? rows.reduce((n, r) => n + r.attendance.percentage, 0) / rows.length : 0;
  const phoneReady = rows.filter((r) => hasPhone[r.code]).length;

  function buildText(r: Row) {
    const type = msgType[r.code] || "summary";
    const head = `السلام عليكم ورحمة الله وبركاته\nولي أمر الطالب ${r.name} (${r.className})`;
    const subject = active?.subjectName || "المادة";
    if (type === "note") {
      const note = [...r.notes, ...r.alerts].slice(-1)[0];
      return `${head}\nملاحظة من معلم مادة ${subject}: ${note ? (note.message || note.label) : "نرجو متابعة الطالب في المادة."}\nمع الشكر، مدارس التهذيب — جسر الأسرة والمعلم`;
    }
    if (type === "cases") return `${head}\nمتابعة حالات الطالب في مادة ${subject}: غياب ${r.attendance.absent}، تأخر ${r.attendance.late}، هروب ${r.attendance.escaped}، استئذان ${r.attendance.excused}.\nنرجو المتابعة، مع الشكر. مدارس التهذيب — جسر الأسرة والمعلم`;
    return `${head}\nملخص تحصيل الطالب في مادة ${subject}: ${pct(r.grade.percentage)} (${r.grade.earned} من ${r.grade.maximum})، ونسبة الحضور ${pct(r.attendance.percentage)}.\nمع الشكر، مدارس التهذيب — جسر الأسرة والمعلم`;
  }

  async function sendWhatsApp(r: Row) {
    setMessage("");
    try {
      const res = await fetch("/api/family-bridge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: r.code, text: buildText(r) }) });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.message || "تعذر تجهيز رسالة واتساب");
      window.open(data.url, "_blank", "noopener");
    } catch (e) { setMessage(e instanceof Error ? e.message : "تعذر الإرسال"); }
  }

  if (tab === "leave") return (
    <div className="bridge-shell" dir="rtl">
      <nav className="bridge-topnav"><button onClick={() => setTab("bridge")}><Icon name="chat" />مركز الاتصالات</button><button className="active"><Icon name="note" />طلبات الاستئذان</button>{needLogin === false && <button className="bridge-logout" onClick={logout} disabled={logoutBusy}><Icon name="logout" />{logoutBusy ? "جارٍ الخروج…" : "تسجيل الخروج"}</button>}</nav>
      <LeavePanel />
    </div>
  );

  return (
    <main dir="rtl" className="bridge-page">
      <header className="bridge-hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/altahdheeb-school-logo.svg" alt="مدارس التهذيب" />
        <div className="bridge-title">
          <span>مدارس التهذيب · منصة بيت الموهبة والإبداع</span>
          <h1>جسر الأسرة والمعلم</h1>
          <p>مركز اتصالات المعلم: درجات كل طالب وملاحظاته وحالاته في المادة، وإرسال واتساب لولي أمره مباشرة.</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/ostadh-lahoni-logo.svg" alt="بوابة أستاذ لحوني" />
      </header>

      <nav className="bridge-topnav">
        <button className="active"><Icon name="chat" />مركز الاتصالات</button>
        <button onClick={() => setTab("leave")}><Icon name="note" />طلبات الاستئذان والغياب</button>
        <Link href="/teacher/dashboard"><Icon name="book" />بوابة المعلم</Link>
        <Link href="/portal"><Icon name="grid" />البوابات</Link>
        {needLogin === false && <button className="bridge-logout" onClick={logout} disabled={logoutBusy}><Icon name="logout" />{logoutBusy ? "جارٍ الخروج…" : "تسجيل الخروج"}</button>}
      </nav>

      {message && <p className="bridge-message" role="status">{message}</p>}

      {needLogin === null ? (
        <section className="bridge-checking" role="status"><span className="bridge-spinner" aria-hidden="true" /><strong>جارٍ فتح مركز الاتصالات…</strong><small>نتحقق من جلستك، لن تحتاج تسجيل الدخول من جديد.</small></section>
      ) : needLogin ? (
        <section className="bridge-login-wrap">
          <div className="bridge-login-visual" aria-hidden="true">
            <span className="bridge-login-kicker">تواصل المدرسة مع الأسرة</span>
            <h2>مركز اتصالات يجمع<br />المعلم بالأسرة</h2>
            <p>درجات الطالب وملاحظاته وحالاته في المادة، في مكان واحد وجاهزة للإرسال واتساب.</p>
            <BridgeFlow />
            <div className="bridge-chat">
              <div className="chat-bubble school"><b>من المعلم</b><span>درجات الطالب وملاحظاته وحالاته من بوابة المعلم.</span></div>
              <div className="chat-bubble family"><b>إلى ولي الأمر</b><span>تصله رسالة واتساب جاهزة، دون دخول أو حساب.</span></div>
            </div>
          </div>
          <form className="bridge-login" onSubmit={submitLogin}>
            <div className="bridge-login-logos">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icons/altahdheeb-school-logo.svg" alt="مدارس التهذيب" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icons/ostadh-lahoni-logo.svg" alt="بوابة أستاذ لحوني" />
            </div>
            <span className="bridge-login-badge">دخول خاص بمركز الاتصالات</span>
            <h2>دخول المعلم</h2>
            <p>بنفس اسمك ورقمك السري وموادك في بوابة المعلم، وتفتح المركز هنا مباشرة.</p>
            <label>اسم المعلم<input value={loginName} onChange={(e) => { setLoginName(e.target.value); setLoginError(""); }} autoComplete="username" autoFocus required placeholder="اكتب اسم المعلم" /></label>
            <label>الرقم السري<span className="bridge-password"><input type={showPassword ? "text" : "password"} value={loginPassword} onChange={(e) => { setLoginPassword(e.target.value); setLoginError(""); }} autoComplete="current-password" required placeholder="اكتب الرقم السري" /><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "إخفاء" : "إظهار"}</button></span></label>
            {loginError && <p className="bridge-login-error" role="alert">{loginError}</p>}
            <button className="bridge-login-submit" disabled={loginBusy || !loginName.trim() || !loginPassword}>{loginBusy ? "جارٍ فتح مركز الاتصالات…" : "دخول مركز الاتصالات"}</button>
            <small>ولي الأمر لا يدخل هنا؛ تصله الرسالة واتساب فقط.</small>
          </form>
        </section>
      ) : (
        <>
          <section className="bridge-workspace">
            <div className="ws-toolbar">
              <strong className="ws-teacher">{teacher ? `أهلًا ${teacher}` : "مركز الاتصالات"}</strong>
              <div className="ws-subjects">
                {subjects.map((s) => <button key={s.workspaceKey} className={active?.workspaceKey === s.workspaceKey ? "active" : ""} onClick={() => switchSubject(s)}>{s.subjectName} · {s.gradeLabel}</button>)}
              </div>
              <div className="ws-actions">
                <button className="ws-refresh" onClick={() => active && loadData(active)} disabled={busy || !active}><Icon name="refresh" />تحديث</button>
                <button className="ws-logout" onClick={logout} disabled={logoutBusy}><Icon name="logout" />{logoutBusy ? "جارٍ الخروج…" : "خروج"}</button>
              </div>
            </div>

            <div className="ws-stats" aria-label="مؤشرات المادة">
              <span><Icon name="users" />الطلاب <b>{rows.length}</b><small>{classes.length} فصلًا</small></span>
              <span><Icon name="chart" />متوسط التحصيل <b>{pct(avg)}</b></span>
              <span><Icon name="check" />متوسط الحضور <b>{pct(attendanceAvg)}</b></span>
              <span className={cases ? "warn" : ""}><Icon name="alert" />حالات للمتابعة <b>{cases}</b></span>
              <span><Icon name="note" />ملاحظات وإحالات <b>{notesCount}</b></span>
              <span><Icon name="phone" />أرقام أولياء الأمور <b>{phoneReady}/{rows.length}</b></span>
            </div>

            <div className="ws-tools">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث باسم الطالب…" aria-label="بحث باسم الطالب" />
              <select value={cls} onChange={(e) => setCls(e.target.value)} aria-label="الفصل"><option value="all">كل الفصول</option>{classes.map((c) => <option key={c} value={c}>{c}</option>)}</select>
              <div className="ws-filters">
                {[["all", "الكل"], ["low", "تحصيل منخفض"], ["absent", "غياب/هروب"], ["notes", "عنده ملاحظات"], ["nophone", "بلا رقم ولي أمر"]].map(([v, l]) => <button key={v} className={filter === v ? "active" : ""} onClick={() => setFilter(v)}>{l}</button>)}
              </div>
              <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="الترتيب">
                <option value="priority">الأولوية للمتابعة</option><option value="name">الاسم</option>
                <option value="low">التحصيل: الأقل أولًا</option><option value="high">التحصيل: الأعلى أولًا</option><option value="cases">الحالات: الأكثر أولًا</option>
              </select>
              <span className="ws-count">{shown.length} طالبًا</span>
            </div>

            <div className="ws-table-wrap">
              <table className="ws-table">
                <thead><tr>
                  <th className="col-student">الطالب</th><th>التحصيل</th><th>الحضور</th><th>الحالات</th>
                  <th className="col-notes">آخر ملاحظة</th><th>ولي الأمر</th><th className="col-act">إجراء</th>
                </tr></thead>
                <tbody>
                  {busy && <tr><td colSpan={7} className="ws-empty">جارٍ تحميل طلاب المادة…</td></tr>}
                  {!busy && !shown.length && <tr><td colSpan={7} className="ws-empty">لا يوجد طلاب مطابقون في هذه المادة.</td></tr>}
                  {shown.map((r) => {
                    const latest = [...r.notes, ...r.alerts, ...(r.referrals || [])].slice(-1)[0];
                    const noteTotal = r.notes.length + r.alerts.length + (r.referrals?.length || 0);
                    return (
                      <tr key={r.code} className={selected === r.code ? "sel" : ""} onClick={() => setSelected(r.code)}>
                        <td className="col-student"><span className="ws-avatar">{r.name.trim().charAt(0) || "ط"}</span><span className="ws-name"><b>{r.name}</b><small>{r.className}</small></span></td>
                        <td><span className={`ws-pct ${tone(r.grade.percentage)}`}>{pct(r.grade.percentage)}</span><span className="ws-bar"><i style={{ width: `${Math.min(100, r.grade.percentage)}%` }} /></span><small className="ws-sub">{r.grade.earned}/{r.grade.maximum} · رصد {pct(r.grade.completion)}</small></td>
                        <td><b className="ws-att">{pct(r.attendance.percentage)}</b><small className="ws-sub">حاضر {r.attendance.present}</small></td>
                        <td><span className="ws-cases">
                          <i className={r.attendance.absent ? "bad" : ""}>غائب {r.attendance.absent}</i>
                          <i className={r.attendance.late ? "warn" : ""}>متأخر {r.attendance.late}</i>
                          <i className={r.attendance.escaped ? "bad" : ""}>هروب {r.attendance.escaped}</i>
                          <i>استئذان {r.attendance.excused}</i>
                        </span></td>
                        <td className="col-notes">{latest ? <span className="ws-note"><b>{noteTotal}</b>{latest.message || latest.label}</span> : <span className="ws-none">لا ملاحظات</span>}</td>
                        <td>{hasPhone[r.code] ? <span className="ws-phone ok">الرقم جاهز</span> : <span className="ws-phone no">غير مسجل</span>}</td>
                        <td className="col-act" onClick={(e) => e.stopPropagation()}>
                          <button className="ws-detail-btn" onClick={() => setSelected(r.code)}>التفاصيل</button>
                          <button className="ws-wa-btn" disabled={!hasPhone[r.code]} title={hasPhone[r.code] ? "إرسال واتساب لولي الأمر" : "رقم ولي الأمر غير مسجل بعد"} onClick={() => sendWhatsApp(r)}>
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.3Z"/></svg>
                            واتساب
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {detail && (
              <>
                <button className="ws-backdrop" aria-label="إغلاق التفاصيل" onClick={() => setSelected(null)} />
                <aside className="ws-drawer" aria-label={`تفاصيل ${detail.name}`}>
                  <header>
                    <span className="ws-avatar big">{detail.name.trim().charAt(0) || "ط"}</span>
                    <div><strong>{detail.name}</strong><small>{detail.className} · {active?.subjectName} · {active?.gradeLabel}</small></div>
                    <button className="ws-close" onClick={() => setSelected(null)} aria-label="إغلاق">✕</button>
                  </header>
                  <div className="ws-drawer-body">
                    <section>
                      <h3><Icon name="chart" />التحصيل في المادة</h3>
                      <div className="ws-kpis">
                        <span>النسبة<b className={tone(detail.grade.percentage)}>{pct(detail.grade.percentage)}</b></span>
                        <span>الدرجة<b>{detail.grade.earned}/{detail.grade.maximum}</b></span>
                        <span>اكتمال الرصد<b>{pct(detail.grade.completion)}</b></span>
                        <span>الخصم<b>{detail.grade.deductions || 0}</b></span>
                      </div>
                      <span className="ws-bar big"><i style={{ width: `${Math.min(100, detail.grade.percentage)}%` }} /></span>
                      {detail.grade.sections.length ? detail.grade.sections.map((sec) => (
                        <details key={sec.label} className="ws-unit">
                          <summary><span><Icon name="book" />{sec.label}</span><b>{sec.earned}/{sec.maximum} · {pct(sec.percentage)}</b></summary>
                          {!!sec.items?.length && <ul>{sec.items.map((item, i) => <li key={i}><span>{item.label}{item.category ? ` · ${item.category}` : ""}</span><b>{item.recorded === false ? "غير مرصود" : `${item.earned}/${item.maximum} · ${pct(item.percentage)}`}</b></li>)}</ul>}
                        </details>
                      )) : <p className="ws-none">لا وحدات مرصودة بعد في المادة.</p>}
                    </section>
                    <section>
                      <h3><Icon name="check" />الحضور والحالات</h3>
                      <div className="ws-kpis">
                        <span>الحضور<b>{pct(detail.attendance.percentage)}</b></span>
                        <span>حاضر<b>{detail.attendance.present}</b></span>
                        <span>غائب<b>{detail.attendance.absent}</b></span>
                        <span>متأخر<b>{detail.attendance.late}</b></span>
                        <span>هروب<b>{detail.attendance.escaped}</b></span>
                        <span>استئذان<b>{detail.attendance.excused}</b></span>
                      </div>
                      {!!detail.attendance.events?.length && <ul className="ws-events">{[...detail.attendance.events].reverse().map((e, i) => <li key={i}><span className={e.status === "absent" || e.status === "escaped" ? "bad" : e.status === "late" ? "warn" : ""}>{caseLabel[e.status] || e.status}</span><b>{e.date}{e.period ? ` · الحصة ${e.period}` : ""}</b></li>)}</ul>}
                    </section>
                    <section>
                      <h3><Icon name="note" />الملاحظات والتنبيهات والإحالات</h3>
                      {[...detail.notes, ...detail.alerts].map((n, i) => <p className="ws-note-full" key={`n-${i}`}>{n.label && n.message ? `${n.label}: ` : ""}{n.message || n.label}{n.createdAt ? <small>{n.createdAt.slice(0, 10)}</small> : null}</p>)}
                      {(detail.referrals || []).map((n, i) => <p className="ws-note-full referral" key={`r-${i}`}>إحالة: {n.message || n.label}{n.status ? ` · ${n.status}` : ""}{n.createdAt ? <small>{n.createdAt.slice(0, 10)}</small> : null}</p>)}
                      {!detail.notes.length && !detail.alerts.length && !(detail.referrals?.length) && <p className="ws-none">لا ملاحظات أو إحالات مسجلة في المادة.</p>}
                    </section>
                  </div>
                  <footer>
                    <label>رسالة واتساب لولي الأمر
                      <select value={msgType[detail.code] || "summary"} onChange={(e) => setMsgType({ ...msgType, [detail.code]: e.target.value })}>
                        <option value="summary">ملخص التحصيل والحضور</option><option value="note">آخر ملاحظة</option><option value="cases">الحالات (غياب/تأخر/هروب)</option>
                      </select>
                    </label>
                    <pre className="ws-preview">{buildText(detail)}</pre>
                    <button className="ws-wa-send" disabled={!hasPhone[detail.code]} onClick={() => sendWhatsApp(detail)}>
                      {hasPhone[detail.code] ? "إرسال واتساب لولي الأمر" : "واتساب: رقم ولي الأمر غير مسجل بعد"}
                    </button>
                    <small>الرقم محمي ولا يظهر هنا؛ يُفعَّل الإرسال تلقائيًا عند تسجيله في الإدارة.</small>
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
