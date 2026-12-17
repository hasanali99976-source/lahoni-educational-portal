import Link from "next/link";

const roles = [
  { icon: "👨‍🏫", title: "المعلم" },
  { icon: "🎓", title: "الطالب" },
  { icon: "🏫", title: "المدرسة" },
  { icon: "👨‍👩‍👧", title: "ولي الأمر" },
];

const styles = `
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap');
.bait-home,.bait-home *{box-sizing:border-box}
.bait-home{position:relative;height:100dvh;max-height:100dvh;overflow:hidden;color:#123f5c;font-family:"IBM Plex Sans Arabic","Tajawal",Tahoma,Arial,sans-serif;background:linear-gradient(105deg,rgba(244,250,251,.94) 0%,rgba(238,248,248,.88) 48%,rgba(247,244,232,.9) 100%),url("/lahooni_classroom_background.webp") center/cover no-repeat}
.bait-home:before,.bait-home:after{content:"";position:absolute;border-radius:50%;pointer-events:none;filter:blur(2px)}
.bait-home:before{width:340px;height:340px;left:-120px;top:-130px;background:rgba(11,122,150,.13);animation:drift 9s ease-in-out infinite alternate}
.bait-home:after{width:280px;height:280px;right:4%;bottom:-150px;background:rgba(217,154,22,.16);animation:drift 11s ease-in-out infinite alternate-reverse}
.bait-wrap{position:relative;z-index:2;height:100%;width:min(1460px,96%);margin:auto;padding:12px 0 12px;display:grid;grid-template-rows:auto minmax(0,1fr) auto auto;gap:10px}
.bait-nav{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:8px 16px;border:1px solid rgba(255,255,255,.95);border-radius:24px;background:rgba(255,255,255,.88);box-shadow:0 12px 32px rgba(18,91,122,.13);backdrop-filter:blur(16px);animation:rise .65s ease both}
.bait-brand{display:flex;align-items:center;gap:12px;min-width:0}.bait-logo-small{width:76px;height:54px;object-fit:contain;border-radius:13px;background:#fff}
.bait-brand strong{display:block;font-size:21px;font-weight:1000;color:#075a7d;white-space:nowrap}.bait-brand small{font-size:11.5px;color:#64879a;font-weight:850;white-space:nowrap}
.bait-approved{display:flex;align-items:center;gap:8px;padding:9px 14px;border-radius:99px;background:linear-gradient(105deg,#fff7df,#eaf7f1);border:1px solid #f0d48a;color:#7a5510;font-size:13px;font-weight:1000;white-space:nowrap;box-shadow:0 8px 20px rgba(217,154,22,.14)}
.bait-approved i{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:linear-gradient(135deg,#d99a16,#15917b);color:#fff;font-style:normal}
.bait-stage{min-height:0;display:grid;grid-template-columns:1.05fr .95fr;align-items:center;gap:36px;padding:2px 14px}
.bait-copy{animation:rise .75s .08s ease both}
.bait-pill{display:inline-block;background:rgba(255,255,255,.92);border:1px solid #fff;padding:7px 18px;border-radius:99px;font-weight:1000;color:#0b7a96;box-shadow:0 8px 20px rgba(18,91,122,.1)}
.bait-copy h1{font-size:clamp(34px,4vw,60px);white-space:nowrap;font-weight:1000;letter-spacing:-2px;line-height:1.22;margin:10px 0 8px;background:linear-gradient(90deg,#064e6e,#0b7a96,#15917b);background-clip:text;-webkit-background-clip:text;color:transparent}
.bait-copy>p{max-width:650px;margin:0;color:#416d85;font-size:clamp(15px,1.55vw,20px);font-weight:850;line-height:1.85}
.bait-roles{position:relative;display:grid;grid-template-columns:repeat(4,1fr);gap:10px;max-width:640px;margin-top:18px}
.bait-roles:before{content:"";position:absolute;top:31px;right:11%;left:11%;height:4px;border-radius:99px;background:linear-gradient(90deg,#0b7a96,#15917b,#d99a16,#0b7a96);background-size:200% 100%;opacity:.45;animation:flow 4s linear infinite}
.bait-role{position:relative;text-align:center;animation:floaty 4.8s ease-in-out infinite}
.bait-role:nth-child(2){animation-delay:-1.2s}.bait-role:nth-child(3){animation-delay:-2.4s}.bait-role:nth-child(4){animation-delay:-3.6s}
.bait-role-icon{display:grid;place-items:center;width:62px;height:62px;margin:0 auto 7px;border:3px solid #fff;border-radius:50%;background:linear-gradient(145deg,#e7f6fa,#fff);font-size:31px;box-shadow:0 12px 26px rgba(18,91,122,.17)}
.bait-role strong{display:block;font-size:15px;font-weight:1000;color:#174d6d}
.bait-visual{position:relative;min-height:0;height:min(50vh,460px);display:grid;place-items:center;animation:rise .8s .16s ease both}
.bait-orbit{position:absolute;width:min(430px,38vw);aspect-ratio:1;border:2px dashed rgba(11,122,150,.28);border-radius:50%;animation:spin 34s linear infinite}
.bait-orbit:before,.bait-orbit:after{content:"";position:absolute;width:15px;height:15px;border-radius:50%;background:#d99a16;box-shadow:0 0 0 7px rgba(217,154,22,.16)}
.bait-orbit:before{top:7%;right:15%}.bait-orbit:after{bottom:9%;left:12%;background:#15917b;box-shadow:0 0 0 7px rgba(21,145,123,.15)}
.bait-logo-card{position:relative;z-index:2;display:grid;place-items:center;padding:20px 26px;border:1px solid #fff;border-radius:34px;background:rgba(255,255,255,.94);box-shadow:0 24px 54px rgba(18,91,122,.2);animation:floaty 6s ease-in-out infinite}
.bait-dual-logos{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:16px}
.bait-logo-unit{margin:0;display:grid;justify-items:center;gap:9px;text-align:center}
.bait-logo{width:min(190px,17vw);height:150px;object-fit:contain;display:block}
.bait-lahoni-logo{width:150px;height:150px;object-fit:cover;border-radius:28px;border:2px solid #e7c877;box-shadow:0 14px 30px rgba(6,55,96,.22)}
.bait-logo-unit figcaption{color:#075a7d;font-size:13px;font-weight:700;line-height:1.5}
.bait-logo-divider{width:1px;height:150px;background:linear-gradient(180deg,transparent,#b9d4dc,#d9b75e,transparent)}
.bait-float-img{position:absolute;z-index:3;display:grid;place-items:center;border:2px solid #fff;background:rgba(255,255,255,.9);box-shadow:0 16px 34px rgba(18,91,122,.18);overflow:hidden}
.bait-float-img img{width:100%;height:100%;object-fit:contain}
.bait-float-class{width:150px;height:112px;right:0;bottom:4%;border-radius:24px;transform:rotate(-4deg);animation:floaty 5.4s ease-in-out infinite}
.bait-float-student{width:104px;height:104px;left:1%;top:5%;border-radius:50%;animation:floaty 4.6s -1.5s ease-in-out infinite}
.bait-float-badge{position:absolute;z-index:4;left:3%;bottom:9%;padding:9px 14px;border-radius:99px;background:linear-gradient(105deg,#064e6e,#15917b);color:#fff;font-size:13px;font-weight:1000;box-shadow:0 14px 28px rgba(6,78,110,.25);animation:floaty 5s -2s ease-in-out infinite}
.bait-portals{display:grid;grid-template-columns:1fr 1fr;gap:16px;animation:rise .8s .24s ease both}
.bait-card{position:relative;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:16px;padding:20px 22px 18px;border:1px solid rgba(255,255,255,.95);border-radius:24px;text-decoration:none;color:#123f5c;overflow:hidden;box-shadow:0 20px 42px rgba(18,91,122,.18);transition:transform .25s,box-shadow .25s}
.bait-card:hover,.bait-card:focus-visible{transform:translateY(-5px) scale(1.01);box-shadow:0 27px 52px rgba(18,91,122,.26);outline:3px solid #9fd3e4}
.bait-card.teacher{background:linear-gradient(120deg,#bde6f2,#edf9fc 76%)}
.bait-card.family{background:linear-gradient(120deg,#cdeee2,#f5fbf7 72%,#fff3d6)}
.bait-card:before{content:"";position:absolute;inset:0 0 auto;height:6px;background:linear-gradient(90deg,#064e6e,#15917b,#d99a16)}.bait-card:after{content:"";position:absolute;width:190px;height:190px;border-radius:50%;left:-70px;top:-92px;background:rgba(255,255,255,.5)}
.bait-icon{position:relative;display:grid;place-items:center;width:74px;height:74px;border-radius:24px;background:rgba(255,255,255,.88);font-size:42px;box-shadow:0 12px 26px rgba(18,91,122,.16)}
.bait-card-copy{position:relative;min-width:0}.bait-tab-label{display:inline-block;margin-bottom:5px;padding:3px 11px;border-radius:99px;background:rgba(255,255,255,.78);color:#0b6e7d;font-size:11px;font-weight:700}.bait-card h2{font-size:clamp(24px,2.6vw,36px);font-weight:1000;margin:0 0 4px}.bait-card p{color:#496d85;font-size:14px;font-weight:820;line-height:1.65;margin:0}
.bait-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.bait-chips span{padding:3px 10px;border-radius:99px;background:rgba(255,255,255,.72);color:#416d85;font-size:11px;font-weight:700}
.bait-arrow{position:relative;display:grid;place-items:center;width:48px;height:48px;border-radius:50%;color:#fff;font-size:24px;font-weight:1000;box-shadow:0 10px 22px rgba(18,91,122,.24);transition:transform .25s}
.teacher .bait-arrow{background:linear-gradient(135deg,#064e6e,#0b86a8)}.family .bait-arrow{background:linear-gradient(135deg,#0b6e5d,#15917b)}
.bait-card:hover .bait-arrow{transform:translateX(-5px)}
.bait-executor{display:flex;align-items:center;justify-content:center;gap:12px;color:#5d7f92;font-size:12.5px;font-weight:850;letter-spacing:.2px;animation:rise .8s .32s ease both}.bait-executor:before,.bait-executor:after{content:"";height:1px;width:min(150px,18vw);background:linear-gradient(90deg,transparent,#9fc6d4)}.bait-executor:after{background:linear-gradient(90deg,#9fc6d4,transparent)}.bait-executor strong{color:#075a7d;font-weight:1000}
@keyframes rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}
@keyframes floaty{0%,100%{transform:translateY(0)}50%{transform:translateY(-9px)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes flow{to{background-position:-200% 0}}
@keyframes drift{from{transform:translate(0,0) scale(1)}to{transform:translate(34px,24px) scale(1.08)}}
@media(max-width:900px){.bait-stage{grid-template-columns:1fr .72fr;gap:14px}.bait-logo{width:min(230px,32vw)}.bait-float-class{width:112px;height:86px}.bait-float-student{width:78px;height:78px}.bait-card{padding:15px;gap:12px}.bait-icon{width:60px;height:60px;font-size:34px;border-radius:19px}.bait-card p{font-size:12.5px}}
@media(max-width:680px){.bait-wrap{width:96%;margin:auto;padding:10px 0 8px;gap:8px}.bait-executor{font-size:11px;gap:8px}.bait-nav{padding:7px 10px;border-radius:19px}.bait-logo-small{width:54px;height:40px}.bait-brand{gap:8px}.bait-brand strong{font-size:14px}.bait-brand small{font-size:9px}.bait-approved{padding:7px 9px;font-size:10px}.bait-approved i{width:19px;height:19px}.bait-stage{grid-template-columns:1fr;gap:4px;padding:0 2px;text-align:center}.bait-copy h1{font-size:clamp(24px,7.4vw,36px);letter-spacing:0;margin:7px 0 4px}.bait-copy>p{font-size:13.5px;line-height:1.65}.bait-pill{padding:5px 13px;font-size:12px}.bait-roles{margin:14px auto 0;gap:6px}.bait-roles:before{top:25px}.bait-role-icon{width:50px;height:50px;font-size:25px;margin-bottom:4px}.bait-role strong{font-size:12px}.bait-visual{height:118px}.bait-orbit{width:150px}.bait-logo-card{padding:8px 14px;border-radius:22px}.bait-dual-logos{gap:9px}.bait-logo{width:92px;height:74px}.bait-lahoni-logo{width:74px;height:74px;border-radius:18px}.bait-logo-divider{height:74px}.bait-logo-unit figcaption{font-size:9px}.bait-chips{display:none}.bait-float-class{width:82px;height:60px;right:2%;bottom:0}.bait-float-student{width:58px;height:58px;left:2%;top:0}.bait-float-badge{left:0;bottom:2px;padding:6px 9px;font-size:10px}.bait-portals{gap:10px}.bait-card{grid-template-columns:auto 1fr;gap:10px;padding:13px;border-radius:22px}.bait-icon{width:50px;height:50px;font-size:29px;border-radius:16px}.bait-card h2{font-size:19px}.bait-card p{font-size:11px;line-height:1.5}.bait-arrow{display:none}}
@media(max-height:620px){.bait-visual{display:none}.bait-stage{grid-template-columns:1fr;text-align:center}.bait-copy>p{max-width:760px;margin:auto}.bait-roles{margin-inline:auto}}
@media(prefers-reduced-motion:reduce){.bait-home:before,.bait-home:after,.bait-nav,.bait-copy,.bait-visual,.bait-portals,.bait-role,.bait-orbit,.bait-logo-card,.bait-float-img,.bait-float-badge,.bait-roles:before{animation:none}.bait-card,.bait-arrow{transition:none}}
`;

export default function HomePage() {
  return (
    <main className="bait-home" dir="rtl">
      <style>{styles}</style>

      <div className="bait-wrap">
        <header className="bait-nav">
          <div className="bait-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="bait-logo-small" src="/icons/altahtheeb-bait-almawhiba-logo.svg" alt="شعار التهذيب — بيت الموهبة والإبداع" />
            <span>
              <strong>منصة بيت الموهبة والإبداع</strong>
              <small>مدارس التهذيب · منصة تعليمية متكاملة</small>
            </span>
          </div>
          <span className="bait-approved"><i aria-hidden="true">✓</i>منصة معتمدة من أستاذ لحوني التعليمية</span>
        </header>

        <section className="bait-stage" aria-label="بيت الموهبة والإبداع — الصفحة الرئيسية">
          <div className="bait-copy">
            <span className="bait-pill">حلقة وصل واحدة تجمع الجميع</span>
            <h1>منصة بيت الموهبة والإبداع</h1>
            <p>منصة تربط المعلم والطالب والمدرسة وولي الأمر في بيئة تعليمية منظمة وآمنة، تجمع التعلم والمتابعة والشراكة والإبداع.</p>
            <div className="bait-roles" aria-label="المنصة تربط المعلم والطالب والمدرسة وولي الأمر">
              {roles.map((role) => (
                <div className="bait-role" key={role.title}>
                  <span className="bait-role-icon" aria-hidden="true">{role.icon}</span>
                  <strong>{role.title}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="bait-visual" aria-hidden="true">
            <span className="bait-orbit" />
            <div className="bait-logo-card">
              <div className="bait-dual-logos">
                <figure className="bait-logo-unit">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="bait-logo" src="/icons/altahtheeb-bait-almawhiba-logo.svg" alt="" />
                  <figcaption>مدارس التهذيب</figcaption>
                </figure>
                <span className="bait-logo-divider" aria-hidden="true" />
                <figure className="bait-logo-unit">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="bait-lahoni-logo" src="/icons/ostadh-lahoni-logo.svg" alt="" />
                  <figcaption>منصة أستاذ لحوني التعليمية</figcaption>
                </figure>
              </div>
            </div>
            <span className="bait-float-img bait-float-class">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/saudi-classroom.svg" alt="" />
            </span>
            <span className="bait-float-img bait-float-student">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/student-learning-illustration.svg" alt="" />
            </span>
            <span className="bait-float-badge">تعلّم · متابعة · إبداع</span>
          </div>
        </section>

        <nav className="bait-portals" aria-label="بوابات بيت الموهبة والإبداع">
          <Link className="bait-card teacher" href="/portal" aria-label="الدخول إلى منصة لحوني من بوابة المعلم والطالب">
            <span className="bait-icon" aria-hidden="true">👨‍🏫</span>
            <span className="bait-card-copy">
              <small className="bait-tab-label">بوابة التعليم والمتابعة</small><h2>المعلم والطالب</h2>
              <p>الدخول إلى منصة لحوني: الطلاب والتحصيل والأنشطة والتقارير والمتابعة.</p><span className="bait-chips"><span>التحصيل</span><span>التقارير</span><span>الأنشطة</span><span>المتابعة</span></span>
            </span>
            <span className="bait-arrow" aria-hidden="true">←</span>
          </Link>

          <Link className="bait-card family" href="/leave-requests" aria-label="الدخول إلى جسر الأسرة والمدرسة للاستئذان ومتابعة الغياب">
            <span className="bait-icon" aria-hidden="true">🌉</span>
            <span className="bait-card-copy">
              <small className="bait-tab-label">بوابة الأسرة والشراكة</small><h2>جسر الأسرة والمدرسة</h2>
              <p>الاستئذان والإبلاغ عن الغياب أو التأخر ومتابعة قرارات المدرسة.</p><span className="bait-chips"><span>الاستئذان</span><span>الغياب</span><span>التأخر</span><span>قرارات المدرسة</span></span>
            </span>
            <span className="bait-arrow" aria-hidden="true">←</span>
          </Link>
        </nav>

        <footer className="bait-executor" aria-label="تنفيذ الأستاذ حسن علي الطويل">
          <span>تنفيذ <strong>الأستاذ حسن علي الطويل</strong> · منفذ البوابة والمنصة</span>
        </footer>
      </div>
    </main>
  );
}
