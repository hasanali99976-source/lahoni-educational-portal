"use client";
import {useState} from "react";
import {clean,gradeNumber,normalizeArabic} from "../../../lib/school-roster";
import type {GuardianPhoneRow,GuardianPhoneMatch,GuardianPhoneStatus} from "../../../lib/guardian-phone-import";

type Preview={matches:GuardianPhoneMatch[];counts:Record<GuardianPhoneStatus,number>;digest:string};
const labels:Record<GuardianPhoneStatus,string>={ready:"جاهز للاعتماد",already:"مسجل بالفعل",unmatched:"غير مطابق",ambiguous:"يحتاج مراجعة",conflict:"رقم مختلف محفوظ",invalid:"بيانات غير صالحة"};
const grades=["","الأول الثانوي","الثاني الثانوي","الثالث الثانوي"];
const xmlNs="urn:schemas-microsoft-com:office:spreadsheet";
const headKey=(s:unknown)=>normalizeArabic(s).replace(/[^\p{L}\p{N}]+/gu,"");
async function readFile(file:File):Promise<GuardianPhoneRow[]>{
 if(file.size>4_000_000||! /\.(xlsx|xls)$/i.test(file.name))throw Error("اختر ملف Excel لا يتجاوز 4 ميغابايت.");
 let sheets:{name:string;rows:unknown[][]}[]=[];
 const buffer=await file.arrayBuffer();
 const prefix=new TextDecoder().decode(buffer.slice(0,1024));
 if(prefix.includes("<Workbook")||prefix.trimStart().startsWith("<?xml")){
  const source=new TextDecoder().decode(buffer).replace(/urn:schemas-\s+microsoft-com:office:excel/g,"urn:schemas-microsoft-com:office:excel");
  if(/<!DOCTYPE|<!ENTITY/i.test(source))throw Error("ملف XML غير مدعوم.");
  const document=new DOMParser().parseFromString(source,"application/xml");
  if(document.querySelector("parsererror"))throw Error("ملف Excel XML غير قابل للقراءة.");
  sheets=Array.from(document.getElementsByTagNameNS(xmlNs,"Worksheet")).map(sheet=>({
   name:sheet.getAttributeNS(xmlNs,"Name")||"",
   rows:Array.from(sheet.getElementsByTagNameNS(xmlNs,"Row")).map(row=>{
    const cells:unknown[]=[];
    for(const c of Array.from(row.getElementsByTagNameNS(xmlNs,"Cell"))){
     const index=Number(c.getAttributeNS(xmlNs,"Index"));if(index>0&&index<50){while(cells.length<index-1)cells.push("")}
     cells.push(c.getElementsByTagNameNS(xmlNs,"Data")[0]?.textContent||"");
    }
    return cells;
   })
  }));
 }else{
  const XLSX=await import("xlsx");const book=XLSX.read(buffer,{type:"array"});
  sheets=book.SheetNames.map(name=>({name,rows:XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[name],{header:1,raw:false,defval:""})}));
 }
 const output:GuardianPhoneRow[]=[];
 for(const sheet of sheets){
  const grade=gradeNumber(sheet.name);
  if(!grade||!normalizeArabic(sheet.name).includes("ثانوي"))continue;
  const headerIndex=sheet.rows.findIndex(row=>row.some(v=>["الطلاب","اسمالطالب","الطالب"].includes(headKey(v)))&&row.some(v=>["هاتفوليالامر","جوالوليالامر","رقموليالامر","رقمهواتفوليالامر","رقمجواليوليالامر"].includes(headKey(v))));
  if(headerIndex<0)throw Error("لم أجد أعمدة الطالب ورقم ولي الأمر في ورقة "+sheet.name);
  const header=sheet.rows[headerIndex].map(headKey);
  const nameCol=header.findIndex(v=>["الطلاب","اسمالطالب","الطالب"].includes(v)),guardianCol=header.findIndex(v=>["اسموليالامر","وليالامر"].includes(v)),phoneCol=header.findIndex(v=>["هاتفوليالامر","جوالوليالامر","رقموليالامر","رقمهواتفوليالامر","رقمجواليوليالامر"].includes(v));
  if(guardianCol<0)throw Error("عمود اسم ولي الأمر غير موجود في "+sheet.name);
  for(let i=headerIndex+1;i<sheet.rows.length;i++){
   const r=sheet.rows[i];const name=clean(r[nameCol]),guardian=clean(r[guardianCol]),phone=clean(r[phoneCol]);
   if(!name&&!guardian&&!phone)continue;
   output.push({grade,row:i+1,name,guardian,phone});
  }
 }
 if(!output.length)throw Error("لم أجد أوراق الصفوف الثانوية التي تحتوي بيانات التواصل.");
 if(output.length>500)throw Error("الحد الأقصى في الدفعة الواحدة 500 سجل.");
 return output;
}
const styles={summary:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(100px,1fr))",gap:8,margin:"10px 0"},item:{background:"#edf6f7",border:"1px solid #c6dee3",padding:"9px 12px",borderRadius:10,color:"#104c5b"},th:{padding:9,textAlign:"right" as const,background:"#164b60",color:"white",whiteSpace:"nowrap" as const},td:{padding:8,borderBottom:"1px solid #d4e2e7",verticalAlign:"top" as const}};
export default function GuardianPhoneImport({onClose,onApplied}:{onClose:()=>void;onApplied:(updated:number)=>void}){
 const [file,setFile]=useState<File|null>(null),[rows,setRows]=useState<GuardianPhoneRow[]>([]),[preview,setPreview]=useState<Preview|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[filter,setFilter]=useState<"all"|"review"|"ready">("all"),[done,setDone]=useState(false);
 async function send(body:unknown){const r=await fetch("/api/admin/students/guardian-phones",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.message||"تعذر تنفيذ الطلب");return d}
 async function examine(){
  if(busy||!file)return;setBusy(true);setPreview(null);setMessage("");setDone(false);
  try{const parsed=await readFile(file);const result=await send({action:"preview",rows:parsed});setRows(parsed);setPreview(result);setFilter("all");setMessage("اكتملت المطابقة. لم تُحفظ أي أرقام بعد.")}
  catch(e){setMessage(e instanceof Error?e.message:"تعذر قراءة الملف")}
  finally{setBusy(false)}
 }
 async function apply(){
  if(busy||done||!preview?.counts.ready)return;
  if(!window.confirm("اعتماد "+preview.counts.ready+" رقمًا مطابقًا فقط؟ لن تُستبدل الأرقام المختلفة ولن يتغير أي سجل آخر."))return;
  setBusy(true);setMessage("");
  try{const result=await send({action:"apply",rows,digest:preview.digest,confirm:true});setDone(true);setMessage("تم حفظ "+result.updated+" رقمًا مطابقًا فقط.");onApplied(result.updated)}
  catch(e){setMessage(e instanceof Error?e.message:"تعذر الحفظ");setPreview(null)}
  finally{setBusy(false)}
 }
 const review=preview?preview.counts.unmatched+preview.counts.ambiguous+preview.counts.conflict+preview.counts.invalid:0;
 const shown=preview?.matches.filter(m=>filter==="all"||filter==="ready"&&m.status==="ready"||filter==="review"&&m.status!=="ready"&&m.status!=="already")||[];
 return <div className="rs-modal"><section className="rs-dialog" role="dialog" aria-modal="true" aria-label="استيراد أرقام أولياء الأمور" style={{width:"min(1100px,96vw)",maxWidth:"none"}}><header className="rs-dialog-head"><div><h2>استيراد أرقام أولياء الأمور</h2><p>الاسم الأول والعائلة والصف واسم ولي الأمر للتأكد من المطابقة.</p></div><button className="rs-btn rs-light" disabled={busy} onClick={onClose} aria-label="إغلاق">×</button></header>
 <div className="rs-dialog-body"><label className="rs-drop"><b>{file?.name||"اختر ملف أرقام التواصل Excel"}</b><input type="file" accept=".xls,.xlsx" disabled={busy||done} onChange={e=>{setFile(e.target.files?.[0]||null);setRows([]);setPreview(null);setMessage("");setDone(false)}}/></label>
 <p className="rs-help">تُقرأ جميع أوراق الأول والثاني والثالث الثانوي. تُوحّد صيغة الجوال السعودية فقط بإضافة الصفر عند نقصه أو استبدال 966 بالصفر. الأرقام غير الصالحة أو غير المؤكدة لا تُحفظ.</p>
 <button className="rs-btn rs-primary" disabled={!file||busy||done} type="button" onClick={()=>void examine()}>{busy?"جارٍ التنفيذ…":"معاينة المطابقة"}</button>
 {preview&&<><div style={styles.summary}><div style={styles.item}>إجمالي الملف <b>{rows.length}</b></div><div style={styles.item}>مطابق <b>{preview.counts.ready}</b></div><div style={styles.item}>مسجل بالفعل <b>{preview.counts.already}</b></div><div style={styles.item}>للمراجعة <b>{review}</b></div></div>
 <div className="rs-inline" style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:8}}>{[["all","جميع السجلات"],["ready","المطابقة فقط"],["review","تحتاج مراجعة"]].map(([value,label])=><button type="button" key={value} className={"rs-btn "+(filter===value?"rs-primary":"rs-light")} onClick={()=>setFilter(value as typeof filter)}>{label}</button>)}</div>
 <div style={{overflow:"auto",maxHeight:"42vh",border:"1px solid #d4e2e7",borderRadius:8}}><table style={{borderCollapse:"collapse",width:"100%",fontSize:13,background:"white"}}><thead style={{position:"sticky",top:0}}><tr>{["الصف","الطالب في الملف","ولي الأمر","السجل المطابق","رقم الجوال","المطابقة"].map(h=><th key={h} style={styles.th}>{h}</th>)}</tr></thead><tbody>{shown.map((m,i)=><tr key={m.source.grade+":"+m.source.row+":"+i}><td style={styles.td}>{grades[m.source.grade]}</td><td style={styles.td}>{m.source.name}<div style={{color:"#64808a"}}>سطر {m.source.row}</div></td><td style={styles.td}>{m.source.guardian}</td><td style={styles.td}>{m.student?.name||"—"}{m.student&&<div style={{color:"#64808a"}}>{m.student.className}</div>}</td><td style={styles.td}><span dir="ltr">{m.phone||m.source.phone}</span>{m.phone&&m.phone!==m.source.phone&&<div style={{color:"#64808a"}}>الأصل: <span dir="ltr">{m.source.phone}</span></div>}{m.existing&&<div>المسجل: <span dir="ltr">{m.existing}</span></div>}</td><td style={styles.td}><strong style={{color:m.status==="ready"||m.status==="already"?"#087d68":"#a5621d"}}>{labels[m.status]}</strong><div>{m.reason}</div></td></tr>)}</tbody></table>{!shown.length&&<p style={{padding:12}}>لا توجد سجلات في هذا التصنيف.</p>}</div></>}
 {message&&<p className="rs-alert" role="status">{message}</p>}</div>
 <footer><button className="rs-btn rs-light" disabled={busy} onClick={onClose}>{done?"إغلاق":"إلغاء"}</button><button className="rs-btn rs-primary" disabled={busy||done||!preview?.counts.ready} onClick={()=>void apply()}>اعتماد {preview?.counts.ready||0} رقمًا مطابقًا فقط</button></footer>
 </section></div>
}
