"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Assignment = { subjectId?: string };
type Teacher = { id: string; active: boolean; assignments?: Assignment[] };
type Student = { id: string; active: boolean; stage?: string };
type SchoolClass = { id: string; active: boolean; stage?: string };

const ar = (n: number) => new Intl.NumberFormat("ar-SA-u-nu-arab").format(n || 0);

const tasks = [
  ["الطلاب والفصول", "اختر المرحلة ثم أدِر الصفوف والفصول والقوائم", "/admin/school-stages"],
  ["المعلمون والإسناد", "الحسابات والمواد والصلاحيات ومراجعة من لا إسناد له", "/admin/teachers"],
  ["الاستئذان والغياب", "مراجعة طلبات أولياء الأمور واعتمادها أو رفضها", "/leave-requests"],
  ["إدارة الغياب اليومي", "رصد غياب طلاب الثانوية وتعيين المسؤول", "/admin/daily-absence"],
  ["مركز المدرسة", "السجل المدرسي الموحد للطلاب والمعلمين", "/school"],
  ["فحص ومطابقة السجلات", "مطابقة الباركود والدرجات مع قائمة الإدارة دون حذف", "/admin/student-audit"],
] as const;

const styles = `
.admin-overview-inline{display:grid;gap:16px;color:#fff}
.aov-school-chooser{padding:24px;border:1px solid rgba(236,197,115,.35);border-radius:22px;background:linear-gradient(120deg,#103e51,#155a65 60%,#37548d);box-shadow:0 12px 30px rgba(3,30,40,.25)}
.aov-school-chooser>div>small{color:#f3d591;font-weight:900;font-size:13px}
.aov-school-chooser h2{font-size:30px;color:#fff;margin:7px 0}
.aov-school-chooser p{color:#d0e8ec;margin:5px 0 20px;line-height:1.8;font-size:14px}
.aov-school-options{display:grid;grid-template-columns:minmax(0,2fr) minmax(170px,1fr);gap:12px}
.aov-school-choice,.aov-school-future{min-height:116px;border-radius:17px;padding:17px;display:flex;align-items:center;gap:14px;text-decoration:none}
.aov-school-choice{background:linear-gradient(115deg,#f6f0ff,#e3f6fa);color:#24415c}
.aov-school-icon{font-size:45px}
.aov-school-choice span:nth-child(2){display:grid;gap:7px;flex:1}
.aov-school-choice b{font-size:20px}.aov-school-choice small{font-size:13px;color:#657a90;line-height:1.6}
.aov-school-choice strong{color:#5e53bd;white-space:nowrap}
.aov-school-future{border:1px dashed #9dc2c9;background:rgba(255,255,255,.07);color:#e3edf0;flex-direction:column;justify-content:center;gap:5px}
.aov-school-future span{font-size:27px}.aov-school-future small{color:#bdd3dc}
.aov-load-stats{width:100%;border:1px solid rgba(229,189,98,.38);border-radius:14px;background:rgba(255,255,255,.07);color:#f0d48c;padding:17px;font-size:15px;font-weight:900;cursor:pointer}
.aov-loading{min-height:150px;display:grid;place-items:center;border:1px solid rgba(229,189,98,.16);border-radius:15px;background:rgba(6,38,53,.48);color:#e4c36d;font-weight:900}
.aov-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.aov-kpis article{padding:18px;border:1px solid rgba(255,255,255,.1);border-radius:16px;background:rgba(6,38,53,.66)}
.aov-kpis span{display:block;color:#b7c8cd;font-size:13px}
.aov-kpis strong{display:block;margin:6px 0;color:#fff;font-size:32px}
.aov-kpis small{color:#d9b75e;font-size:12px}
.aov-alerts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.aov-alerts a{padding:16px;border:1px solid rgba(229,189,98,.28);border-radius:15px;background:rgba(185,135,53,.1);color:#fff;text-decoration:none}
.aov-alerts b{display:block;font-size:15px}.aov-alerts small{display:block;margin-top:5px;color:#c3d2d6;font-size:12px;line-height:1.6}
.aov-section{padding:20px;border:1px solid rgba(229,189,98,.16);border-radius:17px;background:rgba(5,33,46,.56)}
.aov-section>header{display:flex;align-items:end;justify-content:space-between;gap:15px;padding-bottom:13px;border-bottom:1px solid rgba(255,255,255,.08)}
.aov-section>header small{color:#dcb657;font-size:12px;font-weight:900}
.aov-section h2{margin:4px 0 0;font-size:22px}
.aov-section>header>span{color:#93abb2;font-size:12px}
.aov-tasks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:14px}
.aov-tasks a{display:grid;grid-template-columns:38px 1fr auto;align-items:center;gap:11px;min-height:82px;padding:14px;border:1px solid rgba(229,189,98,.16);border-radius:14px;background:rgba(255,255,255,.04);color:#fff;text-decoration:none;transition:.18s}
.aov-tasks a:hover{border-color:rgba(229,189,98,.42);background:rgba(229,189,98,.07);transform:translateY(-2px)}
.aov-tasks em{width:36px;height:36px;display:grid;place-items:center;border-radius:10px;background:rgba(185,135,53,.17);color:#efca6e;font-style:normal;font-size:13px;font-weight:900}
.aov-tasks b{display:block;font-size:15px}
.aov-tasks small{display:block;margin-top:4px;color:#a9bfc5;font-size:12px;line-height:1.6}
.aov-tasks strong{color:#dcb75e;font-size:20px}
.aov-status{display:flex;align-items:center;justify-content:space-between;gap:15px;padding:15px 17px;border:1px solid rgba(88,202,154,.18);border-radius:14px;background:rgba(36,120,88,.1);color:#b9d8ca}
.aov-status span{display:block;color:#9de0c3;font-size:12px;font-weight:900}
.aov-status b{display:block;margin-top:4px;color:#eef8f2;font-size:14px}
.aov-status>small{font-size:12px;line-height:1.6}
@media(max-width:850px){.aov-kpis{grid-template-columns:1fr 1fr}.aov-tasks,.aov-alerts{grid-template-columns:1fr}.aov-status{align-items:flex-start;flex-direction:column}}
@media(max-width:730px){.aov-school-options{grid-template-columns:1fr}.aov-school-choice{flex-wrap:wrap}.aov-school-choice strong{width:100%;text-align:center;padding:10px;background:rgba(255,255,255,.65);border-radius:9px}}
`;

export default function AdminOverview() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [ready, setReady] = useState(false);
  const [showStats, setShowStats] = useState(false);

  useEffect(() => {
    if (!showStats) return;
    let live = true;
    Promise.all([
      fetch("/api/admin/teachers", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/admin/students", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([teacherData, studentData]) => {
      if (!live) return;
      if (Array.isArray(teacherData?.teachers)) setTeachers(teacherData.teachers);
      if (Array.isArray(studentData?.students)) setStudents(studentData.students);
      if (Array.isArray(studentData?.classes)) setClasses(studentData.classes);
      setReady(true);
    });
    return () => { live = false; };
  }, [showStats]);

  const activeTeachers = teachers.filter((x) => x.active !== false);
  const inactiveTeachers = teachers.filter((x) => x.active === false);
  const unassignedTeachers = teachers.filter((x) => !(x.assignments || []).length);
  const activeStudents = students.filter((x) => x.active !== false);
  const activeClasses = classes.filter((x) => x.active !== false);
  const middleStudents = activeStudents.filter((x) => x.stage === "middle").length;
  const subjects = useMemo(() => {
    const ids = new Set<string>();
    teachers.forEach((teacher) => (teacher.assignments || []).forEach((assignment) => assignment.subjectId && ids.add(assignment.subjectId)));
    return ids.size;
  }, [teachers]);

  return (
    <section className="admin-overview-inline" dir="rtl">
      <style>{styles}</style>
      <section className="aov-school-chooser">
        <div>
          <small>المدارس التابعة للمنصة</small>
          <h2>اختر المدرسة</h2>
          <p>ادخل إلى السجل المدرسي الموحد، ويمكن إضافة مدارس أخرى مستقبلًا دون خلط بياناتها.</p>
        </div>
        <div className="aov-school-options">
          <Link href="/school" prefetch={false} className="aov-school-choice">
            <span className="aov-school-icon">🏫</span>
            <span><b>مدارس التهذيب الأهلية</b><small>المرحلة الثانوية · الطلاب والفصول والمعلمون والسجلات</small></span>
            <strong>دخول المدرسة ←</strong>
          </Link>
          <div className="aov-school-future"><span>＋</span><b>مدرسة أخرى</b><small>إضافة مستقبلية</small></div>
        </div>
      </section>

      {showStats ? (
        ready ? (
          <>
            <section className="aov-kpis">
              <article><span>الطلاب</span><strong>{ar(activeStudents.length)}</strong><small>{ar(activeClasses.length)} فصل نشط</small></article>
              <article><span>طلاب المتوسطة</span><strong>{ar(middleStudents)}</strong><small>سجل مستقل</small></article>
              <article><span>المعلمون المفعّلون</span><strong>{ar(activeTeachers.length)}</strong><small>من أصل {ar(teachers.length)} حساب</small></article>
              <article><span>المواد المسندة</span><strong>{ar(subjects)}</strong><small>مادة مستخدمة فعليًا</small></article>
            </section>
            {(unassignedTeachers.length > 0 || inactiveTeachers.length > 0) && (
              <section className="aov-alerts">
                <Link href="/admin/teachers?filter=no-assignment" prefetch={false}>
                  <b>{ar(unassignedTeachers.length)} معلم بلا إسناد</b>
                  <small>راجعهم واحدًا واحدًا: إما تسند لهم مادة وفصلًا، أو توقف الحساب مع حفظ عمله السابق.</small>
                </Link>
                <Link href="/admin/teachers?filter=inactive" prefetch={false}>
                  <b>{ar(inactiveTeachers.length)} حساب معلم متوقف</b>
                  <small>الحسابات المتوقفة لا تدخل البوابة، وبياناتها السابقة محفوظة حتى تقرر حذف الحساب فقط.</small>
                </Link>
              </section>
            )}
          </>
        ) : (
          <div className="aov-loading">جارٍ تحميل المؤشرات عند الطلب…</div>
        )
      ) : (
        <button className="aov-load-stats" onClick={() => setShowStats(true)}>عرض مؤشرات الإدارة ومراجعة الحسابات</button>
      )}

      <section className="aov-section">
        <header><div><small>المهام الرئيسية</small><h2>إدارة المدرسة</h2></div><span>اختصارات مباشرة</span></header>
        <div className="aov-tasks">
          {tasks.map(([title, note, href], index) => (
            <Link href={href} prefetch={false} key={title}>
              <em>{ar(index + 1)}</em>
              <div><b>{title}</b><small>{note}</small></div>
              <strong>←</strong>
            </Link>
          ))}
        </div>
      </section>

      <section className="aov-status">
        <div><span>حماية البيانات</span><b>الترتيب الجديد لا يحذف ولا يرحّل بيانات الطلاب أو المعلمين</b></div>
        <small>نفس الروابط وقاعدة البيانات وتسجيل الدخول، والنسخة السابقة محفوظة للرجوع عند الحاجة.</small>
      </section>
    </section>
  );
}
