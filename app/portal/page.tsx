export const metadata = { title: "بوابة المعلم والطالب" };
import Link from "next/link";

const tabs = [
  { href: "/admin", icon: "🏛️", label: "إدارة المنصة", title: "الإدارة", text: "الطلاب والفصول والمعلمون والإسناد والتقارير العامة.", chips: ["الطلاب", "المعلمون", "التقارير"], cls: "admin" },
  { href: "/teacher", icon: "👨‍🏫", label: "مساحة عمل المعلم", title: "المعلم", text: "الجدول والحضور والتحصيل والتقارير والمتابعة اليومية للطلاب.", chips: ["المتابعة", "الحضور", "التحصيل"], cls: "teacher" },
  { href: "/student", icon: "🎓", label: "مساحة الطالب", title: "الطالب", text: "الحضور والنتائج والاختبارات والمتابعة الأكاديمية وشهادات الإنجاز.", chips: ["النتائج", "الحضور", "الشهادات"], cls: "student" },
];

export default function PortalPage() {
  return (
    <main className="ts-home" dir="rtl">
      <style>{`
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap');
*{box-sizing:border-box}
.ts-home{min-height:100dvh;display:flex;flex-direction:column;overflow-x:hidden;animation:tsDrift 26s ease-in-out infinite alternate;font-family:'IBM Plex Sans Arabic',Tahoma,sans-serif;color:#0b3552;background:linear-gradient(180deg,rgba(247,251,252,.30),rgba(240,248,249,.14) 50%,rgba(248,251,251,.34)),url('/classroom-work-background.svg') center/cover}
.ts-top{background:linear-gradient(100deg,#021f36,#063b5c 40%,#0a7d8c 115%);color:#fff;display:flex;align-items:center;gap:26px;padding:10px 34px;border-bottom:2px solid #d9b75e;border-radius:0 0 22px 22px;box-shadow:0 16px 40px rgba(4,44,74,.38),inset 0 1px 0 rgba(255,255,255,.18);position:relative;overflow:hidden;z-index:3}
.ts-top::after{content:'';position:absolute;inset:0;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.14) 50%,transparent 65%);transform:translateX(130%);animation:tsSheen 7s ease-in-out infinite;pointer-events:none}
@keyframes tsSheen{0%,55%{transform:translateX(130%)}85%,100%{transform:translateX(-130%)}}
@keyframes tsDrift{from{background-position:center 42%}to{background-position:center 58%}}
.ts-brand{display:grid;gap:2px;min-width:max-content}.ts-brand strong{font-size:22px;line-height:1.25}.ts-brand span{color:#bfe0ea;font-size:12.5px}
.ts-nav{display:flex;gap:10px;margin-inline-start:18px;font-size:15px;font-weight:600}.ts-nav a{color:#dceef4;text-decoration:none;padding:7px 16px;border-radius:99px;transition:background .25s,color .25s}.ts-nav a.active{background:rgba(217,183,94,.22);color:#fff;box-shadow:inset 0 0 0 1px rgba(217,183,94,.55)}.ts-nav a:hover{color:#fff;background:rgba(255,255,255,.14)}
.ts-logos{margin-inline-start:auto;display:flex;align-items:center;gap:12px}.ts-logos .tahdheeb{background:#fff;border-radius:12px;padding:4px 8px;display:grid;place-items:center}.ts-logos .tahdheeb img{height:40px;width:auto;display:block}.ts-logos .lahoni{width:46px;height:46px;object-fit:cover;border-radius:14px;border:2px solid #d9b75e;display:block}
.ts-wrap{width:min(1080px,94%);margin:auto;padding:20px 10px 12px;text-align:center;position:relative;z-index:1}
.ts-badge{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.62);backdrop-filter:blur(8px);border:1px solid #d7e6ec;border-radius:99px;padding:6px 14px 6px 8px;font-weight:700;color:#075a7d;font-size:14px;box-shadow:0 8px 22px rgba(7,60,90,.08)}.ts-badge i{font-style:normal;background:linear-gradient(135deg,#b98a1d,#e0b84f);color:#fff;border-radius:99px;padding:4px 10px}
.ts-copy h1{font-size:clamp(38px,4.2vw,58px);line-height:1.3;margin:14px 0 6px;color:#063b5c;white-space:nowrap;text-shadow:0 2px 18px rgba(255,255,255,.85)}.ts-copy h1 b{color:#0a7d8c}.ts-copy h1 em{font-style:normal;color:#b98a1d}
.ts-copy p{font-size:clamp(17px,1.55vw,22px);line-height:1.9;color:#315d74;margin:0;max-width:820px}
.ts-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:26px}
.ts-tab{position:relative;text-decoration:none;border-radius:20px;padding:22px 18px;display:grid;justify-items:center;text-align:center;gap:12px;overflow:hidden;transition:transform .25s,box-shadow .25s;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.45)}
.ts-tab:hover{transform:translateY(-4px)}
.ts-tab.admin{background:linear-gradient(150deg,rgba(4,44,74,.88),rgba(7,90,125,.82));color:#fff;box-shadow:0 20px 44px rgba(4,44,74,.32)}
.ts-tab.teacher{background:linear-gradient(150deg,rgba(7,90,125,.86),rgba(10,125,140,.82) 60%,rgba(18,163,160,.80));color:#fff;box-shadow:0 20px 44px rgba(7,90,125,.32)}
.ts-tab.student{background:linear-gradient(150deg,rgba(253,246,223,.82),rgba(247,234,208,.76));color:#5d4708;border:1px solid #e6cf8f;box-shadow:0 20px 44px rgba(150,115,30,.18)}
.ts-tab .ico{width:62px;height:62px;border-radius:50%;display:grid;place-items:center;font-size:31px;animation:tsBob 4s ease-in-out infinite;background:rgba(255,255,255,.95)}
.ts-tab small{display:inline-block;width:max-content;font-weight:700;font-size:12.5px;border-radius:99px;padding:3px 12px;background:rgba(255,255,255,.22)}
.ts-tab.student small{background:rgba(255,255,255,.78);color:#8a6410}
.ts-tab h2{margin:0;font-size:clamp(24px,2.1vw,30px);line-height:1.3}
.ts-tab p{margin:0;font-size:15.5px;line-height:1.85;opacity:.94}
.ts-chips{display:flex;flex-wrap:wrap;gap:7px;justify-content:center}.ts-chips span{font-size:12px;font-weight:700;border-radius:99px;padding:3px 12px;background:rgba(255,255,255,.2)}
.ts-tab.student .ts-chips span{background:rgba(255,255,255,.82);color:#7a5c10}
.ts-enter{margin-top:2px;display:flex;align-items:center;gap:12px;font-weight:700;font-size:14.5px}.ts-enter b{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-size:22px;background:#fff;color:#075a7d}
.ts-tab.student .ts-enter b{background:#063b5c;color:#fff}
.ts-footer{display:flex;align-items:center;justify-content:center;gap:14px;padding:12px 16px 16px;color:#416d85;font-size:13.5px;font-weight:600;text-align:center;flex-wrap:wrap}.ts-footer b{color:#075a7d}.ts-footer .dot{color:#d9b75e}
@keyframes tsBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes tsRise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
.ts-copy{animation:tsRise .8s ease both}.ts-tabs{animation:tsRise .8s .18s ease both}
.ts-tab.teacher .ico{animation-delay:.7s}.ts-tab.student .ico{animation-delay:1.4s}
.ts-tab::after{content:'';position:absolute;inset:0;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.26) 50%,transparent 70%);transform:translateX(120%);transition:transform .9s ease;pointer-events:none}
.ts-tab:hover::after{transform:translateX(-120%)}
.ts-home::before{content:'';position:fixed;width:340px;height:340px;border-radius:50%;background:radial-gradient(circle,rgba(217,183,94,.32),transparent 65%);top:12%;inset-inline-start:-90px;filter:blur(6px);animation:tsOrb 11s ease-in-out infinite alternate;pointer-events:none;z-index:0}
.ts-home::after{content:'';position:fixed;width:380px;height:380px;border-radius:50%;background:radial-gradient(circle,rgba(10,125,140,.28),transparent 65%);bottom:6%;inset-inline-end:-110px;filter:blur(6px);animation:tsOrb 13s 2s ease-in-out infinite alternate-reverse;pointer-events:none;z-index:0}
@keyframes tsOrb{from{transform:translateY(-24px) scale(1)}to{transform:translateY(30px) scale(1.12)}}
.ts-copy{position:relative}
.ts-copy::before{content:'✦ ✧ ✦';position:absolute;top:2px;inset-inline-start:6%;color:rgba(185,138,29,.55);font-size:15px;letter-spacing:26px;animation:tsBob 5s ease-in-out infinite;pointer-events:none}
.ts-copy::after{content:'✧ ✦';position:absolute;bottom:0;inset-inline-end:5%;color:rgba(10,125,140,.5);font-size:14px;letter-spacing:22px;animation:tsBob 6s 1s ease-in-out infinite;pointer-events:none}
.ts-footer{position:relative;z-index:1}
@media(prefers-reduced-motion:reduce){.ts-home,.ts-copy,.ts-tabs,.ts-tab .ico,.ts-top::after,.ts-home::before,.ts-home::after,.ts-copy::before,.ts-copy::after{animation:none}}
@media(max-width:1100px){.ts-top{flex-wrap:wrap;gap:10px}.ts-nav{order:3;width:100%;margin:0;justify-content:center;flex-wrap:wrap}.ts-tabs{grid-template-columns:repeat(3,minmax(0,1fr))}.ts-tab{min-height:0}}
@media(max-width:700px){.ts-tabs{grid-template-columns:1fr}.ts-wrap{padding-block:20px}.ts-top{border-radius:0 0 15px 15px}.ts-nav{gap:4px}.ts-nav a{font-size:13px;padding:5px 9px}.ts-brand{min-width:0;flex:1}.ts-brand strong{line-height:1.4}.ts-copy h1{white-space:normal}.ts-footer{gap:7px}}
@media(max-width:820px){.ts-top{padding:10px 16px;gap:14px}.ts-brand strong{font-size:19px}.ts-brand span{font-size:11px}.ts-logos .tahdheeb img{height:36px}.ts-logos .lahoni{width:42px;height:42px}.ts-copy h1{font-size:38px}.ts-tab{padding:20px}.ts-tab .ico{width:64px;height:64px;font-size:32px}}
      `}</style>

      <header className="ts-top">
        <div className="ts-brand"><strong>منصة بيت الموهبة والإبداع</strong><span>تابعة لبوابة أستاذ لحوني التعليمية</span></div>
        <nav className="ts-nav" aria-label="التنقل الرئيسي">
          <Link href="/">الرئيسية</Link>
          <Link href="/portal" className="active">المعلم والطالب</Link>
          <Link href="/leave-requests" prefetch={false}>جسر الأسرة والمعلم</Link>
        </nav>
        <div className="ts-logos">
          <span className="tahdheeb"><img src="/icons/altahtheeb-bait-almawhiba-logo.svg" alt="شعار مدارس التهذيب بيت الموهبة والإبداع" /></span>
          <img className="lahoni" src="/icons/bait-almawhiba-192.png" alt="شعار بوابة أستاذ لحوني التعليمية" />
        </div>
      </header>

      <section className="ts-wrap">
        <div className="ts-copy">
          <span className="ts-badge"><i>🎓</i> اختر تبويب الدخول</span>
          <h1>بوابة <b>المعلم</b> و<em>الطالب</em></h1>
        </div>

        <nav className="ts-tabs" aria-label="تبويبات بوابة المعلم والطالب">
          {tabs.map((tab) => (
            <Link key={tab.href} href={tab.href} className={`ts-tab ${tab.cls}`}>
              <span className="ico" aria-hidden="true">{tab.icon}</span>
              <h2>{tab.title}</h2>
              <span className="ts-chips">{tab.chips.map((chip) => <span key={chip}>{chip}</span>)}</span>
              <span className="ts-enter">دخول بوابة {tab.title}<b aria-hidden="true">←</b></span>
            </Link>
          ))}
        </nav>
      </section>

      <footer className="ts-footer">
        <span>مدارس التهذيب</span><span className="dot">◆</span>
        <span>منصة بيت الموهبة والإبداع · بوابة أستاذ لحوني التعليمية</span><span className="dot">◆</span>
        <span>تنفيذ <b>الأستاذ حسن علي الطويل</b></span>
      </footer>
    </main>
  );
}
