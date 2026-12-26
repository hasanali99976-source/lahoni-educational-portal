import Link from "next/link";

type IconName = "teacher" | "student" | "school" | "family" | "bridge" | "arrow";
function HomeIcon({ name }: { name: IconName }) {
  const paths = {
    teacher: <><rect x="3" y="3" width="18" height="13" rx="2"/><path d="M9 21h6M12 16v5M7 7h10M7 11h6"/><circle cx="17.5" cy="11" r=".5" fill="currentColor"/></>,
    student: <><path d="m2 10 10-5 10 5-10 5-10-5ZM6 12v5c3 3 9 3 12 0v-5M22 10v6"/></>,
    school: <><path d="m3 10 9-7 9 7M5 9v12h14V9M9 21v-6h6v6M9 10h6"/><path d="M12 3V1"/></>,
    family: <><circle cx="8" cy="7" r="3"/><circle cx="17" cy="7" r="3"/><path d="M2 20v-3a5 5 0 0 1 8-4M22 20v-3a5 5 0 0 0-8-4"/><circle cx="12" cy="15" r="2.5"/><path d="M8 22v-1a4 4 0 0 1 8 0v1"/></>,
    bridge: <><path d="M3 5h18v11h-8l-4 4v-4H3z"/><path d="M7 9h10M7 12h7"/></>,
    arrow: <><path d="M20 12H4m7-7-7 7 7 7"/></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

const roles: { icon: IconName; title: string; text: string; tone: string }[] = [
  { icon: "teacher", title: "المعلم", text: "المتابعة والتقارير", tone: "teal" },
  { icon: "student", title: "الطالب", text: "التحصيل والأنشطة", tone: "gold" },
  { icon: "school", title: "المدرسة", text: "الإدارة والمتابعة", tone: "blue" },
  { icon: "family", title: "ولي الأمر", text: "التواصل والمتابعة", tone: "green" },
];

export default function Home() {
  return (
    <main className="uni-home" id="top" dir="rtl">
      <style>{`
.uni-home,.uni-home *{box-sizing:border-box}
.uni-home{min-height:100dvh;display:flex;flex-direction:column;overflow-x:hidden;color:#10394f;background:linear-gradient(180deg,rgba(246,251,252,.16) 0%,rgba(246,251,252,.48) 39%,rgba(245,250,249,.11) 80%),url('/school-community-background.svg') center/cover fixed;font-family:inherit}
.uni-top{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;gap:24px;padding:8px clamp(18px,3vw,48px) 10px;color:#fff;background:linear-gradient(112deg,#06243d 0%,#123d58 36%,#08677a 76%,#0d9885 118%);border-radius:0 0 22px 22px;box-shadow:0 12px 32px rgba(7,39,62,.26);min-height:76px}
.uni-top::before{content:'';position:absolute;z-index:2;bottom:0;left:0;width:32%;height:4px;border-radius:100%;background:linear-gradient(90deg,transparent,#f6d37a 22%,#fffce2 49%,#5df3d1 75%,transparent);box-shadow:0 -1px 11px #e4fdbd8c;transform:translate3d(-106%,0,0);animation:uniBrandFlow 7s linear infinite;pointer-events:none}
.uni-top::after{content:'';position:absolute;bottom:0;inset-inline:0;height:3px;background:linear-gradient(90deg,#9b7429,#f4d374 26%,#fff0b9 43%,#20b3a3 66%,#f0ca61 91%,#ac7d32);pointer-events:none}
@keyframes uniBrandFlow{0%{transform:translate3d(-105%,0,0);opacity:0}10%{opacity:1}63%{transform:translate3d(320%,0,0);opacity:1}68%,100%{transform:translate3d(320%,0,0);opacity:0}}
.uni-brand{display:grid;gap:3px;min-width:0;position:relative}
.uni-brand strong{font-size:clamp(19px,1.7vw,25px);font-weight:900;line-height:1.2;text-shadow:0 2px 9px #062d414d;color:#fff}
.uni-brand span{font-size:12px;font-weight:500;color:#ddf5f2}
.uni-brand::after{content:'';position:absolute;inset-inline-start:-13px;top:3px;bottom:3px;width:3px;border-radius:8px;background:linear-gradient(#ffe19e,#b88729)}
.uni-nav{display:flex;align-items:center;gap:6px;padding:4px;background:#092f4538;border:1px solid #ffffff1a;border-radius:14px;margin-inline-start:auto}
.uni-nav a{color:#e6f4f7;text-decoration:none;padding:9px 16px;border-radius:10px;font-size:14px;font-weight:700;white-space:nowrap;transition:background .2s,color .2s,box-shadow .2s}
.uni-nav a[aria-current="page"]{background:linear-gradient(135deg,#efcf79,#d8ac47);color:#163b48;box-shadow:0 3px 13px #092c3c33}
.uni-nav a:not([aria-current]):hover{background:#ffffff20;color:white}
.uni-logos{--logo-slot:64px;--logo-travel:80px;--logo-lift:17px;position:relative;flex:none;width:144px;height:60px;margin-inline-start:auto;isolation:isolate}
.uni-logo-slot{position:absolute;top:0;bottom:0;width:var(--logo-slot);display:grid;place-items:center;transform:translate3d(0,0,0)}
.uni-logo-slot.school-orbit{right:0;z-index:2;animation:uniSchoolOrbit 12s ease-in-out infinite}
.uni-logo-slot.lahoni-orbit{left:0;z-index:1;animation:uniLahoniOrbit 12s ease-in-out infinite}
.uni-logos .tahdheeb{display:grid;place-items:center;width:100%;height:48px;padding:5px 7px;border-radius:12px;background:#fff;box-shadow:0 2px 10px #67e5d142,0 0 0 1px #d6f7f34d}
.uni-logos .tahdheeb img{height:38px;width:auto;max-width:100%;display:block;object-fit:contain}
.uni-logos .lahoni{width:48px;height:48px;display:block;object-fit:cover;border-radius:13px;border:2px solid #f3cd6d;box-shadow:0 0 0 3px #f7d58622,0 0 12px #f7d5864a}
/* The two fixed-size logo slots exchange places along separate arcs, then rest. */
@keyframes uniSchoolOrbit{
  0%,5%,42%,100%{transform:translate3d(0,0,0) scale(1)}
  12%{transform:translate3d(calc(var(--logo-travel) * -.5),calc(var(--logo-lift) * -1),0) scale(.75)}
  20%,23%{transform:translate3d(calc(var(--logo-travel) * -1),0,0) scale(1)}
  32%{transform:translate3d(calc(var(--logo-travel) * -.5),var(--logo-lift),0) scale(.75)}
}
@keyframes uniLahoniOrbit{
  0%,5%,42%,100%{transform:translate3d(0,0,0) scale(1)}
  12%{transform:translate3d(calc(var(--logo-travel) * .5),var(--logo-lift),0) scale(.75)}
  20%,23%{transform:translate3d(var(--logo-travel),0,0) scale(1)}
  32%{transform:translate3d(calc(var(--logo-travel) * .5),calc(var(--logo-lift) * -1),0) scale(.75)}
}
.uni-content{width:min(1120px,94%);margin:auto;display:flex;flex-direction:column;gap:20px;padding:24px 10px 20px;min-width:0}
.uni-hero{text-align:center;position:relative;padding:9px 0 13px;animation:uniEnter .65s ease-out both}
.uni-copy h1{font-size:clamp(35px,4.1vw,60px);font-weight:900;line-height:1.25;letter-spacing:-.03em;margin:0 0 8px;color:#073956;text-shadow:0 2px 18px #ffffffcc}
.uni-copy h1 b{color:#087d88;font-weight:900}
.uni-copy h1 em{font-style:normal;color:#ae7c17;font-weight:900}
.uni-slogan{display:flex;align-items:center;justify-content:center;gap:12px;font-size:clamp(19px,1.8vw,25px);font-weight:800;color:#1a687c;line-height:1.5}
.uni-slogan i{width:5px;height:5px;border-radius:50%;background:#b58a36;display:inline-block}
.uni-hero::after{content:'';display:block;width:112px;height:3px;border-radius:9px;background:linear-gradient(90deg,#c49b40,#25b3a0,#0c677e);margin:15px auto 0;box-shadow:0 1px 9px #20ac9a50}
.uni-hero::before{content:'✦';position:absolute;z-index:-1;right:8%;top:0;color:#cfa644;font-size:22px;line-height:1;opacity:.72;animation:uniStar 5s ease-in-out infinite;pointer-events:none}
@keyframes uniStar{0%,100%{opacity:.35;transform:scale(.85)}50%{opacity:1;transform:scale(1.14)}}
.uni-portals{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;animation:uniEnter .65s .1s ease-out both}
.uni-portal{position:relative;isolation:isolate;display:flex;align-items:center;gap:16px;padding:22px 20px;min-height:144px;border-radius:19px;text-decoration:none;overflow:hidden;transition:transform .2s,box-shadow .2s}
.uni-portal::after{content:'';position:absolute;z-index:0;pointer-events:none;top:0;bottom:0;left:0;width:23%;background:linear-gradient(112deg,transparent,#ffffff29,transparent);transform:translate3d(-110%,0,0) skewX(-13deg);opacity:0;animation:uniCardLight 12s ease-in-out infinite}.uni-portal.gold::after{animation-delay:5.5s;background:linear-gradient(112deg,transparent,#ffffffe3,transparent)}
@keyframes uniCardLight{0%,16%{transform:translate3d(-110%,0,0) skewX(-13deg);opacity:0}21%{opacity:.74}41%{transform:translate3d(550%,0,0) skewX(-13deg);opacity:.72}44%,100%{transform:translate3d(550%,0,0) skewX(-13deg);opacity:0}}
.uni-portal::before{content:'';position:absolute;z-index:-1;top:-68px;inset-inline-start:-52px;width:218px;height:218px;border:1px solid #ffffff34;border-radius:50%;box-shadow:0 0 0 22px #ffffff0c,0 0 0 44px #ffffff0a;pointer-events:none}
.uni-portal.teal{background:linear-gradient(120deg,#07506c 0%,#0d7584 54%,#159c94 117%);color:white;border:1px solid #ffffff60;box-shadow:0 12px 28px #07506c38}
.uni-portal.gold{background:linear-gradient(130deg,#fff9e9,#f5e0a2 65%,#e5c064);color:#523906;border:1px solid #d8b65a;box-shadow:0 10px 27px #98702628}
.uni-portal.gold::before{border-color:#a67b272a;box-shadow:0 0 0 22px #b6922910,0 0 0 44px #b6922909}
.uni-portal .pico{position:relative;z-index:1;display:grid;place-items:center;flex:none;width:66px;height:66px;border-radius:17px;background:#ffffff27;color:white;border:1px solid #ffffff44;box-shadow:0 4px 15px #092e4322}
.uni-portal.gold .pico{background:#fffaf0;color:#8c6316;border-color:#fff}
.uni-home svg{width:26px;height:26px;display:block}
.uni-portal .pico svg{width:36px;height:36px}
.uni-portal-copy{position:relative;z-index:1;flex:1;min-width:0}
.uni-portal h2{font-size:clamp(22px,2.1vw,29px);font-weight:900;line-height:1.2;margin:0 0 10px}
.uni-chips{display:flex;flex-wrap:wrap;gap:6px}
.uni-chips span{border-radius:7px;background:#ffffff20;padding:4px 9px;font-size:12px;font-weight:700;line-height:1.4;white-space:nowrap}
.uni-portal.gold .uni-chips span{background:#fffaf1;color:#76500e}
.uni-arrow{position:relative;z-index:1;flex:none;display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:white;color:#08667c;transition:transform .2s,background .2s;box-shadow:0 0 0 4px #ffffff16}
.uni-portal.gold .uni-arrow{background:#173f56;color:white}
.uni-arrow svg{width:21px;height:21px}
.uni-roles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;animation:uniEnter .65s .2s ease-out both}
.uni-role{min-width:0;display:flex;align-items:center;gap:12px;background:#fffffff0;border:1px solid #d1e4e9;border-radius:14px;padding:13px 12px;box-shadow:0 5px 15px #12394d10;transition:transform .2s,border-color .2s}
.uni-role .ico{display:grid;place-items:center;flex:none;width:48px;height:48px;border-radius:12px;background:#dff3f0;color:#087e79}
.uni-role.gold .ico{background:#fff0cf;color:#a47618}
.uni-role.blue .ico{background:#e3eefb;color:#2861a0}
.uni-role.green .ico{background:#e3f3e4;color:#2c7952}
.uni-role h3{font-size:17px;font-weight:800;line-height:1.25;margin:0 0 3px;color:#123c55}
.uni-role p{font-size:12px;font-weight:500;line-height:1.5;color:#4d6a7a;margin:0}
.uni-footer{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:9px;background:#f9fcfbdc;border-top:1px solid #ffffffba;padding:12px 16px;color:#416778;font-size:12px;font-weight:700;text-align:center}
.uni-footer b{color:#075e73;font-weight:800}
.uni-footer .dot{color:#b38c38;font-size:10px}
.uni-home a:focus-visible{outline:3px solid #e6b947;outline-offset:4px}
@keyframes uniEnter{from{opacity:.05;transform:translate3d(0,12px,0)}to{opacity:1;transform:translate3d(0,0,0)}}
@media(hover:hover) and (pointer:fine){.uni-portal:hover{transform:translateY(-4px);box-shadow:0 15px 35px #0b50653d}.uni-portal:hover .uni-arrow{transform:translateX(-3px)}.uni-role:hover{transform:translateY(-2px);border-color:#a8cbd2}}
@media(max-width:1050px){.uni-top{gap:18px}.uni-nav{gap:2px}.uni-nav a{padding:8px 11px}.uni-portal{padding:18px 14px;gap:12px}.uni-portal .pico{width:56px;height:56px}.uni-role{gap:8px;padding:12px 9px}.uni-role .ico{width:40px;height:40px}}
@media(max-width:820px){.uni-home{background-attachment:scroll;background-position:center}.uni-top{padding:12px 15px 14px;flex-wrap:wrap;gap:12px;border-radius:0 0 16px 16px}.uni-brand{flex:1;padding-inline-start:7px}.uni-brand::after{inset-inline-start:0}.uni-logos{--logo-slot:50px;--logo-travel:60px;--logo-lift:12px;width:110px;height:48px;margin-inline-start:0}.uni-logos .lahoni,.uni-logos .tahdheeb{height:40px}.uni-logos .lahoni{width:40px}.uni-logos .tahdheeb img{height:29px}.uni-hero::before{display:none}.uni-nav{order:3;width:100%;justify-content:space-between;margin:0}.uni-nav a{padding:8px 9px;font-size:12px;flex:1;text-align:center}.uni-content{width:min(96%,650px);padding:21px 8px;gap:16px}.uni-hero{padding:10px 0}.uni-copy h1{font-size:clamp(31px,6.5vw,48px);line-height:1.3;letter-spacing:0}.uni-portals{grid-template-columns:1fr;gap:11px}.uni-portal{min-height:110px}.uni-roles{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.uni-role{padding:10px}.uni-role h3{font-size:15px}.uni-role p{font-size:11px}}
@media(max-width:400px){.uni-logos{--logo-slot:46px;--logo-travel:54px;width:100px}.uni-logos .tahdheeb{padding:5px}.uni-brand strong{font-size:16px}.uni-brand span{font-size:10px}.uni-portal .pico{width:46px;height:46px}.uni-portal .pico svg{width:28px;height:28px}.uni-portal h2{font-size:21px}.uni-arrow{width:34px;height:34px}.uni-chips span{font-size:10px;padding:3px 6px}.uni-role{gap:6px}.uni-role .ico{width:35px;height:35px}.uni-role .ico svg{width:21px;height:21px}}
@media(prefers-reduced-motion:reduce){.uni-top::before,.uni-hero,.uni-hero::before,.uni-portals,.uni-roles,.uni-portal::after,.uni-logo-slot.school-orbit,.uni-logo-slot.lahoni-orbit{animation:none}.uni-home *{transition:none!important}}
@media(max-height:650px) and (min-width:821px){.uni-content{gap:13px;padding-top:13px;padding-bottom:12px}.uni-hero{padding:5px 0}.uni-copy h1{font-size:clamp(34px,4.1vw,55px)}.uni-portal{min-height:122px;padding-top:15px;padding-bottom:15px}.uni-role{padding-top:10px;padding-bottom:10px}}
`}</style>

      <header className="uni-top">
        <div className="uni-brand">
          <strong>منصة بيت الموهبة والإبداع</strong>
          <span>تابعة لبوابة أستاذ لحوني التعليمية</span>
        </div>
        <nav className="uni-nav" aria-label="أقسام المنصة">
          <a href="#top" aria-current="page">الرئيسية</a>
          <a href="#about">عن المنصة</a>
          <a href="#portals">البوابات</a>
          <a href="#roles">الخدمات</a>
        </nav>
        <div className="uni-logos">
          <span className="uni-logo-slot school-orbit">
            <span className="tahdheeb">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icons/altahtheeb-bait-almawhiba-logo.svg" alt="شعار مدارس التهذيب" />
            </span>
          </span>
          <span className="uni-logo-slot lahoni-orbit">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="lahoni" src="/icons/ostadh-lahoni-logo.svg" alt="شعار بوابة أستاذ لحوني التعليمية" />
          </span>
        </div>
      </header>

      <div className="uni-content">
        <section className="uni-hero" id="about">
          <div className="uni-copy">
            <h1>منصة <b>بيت الموهبة</b> <em>والإبداع</em></h1>
            <div className="uni-slogan"><span>تعلّم</span><i/><span>متابعة</span><i/><span>إبداع</span></div>
          </div>
        </section>

        <section className="uni-portals" id="portals" aria-label="الدخول إلى البوابات">
          <Link className="uni-portal teal" href="/portal" prefetch={false}>
            <span className="pico"><HomeIcon name="student"/></span>
            <div className="uni-portal-copy">
              <h2>المعلم والطالب</h2>
              <span className="uni-chips"><span>التحصيل</span><span>التقارير</span><span>الأنشطة</span></span>
            </div>
            <span className="uni-arrow"><HomeIcon name="arrow"/></span>
          </Link>
          <Link className="uni-portal gold" href="/leave-requests" prefetch={false}>
            <span className="pico"><HomeIcon name="bridge"/></span>
            <div className="uni-portal-copy">
              <h2>جسر الأسرة والمعلم</h2>
              <span className="uni-chips"><span>الغياب</span><span>الملاحظات</span><span>الدرجات</span></span>
            </div>
            <span className="uni-arrow"><HomeIcon name="arrow"/></span>
          </Link>
        </section>

        <section className="uni-roles" id="roles" aria-label="خدمات المنصة">
          {roles.map((role) => (
            <article className={"uni-role "+role.tone} key={role.title}>
              <span className="ico"><HomeIcon name={role.icon}/></span>
              <div><h3>{role.title}</h3><p>{role.text}</p></div>
            </article>
          ))}
        </section>
      </div>

      <footer className="uni-footer">
        <span>مدارس التهذيب</span><span className="dot" aria-hidden="true">◆</span>
        <span>منصة بيت الموهبة والإبداع · بوابة أستاذ لحوني التعليمية</span><span className="dot" aria-hidden="true">◆</span>
        <span>تنفيذ <b>الأستاذ حسن علي الطويل</b></span>
      </footer>
    </main>
  );
}
