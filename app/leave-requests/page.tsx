"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import "./leave-requests.css";

type LeaveRequest = {
  id: string; studentCode: string; studentName: string; className: string;
  guardianName: string; guardianPhone: string; type: string; date: string; time: string;
  reason: string; pickupPerson: string; status: string; adminNote: string; createdAt: string;
};
type Absence = { date: string; className: string; status: string };

const typeLabel: Record<string, string> = {
  "early-leave": "استئذان خروج مبكر",
  absence: "إشعار غياب",
  "late-arrival": "تأخر عن الحضور",
};
const statusLabel: Record<string, string> = { pending: "قيد المراجعة", approved: "معتمد", rejected: "مرفوض" };
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export default function LeaveRequestsPage() {
  const [tab, setTab] = useState<"parent" | "admin">("parent");
  const [code, setCode] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [student, setStudent] = useState<{ code: string; name: string; className: string } | null>(null);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [absences, setAbsences] = useState<Absence[]>([]);
  const [adminRequests, setAdminRequests] = useState<LeaveRequest[]>([]);
  const [filter, setFilter] = useState("pending");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ guardianName: "", guardianPhone: "", type: "early-leave", date: today(), time: "", reason: "", pickupPerson: "" });

  const shownAdmin = useMemo(() => adminRequests.filter((item) => filter === "all" || item.status === filter), [adminRequests, filter]);
  const pendingCount = adminRequests.filter((item) => item.status === "pending").length;

  async function loadStudent(event?: FormEvent) {
    event?.preventDefault();
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/leave-requests?code=${encodeURIComponent(code.trim().toUpperCase())}`, { cache: "no-store", headers: { "x-guardian-phone": guardianPhone } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "تعذر تحميل بيانات الطالب");
      setStudent(data.student); setForm((value) => ({ ...value, guardianPhone })); setRequests(data.requests || []); setAbsences(data.absences || []);
    } catch (error) { setMessage(error instanceof Error ? error.message : "تعذر التحميل"); }
    finally { setBusy(false); }
  }

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/leave-requests", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentCode: code.trim().toUpperCase(), ...form }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "تعذر إرسال الطلب");
      setRequests((items) => [data.request, ...items]);
      setForm((value) => ({ ...value, time: "", reason: "", pickupPerson: "" }));
      setMessage("تم إرسال الطلب للمدرسة، وسيظهر قرار الاعتماد هنا.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "تعذر الإرسال"); }
    finally { setBusy(false); }
  }

  async function loadAdmin() {
    setTab("admin"); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/leave-requests", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "يلزم تسجيل دخول الإدارة");
      setAdminRequests(data.requests || []);
    } catch (error) { setMessage(error instanceof Error ? error.message : "تعذر التحميل"); }
    finally { setBusy(false); }
  }

  async function review(item: LeaveRequest, status: string) {
    const adminNote = window.prompt(status === "approved" ? "ملاحظة الاعتماد (اختياري)" : "سبب الرفض أو ملاحظة الإدارة", item.adminNote || "");
    if (adminNote === null) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/leave-requests", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, status, adminNote }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "تعذر حفظ القرار");
      setAdminRequests((items) => items.map((row) => row.id === item.id ? data.request : row));
      setMessage("تم حفظ القرار وسيظهر لولي الأمر.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "تعذر حفظ القرار"); }
    finally { setBusy(false); }
  }

  return (
    <main dir="rtl" className="leave-page">
      <header className="leave-hero">
        <Link href="/portal">← بوابات لحوني التعليمية</Link>
        <span>مدارس التهذيب · لحوني التعليمية</span>
        <h1>جسر الأسرة والمعلم</h1>
        <p>تواصل مباشر بين معلم المادة وولي أمر الطالب حول الغياب والهروب والتأخير والملاحظات والدرجات، ويقدر ولي الأمر يدخل ويرد على ما سجّله المعلم للطالب.</p>
        <div className="leave-tabs">
          <button className={tab === "parent" ? "active" : ""} onClick={() => setTab("parent")}>ولي الأمر</button>
          <button className={tab === "admin" ? "active" : ""} onClick={loadAdmin}>إدارة المدرسة {pendingCount ? `(${pendingCount})` : ""}</button>
        </div>
      </header>

      {message && <p className="leave-message" role="status">{message}</p>}

      {tab === "parent" ? (
        <section className="leave-grid">
          <div className="leave-card">
            <h2>بيانات الطالب</h2>
            <form onSubmit={loadStudent} className="leave-form">
              <label>كود الطالب<input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="TH2001" required /></label>
              <label>رقم جوال ولي الأمر المسجل<input inputMode="tel" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} placeholder="05xxxxxxxx" required /></label>
              <button disabled={busy}>{busy ? "جارٍ التحميل…" : "عرض الطالب وطلباته"}</button>
            </form>
            {student && <div className="student-box"><strong>{student.name}</strong><span>{student.className} · {student.code}</span></div>}
            {student && (
              <form onSubmit={submit} className="leave-form">
                <h3>طلب جديد</h3>
                <label>اسم ولي الأمر<input value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} required /></label>
                <label>رقم الجوال<input inputMode="tel" value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} required /></label>
                <label>نوع الطلب<select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                  <option value="early-leave">استئذان خروج مبكر</option><option value="absence">إشعار غياب</option><option value="late-arrival">تأخر عن الحضور</option>
                </select></label>
                <div className="leave-row">
                  <label>التاريخ<input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required /></label>
                  <label>الوقت<input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} required={form.type === "early-leave"} /></label>
                </div>
                <label>السبب<textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required /></label>
                <label>الشخص الذي سيستلم الطالب<input value={form.pickupPerson} onChange={(e) => setForm({ ...form, pickupPerson: e.target.value })} placeholder="اختياري" /></label>
                <button disabled={busy}>{busy ? "جارٍ الإرسال…" : "إرسال الطلب للمدرسة"}</button>
              </form>
            )}
          </div>

          <div className="leave-card">
            <h2>طلباتي وقرارات المدرسة</h2>
            {!student && <p className="leave-empty">أدخل كود الطالب ورقم جوال ولي الأمر المسجل لعرض الطلبات وسجل الغياب.</p>}
            {student && !requests.length && <p className="leave-empty">لا توجد طلبات سابقة.</p>}
            {requests.map((item) => <RequestCard key={item.id} item={item} />)}
            {student && <><h3>سجل الغياب المرصود</h3>{absences.length ? absences.map((item) => <div className="absence-row" key={`${item.date}-${item.className}`}><span>{item.date}</span><strong>غائب</strong><small>{item.className}</small></div>) : <p className="leave-empty">لا يوجد غياب مرصود في السجلات المتاحة.</p>}</>}
          </div>
        </section>
      ) : (
        <section className="leave-card admin-card">
          <div className="admin-head"><h2>طلبات الاستئذان والغياب</h2><button onClick={loadAdmin} disabled={busy}>تحديث</button></div>
          <div className="leave-filters">
            {[["pending", "قيد المراجعة"], ["approved", "المعتمدة"], ["rejected", "المرفوضة"], ["all", "الكل"]].map(([value, label]) => (
              <button key={value} className={filter === value ? "active" : ""} onClick={() => setFilter(value)}>{label}</button>
            ))}
          </div>
          {!shownAdmin.length && <p className="leave-empty">لا توجد طلبات في هذا التصنيف، أو يلزم تسجيل دخول الإدارة أولًا من <Link href="/admin">بوابة الإدارة</Link>.</p>}
          {shownAdmin.map((item) => (
            <article className="request-card" key={item.id}>
              <RequestBody item={item} showGuardian />
              <div className="request-actions">
                <button className="approve" disabled={busy} onClick={() => review(item, "approved")}>اعتماد</button>
                <button className="reject" disabled={busy} onClick={() => review(item, "rejected")}>رفض</button>
                {item.guardianPhone && <a href={`tel:${item.guardianPhone}`}>اتصال بولي الأمر</a>}
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}

function RequestCard({ item }: { item: LeaveRequest }) {
  return <article className="request-card"><RequestBody item={item} /></article>;
}
function RequestBody({ item, showGuardian = false }: { item: LeaveRequest; showGuardian?: boolean }) {
  return <>
    <div className="request-top"><strong>{typeLabel[item.type] || item.type}</strong><span className={`status ${item.status}`}>{statusLabel[item.status] || item.status}</span></div>
    <p><b>{item.studentName}</b> · {item.className} · {item.studentCode}</p>
    <p>{item.date}{item.time ? ` · الساعة ${item.time}` : ""}</p>
    <p>{item.reason}</p>
    {item.pickupPerson && <p>الاستلام: {item.pickupPerson}</p>}
    {showGuardian && <p>ولي الأمر: {item.guardianName} · {item.guardianPhone}</p>}
    {item.adminNote && <p className="admin-note">ملاحظة المدرسة: {item.adminNote}</p>}
  </>;
}
