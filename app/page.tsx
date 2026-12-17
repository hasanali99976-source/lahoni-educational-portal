import Link from "next/link";

const roles = [
  { icon: "👨‍🏫", title: "المعلم", text: "التحضير والمتابعة والتقارير" },
  { icon: "🎓", title: "الطالب", text: "التحصيل والأنشطة والواجبات" },
  { icon: "🏫", title: "المدرسة", text: "الإدارة والتنظيم والمتابعة" },
  { icon: "👨‍👩‍👦", title: "ولي الأمر", text: "الاستئذان والغياب والاطلاع" },
];

export default function Home() {
  return (
    <main className="uni-home" dir="rtl">
      <style>{`
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap');
*{box-sizing:border-box}
.uni-home{height:100dvh;overflow:hidden;display:grid;grid-template-rows:auto 1fr auto auto;font-family:'IBM Plex Sans Arabic',Tahoma,sans-serif;color:#0b3552;background:linear-gradient(100deg,rgba(244,250,251,.94),rgba(238,248,249,.82) 55%,rgba(255,255,255,.72)),url('/lahooni_classroom_background.webp') center/cover}
.uni-top{background:linear-gradient(90deg,#042c4a,#063b5c 55%,#075a7d);color:#fff;display:flex;align-items:center;gap:26px;padding:10px 34px;box-shadow:0 10px 30px rgba(4,44,74,.28);z-index:3}
.uni-brand{display:grid;gap:2px;min-width:max-content}
.uni-brand strong{font-size:25px;line-height:1.25}
.uni-brand span{color:#bfe0ea;font-size:12.5px}
.uni-nav{display:flex;gap:24px;margin-inline-start:18px;font-size:15px;font-weight:600}
.uni-nav a{color:#e8f4f8;text-decoration:none;padding:6px 2px;border-bottom:3px solid transparent}
.uni-nav a:first-child{border-color:#d9b75e;color:#fff}
.uni-nav a:hover{color:#fff;border-color:#d9b75e}
.uni-logos{margin-inline-start:auto;display:flex;align-items:center;gap:12px}
.uni-logos .tahdheeb{background:#fff;border-radius:12px;padding:4px 8px;display:grid;place-items:center}
.uni-logos .tahdheeb img{height:46px;width:auto;display:block}
.uni-logos .lahoni{width:54px;height:54px;object-fit:cover;border-radius:14px;border:2px solid #d9b75e;display:block}
.uni-hero{display:grid;grid-template-columns:1.12fr .88fr;gap:34px;align-items:center;width:min(1500px,96%);margin:auto;padding:18px 10px 8px;min-height:0}
.uni-badge{display:inline-flex;align-items:center;gap:8px;background:#fff;border:1px solid #d7e6ec;border-radius:99px;padding:6px 14px 6px 8px;font-weight:700;color:#075a7d;font-size:14px;box-shadow:0 8px 22px rgba(7,60,90,.08)}
.uni-badge i{font-style:normal;background:linear-gradient(135deg,#b98a1d,#e0b84f);color:#fff;border-radius:99px;padding:4px 10px}
.uni-copy h1{font-size:clamp(44px,5vw,76px);line-height:1.25;margin:14px 0 8px;color:#063b5c;white-space:nowrap}
.uni-copy h1 b{color:#0a7d8c;font-weight:700}
.uni-copy h1 em{font-style:normal;color:#b98a1d}
.uni-copy p{font-size:clamp(17px,1.55vw,23px);line-height:1.9;color:#315d74;margin:0;max-width:680px}
.uni-actions{display:flex;gap:14px;margin-top:20px}
.uni-actions a{text-decoration:none;font-weight:700;font-size:17px;border-radius:99px;padding:13px 30px;display:inline-flex;align-items:center;gap:10px}
.uni-actions .primary{background:linear-gradient(135deg,#0a7d8c,#12a3a0);color:#fff;box-shadow:0 14px 30px rgba(10,125,140,.3)}
.uni-actions .ghost{background:rgba(255,255,255,.85);color:#075a7d;border:1.5px solid #9fc3d2}
.uni-features{display:flex;gap:30px;margin-top:24px}
.uni-features div{display:flex;align-items:center;gap:10px;font-weight:700;color:#315d74;font-size:14.5px;line-height:1.5}
.uni-features i{font-style:normal;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:#0a7d8c;color:#fff;font-size:18px;flex:none}
.uni-roles{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.uni-role{background:rgba(255,255,255,.92);border:1px solid #d7e6ec;border-top:4px solid #0a7d8c;border-radius:18px;padding:18px;display:flex;gap:14px;align-items:center;box-shadow:0 14px 34px rgba(7,60,90,.1)}
.uni-role:nth-child(even){border-top-color:#d9b75e}
.uni-role .ico{width:64px;height:64px;border-radius:50%;display:grid;place-items:center;font-size:32px;background:#e9f4f6;flex:none}
.uni-role:nth-child(even) .ico{background:#faf1d8}
.uni-role h3{margin:0 0 4px;font-size:21px;color:#063b5c}
.uni-role p{margin:0;color:#5b7d8f;font-size:14px;line-height:1.7}
.uni-portals{display:grid;grid-template-columns:1fr 1fr;gap:18px;width:min(1500px,96%);margin:0 auto;padding:6px 10px 4px}
.uni-portal{position:relative;text-decoration:none;border-radius:22px;padding:22px 26px;display:flex;gap:18px;align-items:center;overflow:hidden;transition:transform .25s,box-shadow .25s}
.uni-portal:hover{transform:translateY(-3px)}
.uni-portal.teal{background:linear-gradient(120deg,#075a7d,#0a7d8c 60%,#12a3a0);color:#fff;box-shadow:0 20px 44px rgba(7,90,125,.32)}
.uni-portal.gold{background:linear-gradient(120deg,#fdf6df,#f7ead0);color:#5d4708;border:1px solid #e6cf8f;box-shadow:0 20px 44px rgba(150,115,30,.18)}
.uni-portal .pico{width:84px;height:84px;border-radius:50%;display:grid;place-items:center;font-size:42px;background:rgba(255,255,255,.94);flex:none}
.uni-portal small{display:inline-block;font-weight:700;font-size:12.5px;border-radius:99px;padding:3px 12px;background:rgba(255,255,255,.22)}
.uni-portal.gold small{background:rgba(255,255,255,.75);color:#8a6410}
.uni-portal h2{margin:7px 0 5px;font-size:clamp(27px,2.6vw,40px);line-height:1.3}
.uni-portal p{margin:0;font-size:15.5px;line-height:1.8;opacity:.92}
.uni-chips{display:flex;flex-wrap:wrap;gap:7px;margin-top:11px}
.uni-chips span{font-size:12px;font-weight:700;border-radius:99px;padding:3px 12px;background:rgba(255,255,255,.2)}
.uni-portal.gold .uni-chips span{background:rgba(255,255,255,.8);color:#7a5c10}
.uni-arrow{margin-inline-start:auto;width:56px;height:56px;border-radius:50%;display:grid;place-items:center;font-size:24px;background:#fff;color:#075a7d;flex:none}
.uni-portal.gold .uni-arrow{background:#063b5c;color:#fff}
.uni-footer{display:flex;align-items:center;justify-content:center;gap:14px;padding:10px 16px 13px;color:#416d85;font-size:13.5px;font-weight:600;text-align:center}
.uni-footer b{color:#075a7d}
.uni-footer .dot{color:#d9b75e}
@media(max-width:1100px){.uni-nav{display:none}.uni-copy h1{font-size:clamp(36px,5.4vw,56px)}}
@media(max-width:820px){
.uni-home{height:auto;min-height:100dvh;overflow:visible}
.uni-top{padding:10px 16px;gap:14px}.uni-brand strong{font-size:19px}.uni-brand span{font-size:11px}
.uni-logos .tahdheeb img{height:36px}.uni-logos .lahoni{width:42px;height:42px}
.uni-hero{grid-template-columns:1fr;gap:18px;padding-top:20px}
.uni-copy h1{white-space:normal;font-size:38px}
.uni-features{flex-wrap:wrap;gap:14px}
.uni-portals{grid-template-columns:1fr;padding-bottom:8px}
.uni-portal{padding:18px}.uni-portal .pico{width:64px;height:64px;font-size:32px}.uni-arrow{display:none}
}
@media(max-height:760px) and (min-width:821px){
.uni-hero{padding-top:8px}.uni-copy h1{font-size:clamp(38px,4.2vw,58px);margin:9px 0 4px}
.uni-features{margin-top:14px}.uni-actions{margin-top:13px}.uni-actions a{padding:10px 24px}
.uni-role{padding:13px}.uni-role .ico{width:52px;height:52px;font-size:26px}
.uni-portal{padding:16px 22px}.uni-portal .pico{width:66px;height:66px;font-size:33px}
.uni-footer{padding:7px 16px 9px}
}
`}</style>

      <header className="uni-top">
        <div className="uni-brand">
          <strong>منصة بيت الموهبة والإبداع</strong>
          <span>مدارس التهذيب · منصة تعليمية متكاملة</span>
        </div>
        <nav className="uni-nav" aria-label="أقسام المنصة">
          <a href="#top">الرئيسية</a>
          <a href="#about">عن المنصة</a>
          <a href="#portals">البوابات</a>
          <a href="#portals">الخدمات</a>
        </nav>
        <div className="uni-logos">
          <span className="tahdheeb">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/altahtheeb-bait-almawhiba-logo.svg" alt="شعار مدارس التهذيب" />
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="lahoni" src="/icons/ostadh-lahoni-logo.svg" alt="شعار منصة أستاذ لحوني التعليمية" />
        </div>
      </header>

      <section className="uni-hero" id="about">
        <div className="uni-copy">
          <span className="uni-badge"><i>🎓</i> منصة واحدة تجمع الجميع</span>
          <h1>تعلّم <em>·</em> <b>متابعة</b> <em>·</em> إبداع</h1>
          <p>
            منصة واحدة للتحصيل والتقارير والاستئذان والغياب،
            <br />
            بشراكة الأسرة والمدرسة.
          </p>
          <div className="uni-actions">
            <a className="primary" href="#portals">استكشف البوابات ←</a>
            <Link className="ghost" href="/portal">دخول المنصة</Link>
          </div>
          <div className="uni-features">
            <div><i>👥</i> شراكة فاعلة<br />بين الجميع</div>
            <div><i>📊</i> متابعة دقيقة<br />للتحصيل</div>
            <div><i>🛡️</i> بيئة تعليمية<br />آمنة ومنظمة</div>
          </div>
        </div>

        <div className="uni-roles">
          {roles.map((role) => (
            <article className="uni-role" key={role.title}>
              <span className="ico" aria-hidden="true">{role.icon}</span>
              <div>
                <h3>{role.title}</h3>
                <p>{role.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="uni-portals" id="portals">
        <Link className="uni-portal teal" href="/portal">
          <span className="pico" aria-hidden="true">🎓</span>
          <div>
            <small>بوابة التعليم والمتابعة</small>
            <h2>المعلم والطالب</h2>
            <p>الدخول إلى منصة لحوني: الطلاب والتحصيل والأنشطة والتقارير والمتابعة.</p>
            <span className="uni-chips"><span>التحصيل</span><span>التقارير</span><span>الأنشطة</span><span>المتابعة</span></span>
          </div>
          <span className="uni-arrow" aria-hidden="true">←</span>
        </Link>

        <Link className="uni-portal gold" href="/leave-requests">
          <span className="pico" aria-hidden="true">🏫</span>
          <div>
            <small>بوابة التواصل المباشر</small>
            <h2>جسر الأسرة والمعلم</h2>
            <p>تواصل مباشر بين معلم المادة وولي الأمر حول الغياب والهروب والتأخير والملاحظات والدرجات، ورد ولي الأمر عليها.</p>
            <span className="uni-chips"><span>الغياب</span><span>الهروب</span><span>التأخير</span><span>الملاحظات</span><span>الدرجات</span></span>
          </div>
          <span className="uni-arrow" aria-hidden="true">←</span>
        </Link>
      </section>

      <footer className="uni-footer">
        <span>مدارس التهذيب</span>
        <span className="dot">◆</span>
        <span>منصة أستاذ لحوني التعليمية</span>
        <span className="dot">◆</span>
        <span>تنفيذ <b>الأستاذ حسن علي الطويل</b></span>
      </footer>
    </main>
  );
}
