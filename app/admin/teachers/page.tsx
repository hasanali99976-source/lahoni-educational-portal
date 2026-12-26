"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState, useRef } from "react";
import { normalizeAssignments } from "../../../lib/teacher-assignments";
import { SUBJECT_CONFIG } from "../../../lib/subject-config";

type Stage = "middle"|"secondary";
type Assignment = { id?: string; stage?:Stage; subjectId: string; subjectLabel?: string; grade: string; section: string; label?: string };
type Teacher = { id: string; name: string; active: boolean; username?: string; subjectIds: string[]; assignments: Assignment[] };

const SUBJECTS = [...Object.values(SUBJECT_CONFIG).map(item => [item.key, item.label] as const), ["daily-absence","سجل الغياب اليومي"] as const].sort((a,b)=>a[1].localeCompare(b[1],"ar"));
const SECONDARY_GRADES=["الأول الثانوي","الثاني الثانوي","الثالث الثانوي"] as const;
const MIDDLE_GRADES=["الأول المتوسط","الثاني المتوسط","الثالث المتوسط"] as const;
const SECTIONS = ["الكل","١","٢","٣","٤","٥","٦","٧","٨"] as const;
const emptyAssignment = (stage:Stage="secondary"): Assignment => ({ stage,subjectId:"", grade:"", section:"" });
const MANUAL_SUBJECT_OPTION = "__manual_subject__";
const ar = (value:number) => new Intl.NumberFormat("ar-SA-u-nu-arab").format(value||0);

const SUBJECT_TRANSLATIONS: Record<string,string> = {"اللغة الصينية":"chinese","الصينية":"chinese","اللغة الفرنسية":"french","الفرنسية":"french","اللغة الالمانية":"german","اللغة الألمانية":"german","الألمانية":"german","البرمجة":"programming","الروبوت":"robotics","الروبوتات":"robotics","الذكاء الاصطناعي":"artificial-intelligence","الأمن السيبراني":"cybersecurity","الاقتصاد":"economics","القانون":"law","التسويق":"marketing","المحاسبة":"accounting","علم النفس":"psychology","الفلسفة":"philosophy","المهارات الرقمية":"digital-skills"};
function normalizeArabicText(value:string){return value.trim().replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/\s+/g," ");}
function transliterateArabic(value:string){const map:Record<string,string>={ا:"a",ب:"b",ت:"t",ث:"th",ج:"j",ح:"h",خ:"kh",د:"d",ذ:"dh",ر:"r",ز:"z",س:"s",ش:"sh",ص:"s",ض:"d",ط:"t",ظ:"z",ع:"a",غ:"gh",ف:"f",ق:"q",ك:"k",ل:"l",م:"m",ن:"n",ه:"h",و:"w",ي:"y",ء:"",ئ:"y",ؤ:"w"};return normalizeArabicText(value).split("").map(char=>map[char]??(/[a-z0-9]/i.test(char)?char.toLowerCase():char===" "?"-":"")).join("").replace(/-+/g,"-").replace(/^-|-$/g,"");}
function customSubjectIdentity(label:string){const normalized=normalizeArabicText(label);const translated=Object.entries(SUBJECT_TRANSLATIONS).find(([name])=>normalizeArabicText(name)===normalized)?.[1];const slug=translated||transliterateArabic(label)||"subject";return `custom-${slug}~${encodeURIComponent(label.trim())}`;}
function customSubjectLabel(subjectId:string){const marker=subjectId.indexOf("~");if(!subjectId.startsWith("custom-")||marker<0)return "";try{return decodeURIComponent(subjectId.slice(marker+1));}catch{return "";}}


type Icon = "users"|"book"|"check"|"layers"|"plus"|"refresh"|"search"|"edit"|"pause"|"trash"|"close"|"arrow";
function Icon({name}:{name:Icon}) {
  const paths:Record<Icon,React.ReactNode>={
    users:<><circle cx="9" cy="8" r="3"/><path d="M3 20v-3a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v3m1-15a3 3 0 0 1 0 6m2 2a5 5 0 0 1 3 4v3"/></>,
    book:<><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h5"/></>,
    check:<><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></>,
    layers:<><path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/></>,
    plus:<path d="M12 5v14M5 12h14"/>,refresh:<><path d="M20 10a8 8 0 1 0-2 7M20 4v6h-6"/></>,
    search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
    edit:<><path d="m14 5 5 5M4 20l5-1L20 8a2 2 0 0 0-5-5L4 14l-1 6Z"/></>,
    pause:<><rect x="7" y="5" width="3" height="14" rx="1"/><rect x="14" y="5" width="3" height="14" rx="1"/></>,
    trash:<path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7"/>,
    close:<path d="m6 6 12 12M18 6 6 18"/>,arrow:<path d="M19 12H5m6-6-6 6 6 6"/>
  };
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}
const stageOf=(a:Assignment):Stage=>a.stage==="middle"||String(a.grade||"").includes("المتوسط")?"middle":"secondary";
const labelOf=(a:Assignment)=>a.subjectLabel||SUBJECTS.find(([id])=>id===a.subjectId)?.[1]||customSubjectLabel(a.subjectId)||a.subjectId;
const nameOf=(t:Teacher)=>t.name?.trim()||t.username?.trim()||"اسم غير مسجل";
const searchText=(s:string)=>normalizeArabicText(s).toLowerCase().replace(/[٠-٩]/g,n=>String("٠١٢٣٤٥٦٧٨٩".indexOf(n)));
const rowKey=(a:Assignment)=>JSON.stringify([stageOf(a),a.subjectId,a.subjectLabel||"",a.grade,a.section]);
function groupsOf(rows:Assignment[]){
  const subjects=new Map<string,{id:string;label:string;grades:Map<string,{grade:string;stage:Stage;sections:Set<string>}>}>();
  rows.forEach(a=>{
    const item=subjects.get(a.subjectId)||{id:a.subjectId,label:labelOf(a),grades:new Map<string,{grade:string;stage:Stage;sections:Set<string>}>()};
    const k=stageOf(a)+"|"+a.grade;
    const grade=item.grades.get(k)||{grade:a.grade||"الصف غير محدد",stage:stageOf(a),sections:new Set<string>()};
    if(a.section)grade.sections.add(a.section);item.grades.set(k,grade);subjects.set(a.subjectId,item);
  });
  return [...subjects.values()];
}
function cleanAssignments(rows:Assignment[]){
  if(!rows.length||rows.some(a=>!a.subjectId||!a.grade||!a.section))throw new Error("أكمل المادة والصف والفصل لكل تكليف.");
  const result=normalizeAssignments(rows.map(a=>({stage:stageOf(a),subjectId:a.subjectId,subjectLabel:a.subjectLabel,grade:a.grade,section:a.section})));
  if(result.length!==rows.length)throw new Error("يوجد إسناد مكرر أو غير مكتمل. راجع التكليفات.");
  return result;
}
function AssignmentEditor({rows,setRows}:{rows:Assignment[];setRows:(rows:Assignment[])=>void}){
  const [custom,setCustom]=useState<{index:number;name:string}|null>(null);
  const update=(index:number,patch:Partial<Assignment>)=>setRows(rows.map((row,i)=>i===index?{...row,...patch,id:undefined,label:undefined}:row));
  function changeSubject(index:number,value:string){
    if(value===MANUAL_SUBJECT_OPTION){setCustom({index,name:""});return;}
    if(value==="daily-absence"){
      const next=rows.filter((a,i)=>i!==index&&a.subjectId!=="daily-absence");
      setRows([...next,...SECONDARY_GRADES.map(grade=>({stage:"secondary" as Stage,subjectId:value,subjectLabel:"سجل الغياب اليومي",grade,section:"الكل"}))]);return;
    }
    update(index,{subjectId:value,subjectLabel:SUBJECTS.find(([id])=>id===value)?.[1]||customSubjectLabel(value)||undefined});
  }
  return <section className="tm-editor"><div className="tm-editor-head"><div><h3>المواد والفصول المسندة</h3><p>حدد المادة والمرحلة والصف والفصل لكل تكليف.</p></div><span className="tm-count">{ar(rows.length)} تكليف</span></div>
    {rows.map((row,i)=><div className="tm-edit-row" key={i}>
      <label>المادة<select value={row.subjectId} onChange={e=>changeSubject(i,e.target.value)}><option value="">اختر المادة</option>{row.subjectId&&!SUBJECTS.some(([id])=>id===row.subjectId)&&<option value={row.subjectId}>{labelOf(row)}</option>}{SUBJECTS.map(([id,label])=><option key={id} value={id}>{label}</option>)}<option value={MANUAL_SUBJECT_OPTION}>+ مادة أخرى</option></select></label>
      <label>المرحلة<select value={stageOf(row)} onChange={e=>update(i,{stage:e.target.value as Stage,grade:"",section:""})}><option value="secondary">الثانوية</option><option value="middle">المتوسطة</option></select></label>
      <label>الصف<select value={row.grade} onChange={e=>update(i,{grade:e.target.value})}><option value="">اختر الصف</option>{row.grade&&!(stageOf(row)==="middle"?MIDDLE_GRADES:SECONDARY_GRADES).some(g=>g===row.grade)&&<option>{row.grade}</option>}{(stageOf(row)==="middle"?MIDDLE_GRADES:SECONDARY_GRADES).map(g=><option key={g}>{g}</option>)}</select></label>
      <label>الفصل<select value={row.section} onChange={e=>update(i,{section:e.target.value})}><option value="">اختر الفصل</option>{row.section&&!SECTIONS.some(s=>s===row.section)&&<option>{row.section}</option>}{SECTIONS.map(s=><option key={s} value={s}>{s==="الكل"?"جميع الفصول":s}</option>)}</select></label>
      <button type="button" className="tm-button tm-danger tm-remove" title="إزالة التكليف من النموذج" aria-label="إزالة التكليف من النموذج" onClick={()=>{setRows(rows.filter((_,j)=>j!==i));setCustom(null);}}><Icon name="trash"/></button>
    </div>)}
    {custom&&<div className="tm-custom"><label>اسم المادة الجديدة<input value={custom.name} onChange={e=>setCustom({...custom,name:e.target.value})}/></label><button type="button" className="tm-button tm-primary" disabled={!custom.name.trim()} onClick={()=>{update(custom.index,{subjectId:customSubjectIdentity(custom.name),subjectLabel:custom.name.trim()});setCustom(null);}}>اعتماد المادة</button><button type="button" className="tm-button" onClick={()=>setCustom(null)}>إلغاء</button></div>}
    <button type="button" className="tm-button tm-add-row" onClick={()=>setRows([...rows,emptyAssignment()])}><Icon name="plus"/> إضافة تكليف</button>
  </section>;
}
async function api(path:string,init?:RequestInit){
  const response=await fetch(path,{cache:"no-store",...init});
  if(response.status===401||response.status===403){window.location.assign("/admin");throw new Error("انتهت جلسة الإدارة.");}
  const data=await response.json().catch(()=>({}));
  if(!response.ok||data.ok===false)throw new Error(data.message||"تعذر تنفيذ العملية. حاول مرة أخرى.");
  return data;
}

export default function AdminTeachersPage(){
  const [teachers,setTeachers]=useState<Teacher[]>([]),[loaded,setLoaded]=useState(false),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState("");
  const [search,setSearch]=useState(""),[stage,setStage]=useState("all"),[status,setStatus]=useState("all"),[subject,setSubject]=useState("all"),[page,setPage]=useState(1);
  const [editor,setEditor]=useState<{original:Teacher|null;name:string;password:string;rows:Assignment[]}|null>(null);
  const [deleting,setDeleting]=useState<Teacher|null>(null),[deleteSubjectData,setDeleteSubjectData]=useState(false);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
  const inflight=useRef(false);
  const load=useCallback(async()=>{
    if(inflight.current)return;
    inflight.current=true;setLoading(true);setLoadError("");
    try{const data=await api("/api/admin/teachers",{signal:AbortSignal.timeout(15000)});if(!Array.isArray(data.teachers))throw new Error("لم تصل قائمة المعلمين.");setTeachers(data.teachers);setLoaded(true);}
    catch(e){setLoadError(e instanceof Error?e.message:"تعذر تحميل المعلمين.");}
    finally{inflight.current=false;setLoading(false);}
  },[]);
  useEffect(()=>{void load();},[load]);
  const availableSubjects=useMemo(()=>[...new Map(teachers.flatMap(t=>(t.assignments||[]).map(a=>[a.subjectId,labelOf(a)] as const))).entries()].sort((a,b)=>a[1].localeCompare(b[1],"ar")),[teachers]);
  const filtered=useMemo(()=>{
    const q=searchText(search);
    return teachers.filter(t=>{
      const rows=t.assignments||[];
      const scope=rows.filter(a=>(stage==="all"||stageOf(a)===stage)&&(subject==="all"||a.subjectId===subject));
      if((stage!=="all"||subject!=="all")&&!scope.length)return false;
      if(status==="active"&&!t.active||status==="inactive"&&t.active||status==="unassigned"&&rows.length)return false;
      return !q||searchText(nameOf(t)).includes(q)||scope.some(a=>searchText([labelOf(a),a.grade,a.section].join(" ")).includes(q));
    });
  },[teachers,search,stage,status,subject]);
  useEffect(()=>setPage(1),[search,stage,status,subject]);
  const scopedRows=filtered.flatMap(t=>(t.assignments||[]).filter(a=>(stage==="all"||stageOf(a)===stage)&&(subject==="all"||a.subjectId===subject)));
  const metrics:{label:string;value:number;note:string;icon:Icon;tone:string}[]=[
    {label:"المعلمون",value:filtered.length,note:"حسابات ضمن العرض",icon:"users",tone:"blue"},
    {label:"الحسابات المفعّلة",value:filtered.filter(t=>t.active).length,note:ar(filtered.filter(t=>!t.active).length)+" متوقف",icon:"check",tone:"green"},
    {label:"المواد",value:new Set(scopedRows.map(a=>a.subjectId)).size,note:"مواد مسندة",icon:"book",tone:"purple"},
    {label:"التكليفات",value:scopedRows.length,note:"مادة / صف / فصل",icon:"layers",tone:"gold"}
  ];
  const pages=Math.max(1,Math.ceil(filtered.length/12)),current=Math.min(page,pages);
  function openEditor(t:Teacher|null){setError("");setEditor({original:t,name:t?nameOf(t):"",password:"",rows:t?(t.assignments||[]).map(a=>({...a})):[emptyAssignment()]});}
  async function save(e:FormEvent){
    e.preventDefault();if(!editor||busy)return;setBusy(true);setError("");setMessage("");
    try{
      const name=editor.name.trim();
      if(name.length<3)throw new Error("اكتب اسم المعلم كاملًا.");
      if((!editor.original||editor.password)&&editor.password.length<8)throw new Error("الرقم السري لا يقل عن ٨ خانات.");
      const changed=!editor.original||JSON.stringify(editor.rows.map(rowKey))!==JSON.stringify((editor.original.assignments||[]).map(rowKey));
      const payload={name,...(editor.password?{password:editor.password}:{}),...(changed?{assignments:cleanAssignments(editor.rows)}:{})};
      await api(editor.original?"/api/admin/teachers/"+encodeURIComponent(editor.original.id):"/api/admin/teachers",{method:editor.original?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      setEditor(null);setMessage("تم حفظ حساب المعلم وإسناده.");await load();
    }catch(e){setError(e instanceof Error?e.message:"تعذر الحفظ.");}finally{setBusy(false);}
  }
  async function toggle(t:Teacher){
    if(busy)return;setBusy(true);setError("");setMessage("");
    try{await api("/api/admin/teachers/"+encodeURIComponent(t.id),{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({active:!t.active})});setTeachers(ts=>ts.map(x=>x.id===t.id?{...x,active:!t.active}:x));setMessage(t.active?"تم إيقاف الحساب.":"تم تفعيل الحساب.");await load();}
    catch(e){setError(e instanceof Error?e.message:"تعذر تحديث الحساب.");}finally{setBusy(false);}
  }
  async function remove(){
    if(!deleting||busy)return;setBusy(true);setError("");setMessage("");
    try{await api("/api/admin/teachers/"+encodeURIComponent(deleting.id)+(deleteSubjectData?"?deleteSubjectData=1":""),{method:"DELETE"});setDeleting(null);setDeleteSubjectData(false);setMessage("تم حذف الحساب حسب الخيار المحدد.");await load();}
    catch(e){setError(e instanceof Error?e.message:"تعذر حذف الحساب.");}finally{setBusy(false);}
  }
  return <section dir="rtl" className="tm">
    <header className="tm-header"><div className="tm-heading"><span className="tm-heading-icon"><Icon name="users"/></span><div><h1>المعلمون والإسناد</h1><p>إدارة حسابات المعلمين وتوزيع المواد والفصول</p></div></div><div className="tm-heading-actions"><button className="tm-button tm-refresh" disabled={loading||busy} onClick={()=>void load()}><Icon name="refresh"/>{loading?"جارٍ التحديث":"تحديث"}</button><button className="tm-button tm-gold" disabled={busy||!loaded} onClick={()=>openEditor(null)}><Icon name="plus"/> إضافة معلم</button></div></header>
    <div className="tm-metrics">{metrics.map(m=><article key={m.label} className={"tm-metric "+m.tone}><span className="tm-metric-icon"><Icon name={m.icon}/></span><div><span>{m.label}</span><strong>{loaded?ar(m.value):"—"}</strong><small>{loaded?m.note:"لم يتم التحميل"}</small></div></article>)}</div>
    {loadError&&<div role="alert" className="tm-alert tm-warning">{loadError}{loaded?" — تُعرض آخر قائمة تم تحميلها.":""}</div>}
    {message&&<div role="status" className="tm-alert tm-success">{message}</div>}
    {error&&!editor&&!deleting&&<div role="alert" className="tm-alert tm-warning">{error}</div>}
    <section className="tm-panel">
      <div className="tm-panel-head"><h2>دليل المعلمين</h2><span className="tm-count">{loaded?ar(filtered.length)+" من "+ar(teachers.length)+" معلم":"جارٍ تحميل القائمة"}</span></div>
      <div className="tm-filters">
        <label>البحث<div className="tm-search"><Icon name="search"/><input placeholder="اسم المعلم أو المادة أو الصف" value={search} onChange={e=>setSearch(e.target.value)}/></div></label>
        <label>المرحلة<select value={stage} onChange={e=>setStage(e.target.value)}><option value="all">جميع المراحل</option><option value="secondary">الثانوية</option><option value="middle">المتوسطة</option></select></label>
        <label>المادة<select value={subject} onChange={e=>setSubject(e.target.value)}><option value="all">جميع المواد</option>{availableSubjects.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label>الحالة<select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">جميع الحسابات</option><option value="active">مفعّل</option><option value="inactive">متوقف</option><option value="unassigned">بلا إسناد</option></select></label>
        {(search||stage!=="all"||status!=="all"||subject!=="all")&&<button className="tm-button tm-reset" onClick={()=>{setSearch("");setStage("all");setStatus("all");setSubject("all");}}>مسح التصفية</button>}
      </div>
      <div className="tm-directory" role="table" aria-label="قائمة المعلمين">
        <div role="row" className="tm-row tm-table-head"><span role="columnheader">المعلم</span><span role="columnheader">المواد والفصول المسندة</span><span role="columnheader">الحالة</span><span role="columnheader">إدارة الحساب</span></div>
        {filtered.slice((current-1)*12,current*12).map(t=>{
          const rows=t.assignments||[],groups=groupsOf(rows);
          return <article key={t.id} role="row" className="tm-row tm-teacher">
            <div role="cell" className="tm-person"><span className="tm-avatar">{nameOf(t).charAt(0)}</span><div><strong>{nameOf(t)}</strong><small>{ar(groups.length)} مادة · {ar(rows.length)} تكليف</small></div></div>
            <div role="cell" className="tm-assignments">{groups.length?groups.map(g=><div className="tm-assignment" key={g.id}><span className={"tm-subject "+(g.id==="daily-absence"?"absence":"")}><Icon name={g.id==="daily-absence"?"check":"book"}/>{g.label}</span><div className="tm-grades">{[...g.grades.values()].map(v=><div className="tm-grade" key={v.stage+v.grade}><span>{v.grade}</span><span className="tm-sections">{v.sections.has("الكل")?"جميع الفصول":v.sections.size?<>فصل {[...v.sections].join("، ")}</>:"غير محدد"}</span></div>)}</div></div>):<span className="tm-unassigned">لم تُسند مواد بعد</span>}</div>
            <div role="cell" className="tm-status"><span className={"tm-state "+(t.active?"active":"inactive")}><i/>{t.active?"مفعّل":"متوقف"}</span></div>
            <div role="cell" className="tm-actions"><button className="tm-button tm-edit" disabled={busy||!!loadError} onClick={()=>openEditor(t)}><Icon name="edit"/> تعديل الإسناد</button><div><button className="tm-button tm-small" disabled={busy||!!loadError} onClick={()=>void toggle(t)}><Icon name={t.active?"pause":"check"}/>{t.active?"إيقاف":"تفعيل"}</button><button className="tm-button tm-small tm-danger" disabled={busy||!!loadError} onClick={()=>{setError("");setDeleteSubjectData(false);setDeleting(t);}}><Icon name="trash"/>حذف</button></div></div>
          </article>;
        })}
        {!filtered.length&&<div className="tm-empty"><Icon name={loading?"refresh":"users"}/><strong>{loading?"جارٍ تحميل المعلمين…":loadError?"القائمة غير متاحة الآن":teachers.length?"لا توجد نتائج مطابقة":"لا توجد حسابات معلمين"}</strong></div>}
      </div>
      {pages>1&&<div className="tm-pagination"><button className="tm-button" disabled={current===1} onClick={()=>setPage(current-1)}>السابق</button><span>{ar(current)} / {ar(pages)}</span><button className="tm-button" disabled={current===pages} onClick={()=>setPage(current+1)}>التالي</button></div>}
    </section>
    {editor&&<div className="tm-modal"><section className="tm-dialog" role="dialog" aria-modal="true" aria-label={editor.original?"تعديل المعلم":"إضافة معلم"}>
      <header className="tm-dialog-head"><div><h2>{editor.original?"تعديل المعلم والإسناد":"إضافة معلم جديد"}</h2><p>{editor.original?nameOf(editor.original):"أنشئ الحساب وحدد المواد والفصول"}</p></div><button aria-label="إغلاق" className="tm-button" disabled={busy} onClick={()=>setEditor(null)}><Icon name="close"/></button></header>
      <form onSubmit={save}><div className="tm-dialog-body"><div className="tm-credentials"><label>اسم المعلم<input value={editor.name} required minLength={3} onChange={e=>setEditor({...editor,name:e.target.value})}/></label><label>{editor.original?"رقم سري جديد (اختياري)":"الرقم السري"}<input type="password" autoComplete="new-password" minLength={8} required={!editor.original} value={editor.password} onChange={e=>setEditor({...editor,password:e.target.value})} placeholder={editor.original?"اتركه دون تغيير":"٨ خانات على الأقل"}/></label></div>
      <AssignmentEditor rows={editor.rows} setRows={rows=>setEditor({...editor,rows})}/>{error&&<p role="alert" className="tm-alert tm-warning">{error}</p>}</div>
      <footer className="tm-dialog-footer"><button type="button" className="tm-button" disabled={busy} onClick={()=>setEditor(null)}>إلغاء</button><button className="tm-button tm-primary" disabled={busy}>{busy?"جارٍ الحفظ…":"حفظ "+(editor.original?"التعديلات":"المعلم")}</button></footer></form>
    </section></div>}
    {deleting&&<div className="tm-modal"><section className="tm-dialog tm-delete-dialog" role="dialog" aria-modal="true" aria-label="تأكيد حذف المعلم"><header className="tm-dialog-head"><div><h2>حذف حساب المعلم</h2><p>{nameOf(deleting)}</p></div><button className="tm-button" aria-label="إغلاق" disabled={busy} onClick={()=>setDeleting(null)}><Icon name="close"/></button></header><div className="tm-dialog-body"><p>سيتم حذف الحساب وإسناداته. تبقى بيانات المواد السابقة محفوظة ما لم تختر حذفها.</p><label className="tm-delete-choice"><input type="checkbox" checked={deleteSubjectData} onChange={e=>setDeleteSubjectData(e.target.checked)}/><span>حذف بيانات المواد والدرجات أيضًا (لا يمكن التراجع عنه)</span></label>{error&&<p className="tm-alert tm-warning">{error}</p>}</div><footer className="tm-dialog-footer"><button className="tm-button" disabled={busy} onClick={()=>setDeleting(null)}>إلغاء</button><button className="tm-button tm-danger" disabled={busy} onClick={()=>void remove()}>{busy?"جارٍ الحذف…":"تأكيد الحذف"}</button></footer></section></div>}
  </section>;
}
