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

const adminQuickTasks = [
  ["الطلاب", "إضافة · نقل · تقارير"],
  ["الفصول والمواد", "تنظيم · إسناد"],
  ["المعلمون", "إسناد · صلاحيات"],
  ["الجدول الدراسي", "الحصص والفصول"],
  ["الاختبارات والواجبات", "إعداد ومتابعة"],
  ["التقارير", "حضور · تحصيل · إتقان"],
  ["المرشد الطلابي", "الإحالات والتواصل"],
  ["إعدادات النظام", "البيانات والصلاحيات"],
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

  if (!authenticated) return <main className="admin-current-login" dir="rtl"><div className="acl-scene"/><section className="acl-frame">
    <header className="acl-top"><Link href="/" className="acl-brand"><span><strong>منصة بيت الموهبة والإبداع</strong><small>بوابة الإدارة · مدارس التهذيب</small></span></Link><span className="acl-logos"><span className="tahdheeb">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/icons/altahtheeb-bait-almawhiba-logo.svg" alt="شعار مدارس التهذيب" /></span><Image src="/icons/lahooni-identity-320.jpg" alt="شعار منصة أستاذ لحوني التعليمية" width={46} height={46} priority/></span><Link className="acl-back" href="/">العودة للرئيسية</Link></header>
    <section className="acl-zone">
      <aside className="acl-showcase"><span className="acl-kicker">🗂️ ترتيب الأسماء وجمع المعلومات</span><h1>بوابة <b>الإدارة</b></h1><p className="acl-points">أسماء الطلاب <em>·</em> المعلمون المساندون <em>·</em> المعلومات</p></aside>
      <section className="acl-card"><span className="acl-card-logos"><span className="tahdheeb">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/icons/altahtheeb-bait-almawhiba-logo.svg" alt="شعار مدارس التهذيب" /></span><Image src="/icons/lahooni-identity-320.jpg" alt="شعار منصة أستاذ لحوني التعليمية" width={56} height={56} priority/></span><small>بوابة الإدارة</small><h2>مرحبًا بك</h2><p>سجّل دخولك للوصول إلى لوحة الإدارة.</p><form onSubmit={login}><label>اسم المدير<input value={username} onChange={event => setUsername(event.target.value)} placeholder="اسم المدير" autoComplete="username" autoFocus required /></label>{message && <p className="acl-message">{message}</p>}<button disabled={busy}>{busy ? "جارٍ الدخول…" : "دخول الإدارة"}</button></form></section>
    </section>
    <footer className="acl-footer"><b>بوابة أستاذ لحوني التعليمية</b><span>إدارة موحدة · متابعة أسرع · صلاحيات منظمة</span></footer>
  </section></main>;

  return <AdminOverview/>;
}
