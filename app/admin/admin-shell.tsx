"use client";

import Image from "next/image";
import Link from "next/link";
import { preload } from "react-dom";
import { usePathname } from "next/navigation";
import { useState } from "react";

const tabs = [
  { href: "/admin", label: "نظرة عامة", tone: "blue", icon: "home", matches: (path: string) => path === "/admin" },
  { href: "/admin/students?stage=secondary", label: "الطلاب والفصول", tone: "teal", icon: "students", matches: (path: string) => /^\/admin\/(students|school-stages|structure|middle-school)(\/|$)/.test(path) },
  { href: "/admin/teachers", label: "إسناد المعلمين", tone: "violet", icon: "teachers", matches: (path: string) => path.startsWith("/admin/teachers") },
  { href: "/admin/daily-absence", label: "الغياب اليومي", tone: "amber", icon: "attendance", matches: (path: string) => path.startsWith("/admin/daily-absence") },
  { href: "/admin/student-audit", label: "فحص السجلات", tone: "sky", icon: "audit", matches: (path: string) => path.startsWith("/admin/student-audit") },
];

function TabIcon({name}:{name:string}) {
  return <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {name==="home"?<><path d="m3 10 9-7 9 7v11h-6v-7H9v7H3Z"/></>:name==="students"?<><circle cx="9" cy="7" r="3"/><path d="M3 20v-3a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v3m1-15a3 3 0 0 1 0 6m2 2a5 5 0 0 1 3 4v3"/></>:name==="teachers"?<><rect x="3" y="3" width="18" height="13" rx="2"/><path d="m8 9 3 3 5-6m-4 10v5m-4 0h8"/></>:name==="attendance"?<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5"/></>:<><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2m-6 7h6m-6 4h6"/></>}
  </svg>;
}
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
            <Link key={tab.href} href={tab.href} prefetch={false} aria-current={tab.matches(pathname) ? "page" : undefined} className={`adm-tab ${tab.tone}${tab.matches(pathname) ? " active" : ""}`}><span className="adm-tab-icon"><TabIcon name={tab.icon}/></span><span>{tab.label}</span></Link>
          ))}
        </nav>
      )}
      <section className={`a26-main adm-workspace-main${isOverview ? " is-overview" : ""}`}>
        <div className="a26-work">{children}</div>
      </section>
    </div>
  );
}
