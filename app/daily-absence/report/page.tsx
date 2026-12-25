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

function ReportHeader({ subtitle,title }: { subtitle: string;title:string }) {
  return (
    <header className="rep-head">
      <div className="crest">
        <img alt="شعار مدارس التهذيب" src="/icons/altahtheeb-bait-almawhiba-logo.svg" />
        <span>مدارس التهذيب</span>
      </div>
      <div className="rep-head-text">
        <small>مدارس التهذيب الأهلية – المرحلة الثانوية</small>
        <h1>{title}</h1>
        <p>{subtitle}</p>
        <p className="rep-platform">منصة بيت الموهبة والإبداع | شؤون الطلاب</p>
      </div>
      <div className="crest">
        <img alt="شعار منصة بيت الموهبة والإبداع" src="/icons/bait-almawhiba-192.png" />
        <span>منصة بيت الموهبة والإبداع</span>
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
  const [loadedRange,setLoadedRange]=useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("date");
    const from = params.get("from") || requested;
    const to = params.get("to") || from;
    const classId = params.get("classId");
    if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) setDate(from);
    if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) setEndDate(to);
    if (classId && classId !== "all") setSelectedClassIds(classId.split(",").filter(Boolean));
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
    if(cached&&Date.now()-cached.at<60_000){setRecords(cached.rows);setLoadedRange(key);setLoading(false);setError("");return;}
    let active = true;
    const controller = new AbortController();
    setRecords([]);setLoadedRange("");setLoading(true);setError("");
    const timer = window.setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError("");
      fetch("/api/daily-absence?from=" + date + "&to=" + endDate, { signal: controller.signal, cache: "no-store" })
        .then(async (r) => {
          const d = await r.json();
          if (!r.ok) throw Error(d.message || "تعذر تحميل التقرير");
          if (active) { const rows:RecordRow[]=Array.isArray(d.records)?d.records:[];if(reportCache.current.size>=12)reportCache.current.delete(reportCache.current.keys().next().value!);reportCache.current.set(key,{at:Date.now(),rows});setRecords(rows);setLoadedRange(key); }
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
    if (!loading && !error && loadedRange===date+"|"+endDate && !printed.current && new URLSearchParams(window.location.search).get("print") === "1") {
      printed.current = true;
      const t = setTimeout(() => window.print(), 900);
      return () => clearTimeout(t);
    }
  }, [loading, error, loadedRange, date, endDate]);

  const groupedClasses = [1, 2, 3].map((g) => ({
    grade: g,
    title: GRADE_TITLES[g],
    items: classes.filter((c) => gradeOf(c.id) === g).sort((a, b) => sectionOf(a.id) - sectionOf(b.id)),
  }));

  const selected = useMemo(
    () => [...new Map(records.map(r=>[r.date+"__"+r.classId,r])).values()].filter((r) =>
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
  const scopeLabel=selectedClassIds.length===1?(classes.find(c=>c.id===selectedClassIds[0])?.name||selectedClassIds[0]):selectedClassIds.length>1?selectedClassIds.length+" فصول محددة":gradeScope==="all"?"جميع الصفوف الثانوية":GRADE_TITLES[Number(gradeScope)];
  const shortHijri=(s:string)=>new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:"Asia/Riyadh"}).format(new Date(s+"T12:00:00+03:00"));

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

      {!loading&&!error&&validRange&&loadedRange===date+"|"+endDate&&<section className="sheet detail-sheet">
        <ReportHeader title={multiDay?"كشف الغياب للفترة المحددة":"كشف الغياب اليومي"} subtitle={scopeLabel}/>
        <section className="report-dates"><span>الميلادي: {rangeLabel}</span><span>الهجري: {rangeHijri}</span></section>
        {absentRows.length?<table className="absent-table">
          <colgroup><col style={{width:"7%"}}/><col style={{width:multiDay?"43%":"62%"}}/><col style={{width:multiDay?"24%":"31%"}}/>{multiDay&&<><col style={{width:"13%"}}/><col style={{width:"13%"}}/></>}</colgroup>
          <thead><tr><th className="num">م</th><th>اسم الطالب</th><th className="center">الصف والفصل</th>{multiDay&&<><th className="center">ميلادي</th><th className="center">هجري</th></>}</tr></thead>
          <tbody>{absentRows.map((row,i)=><tr key={row.id} className={(i>0&&absentRows[i-1].classId!==row.classId?"class-start ":"")+GRADE_CLASS[gradeOf(row.classId)]}><td className="num">{i+1}</td><td className="student-name">{row.name}</td><td className="class-cell center">{row.section}</td>{multiDay&&<><td className="center compact-date" dir="ltr">{row.date}</td><td className="center compact-date">{shortHijri(row.date)}</td></>}</tr>)}</tbody>
        </table>:<p className="empty">{selected.length?"لا توجد حالات غياب مسجلة في السجلات المحددة.":"لا توجد سجلات محفوظة للنطاق والتاريخ المحددين. عدم وجود سجل لا يعني حضور الطلاب."}</p>}
        <div className="signatures"><div><strong>مشرف متابعة الغياب: الأستاذ صادق الخلف</strong><small>التوقيع: __________________</small></div><div><strong>وكيل شؤون الطلاب: الأستاذ جهاد الهاشم</strong><small>التوقيع: __________________</small></div></div>
        <footer className="report-footer"><span>منصة بيت الموهبة والإبداع · السجلات المحفوظة فقط</span><strong>إجمالي الحالات: {total}</strong></footer>
      </section>}

      <style jsx global>{`
        .report{font-family:Tajawal,Tahoma,Arial,sans-serif;max-width:1050px;width:100%;box-sizing:border-box;margin:auto;padding:14px;color:#173a55;background:#eef4f7;min-height:100vh}
        .report *{box-sizing:border-box}.report .controls{display:flex;align-items:end;flex-wrap:wrap;gap:9px;background:#fff;padding:11px;border:1px solid #d4e1e7;border-radius:9px;margin-bottom:12px}
        .report .controls label{display:flex;flex-direction:column;gap:4px;min-width:0;font-weight:800;font-size:12px;color:#36576c}
        .report .controls input,.report .controls select{padding:7px 9px;min-height:36px;border:1px solid #c6dce5;border-radius:6px;max-width:100%;font-family:inherit}
        .report .controls a,.report .controls button{background:#087a70;color:#fff;border:0;border-radius:6px;padding:9px 12px;min-height:36px;font-size:13px;font-weight:800;cursor:pointer;font-family:inherit;text-decoration:none}
        .report .controls button:disabled{opacity:.55;cursor:not-allowed}
        .report .class-bulk-actions{display:flex;flex-wrap:wrap;gap:5px;flex:1 1 100%;align-items:center}.report .class-bulk-actions button{background:#eef5f8;color:#315971;border:1px solid #d6e3e9;padding:5px 8px;min-height:30px;font-size:11px}
        .report .class-multi-label{display:flex;flex-direction:column;gap:5px}.report .class-multi-label select{min-width:170px;min-height:70px}.report .class-multi-label small{color:#567586;font-size:10px}
        .report .sheet{background:#fff;border:1px solid #d0e0e8;border-radius:8px;padding:13px;margin:0;overflow:visible}
        .report .rep-head{background:#153f55;border-bottom:3px solid #d6aa53;border-radius:7px;padding:7px 10px;color:#fff;display:grid;grid-template-columns:48px minmax(0,1fr) 48px;gap:8px;align-items:center;text-align:center}
        .report .crest{width:47px;height:47px;background:#fff;display:grid;place-items:center;border-radius:6px;padding:3px}.report .crest img{max-width:100%;width:41px;height:41px;object-fit:contain}.report .crest span{display:none}
        .report .rep-head-text small{font-size:11px;color:#f2cf83;font-weight:800}.report .rep-head-text h1{font-size:20px;line-height:1.25;margin:1px 0;color:#fff;font-weight:900}.report .rep-head-text p{margin:2px 0 0;color:#ecf5f6;font-size:12px;font-weight:750}.report .rep-head-text .rep-platform{display:none}
        .report-dates{display:flex;justify-content:space-between;gap:9px;flex-wrap:wrap;padding:6px 9px;line-height:1.4;margin:7px 0;border:1px solid #d6e4e9;background:#f0f6f8;border-radius:5px;color:#33576b;font-size:12px;font-weight:800}
        .report .absent-table{margin:0;width:100%;table-layout:fixed;border-collapse:collapse;font-size:13px;text-align:right}
        .report .absent-table th{padding:6px 7px;background:#174b61;border:1px solid #3c6274;color:#fff;font-size:13px;line-height:1.35;font-weight:800}
        .report .absent-table td{padding:5px 7px;border:1px solid #cedce3;vertical-align:middle;line-height:1.35;color:#183b4d;overflow-wrap:anywhere;font-size:13px}
        .report .absent-table tr:nth-child(even){background:#f2f7fa}.report .absent-table .student-name{font-weight:800}.report .absent-table .num,.report .absent-table .center{text-align:center}.report .absent-table .class-cell{font-weight:750;font-size:12px}.report .absent-table .grade-1 .class-cell{background:#e5f1fa}.report .absent-table .grade-2 .class-cell{background:#eee8f7}.report .absent-table .grade-3 .class-cell{background:#fbefd9}
        .report .absent-table .class-start td{border-top:2px solid #779dad}.report .absent-table .compact-date{font-size:11px;white-space:nowrap}
        .report .empty,.report .error,.report .loading{padding:12px;text-align:center;background:#f4f8fa;border:1px solid #d6e3e9;border-radius:6px;font-size:13px}
        .report .error{color:#a73543;background:#fff1f2}
        .report .signatures{display:flex;justify-content:space-between;gap:14px;border-top:1px solid #bed5de;margin-top:14px;padding-top:9px;font-size:12px;line-height:1.5}.report .signatures>div{display:flex;flex-direction:column;gap:3px}.report .signatures strong{font-weight:800}.report .signatures small{font-size:11px;color:#426377}
        .report .report-footer{display:flex;justify-content:space-between;gap:9px;border-top:1px solid #d9e4e9;margin-top:7px;padding-top:6px;font-size:11px;color:#426377;font-weight:700}
        @media(max-width:640px){.report{padding:7px}.report .sheet{padding:6px}.report .rep-head-text h1{font-size:16px}.report .rep-head-text small,.report .rep-head-text p{font-size:10px}.report .absent-table td,.report .absent-table th{padding:4px 3px;font-size:11px}.report .absent-table .compact-date{font-size:9px;white-space:normal}.report .signatures{gap:7px;font-size:10px}.report .controls label{flex:1 1 120px}}
        @media print{
          @page{size:A4 portrait;margin:7mm}
          html,body{width:100%;height:auto;margin:0!important;padding:0!important;background:#fff!important}
          body{print-color-adjust:exact;-webkit-print-color-adjust:exact}
          .report{display:block!important;width:100%!important;max-width:none!important;margin:0!important;padding:0!important;background:#fff!important;min-height:0!important;overflow:visible!important}
          .report .controls{display:none!important}.report .sheet{padding:0!important;border:0!important;border-radius:0;min-height:0!important;height:auto!important;overflow:visible!important}
          .report .rep-head,.report-dates{break-inside:avoid;page-break-inside:avoid}
          .report .absent-table{display:table!important;border-collapse:collapse;table-layout:fixed;width:100%;break-inside:auto}
          .report .absent-table thead{display:table-header-group!important}.report .absent-table tr{break-inside:avoid;page-break-inside:avoid}
          .report .absent-table th,.report .absent-table td{padding:4.5px 6px;font-size:10pt;line-height:1.25;overflow-wrap:anywhere}
          .report .absent-table .compact-date{font-size:8.5pt;white-space:nowrap}
          .report .signatures,.report .report-footer{break-inside:avoid;page-break-inside:avoid}
        }
      `}</style>
    </main>
  );
}
