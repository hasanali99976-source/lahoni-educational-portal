"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import AdminOverview from "./admin-overview";
import "./admin-rebuild.css";
import "./admin-login-current.css";

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit = {}, timeout = 10000) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeout);
  try { return await fetch(input, { ...init, signal: controller.signal, cache: "no-store", credentials: "same-origin" }); }
  finally { window.clearTimeout(timer); }
}

type AdminLoginIcon = "home" | "user" | "students" | "teachers" | "link" | "arrow" | "building";
function AdminLoginIcon({ name }: { name: AdminLoginIcon }) {
  const paths: Record<AdminLoginIcon, React.ReactNode> = {
    home: <><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-6h6v6"/></>,
    user: <><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></>,
    students: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5v1"/></>,
    teachers: <><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 22h8M12 18v4m-4-11 3 3 5-6"/></>,
    link: <><rect x="9" y="3" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/><path d="M12 9v3M6 15v-3h12v3"/></>,
    arrow: <><path d="M20 12H4m7-7-7 7 7 7"/></>,
    building: <><path d="m3 10 9-6 9 6M4 10h16M6 10v9m4-9v9m4-9v9m4-9v9M3 20h18"/></>,
  };
  return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

const adminFeatures = [
  { icon: "students", title: "الطلاب والفصول", detail: "البيانات ووسائل التواصل", tone: "teal" },
  { icon: "teachers", title: "المعلمون والإسناد", detail: "المواد والصلاحيات", tone: "gold" },
  { icon: "link", title: "مصدر بيانات موحّد", detail: "ترابط جميع البوابات", tone: "blue" },
] as const;

export default function AdminPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [username, setUsername] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const check = useCallback(async () => {
    try { const response = await fetchWithTimeout("/api/auth/admin-session"); setAuthenticated(response.ok); }
    catch { setAuthenticated(false); }
  }, []);

  useEffect(() => { void check(); }, [check]);

  async function login(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetchWithTimeout("/api/auth/admin-name-login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.role !== "admin") { setMessage(data.message || "اسم المدير غير صحيح"); return; }
      window.location.replace("/admin");
    } catch { setMessage("تعذر تسجيل الدخول الآن. حاول مرة أخرى."); }
    finally { setBusy(false); }
  }

  if (authenticated === null) return <main className="admin-current-login" dir="rtl"><div className="acl-scene"/><section className="acl-frame acl-loading"><Image src="/icons/lahooni-identity-320.jpg" alt="بوابة أستاذ لحوني التعليمية" width={72} height={72} priority/><h1>بوابة الإدارة</h1><p>جارٍ التحقق من جلسة الإدارة…</p></section></main>;

  if (!authenticated) return (
    <main className="admin-current-login" dir="rtl">
      <section className="acl-frame">
        <header className="acl-top">
          <Link href="/" className="acl-brand">
            <span className="acl-logos">
              <span className="tahdheeb"><Image src="/icons/altahtheeb-bait-almawhiba-logo.svg" alt="شعار مدارس التهذيب" width={62} height={48}/></span>
              <Image className="acl-avatar" src="/icons/lahooni-identity-320.jpg" alt="شعار بوابة أستاذ لحوني التعليمية" width={48} height={48} priority/>
            </span>
            <span className="acl-brand-copy"><strong>منصة بيت الموهبة والإبداع</strong><small>مدارس التهذيب</small></span>
          </Link>
          <Link className="acl-back" href="/" aria-label="العودة للرئيسية"><AdminLoginIcon name="home"/><span>الرئيسية</span></Link>
        </header>
        <div className="acl-zone">
          <section className="acl-showcase" aria-labelledby="admin-portal-title">
            <div className="acl-hero-copy">
              <h1 id="admin-portal-title">بوابة <em>الإدارة</em></h1>
              <p>المركز الموحّد لإدارة بيانات المدرسة، وتنظيم المعلمين والطلاب والإسناد، وربط البوابات التعليمية.</p>
            </div>
            <div className="acl-tools">
              {adminFeatures.map(feature => (
                <article key={feature.icon} className={`acl-feature acl-feature--${feature.tone}`}>
                  <span className="acl-feature-icon"><AdminLoginIcon name={feature.icon}/></span>
                  <div><strong>{feature.title}</strong><small>{feature.detail}</small></div>
                </article>
              ))}
            </div>
          </section>
          <section className="acl-login-panel">
            <div className="acl-card">
              <div className="acl-card-heading">
                <span className="acl-card-mark"><AdminLoginIcon name="building"/></span>
                <div><h2>تسجيل الدخول</h2><p>مرحبًا بك في مساحة الإدارة المدرسية.</p></div>
              </div>
              <form onSubmit={login} aria-label="تسجيل دخول الإدارة">
                <label htmlFor="admin-login-name">اسم المدير</label>
                <div className="acl-field"><AdminLoginIcon name="user"/><input id="admin-login-name" name="username" value={username} onChange={event => setUsername(event.target.value)} placeholder="أدخل اسم المدير" autoComplete="username" required disabled={busy} aria-invalid={Boolean(message)} aria-describedby={message ? "acl-error" : undefined}/></div>
                {message && <p id="acl-error" className="acl-message" role="alert">{message}</p>}
                <button type="submit" className="acl-submit" disabled={busy} aria-busy={busy}><span>{busy ? "جارٍ الدخول…" : "دخول الإدارة"}</span>{busy ? <span className="acl-spinner" aria-hidden="true"/> : <AdminLoginIcon name="arrow"/>}</button>
              </form>
              <div className="acl-card-note">لإدارة المدرسة والمصرّح لهم فقط.</div>
            </div>
          </section>
        </div>
        <footer className="acl-footer"><b>بوابة أستاذ لحوني التعليمية</b><span className="acl-footer-line" aria-hidden="true"/><span>تنفيذ الأستاذ حسن علي الطويل</span></footer>
      </section>
    </main>
  );

  return <AdminOverview/>;
}
