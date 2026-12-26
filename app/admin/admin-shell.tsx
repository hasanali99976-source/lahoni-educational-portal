"use client";

import Image from "next/image";
import Link from "next/link";
import { preload } from "react-dom";
import { usePathname } from "next/navigation";
import { useState } from "react";

const tabs = [
  { href: "/admin", label: "نظرة عامة", matches: (path: string) => path === "/admin" },
  { href: "/admin/students?stage=secondary", label: "الطلاب والفصول", matches: (path: string) => /^\/admin\/(students|school-stages|structure|middle-school)(\/|$)/.test(path) },
  { href: "/admin/teachers", label: "إسناد المعلمين", matches: (path: string) => path.startsWith("/admin/teachers") },
  { href: "/admin/daily-absence", label: "الغياب اليومي", matches: (path: string) => path.startsWith("/admin/daily-absence") },
  { href: "/admin/student-audit", label: "فحص السجلات", matches: (path: string) => path.startsWith("/admin/student-audit") },
];

function ExitIcon() {
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5m6-4 5-4-5-4m5 4H9"/></svg>;
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  preload("/admin-theme-background.svg", { as: "image", fetchPriority: "high" });
  const pathname = usePathname();
  const isOverview = pathname === "/admin";
  const [leaving, setLeaving] = useState(false);
  async function logout() {
    if (leaving) return;
    setLeaving(true);
    await fetch("/api/auth/logout", { method: "POST", cache: "no-store" }).catch(() => undefined);
    window.location.assign("/admin");
  }
  return (
    <div className="a26 adm-workspace" dir="rtl">
      <header className="adm-workspace-header">
        <Link href="/admin" prefetch={false} className="adm-workspace-brand">
          <span className="adm-workspace-logos">
            <span className="adm-workspace-school"><Image src="/icons/altahtheeb-bait-almawhiba-logo.svg" alt="شعار مدارس التهذيب" width={62} height={48}/></span>
            <Image className="adm-workspace-character" src="/icons/lahooni-identity-320.jpg" alt="شعار بوابة أستاذ لحوني التعليمية" width={46} height={46}/>
          </span>
          <span className="adm-workspace-brandcopy"><strong>بوابة الإدارة</strong><small>منصة بيت الموهبة والإبداع · مدارس التهذيب</small></span>
        </Link>
        <div className="adm-workspace-actions">
          <span className="adm-workspace-person"><small>مدير البوابة</small><strong>أ. حسن علي الطويل</strong></span>
          <Link href="/" prefetch={false} className="adm-workspace-home">المنصة</Link>
          <button type="button" onClick={logout} disabled={leaving} className="adm-workspace-logout"><ExitIcon/><span>{leaving ? "جارٍ الخروج…" : "خروج"}</span></button>
        </div>
      </header>
      {!isOverview && (
        <nav className="adm-workspace-nav" aria-label="أقسام الإدارة">
          {tabs.map(tab => (
            <Link key={tab.href} href={tab.href} prefetch={false} aria-current={tab.matches(pathname) ? "page" : undefined} className={tab.matches(pathname) ? "active" : undefined}>{tab.label}</Link>
          ))}
        </nav>
      )}
      <section className={`a26-main adm-workspace-main${isOverview ? " is-overview" : ""}`}>
        <div className="a26-work">{children}</div>
      </section>
    </div>
  );
}
