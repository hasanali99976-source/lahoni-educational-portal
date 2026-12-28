import {NextResponse} from "next/server";
import {createHash} from "node:crypto";
import {adminDb} from "../../../../../lib/server/firebase-admin";
import {requireSession} from "../../../../../lib/server/portal-auth";
import {readCentralRosterDocuments,expireCentralRoster} from "../../../../../lib/server/shared-read-cache";
import {SCHOOL_STUDENTS_COLLECTION,normalizeStudentRecord,type SchoolStudent} from "../../../../../lib/school-roster";
import {parseGuardianRows,matchGuardianPhones,guardianPhoneCounts,type GuardianPhoneMatch} from "../../../../../lib/guardian-phone-import";
export const runtime="nodejs";
const response=(value:unknown,status=200)=>NextResponse.json(value,{status,headers:{"Cache-Control":"private, no-store"}});
const ready=(matches:GuardianPhoneMatch[])=>matches.filter(m=>m.status==="ready"&&m.student);
const digest=(matches:GuardianPhoneMatch[])=>createHash("sha256").update(JSON.stringify(ready(matches).map(m=>[m.student!.id,m.student!.name,m.student!.grade,m.phone,m.source.name,m.source.guardian,m.source.grade,m.source.row]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))))).digest("hex");
export async function POST(request:Request){
 if(!await requireSession("admin"))return response({ok:false,message:"سجّل دخول الإدارة أولًا."},401);
 try{
  const body=await request.json();
  if(body.action!=="preview"&&body.action!=="apply")return response({ok:false,message:"إجراء غير صالح"},400);
  const rows=parseGuardianRows(body.rows);
  if(body.action==="preview"){
   const docs=await readCentralRosterDocuments("students");
   const students=docs.map(d=>{const s=normalizeStudentRecord(d.data,d.id);return s?.id===d.id?s:null}).filter((s):s is SchoolStudent=>!!s);
   const matches=matchGuardianPhones(rows,students);
   return response({ok:true,matches,counts:guardianPhoneCounts(matches),digest:digest(matches)});
  }
  if(body.confirm!==true||typeof body.digest!=="string"||!/^[a-f0-9]{64}$/.test(body.digest))return response({ok:false,message:"اعرض المعاينة ثم أكد الأرقام المطابقة فقط."},400);
  const db=adminDb();
  const result=await db.runTransaction(async transaction=>{
   // Re-evaluate against the current authoritative roster once, before any write.
   const snapshot=await transaction.get(db.collection(SCHOOL_STUDENTS_COLLECTION));
   const students=snapshot.docs.map(d=>{const s=normalizeStudentRecord(d.data(),d.id);return s?.id===d.id?s:null}).filter((s):s is SchoolStudent=>!!s);
   const matches=matchGuardianPhones(rows,students);
   const candidates=ready(matches);
   if(digest(matches)!==body.digest)return {changed:true,updated:0,counts:guardianPhoneCounts(matches)};
   if(!candidates.length)return {changed:false,updated:0,counts:guardianPhoneCounts(matches)};
   const byId=new Map(snapshot.docs.map(d=>[d.id,d]));
   // Validate every exact document id before writing. No new documents are created.
   if(candidates.some(m=>!byId.has(m.student!.id)))return {changed:true,updated:0,counts:guardianPhoneCounts(matches)};
   const now=new Date().toISOString();
   for(const m of candidates)transaction.update(byId.get(m.student!.id)!.ref,{guardianPhone:m.phone,parentPhone:m.phone,updatedAt:now});
   return {changed:false,updated:candidates.length,counts:guardianPhoneCounts(matches)};
  });
  if(result.changed)return response({ok:false,message:"تغيرت البيانات منذ المعاينة؛ لم يُحفظ أي رقم. أعد المعاينة."},409);
  if(result.updated)await expireCentralRoster();
  return response({ok:true,...result});
 }catch(error){
  // Do not log student names, file contents or contact numbers.
  console.error("guardian phone import failed");
  return response({ok:false,message:error instanceof Error&&error.message.startsWith("يجب أن يتضمن الملف")?error.message:"تعذر تجهيز أرقام التواصل. لم تُعتمد أي مطابقة غير مؤكدة."},400);
 }
}
