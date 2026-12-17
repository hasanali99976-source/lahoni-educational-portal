export const metadata = { title: "بوابة المعلم والطالب | منصة بيت الموهبة والإبداع" };
import Link from "next/link";

const tabs = [
  { href: "/admin", icon: "🏛️", label: "إدارة المنصة", title: "الإدارة", text: "الطلاب والفصول والمعلمون والإسناد والتقارير العامة.", chips: ["الطلاب", "الفصول", "المعلمون", "التقارير"], cls: "admin" },
  { href: "/teacher", icon: "👨‍🏫", label: "مساحة عمل المعلم", title: "المعلم", text: "الجدول والتحضير والحضور والتحصيل والمتابعة اليومية للطلاب.", chips: ["الجدول", "التحضير", "الحضور", "التحصيل"], cls: "teacher" },
  { href: "/student", icon: "🎓", label: "مساحة الطالب", title: "الطالب", text: "الحضور والنتائج والاختبارات والمتابعة الأكاديمية وشهادات الإنجاز.", chips: ["النتائج", "الحضور", "الاختبارات", "الشهادات"], cls: "student" },
];

export default function PortalPage() {
  return (
    <main className="ts-home" dir="rtl">
      <style>{`
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap');
*{box-sizing:border-box}
.ts-home{min-height:100dvh;display:grid;grid-template-rows:auto 1fr auto;font-family:'IBM Plex Sans Arabic',Tahoma,sans-serif;color:#0b3552;background:linear-gradient(100deg,rgba(244,250,251,.95),rgba(238,248,249,.84) 55%,rgba(255,255,255,.74)),url('/lahooni_classroom_background.webp') center/cover}
.ts-top{background:linear-gradient(90deg,#042c4a,#063b5c 55%,#075a7d);color:#fff;display:flex;align-items:center;gap:26px;padding:10px 34px;box-shadow:0 10px 30px rgba(4,44,74,.28)}
.ts-brand{display:grid;gap:2px;min-width:max-content}.ts-brand strong{font-size:25px;line-height:1.25}.ts-brand span{color:#bfe0ea;font-size:12.5px}
.ts-nav{display:flex;gap:24px;margin-inline-start:18px;font-size:15px;font-weight:600}.ts-nav a{color:#e8f4f8;text-decoration:none;padding:6px 2px;border-bottom:3px solid transparent}.ts-nav a.active{border-color:#d9b75e;color:#fff}.ts-nav a:hover{color:#fff;border-color:#d9b75e}
.ts-logos{margin-inline-start:auto;display:flex;align-items:center;gap:12px}.ts-logos .tahdheeb{background:#fff;border-radius:12px;padding:4px 8px;display:grid;place-items:center}.ts-logos .tahdheeb img{height:46px;width:auto;display:block}.ts-logos .lahoni{width:54px;height:54px;object-fit:cover;border-radius:14px;border:2px solid #d9b75e;display:block}
.ts-wrap{width:min(1500px,96%);margin:auto;padding:26px 10px}
.ts-badge{display:inline-flex;align-items:center;gap:8px;background:#fff;border:1px solid #d7e6ec;border-radius:99px;padding:6px 14px 6px 8px;font-weight:700;color:#075a7d;font-size:14px;box-shadow:0 8px 22px rgba(7,60,90,.08)}.ts-badge i{font-style:normal;background:linear-gradient(135deg,#b98a1d,#e0b84f);color:#fff;border-radius:99px;padding:4px 10px}
.ts-copy h1{font-size:clamp(42px,5vw,72px);line-height:1.25;margin:14px 0 8px;color:#063b5c}.ts-copy h1 b{color:#0a7d8c}.ts-copy h1 em{font-style:normal;color:#b98a1d}
.ts-copy p{font-size:clamp(17px,1.55vw,22px);line-height:1.9;color:#315d74;margin:0;max-width:820px}
.ts-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:30px}
.ts-tab{position:relative;text-decoration:none;border-radius:24px;padding:26px;display:grid;gap:14px;overflow:hidden;transition:transform .25s,box-shadow .25s;min-height:300px}
.ts-tab:hover{transform:translateY(-4px)}
.ts-tab.admin{background:linear-gradient(130deg,#042c4a,#075a7d);color:#fff;box-shadow:0 20px 44px rgba(4,44,74,.32)}
.ts-tab.teacher{background:linear-gradient(130deg,#075a7d,#0a7d8c 60%,#12a3a0);color:#fff;box-shadow:0 20px 44px rgba(7,90,125,.32)}
.ts-tab.student{background:linear-gradient(130deg,#fdf6df,#f7ead0);color:#5d4708;border:1px solid #e6cf8f;box-shadow:0 20px 44px rgba(150,115,30,.18)}
.ts-tab .ico{width:84px;height:84px;border-radius:50%;display:grid;place-items:center;font-size:42px;background:rgba(255,255,255,.95)}
.ts-tab small{display:inline-block;width:max-content;font-weight:700;font-size:12.5px;border-radius:99px;padding:3px 12px;background:rgba(255,255,255,.22)}
.ts-tab.student small{background:rgba(255,255,255,.78);color:#8a6410}
.ts-tab h2{margin:0;font-size:clamp(30px,2.8vw,42px);line-height:1.3}
.ts-tab p{margin:0;font-size:15.5px;line-height:1.85;opacity:.94}
.ts-chips{display:flex;flex-wrap:wrap;gap:7px}.ts-chips span{font-size:12px;font-weight:700;border-radius:99px;padding:3px 12px;background:rgba(255,255,255,.2)}
.ts-tab.student .ts-chips span{background:rgba(255,255,255,.82);color:#7a5c10}
.ts-enter{margin-top:auto;display:flex;align-items:center;justify-content:space-between;font-weight:700;font-size:16px}.ts-enter b{width:50px;height:50px;border-radius:50%;display:grid;place-items:center;font-size:22px;background:#fff;color:#075a7d}
.ts-tab.student .ts-enter b{background:#063b5c;color:#fff}
.ts-footer{display:flex;align-items:center;justify-content:center;gap:14px;padding:12px 16px 16px;color:#416d85;font-size:13.5px;font-weight:600;text-align:center;flex-wrap:wrap}.ts-footer b{color:#075a7d}.ts-footer .dot{color:#d9b75e}
@media(max-width:1100px){.ts-nav{display:none}.ts-tabs{grid-template-columns:1fr}.ts-tab{min-height:0}}
@media(max-width:820px){.ts-top{padding:10px 16px;gap:14px}.ts-brand strong{font-size:19px}.ts-brand span{font-size:11px}.ts-logos .tahdheeb img{height:36px}.ts-logos .lahoni{width:42px;height:42px}.ts-copy h1{font-size:38px}.ts-tab{padding:20px}.ts-tab .ico{width:64px;height:64px;font-size:32px}}
      `}</style>

      <header className="ts-top">
        <div className="ts-brand"><strong>منصة بيت الموهبة والإبداع</strong><span>بوابة المعلم والطالب</span></div>
        <nav className="ts-nav" aria-label="التنقل الرئيسي">
          <Link href="/">الرئيسية</Link>
          <Link href="/portal" className="active">المعلم والطالب</Link>
          <Link href="/leave-requests">جسر الأسرة والمعلم</Link>
        </nav>
        <div className="ts-logos">
          <span className="tahdheeb"><img src="/icons/altahtheeb-bait-almawhiba-logo.svg" alt="شعار مدارس التهذيب بيت الموهبة والإبداع" /></span>
          <img className="lahoni" src="/icons/lahooni-identity-320.jpg" alt="شعار منصة أستاذ لحوني التعليمية" />
        </div>
      </header>

      <section className="ts-wrap">
        <div className="ts-copy">
          <span className="ts-badge"><i>بوابة</i> المعلم والطالب</span>
          <h1>بوابة <b>المعلم</b> و<em>الطالب</em></h1>
          <p>أنت داخل بوابة المعلم والطالب في منصة بيت الموهبة والإبداع. اختر تبويب الدخول المناسب: الإدارة لتنظيم المنصة، والمعلم لعمله اليومي ومتابعة طلابه، والطالب لنتائجه وحضوره ومتابعته الأكاديمية.</p>
        </div>

        <nav className="ts-tabs" aria-label="تبويبات بوابة المعلم والطالب">
          {tabs.map((tab) => (
            <Link key={tab.href} href={tab.href} className={`ts-tab ${tab.cls}`}>
              <span className="ico" aria-hidden="true">{tab.icon}</span>
              <div>
                <small>{tab.label}</small>
                <h2>{tab.title}</h2>
                <p>{tab.text}</p>
              </div>
              <span className="ts-chips">{tab.chips.map((chip) => <span key={chip}>{chip}</span>)}</span>
              <span className="ts-enter">دخول بوابة {tab.title}<b aria-hidden="true">←</b></span>
            </Link>
          ))}
        </nav>
      </section>

      <footer className="ts-footer">
        <span>مدارس التهذيب</span><span className="dot">◆</span>
        <span>منصة أستاذ لحوني التعليمية</span><span className="dot">◆</span>
        <span>تنفيذ <b>الأستاذ حسن علي الطويل</b></span>
      </footer>
    </main>
  );
}
