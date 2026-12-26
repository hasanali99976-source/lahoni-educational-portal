import Link from "next/link";

type WorkspaceIcon = "students" | "teachers" | "attendance" | "audit" | "arrow";

function WorkspaceIcon({ name }: { name: WorkspaceIcon }) {
  const paths: Record<WorkspaceIcon, React.ReactNode> = {
    students: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5v1"/></>,
    teachers: <><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 22h8M12 18v4m-4-11 3 3 5-6"/></>,
    attendance: <><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-12 5 2 2 5-5"/></>,
    audit: <><path d="M13 3H5v18h14V9l-6-6v6h6M8 12h4M8 15h3"/><path d="m13 17 2 2 4-4"/></>,
    arrow: <path d="M20 12H4m7-7-7 7 7 7"/>,
  };
  return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

const primary = [
  {
    href: "/admin/students?stage=secondary", icon: "students", tone: "students",
    title: "الطلاب والفصول",
    description: "إدارة سجلات الطلاب والفصول وبيانات أولياء الأمور.",
  },
  {
    href: "/admin/teachers", icon: "teachers", tone: "teachers",
    title: "إسناد المعلمين",
    description: "إدارة حسابات المعلمين والمواد المسندة إليهم وصلاحياتهم.",
  },
] as const;

const tools = [
  { href: "/admin/daily-absence", title: "إدارة الغياب اليومي", note: "تعيين مسؤول الغياب والوصول إلى الرصد", icon: "attendance" },
  { href: "/admin/student-audit", title: "فحص سجلات الطلاب", note: "مطابقة الأكواد والسجلات دون حذف", icon: "audit" },
] as const;

// The overview is a navigation-only surface. No roster/teacher polling or
// database reads are triggered by visiting this page; links disable prefetch.
export default function AdminOverview() {
  return (
    <main className="adm-control" dir="rtl">
      <section className="adm-control-intro">
        <h1>لوحة الإدارة المدرسية</h1>
        <p>المصدر الرئيسي لبيانات الطلاب والمعلمين وربط البوابات التعليمية.</p>
      </section>
      <section className="adm-control-primary" aria-label="إدارة المدرسة">
        {primary.map(item => (
          <Link href={item.href} prefetch={false} className={`adm-control-card ${item.tone}`} key={item.href}>
            <span className="adm-control-icon"><WorkspaceIcon name={item.icon}/></span>
            <h2>{item.title}</h2>
            <p>{item.description}</p>
            <span className="adm-control-open">فتح <WorkspaceIcon name="arrow"/></span>
          </Link>
        ))}
      </section>
      <section className="adm-control-tools" aria-labelledby="adm-connected-title">
        <h2 id="adm-connected-title">أدوات الإدارة المرتبطة</h2>
        <div className="adm-control-toolgrid">
          {tools.map(tool => (
            <Link href={tool.href} prefetch={false} className={`adm-control-tool ${tool.icon}`} key={tool.href}>
              <span className="adm-tool-icon"><WorkspaceIcon name={tool.icon}/></span>
              <span className="adm-tool-copy"><strong>{tool.title}</strong><small>{tool.note}</small></span>
              <span className="adm-tool-arrow"><WorkspaceIcon name="arrow"/></span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
