"use client";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { setGradePlanCurrentTeacher } from "../../lib/grade-plan-local";
import "./leave-requests.css";
import { LeavePanel } from "./leave-panel";

type Workspace = { workspaceKey: string; subjectId: string; subjectName: string; grade: number | null; gradeLabel: string };
type Note = { label: string; message: string; createdAt: string };
type Row = {
  code: string; name: string; className: string;
  grade: { earned: number; maximum: number; percentage: number; completion: number; sections: Array<{ label: string; percentage: number }> };
  attendance: { present: number; absent: number; late: number; excused: number; escaped: number; total: number; percentage: number };
  notes: Note[]; alerts: Note[];
};
const pct = (n: number) => `${Math.round(n)}%`;
const tone = (n: number) => n >= 85 ? "good" : n >= 65 ? "mid" : "low";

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
  const [needLogin, setNeedLogin] = useState(false);
  const [loginName, setLoginName] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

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

  async function initSession() {
    try {
      const res = await fetch(`/api/teacher-session?t=${Date.now()}`, { cache: "no-store", credentials: "include" });
      const data = await res.json();
      if (!res.ok || !data.authenticated) { setNeedLogin(true); setBusy(false); return false; }
      setNeedLogin(false);
      setTeacher(data.teacherName || "");
      const list: Workspace[] = data.subjects || [];
      setSubjects(list);
      const current = list.find((s) => s.workspaceKey === data.workspaceKey) || list[0] || null;
      setActive(current);
      if (current) await loadData(current); else setBusy(false);
      return true;
    } catch { setNeedLogin(true); setBusy(false); return false; }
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

  async function switchSubject(ws: Workspace) {
    setActive(ws);
    await fetch("/api/teacher-session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceKey: ws.workspaceKey }) }).catch(() => null);
    await loadData(ws);
  }

  const classes = useMemo(() => [...new Set(rows.map((r) => r.className).filter(Boolean))], [rows]);
  const shown = useMemo(() => rows.filter((r) =>
    (cls === "all" || r.className === cls) &&
    (!q || r.name.includes(q.trim())) &&
    (filter === "all" || (filter === "low" && r.grade.percentage < 65) || (filter === "absent" && (r.attendance.absent + r.attendance.escaped) > 0) || (filter === "notes" && (r.notes.length + r.alerts.length) > 0) || (filter === "nophone" && !hasPhone[r.code]))
  ), [rows, cls, q, filter, hasPhone]);
  const avg = rows.length ? rows.reduce((n, r) => n + r.grade.percentage, 0) / rows.length : 0;
  const cases = rows.reduce((n, r) => n + r.attendance.absent + r.attendance.late + r.attendance.escaped, 0);
  const notesCount = rows.reduce((n, r) => n + r.notes.length + r.alerts.length, 0);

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
      <nav className="bridge-topnav"><button onClick={() => setTab("bridge")}>مركز الاتصالات</button><button className="active">طلبات الاستئذان</button></nav>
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
        <button className="active">مركز الاتصالات</button>
        <button onClick={() => setTab("leave")}>طلبات الاستئذان والغياب</button>
        <Link href="/teacher/dashboard">بوابة المعلم</Link>
        <Link href="/portal">البوابات</Link>
      </nav>

      {message && <p className="bridge-message" role="status">{message}</p>}

      {needLogin ? (
        <section className="bridge-login-wrap">
          <div className="bridge-login-visual" aria-hidden="true">
            <span className="bridge-login-kicker">تواصل المدرسة مع الأسرة</span>
            <h2>رسالة واضحة من المعلم<br />تصل ولي الأمر مباشرة</h2>
            <p>درجات الطالب وملاحظاته وحالاته في المادة، جاهزة للإرسال واتساب من مكان واحد.</p>
            <div className="bridge-chat">
              <div className="chat-bubble school"><b>المعلم</b><span>ملخص تحصيل الطالب وملاحظاته في المادة جاهز للمتابعة.</span></div>
              <div className="chat-bubble family"><b>ولي الأمر</b><span>تصله الرسالة واتساب فقط، دون دخول أو حساب.</span></div>
              <div className="chat-bubble school small"><span>✓ تم تجهيز الرسالة من بيانات بوابة المعلم</span></div>
            </div>
            <div className="bridge-login-points"><span>📊 درجات وإحصائيات</span><span>📝 ملاحظات المادة</span><span>💬 واتساب مباشر</span></div>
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
            <p>نفس اسم المعلم والرقم السري وموادك في بوابة المعلم، وتفتح مركز الاتصالات هنا دون انتقال لصفحة أخرى.</p>
            <label>اسم المعلم<input value={loginName} onChange={(e) => { setLoginName(e.target.value); setLoginError(""); }} autoComplete="username" autoFocus required placeholder="اكتب اسم المعلم" /></label>
            <label>الرقم السري<span className="bridge-password"><input type={showPassword ? "text" : "password"} value={loginPassword} onChange={(e) => { setLoginPassword(e.target.value); setLoginError(""); }} autoComplete="current-password" required placeholder="اكتب الرقم السري" /><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "إخفاء" : "إظهار"}</button></span></label>
            {loginError && <p className="bridge-login-error" role="alert">{loginError}</p>}
            <button className="bridge-login-submit" disabled={loginBusy || !loginName.trim() || !loginPassword}>{loginBusy ? "جارٍ فتح مركز الاتصالات…" : "دخول مركز الاتصالات"}</button>
            <small>ولي الأمر لا يدخل هنا؛ تصله الرسالة واتساب فقط.</small>
          </form>
        </section>
      ) : (
        <>
          <section className="bridge-bar">
            <strong>{teacher ? `أهلًا ${teacher}` : "مركز الاتصالات"}</strong>
            <div className="bridge-subjects">
              {subjects.map((s) => <button key={s.workspaceKey} className={active?.workspaceKey === s.workspaceKey ? "active" : ""} onClick={() => switchSubject(s)}>{s.subjectName} · {s.gradeLabel}</button>)}
            </div>
          </section>

          <section className="bridge-stats">
            <div className="stat blue"><span>الطلاب</span><b>{rows.length}</b></div>
            <div className="stat green"><span>متوسط التحصيل</span><b>{pct(avg)}</b></div>
            <div className="stat red"><span>حالات الغياب والتأخر والهروب</span><b>{cases}</b></div>
            <div className="stat purple"><span>الملاحظات والتنبيهات</span><b>{notesCount}</b></div>
          </section>

          <section className="bridge-tools">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث باسم الطالب…" />
            <select value={cls} onChange={(e) => setCls(e.target.value)}><option value="all">كل الفصول</option>{classes.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            {[["all", "الكل"], ["low", "تحصيل منخفض"], ["absent", "عنده غياب/هروب"], ["notes", "عنده ملاحظات"], ["nophone", "بلا رقم ولي أمر"]].map(([v, l]) => <button key={v} className={filter === v ? "active" : ""} onClick={() => setFilter(v)}>{l}</button>)}
            <span>{shown.length} طالبًا</span>
          </section>

          <section className="bridge-grid">
            {busy && <p className="bridge-empty">جارٍ تحميل طلاب المادة…</p>}
            {!busy && !shown.length && <p className="bridge-empty">لا يوجد طلاب مطابقون في هذه المادة.</p>}
            {shown.map((r) => (
              <article className="student-card" key={r.code}>
                <div className="card-head">
                  <div><strong>{r.name}</strong><small>{r.className} · {active?.subjectName}</small></div>
                  <div className={`ring ${tone(r.grade.percentage)}`}><b>{pct(r.grade.percentage)}</b><small>التحصيل</small></div>
                </div>
                <div className="bar"><i style={{ width: `${Math.min(100, r.grade.percentage)}%` }} /></div>
                <div className="card-nums">
                  <span>الدرجة <b>{r.grade.earned}/{r.grade.maximum}</b></span>
                  <span>الحضور <b>{pct(r.attendance.percentage)}</b></span>
                  <span>اكتمال الرصد <b>{pct(r.grade.completion)}</b></span>
                </div>
                <div className="cases">
                  <span className="ok">حاضر {r.attendance.present}</span><span className="bad">غائب {r.attendance.absent}</span>
                  <span className="warn">متأخر {r.attendance.late}</span><span className="bad">هروب {r.attendance.escaped}</span><span>استئذان {r.attendance.excused}</span>
                </div>
                {!!r.grade.sections.length && <div className="sections">{r.grade.sections.slice(0, 4).map((s) => <span key={s.label}>{s.label} <b>{pct(s.percentage)}</b></span>)}</div>}
                <div className="card-notes">
                  {[...r.notes, ...r.alerts].slice(-2).map((n, i) => <p key={i}>📝 {n.message || n.label}</p>)}
                  {!r.notes.length && !r.alerts.length && <p className="muted">لا ملاحظات مسجلة في المادة.</p>}
                </div>
                <div className="card-actions">
                  <select value={msgType[r.code] || "summary"} onChange={(e) => setMsgType({ ...msgType, [r.code]: e.target.value })}>
                    <option value="summary">رسالة ملخص التحصيل</option><option value="note">رسالة آخر ملاحظة</option><option value="cases">رسالة الحالات</option>
                  </select>
                  <button className="wa" disabled={!hasPhone[r.code]} onClick={() => sendWhatsApp(r)}><svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.3Z"/></svg>{hasPhone[r.code] ? " إرسال واتساب لولي الأمر" : " واتساب: الرقم غير مسجل بعد"}</button>
                </div>
              </article>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
