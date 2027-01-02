"use client";
import TeacherUtilityIcon from "../TeacherUtilityIcon";
import { useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useTeacherClient } from "../../../lib/teacher-client";
import { saveLocalClasses, saveLocalRoster, type UnifiedStudent } from "../../../lib/unified-roster";
import "./students-management.css";

type Student={id:string;code:string;name:string;grade:number;section:string;className:string;active:boolean};
type SchoolClass={id:string;grade:number;section:string;name:string;active:boolean};
type RosterPayload={students?:Student[];classes?:SchoolClass[];selectedClassIds?:string[];scopeCustomized?:boolean};
const rosterCache=new Map<string,{data:RosterPayload;expiresAt:number}>();
const rosterInflight=new Map<string,Promise<RosterPayload>>();
const normalizeRosterSearch=(value:string)=>value.toLowerCase().normalize("NFKC").replace(/[\u064B-\u065F\u0670\u0640]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-0x660)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-0x6f0)).replace(/\s+/g," ").trim();
async function fetchJson(url:string,init:RequestInit={}){
  const controller=new AbortController();const timer=window.setTimeout(()=>controller.abort(),15000);
  try{const response=await fetch(url,{...init,cache:"no-store",signal:controller.signal});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.message||"تعذر تنفيذ العملية");return data;}finally{window.clearTimeout(timer);}
}
async function fetchRoster(key:string,subjectId:string,grade:number|null,stage:string,force=false){
  const cached=rosterCache.get(key);if(!force&&cached&&cached.expiresAt>Date.now())return cached.data;
  const existing=rosterInflight.get(key);if(existing)return existing;
  const params=new URLSearchParams({subjectId,stage});if(grade)params.set("grade",String(grade));
  const pending=fetchJson("/api/teacher/students?"+params) as Promise<RosterPayload>;rosterInflight.set(key,pending);
  try{const data=await pending;rosterCache.set(key,{data,expiresAt:Date.now()+300000});return data;}finally{rosterInflight.delete(key);}
}
function classMatches(s:Student,c:SchoolClass){return s.grade===c.grade&&String(s.section)===String(c.section);}
function StudentIcon({name}:{name:"users"|"classes"|"refresh"|"search"|"qr"|"prev"|"next"|"reset"}){
 const paths:Record<typeof name,string>={users:"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M22 21v-2a4 4 0 0 0-3-3.9M16 3.2a4 4 0 0 1 0 7.6",classes:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",refresh:"M20 7v5h-5M4 17v-5h5M5 8a8 8 0 0 1 13-3l2 2M19 16a8 8 0 0 1-13 3l-2-2",search:"M21 21l-5.2-5.2M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",qr:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM21 14v7h-7m3-3v3",prev:"m9 5 7 7-7 7",next:"m15 5-7 7 7 7",reset:"M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5"};
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}
function Dialog({children,label,onClose}:{children:React.ReactNode;label:string;onClose:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=ref.current;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close();};},[]);
  return <dialog ref={ref} className="sm-dialog" aria-label={label} onCancel={event=>{event.preventDefault();onClose();}}>{children}</dialog>;
}
export default function StudentsPage(){
  const session=useTeacherClient();
  const subjectId=String(session?.subjectKey||"");const activeGrade=session?.activeGrade||null;const workspaceKey=String(session?.workspaceKey||subjectId);const teacherId=String(session?.teacherId||"");
  const stage=workspaceKey.includes("--middle")||(session?.activeGradeLabel||"").includes("المتوسط")?"middle":"secondary";
  const cacheKey=[teacherId,workspaceKey,activeGrade,stage].join(":");
  const [students,setStudents]=useState<Student[]>([]);const [classes,setClasses]=useState<SchoolClass[]>([]);
  const [customized,setCustomized]=useState(false);const [selectedClass,setSelectedClass]=useState("");const [search,setSearch]=useState("");const [page,setPage]=useState(1);const [pageSize,setPageSize]=useState(25);
  const [message,setMessage]=useState("");const [error,setError]=useState(false);const [loading,setLoading]=useState(true);
  const [availableClasses,setAvailableClasses]=useState<SchoolClass[]>([]);const [draftIds,setDraftIds]=useState<string[]>([]);const [committedIds,setCommittedIds]=useState<string[]>([]);
  const [managing,setManaging]=useState(false);const [loadingOptions,setLoadingOptions]=useState(false);const [optionError,setOptionError]=useState("");const [savingScope,setSavingScope]=useState(false);
  const [qrStudent,setQrStudent]=useState<Student|null>(null);const [copied,setCopied]=useState(false);const [pdfBusy,setPdfBusy]=useState(false);const [excelBusy,setExcelBusy]=useState(false);
  const autoLoadKeyRef=useRef("");
  function notify(text:string,failed=false){setMessage(text);setError(failed);}
  async function load(force=false){
    if(!teacherId||!subjectId)return;setLoading(true);if(!force)notify("");
    try{const data=await fetchRoster(cacheKey,subjectId,activeGrade,stage,force);
      const adopted=data.scopeCustomized===true;const nextClasses=adopted&&Array.isArray(data.classes)?data.classes:[];const nextStudents=adopted&&Array.isArray(data.students)?data.students.filter(s=>nextClasses.some(c=>classMatches(s,c))):[];
      setCustomized(adopted);setClasses(nextClasses);setStudents(nextStudents);setCommittedIds(adopted?(data.selectedClassIds||nextClasses.map(c=>c.id)):[]);
      setSelectedClass(current=>nextClasses.some(c=>c.id===current)?current:"");setPage(1);
      if(adopted){try{saveLocalRoster(teacherId,nextStudents as UnifiedStudent[],workspaceKey);saveLocalClasses(teacherId,nextClasses.map(c=>c.name),workspaceKey);}catch{}}
    }catch(e){notify(e instanceof Error?e.message:"تعذر تحميل قائمة الطلاب",true);}finally{setLoading(false);}
  }
  useEffect(()=>{if(!teacherId||!subjectId||autoLoadKeyRef.current===cacheKey)return;autoLoadKeyRef.current=cacheKey;void load();},[cacheKey,teacherId,subjectId]);
  const activeClass=classes.find(c=>c.id===selectedClass);
  const indexed=useMemo(()=>[...students].sort((a,b)=>a.name.localeCompare(b.name,"ar")).map(student=>({student,searchText:normalizeRosterSearch(student.name+" "+student.code)})),[students]);
  const searchTerms=useMemo(()=>normalizeRosterSearch(search).split(" ").filter(Boolean),[search]);
  const visible=useMemo(()=>indexed.filter(({student,searchText})=>(!activeClass||classMatches(student,activeClass))&&searchTerms.every(term=>searchText.includes(term))).map(x=>x.student),[indexed,activeClass,searchTerms]);
  const metrics=useMemo(()=>classes.map(c=>({...c,count:students.filter(s=>classMatches(s,c)).length})),[classes,students]);
  const pages=Math.max(1,Math.ceil(visible.length/pageSize));const currentPage=Math.min(page,pages);const pageRows=useMemo(()=>visible.slice((currentPage-1)*pageSize,currentPage*pageSize),[visible,currentPage,pageSize]);
  const rangeStart=visible.length?(currentPage-1)*pageSize+1:0,rangeEnd=Math.min(currentPage*pageSize,visible.length);
  const scopeLabel=activeClass?.name||"جميع فصولي";
  function selectClass(id:string){setSelectedClass(id);setPage(1);}
  async function openManager(){
    if(!activeGrade||!subjectId)return;setManaging(true);setLoadingOptions(true);setOptionError("");setAvailableClasses([]);setDraftIds([]);
    try{const params=new URLSearchParams({subjectId,grade:String(activeGrade),stage});const data=await fetchJson("/api/teacher/class-options?"+params);const available:SchoolClass[]=Array.isArray(data.availableClasses)?data.availableClasses:[];setAvailableClasses(available);const ids=customized?committedIds:Array.isArray(data.selectedClassIds)?data.selectedClassIds:[];setDraftIds(ids.filter((id:string)=>available.some(c=>c.id===id)));}catch(e){setOptionError(e instanceof Error?e.message:"تعذر تحميل الفصول");}finally{setLoadingOptions(false);}
  }
  async function saveClassScope(){
    if(!subjectId||!activeGrade||savingScope||loadingOptions||optionError)return;
    if(!draftIds.length&&!window.confirm("إلغاء تحديد جميع الفصول لا يحذف سجلات الطلاب. هل تريد المتابعة؟"))return;
    setSavingScope(true);setOptionError("");
    try{await fetchJson("/api/teacher/class-scope",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({subjectId,grade:activeGrade,stage,selectedClassIds:draftIds})});rosterCache.delete(cacheKey);setCommittedIds(draftIds);setCustomized(true);setManaging(false);notify("تم اعتماد فصولك. تُستخدم القوائم نفسها في المتابعة والتحصيل والتقارير.");await load(true);}catch(e){setOptionError(e instanceof Error?e.message:"تعذر حفظ الفصول");}finally{setSavingScope(false);}
  }
  async function exportExcel(){
    if(!visible.length||excelBusy)return;setExcelBusy(true);try{const XLSX=await import("xlsx");const workbook=XLSX.utils.book_new();const sheet=XLSX.utils.json_to_sheet(visible.map((s,i)=>({م:i+1,"اسم الطالب":s.name,"الفصل":s.className,"كود الطالب":s.code})));sheet["!cols"]=[{wch:6},{wch:34},{wch:22},{wch:18}];XLSX.utils.book_append_sheet(workbook,sheet,"الطلاب");XLSX.writeFile(workbook,"طلاب-"+scopeLabel+".xlsx");}catch{notify("تعذر تصدير Excel.",true);}finally{setExcelBusy(false);}
  }
  async function exportPdf(){
    if(!visible.length||pdfBusy)return;setPdfBusy(true);notify("");let target:HTMLDivElement|null=null;
    try{
      const html2canvas=(await import("html2canvas")).default;const{jsPDF}=await import("jspdf");const pdf=new jsPDF({orientation:"portrait",unit:"mm",format:"a4"});
      await document.fonts?.ready;
      target=document.createElement("div");target.id="sm-pdf-page";Object.assign(target.style,{position:"fixed",left:"-10000px",top:"0",width:"760px",padding:"24px",background:"#fff",color:"#12334a",fontFamily:getComputedStyle(document.body).fontFamily,direction:"rtl",boxSizing:"border-box"});document.body.appendChild(target);
      const chunks=Math.ceil(visible.length/25);
      for(let p=0;p<chunks;p++){
        target.replaceChildren();const title=document.createElement("h2");title.textContent="كشف الطلاب — "+scopeLabel;Object.assign(title.style,{color:"#103c55",fontSize:"24px",margin:"0 0 8px"});target.appendChild(title);
        const info=document.createElement("p");info.textContent="مدارس التهذيب | "+(session?.subject||"المادة")+" | المعلم: "+(session?.teacherName||"")+" | "+visible.length+" طالب";Object.assign(info.style,{fontSize:"14px",margin:"0 0 16px"});target.appendChild(info);
        const table=document.createElement("table");Object.assign(table.style,{width:"100%",borderCollapse:"collapse",fontSize:"14px",tableLayout:"fixed"});
        const head=table.createTHead().insertRow();["م","اسم الطالب","الفصل","كود الطالب"].forEach((label,i)=>{const th=document.createElement("th");th.textContent=label;Object.assign(th.style,{background:"#124b5d",color:"#fff",padding:"10px 6px",border:"1px solid #c9d8df",width:["7%","46%","26%","21%"][i]});head.appendChild(th);});
        const body=table.createTBody();visible.slice(p*25,(p+1)*25).forEach((s,i)=>{const row=body.insertRow();[String(p*25+i+1),s.name,s.className,s.code].forEach((value,j)=>{const cell=row.insertCell();cell.textContent=value;Object.assign(cell.style,{padding:"8px 6px",border:"1px solid #c9d8df",textAlign:j===1?"right":"center",background:i%2?"#f1f6f7":"#fff",overflowWrap:"anywhere"});});});target.appendChild(table);
        const footer=document.createElement("p");footer.textContent="صفحة "+(p+1)+" من "+chunks;Object.assign(footer.style,{textAlign:"center",color:"#4c6879",fontSize:"13px",margin:"13px 0 0"});target.appendChild(footer);
        const canvas=await html2canvas(target,{scale:1.7,backgroundColor:"#ffffff",onclone:doc=>{const clone=doc.getElementById("sm-pdf-page");if(clone){clone.style.position="absolute";clone.style.left="0";clone.style.top="0";}}});const ratio=Math.min(196/canvas.width,283/canvas.height);if(p)pdf.addPage();pdf.addImage(canvas.toDataURL("image/png"),"PNG",7,7,canvas.width*ratio,canvas.height*ratio);
      }pdf.save("كشف-"+scopeLabel+".pdf");notify("تم إنشاء كشف الطلاب كاملًا.");
    }catch{notify("تعذر تصدير PDF الآن.",true);}finally{target?.remove();setPdfBusy(false);}
  }
  const paging=()=><div className="sm-page-controls"><button type="button" className="sm-btn sm-outline" title="السابق" aria-label="الصفحة السابقة" disabled={currentPage<=1} onClick={()=>setPage(currentPage-1)}><StudentIcon name="prev"/></button><bdi dir="ltr">{currentPage} / {pages}</bdi><button type="button" className="sm-btn sm-outline" title="التالي" aria-label="الصفحة التالية" disabled={currentPage>=pages} onClick={()=>setPage(currentPage+1)}><StudentIcon name="next"/></button></div>;
  return <main className="teacher-students-management sm-academic-workspace" dir="rtl" aria-busy={loading}>
    <header className="sm-header sm-compact-header">
      <div className="sm-title"><span className="sm-title-icon"><StudentIcon name="users"/></span><div><h1>إدارة الطلاب</h1><p>{session?.subject||"المادة"} · {session?.activeGradeLabel||"الصف الحالي"}</p></div></div>
      <div className="sm-quick-summary" aria-label="ملخص الطلاب والفصول">
       <div className="sm-quick-stat sm-total"><StudentIcon name="users"/><span>إجمالي الطلاب</span><strong dir="ltr">{loading&&!students.length?"—":students.length}</strong></div>
       <div className="sm-quick-stat sm-approved"><StudentIcon name="classes"/><span>الفصول المعتمدة</span><strong dir="ltr">{loading&&!classes.length?"—":classes.length}</strong></div>
      </div>
      <div className="sm-actions sm-header-actions"><button type="button" className="sm-btn sm-outline" onClick={()=>void load(true)} disabled={loading}><StudentIcon name="refresh"/>{loading?"جارٍ التحميل…":"تحديث"}</button><button type="button" className="sm-btn sm-primary" onClick={()=>void openManager()} disabled={!activeGrade||loading}><StudentIcon name="classes"/>إدارة فصولي</button></div>
    </header>
    {message&&<p className={"sm-alert"+(error?" sm-alert-error":"")} role={error?"alert":"status"}>{message}</p>}
    {classes.length>0?<section className="sm-panel sm-roster" aria-label="قائمة الطلاب">
      <nav className="sm-class-nav" aria-label="تصفية حسب الفصل">
       <span className="sm-nav-label"><StudentIcon name="classes"/>الفصل</span>
       <div className="sm-classes">
        <button type="button" data-tone="all" aria-pressed={!selectedClass} className={!selectedClass?"sm-class active":"sm-class"} onClick={()=>selectClass("")}><b>جميع فصولي</b><small title="عدد الطلاب" dir="ltr">{students.length}</small></button>
        {metrics.map((c,i)=><button type="button" key={c.id} data-tone={i%6} className={selectedClass===c.id?"sm-class active":"sm-class"} aria-pressed={selectedClass===c.id} onClick={()=>selectClass(c.id)} title={c.name+" · "+c.count+" طالب"}><b>{c.name}</b><small title="عدد الطلاب" dir="ltr">{c.count}</small></button>)}
       </div>
      </nav>
      <div className="sm-toolbar sm-compact-toolbar">
       <div className="sm-list-title"><h2>قائمة الطلاب</h2></div>
       <label className="sm-search"><span className="sm-search-box"><StudentIcon name="search"/><input type="search" aria-label="البحث عن طالب" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}} placeholder="ابحث بالاسم أو الكود" /></span></label>
       {(search||selectedClass)&&<button type="button" className="sm-btn sm-outline sm-reset" onClick={()=>{setSearch("");selectClass("");}} title="إعادة ضبط البحث والفصل"><StudentIcon name="reset"/>إعادة ضبط</button>}
       <div className="sm-list-controls"><span className="sm-range" aria-live="polite"><bdi dir="ltr">{rangeStart}–{rangeEnd}</bdi> من <bdi dir="ltr">{visible.length}</bdi></span><label className="sm-page-size"><span>عرض</span><select aria-label="عدد الطلاب في الصفحة" value={pageSize} onChange={e=>{setPageSize(Number(e.target.value));setPage(1)}}><option value={25}>25</option><option value={50}>50</option></select></label>{paging()}</div>
       <div className="sm-actions sm-export-actions"><button type="button" className="sm-btn sm-export teacher-utility-action" title="تصدير جميع نتائج التصفية Excel" aria-label="تصدير Excel" onClick={()=>void exportExcel()} disabled={excelBusy||!visible.length}><TeacherUtilityIcon kind="excel"/>{excelBusy?"جارٍ التصدير…":"Excel"}</button><button type="button" className="sm-btn sm-pdf teacher-utility-action" title="تصدير جميع نتائج التصفية PDF" aria-label="تصدير PDF" onClick={()=>void exportPdf()} disabled={pdfBusy||!visible.length}><TeacherUtilityIcon kind="pdf"/>{pdfBusy?"جارٍ التصدير…":"PDF"}</button></div>
      </div>
      <div className="sm-table-wrap"><table className="sm-table"><thead><tr><th scope="col">م</th><th scope="col">اسم الطالب</th><th scope="col">الفصل</th><th scope="col">كود الطالب</th><th scope="col">الإجراء</th></tr></thead><tbody>{pageRows.map((s,i)=><tr key={s.id}><td data-label="م" className="sm-row-number"><bdi dir="ltr">{(currentPage-1)*pageSize+i+1}</bdi></td><td data-label="الطالب" className="sm-student-name">{s.name}</td><td data-label="الفصل"><span className="sm-roster-class">{s.className}</span></td><td data-label="كود الطالب"><code dir="ltr">{s.code}</code></td><td data-label="الإجراء"><button type="button" className="sm-card-button" aria-label={"بطاقة دخول "+s.name} onClick={()=>{setQrStudent(s);setCopied(false);}}><StudentIcon name="qr"/>بطاقة الدخول</button></td></tr>)}</tbody></table>{!visible.length&&<div className="sm-empty sm-no-results"><StudentIcon name="search"/><b>لا توجد نتائج مطابقة</b><button type="button" className="sm-btn sm-outline" onClick={()=>{setSearch("");selectClass("");}}>إعادة ضبط الفلاتر</button></div>}</div>
      <footer className="sm-table-footer"><span>{visible.length} طالب · {pages} صفحة</span>{paging()}</footer>
    </section>:<section className="sm-panel"><div className="sm-empty sm-setup-empty"><StudentIcon name="classes"/>{loading?"جارٍ تحميل الفصول…":<><b>{customized?"لا توجد فصول معتمدة":"اعتمد فصولك للبدء"}</b><span>اختر الفصول التي تدرّسها من سجل الإدارة المركزي.</span><button type="button" className="sm-btn sm-primary" onClick={()=>void openManager()} disabled={!activeGrade}><StudentIcon name="classes"/>اختيار الفصول</button></>}</div></section>}
    {managing&&<Dialog label="إدارة فصولي" onClose={()=>{if(!savingScope)setManaging(false);}}><div className="sm-dialog-head"><div className="tm-class-title"><span className="tm-header-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><path d="m14 18 2.5 2.5L21 15"/></svg></span><div><h2>اعتماد فصولي</h2><p>{session?.subject||"المادة الدراسية"} · {session?.activeGradeLabel||"الصف الحالي"}</p></div></div><button type="button" className="sm-close" aria-label="إغلاق" onClick={()=>setManaging(false)} disabled={savingScope}>×</button></div>{optionError&&<p className="sm-alert sm-alert-error" role="alert">{optionError}</p>}{loadingOptions?<div className="sm-empty">جارٍ تحميل خيارات الفصول…</div>:<><div className="tm-class-progress"><div><strong>{draftIds.length} <small>من {availableClasses.length}</small></strong><span>فصول مختارة</span></div><div className="tm-class-progress-track" role="progressbar" aria-label="الفصول المختارة" aria-valuemin={0} aria-valuemax={Math.max(1,availableClasses.length)} aria-valuenow={draftIds.length}><i style={{width:(availableClasses.length?Math.round(draftIds.length/availableClasses.length*100):0)+"%"}}/></div><div className="tm-class-actions"><button type="button" onClick={()=>setDraftIds(availableClasses.map(c=>c.id))} disabled={savingScope||draftIds.length===availableClasses.length}>تحديد الكل</button><button type="button" onClick={()=>setDraftIds([])} disabled={savingScope||!draftIds.length}>مسح التحديد</button></div></div><div className="sm-options">{availableClasses.map(c=><label key={c.id} className={draftIds.includes(c.id)?"selected":""}><input type="checkbox" checked={draftIds.includes(c.id)} disabled={savingScope} onChange={()=>setDraftIds(old=>old.includes(c.id)?old.filter(id=>id!==c.id):[...old,c.id])}/><span className="tm-class-name"><b>{c.name}</b><small>{draftIds.includes(c.id)?"مختار":"غير مختار"}</small></span></label>)}{!availableClasses.length&&!optionError&&<p>لا توجد فصول متاحة في سجل الإدارة.</p>}</div></>}<footer className="sm-dialog-footer"><button type="button" className="sm-btn sm-outline" disabled={savingScope} onClick={()=>setManaging(false)}>إلغاء</button><button type="button" className="sm-btn sm-primary" disabled={savingScope||loadingOptions||!!optionError} onClick={()=>void saveClassScope()}>{savingScope?"جارٍ الحفظ…":"اعتماد فصولي ("+draftIds.length+")"}</button></footer></Dialog>}
    {qrStudent&&<Dialog label="بطاقة دخول الطالب" onClose={()=>setQrStudent(null)}><div className="sm-dialog-head"><div><h2>{qrStudent.name}</h2><p>{qrStudent.className}</p></div><button type="button" className="sm-close" aria-label="إغلاق" onClick={()=>setQrStudent(null)}>×</button></div><div className="sm-qr"><QRCodeSVG value={"https://lahooni-mawhiba.vercel.app/student/qr/"+encodeURIComponent(qrStudent.code)} size={216}/><strong dir="ltr">{qrStudent.code}</strong><button type="button" className="sm-btn sm-outline" onClick={()=>{void navigator.clipboard.writeText(qrStudent.code).then(()=>setCopied(true)).catch(()=>setCopied(false));}}>{copied?"تم النسخ":"نسخ الكود"}</button><p>رمز الدخول للطالب وولي الأمر.</p></div></Dialog>}
  </main>;
}
