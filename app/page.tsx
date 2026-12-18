import Link from "next/link";

const roles = [
  { icon: "👨‍🏫", title: "المعلم", text: "التحضير والتقارير" },
  { icon: "🎓", title: "الطالب", text: "التحصيل والأنشطة" },
  { icon: "🏫", title: "المدرسة", text: "الإدارة والمتابعة" },
  { icon: "👨‍👩‍👦", title: "ولي الأمر", text: "الاستئذان والاطلاع" },
];

export default function Home() {
  return (
    <main className="uni-home" dir="rtl">
      <style>{`
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap');
*{box-sizing:border-box}
@keyframes uniRise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
@keyframes uniDrift{from{background-position:center 42%}to{background-position:center 58%}}
.uni-home{min-height:100dvh;animation:uniDrift 26s ease-in-out infinite alternate;overflow-x:hidden;display:flex;flex-direction:column;font-family:'IBM Plex Sans Arabic',Tahoma,sans-serif;color:#0b3552;background:linear-gradient(180deg,rgba(247,251,252,.28),rgba(240,248,249,.12) 50%,rgba(248,251,251,.32)),url('/school-community-background.svg') center/cover}
.uni-top{background:linear-gradient(100deg,#021f36,#063b5c 40%,#0a7d8c 115%);color:#fff;display:flex;align-items:center;gap:26px;padding:10px 34px;border-bottom:2px solid #d9b75e;border-radius:0 0 22px 22px;box-shadow:0 16px 40px rgba(4,44,74,.38),inset 0 1px 0 rgba(255,255,255,.18);z-index:3;position:relative;overflow:hidden}
.uni-top::after{content:'';position:absolute;inset:0;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.14) 50%,transparent 65%);transform:translateX(130%);animation:uniSheen 7s ease-in-out infinite;pointer-events:none}
@keyframes uniSheen{0%,55%{transform:translateX(130%)}85%,100%{transform:translateX(-130%)}}
.uni-brand{display:grid;gap:2px;min-width:max-content}
.uni-brand strong{font-size:22px;line-height:1.25}
.uni-brand span{color:#bfe0ea;font-size:12.5px}
.uni-nav{display:flex;gap:24px;margin-inline-start:18px;font-size:15px;font-weight:600}
.uni-nav a{color:#dceef4;text-decoration:none;padding:7px 16px;border-radius:99px;transition:background .25s,color .25s}
.uni-nav a:first-child{background:rgba(217,183,94,.22);color:#fff;box-shadow:inset 0 0 0 1px rgba(217,183,94,.55)}
.uni-nav a:hover{color:#fff;background:rgba(255,255,255,.14)}
.uni-logos{margin-inline-start:auto;display:flex;align-items:center;gap:12px}
.uni-logos .tahdheeb{background:rgba(255,255,255,.95);border-radius:13px;padding:4px 9px;box-shadow:0 6px 18px rgba(0,0,0,.25);display:grid;place-items:center}
.uni-logos .tahdheeb img{height:40px;width:auto;display:block}
.uni-logos .lahoni{width:46px;height:46px;object-fit:cover;border-radius:14px;border:2px solid #d9b75e;display:block}
.uni-hero{display:grid;justify-items:center;text-align:center;gap:24px;width:min(1080px,94%);margin:auto auto 0;padding:20px 10px 10px}
.uni-badge{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.6);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.8);border-radius:99px;padding:6px 14px 6px 8px;font-weight:700;color:#075a7d;font-size:14px;box-shadow:0 8px 22px rgba(7,60,90,.08)}
.uni-badge i{font-style:normal;background:linear-gradient(135deg,#b98a1d,#e0b84f);color:#fff;border-radius:99px;padding:4px 10px}
.uni-copy{animation:uniRise .8s ease both}
.uni-copy h1{font-size:clamp(38px,4.2vw,58px);line-height:1.3;margin:14px 0 6px;color:#063b5c;white-space:nowrap;text-shadow:0 2px 18px rgba(255,255,255,.8)}
.uni-slogan{font-size:clamp(19px,1.9vw,26px);font-weight:700;color:#0a7d8c;letter-spacing:.5px;margin-bottom:8px}
.uni-slogan em{font-style:normal;color:#b98a1d}
.uni-copy h1 b{color:#0a7d8c;font-weight:700}
.uni-copy h1 em{font-style:normal;color:#b98a1d}
.uni-slogan::after{content:'';display:block;width:180px;height:3px;margin:12px auto 0;border-radius:99px;background:linear-gradient(90deg,transparent,#0a7d8c,#d9b75e,transparent);background-size:200% 100%;animation:uniLine 4s linear infinite}
@keyframes uniLine{to{background-position:-200% 0}}
.uni-copy p{font-size:clamp(16px,1.4vw,20px);line-height:1.95;color:#4a7186;margin:0 auto;max-width:720px}
.uni-actions{display:flex;gap:14px;margin-top:20px}
.uni-actions a{text-decoration:none;font-weight:700;font-size:17px;border-radius:99px;padding:13px 30px;display:inline-flex;align-items:center;gap:10px}
.uni-actions .primary{background:linear-gradient(135deg,#0a7d8c,#12a3a0);color:#fff;box-shadow:0 14px 30px rgba(10,125,140,.3)}
.uni-actions .ghost{background:rgba(255,255,255,.85);color:#075a7d;border:1.5px solid #9fc3d2}
.uni-features{display:flex;gap:30px;margin-top:24px}
.uni-features div{display:flex;align-items:center;gap:10px;font-weight:700;color:#315d74;font-size:14.5px;line-height:1.5}
.uni-features i{font-style:normal;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:#0a7d8c;color:#fff;font-size:18px;flex:none}
.uni-roles{animation:uniRise .8s .15s ease both;display:grid;grid-template-columns:repeat(4,1fr);gap:14px;width:100%}
.uni-role{background:rgba(255,255,255,.52);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.75);border-radius:15px;padding:11px 12px;display:grid;justify-items:center;gap:8px;text-align:center;box-shadow:0 10px 28px rgba(7,60,90,.10)}
.uni-role{transition:transform .25s,background .25s}.uni-role:hover{transform:translateY(-4px);background:rgba(255,255,255,.72)}
.uni-role .ico{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-size:22px;background:#eef6f8}
.uni-role:nth-child(even) .ico{background:#faf1d8}
.uni-role h3{margin:0;font-size:16.5px;color:#063b5c}
.uni-role p{margin:0;color:#5f7f93;font-size:11.5px;line-height:1.7}
.uni-portals{animation:uniRise .8s .3s ease both;display:grid;grid-template-columns:1fr 1fr;gap:18px;width:min(1080px,94%);margin:0 auto auto;padding:18px 10px 12px}
.uni-portal{position:relative;text-decoration:none;border-radius:18px;padding:15px 20px;display:flex;gap:15px;align-items:center;overflow:hidden;transition:transform .25s,box-shadow .25s}
.uni-portal:hover{transform:translateY(-3px)}
.uni-portal.teal{background:linear-gradient(120deg,rgba(7,90,125,.86),rgba(10,125,140,.82) 60%,rgba(18,163,160,.80));backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.35);color:#fff;box-shadow:0 12px 30px rgba(7,90,125,.22)}
.uni-portal.gold{background:linear-gradient(120deg,rgba(253,246,223,.78),rgba(247,234,208,.72));backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);color:#5d4708;border:1px solid rgba(230,207,143,.8);box-shadow:0 12px 30px rgba(150,115,30,.13)}
.uni-portal .pico{width:48px;height:48px;border-radius:50%;display:grid;place-items:center;font-size:27px;background:rgba(255,255,255,.94);flex:none}
.uni-portal small{display:inline-block;font-weight:700;font-size:12.5px;border-radius:99px;padding:3px 12px;background:rgba(255,255,255,.22)}
.uni-portal.gold small{background:rgba(255,255,255,.75);color:#8a6410}
.uni-portal h2{margin:0 0 8px;font-size:clamp(22px,1.9vw,27px);line-height:1.3}
.uni-portal p{margin:0;font-size:13.5px;line-height:1.75;opacity:.92}
.uni-chips{display:flex;flex-wrap:wrap;gap:7px;margin-top:11px}
.uni-chips span{font-size:12px;font-weight:700;border-radius:99px;padding:3px 12px;background:rgba(255,255,255,.2)}
.uni-portal.gold .uni-chips span{background:rgba(255,255,255,.8);color:#7a5c10}
.uni-arrow{margin-inline-start:auto;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;font-size:24px;background:#fff;color:#075a7d;flex:none}
.uni-portal.gold .uni-arrow{background:#063b5c;color:#fff}
.uni-footer{display:flex;align-items:center;justify-content:center;gap:14px;padding:10px 16px 13px;color:#416d85;font-size:13.5px;font-weight:600;text-align:center}
.uni-footer b{color:#075a7d}
.uni-footer .dot{color:#d9b75e}
@media(max-width:1100px){.uni-nav{display:none}.uni-copy{animation:uniRise .8s ease both}
.uni-copy h1{font-size:clamp(36px,5.4vw,56px)}}
@media(max-width:820px){
.uni-home{height:auto;min-height:100dvh;overflow:visible}
.uni-top{padding:10px 16px;gap:14px}.uni-brand strong{font-size:19px}.uni-brand span{font-size:11px}
.uni-logos .tahdheeb img{height:36px}.uni-logos .lahoni{width:42px;height:42px}
.uni-hero{gap:18px;padding-top:20px}.uni-roles{grid-template-columns:1fr 1fr}
.uni-copy{animation:uniRise .8s ease both}
.uni-copy h1{white-space:normal;font-size:38px}
.uni-features{flex-wrap:wrap;gap:14px}
.uni-portals{grid-template-columns:1fr;padding-bottom:8px}
.uni-portal{padding:18px}.uni-portal .pico{width:64px;height:64px;font-size:32px}.uni-arrow{display:none}
}
@keyframes uniBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
.uni-role .ico{animation:uniBob 3.6s ease-in-out infinite}
.uni-role:nth-child(2) .ico{animation-delay:.5s}.uni-role:nth-child(3) .ico{animation-delay:1s}.uni-role:nth-child(4) .ico{animation-delay:1.5s}
.uni-portal::after{content:'';position:absolute;inset:0;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.28) 50%,transparent 70%);transform:translateX(120%);transition:transform .9s ease;pointer-events:none}
.uni-portal:hover::after{transform:translateX(-120%)}
.uni-hero{position:relative}
.uni-hero::before{content:'✦ ✧ ✦';position:absolute;top:6px;inset-inline-start:4%;color:rgba(185,138,29,.55);font-size:15px;letter-spacing:26px;animation:uniBob 5s ease-in-out infinite;pointer-events:none}
.uni-hero::after{content:'✧ ✦';position:absolute;bottom:10px;inset-inline-end:3%;color:rgba(10,125,140,.5);font-size:14px;letter-spacing:22px;animation:uniBob 6s 1s ease-in-out infinite;pointer-events:none}
.uni-home::before{content:'';position:fixed;width:340px;height:340px;border-radius:50%;background:radial-gradient(circle,rgba(217,183,94,.35),transparent 65%);top:12%;inset-inline-start:-90px;filter:blur(6px);animation:uniOrb 11s ease-in-out infinite alternate;pointer-events:none;z-index:0}
.uni-home::after{content:'';position:fixed;width:380px;height:380px;border-radius:50%;background:radial-gradient(circle,rgba(10,125,140,.30),transparent 65%);bottom:6%;inset-inline-end:-110px;filter:blur(6px);animation:uniOrb 13s 2s ease-in-out infinite alternate-reverse;pointer-events:none;z-index:0}
@keyframes uniOrb{from{transform:translateY(-24px) scale(1)}to{transform:translateY(30px) scale(1.12)}}
.uni-hero,.uni-portals,.uni-footer{position:relative;z-index:1}
.uni-portal .pico{animation:uniBob 4s ease-in-out infinite}
.uni-portal.gold .pico{animation-delay:1.2s}
@keyframes uniArrow{0%,100%{transform:translateX(0)}50%{transform:translateX(-5px)}}
.uni-portal:hover .uni-arrow{animation:uniArrow .8s ease-in-out infinite}
.uni-chips span{transition:transform .25s,background .25s}
.uni-portal:hover .uni-chips span{transform:translateY(-2px)}
@media(prefers-reduced-motion:reduce){.uni-home,.uni-copy,.uni-roles,.uni-portals,.uni-role .ico,.uni-hero::before,.uni-hero::after,.uni-slogan::after,.uni-top::after,.uni-home::before,.uni-home::after,.uni-portal .pico{animation:none}}
@media(max-height:760px) and (min-width:821px){
.uni-hero{padding-top:8px}.uni-copy{animation:uniRise .8s ease both}
.uni-copy h1{font-size:clamp(38px,4.2vw,58px);margin:9px 0 4px}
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
          <h1>منصة <b>بيت الموهبة</b> <em>والإبداع</em></h1>
          <div className="uni-slogan">تعلّم <em>·</em> متابعة <em>·</em> إبداع</div>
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
            <h2>المعلم والطالب</h2>
            <span className="uni-chips"><span>التحصيل</span><span>التقارير</span><span>الأنشطة</span></span>
          </div>
          <span className="uni-arrow" aria-hidden="true">←</span>
        </Link>

        <Link className="uni-portal gold" href="/leave-requests">
          <span className="pico" aria-hidden="true">🏫</span>
          <div>
            <h2>جسر الأسرة والمعلم</h2>
            <span className="uni-chips"><span>الغياب</span><span>الملاحظات</span><span>الدرجات</span></span>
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
