import Link from "next/link";

const roles = [
  { icon: "👨‍🏫", title: "المعلم", detail: "تعليم ومتابعة" },
  { icon: "🎓", title: "الطالب", detail: "تعلم وإبداع" },
  { icon: "🏫", title: "المدرسة", detail: "تنظيم وإشراف" },
  { icon: "👨‍👩‍👧", title: "ولي الأمر", detail: "شراكة واطمئنان" },
];

const styles = `
.bait-home,.bait-home *{box-sizing:border-box}
.bait-home{min-height:100dvh;overflow:hidden;color:#123f5c;font-family:"Tajawal",Tahoma,Arial,sans-serif;background:radial-gradient(ellipse at 50% 0%,#ffffff 0%,transparent 54%),radial-gradient(ellipse at 0% 42%,#c9ecf7 0%,transparent 43%),radial-gradient(ellipse at 100% 48%,#d9f0e8 0%,transparent 43%),linear-gradient(140deg,#eef8fb,#f7fbfc 58%,#e9f5f1)}
.bait-wrap{width:min(1240px,94%);margin:auto;padding:20px 0 36px}
.bait-nav{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:10px 20px;border:1px solid #fff;border-radius:28px;background:rgba(255,255,255,.92);box-shadow:0 12px 36px rgba(18,91,122,.13);backdrop-filter:blur(16px)}
.bait-brand{display:flex;align-items:center;gap:14px}.bait-logo-small{width:86px;height:62px;object-fit:contain;border-radius:14px;background:#fff}
.bait-brand strong{display:block;font-size:23px;font-weight:1000;color:#075a7d}.bait-brand small{font-size:12px;color:#64879a;font-weight:800}
.bait-nav-note{color:#47748d;font-size:13px;font-weight:950;white-space:nowrap}
.bait-hero{text-align:center;padding:34px 0 6px}
.bait-logo-card{display:inline-grid;place-items:center;padding:14px 22px;border:1px solid #fff;border-radius:30px;background:rgba(255,255,255,.94);box-shadow:0 18px 42px rgba(18,91,122,.16)}
.bait-logo{width:min(330px,72vw);height:auto;display:block}
.bait-pill{display:inline-block;margin-top:22px;background:#e3f3f8;border:1px solid #fff;padding:8px 22px;border-radius:40px;font-weight:1000;color:#075a7d;box-shadow:0 8px 20px rgba(18,91,122,.1)}
.bait-hero h1{font-size:clamp(46px,6.7vw,88px);font-weight:1000;letter-spacing:-2px;line-height:1.28;margin:8px 0 5px;background:linear-gradient(90deg,#064e6e,#0b7a96,#15917b);background-clip:text;-webkit-background-clip:text;color:transparent}
.bait-hero>p{max-width:820px;margin:0 auto;color:#416d85;font-size:clamp(16px,1.8vw,21px);font-weight:850;line-height:1.9}
.bait-connect{position:relative;max-width:1040px;margin:30px auto 0;padding:24px 24px 20px;border:1px solid #fff;border-radius:30px;background:rgba(255,255,255,.78);box-shadow:0 16px 38px rgba(18,91,122,.12)}
.bait-connect h2{margin:0 0 18px;font-size:19px;font-weight:1000;color:#075a7d}
.bait-roles{position:relative;display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
.bait-roles:before{content:"";position:absolute;top:39px;right:12%;left:12%;height:4px;border-radius:99px;background:linear-gradient(90deg,#0b7a96,#15917b,#d99a16,#0b7a96);opacity:.38}
.bait-role{position:relative;text-align:center}
.bait-role-icon{display:grid;place-items:center;width:78px;height:78px;margin:0 auto 9px;border:3px solid #fff;border-radius:50%;background:linear-gradient(145deg,#e7f6fa,#fff);font-size:38px;box-shadow:0 12px 26px rgba(18,91,122,.17)}
.bait-role strong{display:block;font-size:17px;font-weight:1000;color:#174d6d}.bait-role small{display:block;margin-top:3px;color:#6a8a9b;font-size:12px;font-weight:800}
.bait-portals{display:grid;grid-template-columns:1fr 1fr;gap:24px;max-width:1080px;margin:28px auto 0}
.bait-card{position:relative;display:flex;flex-direction:column;min-height:330px;padding:32px;border:2px solid #fff;border-radius:36px;text-decoration:none;color:#123f5c;overflow:hidden;box-shadow:0 24px 50px rgba(18,91,122,.2);transition:transform .25s,box-shadow .25s}
.bait-card:hover,.bait-card:focus-visible{transform:translateY(-7px);box-shadow:0 31px 60px rgba(18,91,122,.28);outline:3px solid #9fd3e4}
.bait-card.teacher{background:linear-gradient(135deg,#bde6f2,#edf9fc 74%,#f4fcff)}
.bait-card.family{background:linear-gradient(135deg,#cdeee2,#f3fbf7 72%,#fff7e3)}
.bait-card:before{content:"";position:absolute;width:250px;height:250px;border-radius:50%;left:-82px;top:-96px;background:rgba(255,255,255,.5)}
.bait-icon{position:relative;display:grid;place-items:center;width:92px;height:92px;border-radius:28px;background:rgba(255,255,255,.86);font-size:52px;box-shadow:0 12px 28px rgba(18,91,122,.18)}
.bait-card h2{position:relative;font-size:clamp(32px,4vw,48px);font-weight:1000;margin:22px 0 8px}
.bait-card p{position:relative;color:#496d85;font-size:16.5px;font-weight:800;line-height:1.9;margin:0 0 24px}
.bait-action{position:relative;margin-top:auto;display:flex;align-items:center;justify-content:space-between;border-radius:17px;color:#fff;padding:15px 22px;font-size:18px;font-weight:1000;box-shadow:0 8px 18px rgba(18,91,122,.25)}
.teacher .bait-action{background:linear-gradient(105deg,#064e6e,#0b86a8)}
.family .bait-action{background:linear-gradient(105deg,#0b6e5d,#15917b)}
.bait-footer{text-align:center;color:#64879a;font-size:12.5px;font-weight:800;margin-top:26px}
@media(max-width:760px){.bait-wrap{width:94%;padding-top:14px}.bait-nav{padding:10px 12px;border-radius:21px}.bait-logo-small{width:64px;height:47px}.bait-brand{gap:9px}.bait-brand strong{font-size:15px}.bait-brand small{font-size:10px}.bait-nav-note{display:none}.bait-hero{padding:26px 0 4px}.bait-logo{width:min(260px,76vw)}.bait-hero h1{letter-spacing:0}.bait-connect{padding:20px 12px 16px}.bait-roles{grid-template-columns:repeat(2,1fr);gap:18px 8px}.bait-roles:before{display:none}.bait-role-icon{width:68px;height:68px;font-size:34px}.bait-portals{grid-template-columns:1fr;gap:16px;margin-top:22px}.bait-card{min-height:300px;padding:25px}.bait-icon{width:76px;height:76px;font-size:43px}}
@media(prefers-reduced-motion:reduce){.bait-card{transition:none}}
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
              <strong>بيت الموهبة والإبداع</strong>
              <small>مدارس التهذيب · منصة تعليمية متكاملة</small>
            </span>
          </div>
          <span className="bait-nav-note">المعلم · الطالب · المدرسة · ولي الأمر</span>
        </header>

        <section className="bait-hero" aria-label="بيت الموهبة والإبداع — الصفحة الرئيسية">
          <div className="bait-logo-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="bait-logo" src="/icons/altahtheeb-bait-almawhiba-logo.svg" alt="شعار التهذيب — بيت الموهبة والإبداع" />
          </div>
          <br />
          <span className="bait-pill">منصة تعليمية متكاملة</span>
          <h1>بيت الموهبة والإبداع</h1>
          <p>منصة تربط المعلم والطالب والمدرسة وولي الأمر في بيئة تعليمية منظمة وآمنة، تجمع التعلم والمتابعة والشراكة والإبداع.</p>

          <div className="bait-connect" aria-label="المنصة تربط المعلم والطالب والمدرسة وولي الأمر">
            <h2>حلقة وصل واحدة تجمع الجميع</h2>
            <div className="bait-roles">
              {roles.map((role) => (
                <div className="bait-role" key={role.title}>
                  <span className="bait-role-icon" aria-hidden="true">{role.icon}</span>
                  <strong>{role.title}</strong>
                  <small>{role.detail}</small>
                </div>
              ))}
            </div>
          </div>

          <div className="bait-portals">
            <Link className="bait-card teacher" href="/portal" aria-label="الدخول إلى منصة لحوني من بوابة المعلم والطالب">
              <span className="bait-icon" aria-hidden="true">👨‍🏫</span>
              <h2>المعلم والطالب</h2>
              <p>الدخول إلى منصة لحوني التعليمية لإدارة الطلاب والتحصيل والأنشطة والتقارير وسجلات المتابعة.</p>
              <span className="bait-action"><span>الدخول إلى منصة لحوني</span><span aria-hidden="true">←</span></span>
            </Link>

            <Link className="bait-card family" href="/leave-requests" aria-label="الدخول إلى جسر الأسرة والمدرسة للاستئذان ومتابعة الغياب">
              <span className="bait-icon" aria-hidden="true">🌉</span>
              <h2>جسر الأسرة والمدرسة</h2>
              <p>بوابة ولي الأمر لطلب الاستئذان، والإبلاغ عن الغياب أو التأخر، ومتابعة قرارات المدرسة وسجل الحضور.</p>
              <span className="bait-action"><span>الاستئذان ومتابعة الغياب</span><span aria-hidden="true">←</span></span>
            </Link>
          </div>
        </section>

        <footer className="bait-footer">بيت الموهبة والإبداع · حيث يلتقي المعلم والطالب والمدرسة وولي الأمر</footer>
      </div>
    </main>
  );
}
