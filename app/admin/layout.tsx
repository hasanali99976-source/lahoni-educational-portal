"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type IconName = "home" | "students" | "teachers" | "absence" | "leave" | "audit" | "school";

const nav: Array<{ href: string; label: string; note: string; icon: IconName; group: string }> = [
  { href: "/admin", label: "نظرة عامة", note: "مؤشرات المدرسة والمهام", icon: "home", group: "الرئيسية" },
  { href: "/admin/school-stages", label: "الطلاب والفصول", note: "المراحل والصفوف والقوائم", icon: "students", group: "بيانات المدرسة" },
  { href: "/admin/teachers", label: "المعلمون والإسناد", note: "الحسابات والمواد والصلاحيات", icon: "teachers", group: "بيانات المدرسة" },
  { href: "/school", label: "مركز المدرسة", note: "السجل المدرسي الموحد", icon: "school", group: "بيانات المدرسة" },
  { href: "/admin/daily-absence", label: "الغياب اليومي", note: "رصد الغياب والمسؤول عنه", icon: "absence", group: "المتابعة اليومية" },
  { href: "/leave-requests", label: "الاستئذان والغياب", note: "طلبات أولياء الأمور وقراراتها", icon: "leave", group: "المتابعة اليومية" },
  { href: "/admin/student-audit", label: "فحص السجلات", note: "مطابقة الطلاب دون حذف", icon: "audit", group: "الجودة" },
];

function NavIcon({ name }: { name: IconName }) {
  const props = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (name === "home") return <svg {...props}><path d="m3 11 9-8 9 8" /><path d="M5 10v10h14V10M9 20v-6h6v6" /></svg>;
  if (name === "students") return <svg {...props}><path d="M4 20v-1.5A4.5 4.5 0 0 1 8.5 14h3a4.5 4.5 0 0 1 4.5 4.5V20" /><circle cx="10" cy="7.5" r="3.5" /><path d="M16 5.2a3.4 3.4 0 0 1 0 6.6M18 14.7a4.5 4.5 0 0 1 2 3.8V20" /></svg>;
  if (name === "absence") return <svg {...props}><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M8 3v4M16 3v4M3.5 10h17M9 15l2 2 4-4" /></svg>;
  if (name === "leave") return <svg {...props}><path d="M5 4h11l3 3v13H5z" /><path d="M16 4v4h4M8.5 13h7M8.5 17h4" /></svg>;
  if (name === "audit") return <svg {...props}><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5M8 10.5l1.8 1.8L13.5 8" /></svg>;
  if (name === "school") return <svg {...props}><path d="m3 9 9-5 9 5-9 5z" /><path d="M6 11.5V17c3.5 2.5 8.5 2.5 12 0v-5.5M21 9v6" /></svg>;
  return <svg {...props}><path d="M3.5 5.5h17v11h-17zM8 20h8M12 16.5V20" /><path d="m8 10 2.2 2.2L16 7.5" /></svg>;
}

const styles = `
.a26{--gold:#e5bd62;min-height:100dvh;position:relative;display:grid;grid-template-columns:272px minmax(0,1fr);background:#061923;color:#f7fbfb;font-family:"Tajawal","Segoe UI",Tahoma,Arial,sans-serif}
.a26:before{content:"";position:fixed;inset:0;background:linear-gradient(180deg,rgba(3,18,29,.66),rgba(4,25,37,.86)),url('/teacher-dashboard-bg.png.png') center/cover no-repeat;z-index:0}
.a26 *{box-sizing:border-box}.a26-side,.a26-main{position:relative;z-index:1}
.a26-side{height:100dvh;position:sticky;top:0;padding:20px 14px;display:flex;flex-direction:column;background:rgba(3,27,40,.86);border-left:1px solid rgba(229,189,98,.22);backdrop-filter:blur(10px);overflow-y:auto}
.a26-brand{display:flex;gap:11px;align-items:center;padding:2px 4px 18px;border-bottom:1px solid rgba(229,189,98,.16)}
.a26-brand img{border-radius:14px;border:1px solid rgba(229,189,98,.55)}
.a26-brand small,.a26-user small{display:block;color:#a7bbc1;font-size:11px;font-weight:700}
.a26-brand strong{display:block;margin-top:3px;font-size:15px}
.a26-group{margin:18px 6px 7px;color:#c9a94f;font-size:11px;font-weight:900}
.a26-nav{display:grid;gap:6px}
.a26-nav a{min-height:58px;display:grid;grid-template-columns:40px 1fr;align-items:center;gap:10px;padding:8px 10px;border:1px solid transparent;border-radius:14px;color:#dbe7ea;text-decoration:none;transition:.18s}
.a26-nav a:hover{border-color:rgba(229,189,98,.24);background:rgba(229,189,98,.07);transform:translateX(-2px)}
.a26-nav a.active{border-color:rgba(229,189,98,.46);background:linear-gradient(135deg,rgba(151,104,25,.34),rgba(255,255,255,.05));color:#f7dc8d}
.a26-nav-icon{width:40px;height:40px;display:grid;place-items:center;border-radius:12px;background:rgba(255,255,255,.07);color:#e2c168}
.a26-nav-copy b{display:block;font-size:14px}.a26-nav-copy small{display:block;margin-top:3px;font-size:11px;color:#93abb2;line-height:1.45}
.a26-user{margin-top:auto;padding:14px;border:1px solid rgba(229,189,98,.18);border-radius:15px;background:rgba(255,255,255,.04)}
.a26-user b{display:block;font-size:13px;margin:5px 0 11px}
.a26-user button{width:100%;border:1px solid rgba(229,189,98,.3);border-radius:10px;padding:9px;background:rgba(185,135,53,.14);color:#f1cd72;font-weight:900;cursor:pointer}
.a26-main{min-width:0;padding:20px clamp(16px,3vw,40px) 38px}
.a26-head{min-height:92px;padding:18px 4px;display:flex;align-items:center;justify-content:space-between;gap:18px;border-bottom:1px solid rgba(229,189,98,.18)}
.a26-head small{font-size:12px;color:#ddb95f;font-weight:900}.a26-head h1{margin:5px 0;color:#fff;font-size:30px}.a26-head p{margin:0;color:#a9bfc5;font-size:13px}
.a26-mark{display:flex;align-items:center;gap:8px;padding:9px 13px;border:1px solid rgba(88,202,154,.22);border-radius:999px;background:rgba(36,120,88,.14);color:#9de0c3;font-size:12px;font-weight:900;white-space:nowrap}
.a26-mark:before{content:"";width:8px;height:8px;border-radius:50%;background:#58d6a1}
.a26-work{padding-top:16px}
.a26-gate{min-height:100dvh;display:grid;place-content:center;justify-items:center;gap:10px;background:#061923;color:#e7c568;font-family:"Tajawal",Tahoma,Arial,sans-serif}
.a26-gate img{border-radius:18px}.a26-gate span{font-size:13px;color:#8fa7ae}
@media(max-width:900px){.a26{grid-template-columns:1fr}.a26-side{height:auto;position:relative;padding:12px;overflow:visible}.a26-brand{padding-bottom:11px}.a26-brand img{width:44px;height:44px}.a26-group{display:none}.a26-nav{display:flex;overflow-x:auto;padding:10px 1px 4px}.a26-nav a{flex:0 0 168px;min-height:56px}.a26-user{display:none}.a26-main{padding:10px 12px 28px}.a26-head{min-height:82px;padding:14px 4px}.a26-head h1{font-size:24px}.a26-mark{display:none}}
`;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    fetch("/api/auth/admin-session", { cache: "no-store", credentials: "same-origin" })
      .then((response) => { if (live) setAuthenticated(response.ok); })
      .catch(() => { if (live) setAuthenticated(false); });
    return () => { live = false; };
  }, []);

  if (pathname === "/admin" && authenticated !== true) return <>{children}</>;
  if (authenticated !== true) {
    return (
      <main className="a26-gate" dir="rtl">
        <style>{styles}</style>
        <Image src="/icons/lahooni-identity-320.jpg" alt="بوابة أستاذ لحوني التعليمية" width={76} height={76} />
        <b>بوابة الإدارة</b>
        <span>جارٍ تجهيز مساحة الإدارة…</span>
      </main>
    );
  }

  const current = nav.filter((item) => item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href)).at(-1) || nav[0];

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", cache: "no-store" }).catch(() => undefined);
    window.location.assign("/admin");
  }

  let lastGroup = "";
  return (
    <div className="a26" dir="rtl">
      <style>{styles}</style>
      <aside className="a26-side">
        <div className="a26-brand">
          <Image src="/icons/lahooni-identity-320.jpg" alt="هوية البوابة" width={52} height={52} />
          <div><small>الإدارة المدرسية</small><strong>أستاذ لحوني التعليمية</strong></div>
        </div>
        <nav className="a26-nav" aria-label="أقسام الإدارة">
          {nav.map((item) => {
            const showGroup = item.group !== lastGroup;
            lastGroup = item.group;
            const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
            return (
              <span key={item.href} style={{ display: "contents" }}>
                {showGroup && <span className="a26-group">{item.group}</span>}
                <Link prefetch={false} href={item.href} className={active ? "active" : ""}>
                  <span className="a26-nav-icon"><NavIcon name={item.icon} /></span>
                  <span className="a26-nav-copy"><b>{item.label}</b><small>{item.note}</small></span>
                </Link>
              </span>
            );
          })}
        </nav>
        <div className="a26-user">
          <small>مدير البوابة</small>
          <b>الأستاذ حسن علي الطويل</b>
          <button onClick={logout}>تسجيل الخروج</button>
        </div>
      </aside>
      <section className="a26-main">
        <header className="a26-head">
          <div><small>لوحة الإدارة المدرسية</small><h1>{current.label}</h1><p>{current.note}</p></div>
          <span className="a26-mark">النظام متصل</span>
        </header>
        <main className="a26-work">{children}</main>
      </section>
    </div>
  );
}
