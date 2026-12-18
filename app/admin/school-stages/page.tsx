import Link from "next/link";

const grades = ["الأول الثانوي", "الثاني الثانوي", "الثالث الثانوي"];

export default function SchoolStagesPage() {
  return (
    <main className="ss3">
      <nav className="ss3-nav">
        <Link href="/admin" className="ss3-back">العودة للوحة الإدارة ←</Link>
        <div className="ss3-brand"><b>بوابة أستاذ لحوني التعليمية</b><small>لوحة إدارة الطلاب والفصول</small></div>
      </nav>
      <header className="ss3-head">
        <span className="ss3-badge">الطلاب والفصول</span>
        <h1>إدارة المرحلة <em>الثانوية</em></h1>
      </header>
      <section className="ss3-grid" aria-label="تبويبات الطلاب والغياب">
        {grades.map((g) => (
          <Link key={`s-${g}`} href="/admin/students?stage=secondary" className="ss3-tab students">
            <span className="ss3-icon">🎓</span><b>{g}</b><small>طلاب</small>
          </Link>
        ))}
        {grades.map((g) => (
          <Link key={`a-${g}`} href="/admin/daily-absence" className="ss3-tab absence">
            <span className="ss3-icon">📋</span><b>{g}</b><small>غياب</small>
          </Link>
        ))}
      </section>
      <style>{`
.ss3{max-width:1080px;margin:0 auto;padding:0 18px 18px;background:linear-gradient(rgba(244,249,252,.8),rgba(244,249,252,.88)),url('/admin-theme-background.svg') center/cover;border-radius:26px}
.ss3-nav{display:flex;justify-content:space-between;align-items:center;gap:14px;background:linear-gradient(90deg,#0a2e4f,#0d4a63);color:#fff;padding:12px 20px;border-radius:0 0 22px 22px;border-bottom:3px solid #d9a93f}
.ss3-back{color:#f2cf7e;font-weight:700;text-decoration:none}
.ss3-brand{display:grid;text-align:end}
.ss3-brand small{color:#cfe3ee}
.ss3-head{text-align:center;padding:20px 10px 8px}
.ss3-badge{display:inline-block;background:linear-gradient(90deg,#e5bd62,#d9a93f);color:#0a2e4f;font-weight:800;padding:6px 22px;border-radius:99px}
.ss3-head h1{font-size:clamp(30px,4vw,44px);color:#0a2e4f;margin:12px 0 4px}
.ss3-head h1 em{font-style:normal;color:#b98735}
.ss3-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;max-width:900px;margin:14px auto 0}
.ss3-tab{display:grid;justify-items:center;gap:6px;padding:26px 14px 20px;border-radius:120px 120px 28px 28px;text-decoration:none;background:rgba(255,255,255,.72);backdrop-filter:blur(8px);box-shadow:0 14px 34px rgba(10,46,79,.14);transition:transform .25s,box-shadow .25s}
.ss3-tab:hover{transform:translateY(-5px);box-shadow:0 20px 40px rgba(10,46,79,.2)}
.ss3-tab.students{border:2px solid rgba(13,122,134,.55);color:#0d5a66}
.ss3-tab.absence{border:2px solid rgba(217,169,63,.65);color:#8a6414}
.ss3-icon{width:58px;height:58px;border-radius:50%;display:grid;place-items:center;font-size:27px;background:rgba(255,255,255,.85)}
.ss3-tab b{font-size:21px}
.ss3-tab small{font-size:15px;font-weight:700;opacity:.85}
@media(max-width:760px){.ss3-grid{grid-template-columns:repeat(2,1fr)}}
@media(max-width:480px){.ss3-grid{grid-template-columns:1fr}}
`}</style>
    </main>
  );
}
