import Link from "next/link";

const features = [
  { icon: "◈", title: "مساعد ذكي", detail: "تحليل وخطط تعليمية", tone: "gold" },
  { icon: "▣", title: "شهادات الطلاب", detail: "تصميم وإصدار", tone: "blue" },
  { icon: "◇", title: "سجل الانضباط", detail: "ملاحظات وإحالات", tone: "pink" },
  { icon: "▤", title: "متابعة التحصيل", detail: "نتائج وإتقان", tone: "teal" },
  { icon: "♧", title: "إدارة الفصول", detail: "طلاب ومعلمون", tone: "orange" },
  { icon: "▥", title: "تقارير شاملة", detail: "إحصاءات وتحليلات", tone: "purple" },
];

const styles = `
.lahoni-home,.lahoni-home *{box-sizing:border-box}
.lahoni-home{min-height:100dvh;overflow:hidden;color:#123c76;font-family:"Tajawal",Tahoma,Arial,sans-serif;background:radial-gradient(ellipse at 50% 0%,#ffffff 0%,transparent 52%),radial-gradient(ellipse at 0% 45%,#bfe6ff 0%,transparent 42%),radial-gradient(ellipse at 100% 48%,#e4d2ff 0%,transparent 42%),linear-gradient(140deg,#eaf5ff,#f8f3ff 62%,#e4f7ff)}
.lahoni-wrap{position:relative;width:min(1280px,94%);margin:auto;padding:22px 0 34px}
.lahoni-nav{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:13px 22px;border:1px solid #fff;border-radius:28px;background:rgba(255,255,255,.86);box-shadow:0 12px 36px rgba(70,118,181,.13);backdrop-filter:blur(16px)}
.lahoni-brand{display:flex;align-items:center;gap:12px}.lahoni-mark{display:grid;place-items:center;width:56px;height:56px;border-radius:19px;background:linear-gradient(135deg,#1b6ae8,#7835e9);font-size:29px;color:#fff}
.lahoni-brand strong{display:block;font-size:24px;font-weight:900;color:#183d89}.lahoni-brand small{font-size:12px;color:#6480a2}
.lahoni-login{padding:13px 20px;border-radius:16px;text-decoration:none;background:linear-gradient(115deg,#7135e9,#0877e8);color:#fff;font-weight:900;box-shadow:0 7px 18px rgba(68,121,220,.3);white-space:nowrap}
.lahoni-hero{text-align:center;padding:42px 0 24px}
.lahoni-pill{display:inline-block;background:rgba(255,255,255,.9);border:1px solid #fff;padding:9px 24px;border-radius:40px;font-weight:900;color:#1971c9;box-shadow:0 8px 20px rgba(104,151,211,.14)}
.lahoni-hero h1{font-size:clamp(46px,6.5vw,86px);font-weight:1000;letter-spacing:-2px;line-height:1.28;margin:10px 0 5px;background:linear-gradient(90deg,#0a64c4,#5720c5,#135baf);background-clip:text;-webkit-background-clip:text;color:transparent}
.lahoni-hero p{max-width:760px;margin:0 auto;color:#426a9c;font-size:clamp(16px,1.8vw,21px);font-weight:800;line-height:1.85}
.lahoni-main-card{position:relative;display:grid;grid-template-columns:1.05fr .95fr;align-items:center;gap:28px;max-width:980px;margin:28px auto 0;padding:34px;border:2px solid #fff;border-radius:36px;background:linear-gradient(135deg,rgba(166,217,255,.96),rgba(232,248,255,.96) 72%,rgba(233,249,255,.96));box-shadow:0 24px 50px rgba(82,115,197,.24);text-decoration:none;color:#15457f;overflow:hidden;transition:transform .25s,box-shadow .25s}
.lahoni-main-card:hover,.lahoni-main-card:focus-visible{transform:translateY(-6px);box-shadow:0 30px 58px rgba(82,115,197,.3);outline:3px solid #9cb9ff}
.lahoni-main-card:before{content:"";position:absolute;width:280px;height:280px;border-radius:50%;left:-90px;top:-110px;background:rgba(255,255,255,.42)}
.lahoni-card-copy{position:relative;text-align:right}
.lahoni-card-icon{display:grid;place-items:center;width:68px;height:68px;margin-bottom:14px;border-radius:20px;background:rgba(255,255,255,.78);font-size:38px;box-shadow:0 8px 22px rgba(90,105,189,.18)}
.lahoni-card-copy h2{font-size:clamp(32px,4vw,50px);font-weight:1000;margin:0 0 8px}
.lahoni-card-copy p{color:#476b94;font-size:17px;font-weight:750;line-height:1.9;margin:0 0 22px}
.lahoni-card-action{display:flex;align-items:center;justify-content:space-between;background:linear-gradient(105deg,#0069d9,#1b85f5);border-radius:17px;color:#fff;padding:15px 22px;font-size:18px;font-weight:1000;box-shadow:0 8px 18px rgba(42,117,219,.28)}
.lahoni-card-art{position:relative;display:grid;place-items:center;min-height:270px;border-radius:28px;background:radial-gradient(circle at 50% 35%,#fff 0%,rgba(255,255,255,.35) 42%,transparent 72%)}
.lahoni-card-art .cap{font-size:118px;line-height:1;filter:drop-shadow(0 16px 18px rgba(35,83,150,.24))}
.lahoni-card-art .books{position:absolute;bottom:28px;font-size:58px;filter:drop-shadow(0 10px 12px rgba(35,83,150,.2))}
.lahoni-features{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px;margin-top:24px}
.lahoni-feature{border:1px solid #fff;background:rgba(255,255,255,.88);border-radius:23px;padding:17px 8px;text-align:center;box-shadow:0 10px 26px rgba(86,121,181,.12);text-decoration:none;color:#194d98;transition:transform .2s}
.lahoni-feature:hover{transform:translateY(-4px)}
.lahoni-feature i{display:grid;place-items:center;width:45px;height:45px;margin:0 auto 8px;border-radius:14px;font-size:25px;font-style:normal;background:#e5d7ff;color:#6935d3}
.lahoni-feature.blue i{background:#d4e8ff;color:#1672e7}.lahoni-feature.pink i{background:#ffe0f0;color:#df368d}.lahoni-feature.teal i{background:#d2f6f0;color:#008c86}.lahoni-feature.orange i{background:#ffead6;color:#e77812}.lahoni-feature.gold i{background:#fff0c3;color:#c99100}
.lahoni-feature strong{display:block;font-size:14px}.lahoni-feature small{display:block;font-size:11px;margin-top:4px;color:#6381a6}
.lahoni-footer{text-align:center;color:#6480a3;font-size:12px;margin-top:22px}
@media(max-width:900px){.lahoni-features{grid-template-columns:repeat(3,1fr)}}
@media(max-width:680px){.lahoni-wrap{width:94%;padding-top:14px}.lahoni-nav{padding:12px;border-radius:21px}.lahoni-brand strong{font-size:17px}.lahoni-brand small{font-size:10px}.lahoni-mark{width:43px;height:43px;font-size:23px}.lahoni-login{font-size:12px;padding:11px}.lahoni-hero{padding:30px 0 16px}.lahoni-hero h1{letter-spacing:0}.lahoni-main-card{grid-template-columns:1fr;padding:24px;gap:10px}.lahoni-card-copy{text-align:center}.lahoni-card-icon{margin-inline:auto}.lahoni-card-art{min-height:190px;order:-1}.lahoni-card-art .cap{font-size:88px}.lahoni-features{grid-template-columns:repeat(2,1fr)}}
@media(prefers-reduced-motion:reduce){.lahoni-main-card,.lahoni-feature{transition:none}}
`;

export default function HomePage() {
  return (
    <main className="lahoni-home" dir="rtl">
      <style>{styles}</style>
      <div className="lahoni-wrap">
        <header className="lahoni-nav">
          <div className="lahoni-brand">
            <span className="lahoni-mark" aria-hidden="true">🎓</span>
            <span>
              <strong>أستاذ لحوني</strong>
              <small>المنصة التعليمية</small>
            </span>
          </div>
          <Link className="lahoni-login" href="/portal">الدخول إلى البوابة</Link>
        </header>

        <section className="lahoni-hero" aria-label="لحوني التعليمية — الصفحة الرئيسية">
          <span className="lahoni-pill">منصة تعليمية متكاملة</span>
          <h1>بوابة أستاذ لحوني التعليمية</h1>
          <p>منصة رقمية متكاملة تجمع المعلم والطالب والمدرسة في بيئة تعليمية منظمة وآمنة.</p>

          <Link className="lahoni-main-card" href="/portal" aria-label="الدخول إلى بوابة أستاذ لحوني">
            <span className="lahoni-card-copy">
              <span className="lahoni-card-icon" aria-hidden="true">👤</span>
              <h2>بوابة أستاذ لحوني</h2>
              <p>إدارة الطلاب والتحصيل والأنشطة والتقارير وسجلات المتابعة.</p>
              <span className="lahoni-card-action"><span>الدخول إلى البوابة</span><span aria-hidden="true">←</span></span>
            </span>
            <span className="lahoni-card-art" aria-hidden="true">
              <span className="cap">🎓</span>
              <span className="books">📚</span>
            </span>
          </Link>
        </section>

        <section className="lahoni-features" aria-label="خدمات بوابة أستاذ لحوني">
          {features.map((feature) => (
            <Link className={`lahoni-feature ${feature.tone}`} href="/portal" key={feature.title}>
              <i aria-hidden="true">{feature.icon}</i>
              <strong>{feature.title}</strong>
              <small>{feature.detail}</small>
            </Link>
          ))}
        </section>

        <footer className="lahoni-footer">بوابة أستاذ لحوني التعليمية · تعليم أكثر تنظيمًا ومتابعة أكثر أثرًا</footer>
      </div>
    </main>
  );
}
