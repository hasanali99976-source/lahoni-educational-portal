"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";

type Entry = { name: string; status: string };
type RecordRow = { date: string; classId: string; className: string; records: Record<string, Entry> };
type ClassRow = { id: string; name: string };
type AbsentRow = { id: string; name: string; section: string; date: string; classId: string };

const validDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d));
const reportRangeValid = (from: string, to: string) => validDate(from) && validDate(to) && from >= "2026-10-11" && from <= to && (Date.parse(to)-Date.parse(from))/86400000 <= 30;
const GRADE_TITLES = ["", "الأول الثانوي", "الثاني الثانوي", "الثالث الثانوي"];
const GRADE_CLASS = ["", "grade-1", "grade-2", "grade-3"];
const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const hijri = (s: string) =>
  new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric", weekday: "long", timeZone: "Asia/Riyadh" }).format(new Date(s + "T12:00:00+03:00"));
const gregorian = (s: string) =>
  new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { day: "numeric", month: "long", year: "numeric", weekday: "long", timeZone: "Asia/Riyadh" }).format(new Date(s + "T12:00:00+03:00"));
const gradeOf = (id: string) => Number(id.split("-")[0]);
const sectionOf = (id: string) => Number(id.split("-")[1] || 0);

function ReportHeader({ subtitle }: { subtitle: string }) {
  return (
    <header className="rep-head">
      <div className="crest">
        <img alt="شعار مدارس التهذيب" src="/icons/altahtheeb-bait-almawhiba-logo.svg" />
        <span>مدارس التهذيب</span>
      </div>
      <div className="rep-head-text">
        <small>مدارس التهذيب الأهلية – المرحلة الثانوية</small>
        <h1>التقرير الرسمي للغياب اليومي</h1>
        <p>{subtitle}</p>
        <p className="rep-platform">منصة بيت الموهبة والإبداع · بوابة أستاذ لحوني التعليمية | شؤون الطلاب</p>
      </div>
      <div className="crest">
        <img alt="شعار بوابة أستاذ لحوني" src="/icons/ostadh-lahoni-logo.svg" />
        <span>بوابة أستاذ لحوني</span>
      </div>
    </header>
  );
}

export default function ReportPage() {
  const printed = useRef(false);
  const reportCache = useRef(new Map<string,{at:number;rows:RecordRow[]}>());
  const [date, setDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [gradeScope, setGradeScope] = useState("all");
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("date");
    const from = params.get("from") || requested;
    const to = params.get("to") || from;
    const classId = params.get("classId");
    if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) setDate(from);
    if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) setEndDate(to);
    if (classId && classId !== "all") setSelectedClassIds([classId]);
    fetch("/api/daily-absence?action=classes", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) setClasses(d.classes || []);
        else setError(d.message || "غير مصرح");
      })
      .catch(() => setError("تعذر تحميل الفصول"));
  }, []);

  useEffect(() => {
    if(!reportRangeValid(date,endDate)){setRecords([]);setLoading(false);setError("اختر فترة صحيحة لا تتجاوز شهرًا بدءًا من 11/10/2026.");return;}
    const key=date+"|"+endDate;const cached=reportCache.current.get(key);
    if(cached&&Date.now()-cached.at<60_000){setRecords(cached.rows);setLoading(false);setError("");return;}
    let active = true;
    const controller = new AbortController();
    setRecords([]);setLoading(true);setError("");
    const timer = window.setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError("");
      fetch("/api/daily-absence?from=" + date + "&to=" + endDate, { signal: controller.signal, cache: "no-store" })
        .then(async (r) => {
          const d = await r.json();
          if (!r.ok) throw Error(d.message || "تعذر تحميل التقرير");
          if (active) { const rows:RecordRow[]=Array.isArray(d.records)?d.records:[];if(reportCache.current.size>=12)reportCache.current.delete(reportCache.current.keys().next().value!);reportCache.current.set(key,{at:Date.now(),rows});setRecords(rows); }
        })
        .catch((e) => {
          if (active && e?.name !== "AbortError") setError(e.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [date, endDate]);

  useEffect(() => {
    if (!loading && !error && records.length && !printed.current && new URLSearchParams(window.location.search).get("print") === "1") {
      printed.current = true;
      const t = setTimeout(() => window.print(), 900);
      return () => clearTimeout(t);
    }
  }, [loading, error, records]);

  const groupedClasses = [1, 2, 3].map((g) => ({
    grade: g,
    title: GRADE_TITLES[g],
    items: classes.filter((c) => gradeOf(c.id) === g).sort((a, b) => sectionOf(a.id) - sectionOf(b.id)),
  }));

  const selected = useMemo(
    () => records.filter((r) =>
      (gradeScope === "all" || gradeOf(r.classId) === Number(gradeScope)) &&
      (selectedClassIds.length === 0 || selectedClassIds.includes(r.classId))
    ),
    [records, gradeScope, selectedClassIds]
  );

  const absentRows: AbsentRow[] = useMemo(
    () =>
      selected
        .flatMap((r) =>
          Object.entries(r.records || {})
            .filter(([, e]) => e.status === "absent")
            .map(([id, e]) => ({
              id: r.date + "-" + r.classId + "-" + id,
              name: e.name,
              section: r.className || r.classId,
              date: r.date,
              classId: r.classId,
            }))
        )
        .sort(
          (a, b) =>
            gradeOf(a.classId) - gradeOf(b.classId) ||
            sectionOf(a.classId) - sectionOf(b.classId) ||
            a.name.localeCompare(b.name, "ar") ||
            a.date.localeCompare(b.date)
        ),
    [selected]
  );

  const grades = [1, 2, 3].filter((g) => gradeScope === "all" || Number(gradeScope) === g).map((g) => {
    const rows = absentRows.filter((r) => gradeOf(r.classId) === g);
    const classCounts = groupedClasses[g - 1].items
      .filter((c) => selectedClassIds.length === 0 || selectedClassIds.includes(c.id))
      .map((c) => ({
      id: c.id,
      name: c.name,
      count: rows.filter((r) => r.classId === c.id).length,
    }));
    return { grade: g, title: GRADE_TITLES[g], rows, classCounts };
  });
  const total = absentRows.length;
  const validRange = reportRangeValid(date,endDate);
  const rangeLabel =
    validRange ? gregorian(date) + (date !== endDate ? " — " + gregorian(endDate) : "") : "اختر الفترة";
  const rangeHijri = validRange ? hijri(date) + (date !== endDate ? " — " + hijri(endDate) : "") : "";
  const multiDay = date !== endDate;

  const selectGradeClasses = (grade: number) => {
    const ids = groupedClasses[grade - 1].items.map((c) => c.id);
    setGradeScope(String(grade));
    setSelectedClassIds(ids);
  };

  const exportExcel = () => {
    const detail = absentRows.map((r, i) => ({
      "م": i + 1,
      "اسم الطالب": r.name,
      "الصف": GRADE_TITLES[gradeOf(r.classId)] || "",
      "الفصل": r.section,
      "التاريخ الميلادي": r.date,
      "التاريخ الهجري": hijri(r.date),
    }));
    const summary = grades.flatMap((g) => [
      ...g.classCounts.map((c) => ({
        "الصف": g.title,
        "الفصل": c.name,
        "عدد حالات الغياب": c.count,
      })),
      { "الصف": g.title, "الفصل": "إجمالي الصف", "عدد حالات الغياب": g.rows.length },
    ]);
    const wb = XLSX.utils.book_new();
    const detailSheet = XLSX.utils.json_to_sheet(detail);
    detailSheet["!cols"] = [{ wch: 7 }, { wch: 34 }, { wch: 20 }, { wch: 20 }, { wch: 16 }, { wch: 28 }];
    XLSX.utils.book_append_sheet(wb, detailSheet, "تفاصيل الغياب");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), "ملخص الفصول");
    XLSX.writeFile(wb, `تقرير-الغياب-${date}-إلى-${endDate}.xlsx`);
  };

  return (
    <main dir="rtl" className="report">
      <nav className="controls">
        <Link href="/daily-absence">← العودة لرصد الغياب</Link>
        <label>
          من تاريخ <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>
          إلى تاريخ <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </label>
        <label>
          نطاق التقرير
          <select value={gradeScope} onChange={(e) => { setGradeScope(e.target.value); setSelectedClassIds([]); }}>
            <option value="all">جميع الصفوف</option>
            <option value="1">الأول الثانوي – جميع فصوله</option>
            <option value="2">الثاني الثانوي – جميع فصوله</option>
            <option value="3">الثالث الثانوي – جميع فصوله</option>
          </select>
        </label>
        <div className="class-bulk-actions"><button type="button" onClick={() => setSelectedClassIds([])}>جميع الفصول المحددة في النطاق</button>{gradeScope !== "all" && <button type="button" onClick={() => selectGradeClasses(Number(gradeScope))}>تحديد كل فصول الصف</button>}<button type="button" onClick={() => setSelectedClassIds([])}>مسح التحديد</button>{gradeScope === "all" && groupedClasses.map((g) => <button type="button" key={g.grade} onClick={() => selectGradeClasses(g.grade)}>كل فصول {g.title}</button>)}</div>
        <label className="class-multi-label">
          تحديد فصول معينة (اختياري)
          <select multiple value={selectedClassIds} onChange={(e) => setSelectedClassIds(Array.from(e.target.selectedOptions, (o) => o.value))}>
            {groupedClasses.filter((g) => gradeScope === "all" || g.grade === Number(gradeScope)).map((g) => (
              <optgroup key={g.grade} label={g.title}>
                {g.items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </optgroup>
            ))}
          </select>
          <small>اتركه دون تحديد لطباعة جميع فصول الصف المختار.</small>
        </label>
        <button onClick={exportExcel} disabled={loading || !validRange || !selected.length}>📊 تصدير Excel</button>
        <button onClick={() => window.print()} disabled={loading || !validRange}>
          🖨️ طباعة / حفظ PDF
        </button>
      </nav>

      {!validRange && <p className="error">الفترة المحددة يجب أن تكون من يوم واحد إلى 31 يومًا.</p>}
      {error && <p className="error">{error}</p>}
      {loading && <p className="loading">جارٍ تحميل التقرير…</p>}

      {/* ===== صفحة الملخص ===== */}
      <section className="sheet summary-sheet">
        <ReportHeader subtitle={"ملخص الغياب – " + (gradeScope === "all" ? "جميع الصفوف الثانوية" : GRADE_TITLES[Number(gradeScope)])} />
        <section className="dates">
          <div>
            <span>📅 التاريخ الميلادي</span>
            <strong>{rangeLabel}</strong>
          </div>
          <div>
            <span>🌙 التاريخ الهجري (أم القرى)</span>
            <strong>{rangeHijri}</strong>
          </div>
        </section>

        <section className="stats">
          {grades.map((g) => (
            <div key={g.grade} className={"stat " + GRADE_CLASS[g.grade]}>
              <span className="stat-title">{g.title}</span>
              <strong>{g.rows.length}</strong>
              <span>حالة غياب</span>
            </div>
          ))}
          <div className="stat total">
            <span className="stat-title">إجمالي الغياب</span>
            <strong>{total}</strong>
            <span>حالة غياب</span>
          </div>
        </section>

        <section className="summary-table-wrap">
          <div className="sheet-heading">
            <h2>ملخص الغياب حسب الصف والفصل</h2>
            <span>{total} حالة غياب مسجلة</span>
          </div>
          <table className="summary-table">
            <thead>
              <tr>
                <th>الصف</th>
                <th>الفصول وحالات الغياب فيها</th>
                <th>المجموع</th>
              </tr>
            </thead>
            <tbody>
              {grades.map((g) => (
                <tr key={g.grade} className={GRADE_CLASS[g.grade]}>
                  <td className="grade-name">{g.title}</td>
                  <td>
                    <div className="class-chips">
                      {g.classCounts.length ? (
                        g.classCounts.map((c) => (
                          <span key={c.id} className={"chip" + (c.count ? " has" : "")}>
                            {c.name}: <b>{c.count}</b>
                          </span>
                        ))
                      ) : (
                        <span className="chip">لا توجد فصول محملة</span>
                      )}
                    </div>
                  </td>
                  <td className="grade-total">{g.rows.length}</td>
                </tr>
              ))}
              <tr className="grand">
                <td className="grade-name">الإجمالي العام</td>
                <td>جميع الصفوف الثانوية</td>
                <td className="grade-total">{total}</td>
              </tr>
            </tbody>
          </table>
        </section>

        {!loading && !selected.length && (
          <p className="empty">
            لا توجد سجلات محفوظة للنطاق والتاريخ المحددين. لا يُعد عدم وجود سجل إثباتًا للحضور.
          </p>
        )}
        {!loading && selected.length > 0 && total === 0 && (
          <p className="empty ok">لا توجد حالات غياب مسجلة في السجلات المحددة. 🎉</p>
        )}

        <p className="sheet-note">
          تفاصيل أسماء الطلاب الغائبين في الصفحات التالية: صفحة مستقلة لكل صف ثانوي.
        </p>
      </section>

      {/* ===== صفحة مستقلة لكل صف ===== */}
      {grades.flatMap((g) => {
        const pageSize = 16;
        const chunks = Array.from({ length: Math.max(1, Math.ceil(g.rows.length / pageSize)) }, (_, index) =>
          g.rows.slice(index * pageSize, (index + 1) * pageSize)
        );
        return chunks.map((chunk, pageIndex) => (
          <section key={g.grade + "-" + pageIndex} className={"sheet grade-sheet " + GRADE_CLASS[g.grade]}>
            <ReportHeader subtitle={"كشف الطلاب الغائبين – " + g.title + (chunks.length > 1 ? " · صفحة " + (pageIndex + 1) + " من " + chunks.length : "")} />
            <div className="grade-bar">
              <h2>{g.title}</h2>
              <div className="grade-bar-stats">
                <span>حالات الغياب: <b>{g.rows.length}</b></span>
                <span>الفصول: <b>{g.classCounts.length}</b></span>
                <span>{rangeLabel}</span>
              </div>
            </div>
            {pageIndex === 0 && (
              <div className="class-chips grade-chips">
                {g.classCounts.map((c) => (
                  <span key={c.id} className={"chip" + (c.count ? " has" : "")}>{c.name}: <b>{c.count}</b></span>
                ))}
              </div>
            )}
            {chunk.length ? (
              <table className="absent-table">
                <thead><tr>
                  <th className="num">م</th>
                  <th className="student-name">اسم الطالب</th>
                  <th>الصف والفصل</th>
                  {multiDay && <th>التاريخ الميلادي</th>}
                  {multiDay && <th>التاريخ الهجري</th>}
                </tr></thead>
                <tbody>
                  {chunk.map((row, i) => (
                    <tr key={row.id}>
                      <td className="num">{pageIndex * pageSize + i + 1}</td>
                      <td className="student-name">{row.name}</td>
                      <td>{row.section}</td>
                      {multiDay && <td>{gregorian(row.date)}</td>}
                      {multiDay && <td>{hijri(row.date)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="empty ok">لا توجد حالات غياب مسجلة في {g.title} لهذه الفترة. 🎉</p>}
            <footer>صفحة كشف {g.title} · {pageIndex + 1} / {chunks.length} · إجمالي الحالات: {g.rows.length}</footer>
          </section>
        ));
      })}

      <section className="signatures">
        <div>
          <strong>مشرف متابعة الغياب</strong>
          <span>الأستاذ صادق الخلف</span>
          <small>التوقيع: ______________</small>
        </div>
        <div>
          <strong>وكيل شؤون الطلاب</strong>
          <span>الأستاذ جهاد الهاشم</span>
          <small>التوقيع: ______________</small>
        </div>
      </section>
      <footer>
        تقرير صادر من نظام إدارة الغياب اليومي • {rangeLabel} | {rangeHijri}
      </footer>

      <style jsx global>{`
        .report{font-family:Tajawal,Tahoma,Arial,sans-serif;max-width:920px;margin:auto;padding:20px;color:#173a55;background:linear-gradient(180deg,#eef6fd,#f7fbff);min-height:100vh}
        .controls{display:flex;align-items:center;flex-wrap:wrap;gap:14px;background:white;padding:14px;border-radius:16px;margin-bottom:18px;box-shadow:0 4px 18px rgba(6,58,99,.08)}
        .controls label{display:flex;gap:8px;align-items:center;font-weight:800}
        .controls input,.controls select{padding:8px;border:1px solid #bdd6e8;border-radius:9px;font-family:inherit}
        .class-multi-label{display:flex;flex-direction:column!important;align-items:stretch!important;gap:5px!important}
        .class-bulk-actions{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.class-bulk-actions button{border:1px solid #bdd6e8;background:#eef7fc;color:#075276;border-radius:8px;padding:6px 9px;font:700 11px inherit;cursor:pointer}
        .class-multi-label select{min-width:190px;min-height:82px;background:#fff}
        .class-multi-label small{font-size:10px;color:#55758a;font-weight:600}
        .controls button{background:linear-gradient(90deg,#087e70,#0ea58c);color:white;border:0;border-radius:10px;padding:11px 18px;font-weight:900;cursor:pointer;font-family:inherit}
        .controls button:disabled{opacity:.55;cursor:not-allowed}
        .sheet{background:#fff;border:1px solid #d3e6f2;border-radius:14px;padding:16px 18px;margin:0 0 22px;box-shadow:0 10px 30px rgba(6,58,99,.10)}
        .rep-head{background:linear-gradient(115deg,#063a63,#087f9a 55%,#0ea58c);border-bottom:3px solid #e8b64c;border-radius:12px;padding:11px 16px;color:white;display:grid;grid-template-columns:64px minmax(0,1fr) 64px;align-items:center;gap:12px;text-align:center}
        .crest{width:60px;justify-self:center;border-radius:10px;background:white;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 3px 5px;box-shadow:0 4px 14px rgba(0,0,0,.18)}
        .crest img{width:42px;height:42px;object-fit:contain}
        .crest span{font-size:8.5px;text-align:center;font-weight:900;color:#075276;line-height:1.3}
        .rep-head-text small{color:#ffd98a;font-weight:800;font-size:10.5px}
        .rep-head-text h1{font-size:clamp(18px,2.6vw,23px);margin:2px 0;line-height:1.3}
        .rep-head-text p{margin:1px 0;font-weight:700;font-size:12px;color:#e6f7f2}
        .rep-head-text .rep-platform{font-size:10px;color:#cdeee6;font-weight:700}
        .dates{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:11px 0}
        .dates div{background:linear-gradient(180deg,#fff,#f0f8ff);border:1px solid #cfe5f5;border-radius:10px;padding:9px 13px;display:flex;flex-direction:column;gap:3px}
        .dates span{color:#47748e;font-weight:800}
        .dates strong{font-size:14px}
        .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin:11px 0}
        .stat{border-radius:11px;padding:10px 8px;border:1.5px solid;display:flex;flex-direction:column;align-items:center;gap:4px;font-weight:800;text-align:center}
        .stat strong{font-size:25px;line-height:1.1}
        .stat .stat-title{font-size:13px;font-weight:900}
        .stat span{font-size:12.5px}
        .stat.grade-1{background:linear-gradient(180deg,#fff,#dff0ff);border-color:#2486c0;border-top:4px solid #2486c0;color:#0c5486}
        .stat.grade-2{background:linear-gradient(180deg,#fff,#e9e0ff);border-color:#8656bf;border-top:4px solid #8656bf;color:#5c2e99}
        .stat.grade-3{background:linear-gradient(180deg,#fff,#fff0d2);border-color:#d38a24;border-top:4px solid #d38a24;color:#976008}
        .stat.total{background:linear-gradient(180deg,#fff,#ffe2e5);border-color:#d65e75;border-top:4px solid #d65e75;color:#ad2438}
        .sheet-heading{display:flex;justify-content:space-between;align-items:center;gap:12px;background:linear-gradient(100deg,#063a63,#087f9a,#0ea58c);padding:9px 14px;color:#fff;border-radius:10px 10px 0 0}
        .sheet-heading h2{font-size:14.5px;margin:0}
        .sheet-heading span{font-size:11px;font-weight:800;background:rgba(255,255,255,.18);padding:4px 12px;border-radius:999px}
        .summary-table-wrap{border:1px solid #c5dcea;border-radius:14px;overflow:hidden}
        table{width:100%;border-collapse:collapse;text-align:right}
        th{background:linear-gradient(90deg,#0a4d7a,#0b7d94);color:#fff;font-weight:800;padding:8px 11px;border:1px solid #c4dce9;font-size:12px}
        td{padding:7px 11px;border:1px solid #d7e5ee;font-size:12px;vertical-align:middle}
        .summary-table tr.grade-1 td{background:#f2f9ff}
        .summary-table tr.grade-2 td{background:#f7f2ff}
        .summary-table tr.grade-3 td{background:#fffaf0}
        .summary-table tr.grand td{background:#ffeef1;font-weight:900}
        .grade-name{font-weight:800;font-size:13px;white-space:nowrap}
        .grade-total{font-weight:900;font-size:16px;text-align:center;width:90px}
        .class-chips{display:flex;flex-wrap:wrap;gap:7px}
        .chip{background:#fff;border:1px solid #c9dcea;color:#416780;border-radius:999px;padding:3px 9px;font-size:11px;font-weight:700}
        .chip.has{border-color:#e8b64c;background:#fff8e6;color:#7a5200}
        .chip b{font-size:14px}
        .sheet-note{text-align:center;color:#52748a;font-weight:700;margin:16px 0 2px}
        .grade-bar{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;margin:12px 0 9px;padding:9px 14px;border-radius:10px;color:#fff}
        .grade-1 .grade-bar{background:linear-gradient(100deg,#0c5486,#2486c0)}
        .grade-2 .grade-bar{background:linear-gradient(100deg,#5c2e99,#8656bf)}
        .grade-3 .grade-bar{background:linear-gradient(100deg,#976008,#d38a24)}
        .grade-bar h2{margin:0;font-size:17px}
        .grade-bar-stats{display:flex;gap:8px;flex-wrap:wrap;font-weight:700;font-size:11.5px}
        .grade-bar-stats span{background:rgba(255,255,255,.2);padding:3px 10px;border-radius:999px}
        .grade-chips{margin:0 0 10px}
        .absent-table{border:1px solid #c5dcea}
        .absent-table .num{width:52px;text-align:center;font-weight:900;color:#075276}
        .absent-table .student-name{font-weight:800;font-size:12.5px}
        .grade-1 .absent-table tbody tr:nth-child(even){background:#eaf5ff}
        .grade-2 .absent-table tbody tr:nth-child(even){background:#f3edff}
        .grade-3 .absent-table tbody tr:nth-child(even){background:#fff6e2}
        .absent-table tbody tr{break-inside:avoid}
        .empty,.error{background:#fff2e6;border:1px solid #f3d9b8;border-radius:12px;padding:18px;font-weight:800;text-align:center}
        .empty.ok{background:#e9f9f0;border-color:#bfe8cf;color:#146c43}
        .loading{font-weight:800;color:#075276}
        .signatures{display:flex;justify-content:space-between;gap:15px;margin:4px 0 6px;padding:11px 14px;border:1px solid #b8d8e6;border-top:4px solid #0a8b9b;border-radius:14px;background:#fff}
        .signatures div{display:flex;flex-direction:column;gap:7px;min-width:42%}
        .signatures strong{color:#075574;font-size:14px}
        .signatures span{font-weight:900}
        .signatures small{color:#52748a}
        .report footer{text-align:center;color:#66849a;margin:20px 0 4px;font-weight:700}
        @media(max-width:700px){
          .rep-head{grid-template-columns:84px minmax(0,1fr) 84px;padding:14px 10px;gap:8px}
          .crest{width:80px;padding:7px 4px}
          .crest img{width:58px;height:58px}
          .crest span{font-size:10px}
          .dates{grid-template-columns:1fr}
          .stats{grid-template-columns:repeat(2,1fr)}
          td,th{font-size:12px;padding:8px 6px}
        }
        @media print{
          @page{size:A4 portrait;margin:8mm}
          html,body{width:100%;height:auto;background:#fff!important;margin:0!important;padding:0!important}
          body{print-color-adjust:exact;-webkit-print-color-adjust:exact}
          .report{display:block!important;width:100%!important;max-width:none!important;margin:0!important;padding:0!important;background:#fff!important;overflow:visible!important}
          .controls{display:none!important}
          /* Avoid flex fragmentation: browsers can split flex children unpredictably in printed PDFs. */
          .sheet{display:block!important;position:relative;overflow:visible!important;width:100%!important;min-height:0!important;height:auto!important;box-sizing:border-box;border:1px solid #9fc6da;box-shadow:none;border-radius:0;padding:7mm 7mm;margin:0!important;break-inside:auto;page-break-inside:auto}
          .summary-sheet{break-after:page;page-break-after:always}
          .grade-sheet{break-before:page;page-break-before:always;break-after:page;page-break-after:always;min-height:0!important;height:auto!important;overflow:visible!important}
          .grade-sheet .rep-head{break-inside:avoid;page-break-inside:avoid}
          .grade-sheet .grade-bar,.grade-sheet .grade-chips{break-inside:avoid;page-break-inside:avoid}
          .grade-sheet .absent-table{display:table!important;width:100%!important;table-layout:fixed;border-collapse:collapse;break-inside:auto;page-break-inside:auto;margin:0}
          .grade-sheet .absent-table thead{display:table-header-group!important}
          .grade-sheet .absent-table tfoot{display:table-footer-group!important}
          .grade-sheet .absent-table th,.grade-sheet .absent-table td{padding:5px 6px;font-size:9.5pt;line-height:1.3;vertical-align:middle;white-space:normal;overflow-wrap:anywhere;word-break:normal}
          .grade-sheet .absent-table th:first-child,.grade-sheet .absent-table td:first-child{width:9%;text-align:center}
          .grade-sheet .absent-table th:nth-child(2),.grade-sheet .absent-table td:nth-child(2){width:34%}
          .grade-sheet .absent-table tbody tr{break-inside:avoid!important;page-break-inside:avoid!important}
          .grade-sheet .absent-table td{height:auto;max-height:none}
          .signatures{display:flex!important;break-inside:avoid;page-break-inside:avoid;margin-top:12px}
          .report footer{break-inside:avoid;page-break-inside:avoid}
          thead{display:table-header-group}
          tr{break-inside:avoid}
        }
      `}</style>
    </main>
  );
}
