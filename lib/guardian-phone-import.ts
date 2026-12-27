import {clean,normalizeArabic,westernDigits,inferGuardianName,type SchoolStudent} from "./school-roster";

export type GuardianPhoneRow={grade:number;row:number;name:string;guardian:string;phone:string};
export type GuardianPhoneStatus="ready"|"already"|"unmatched"|"ambiguous"|"conflict"|"invalid";
export type GuardianPhoneMatch={source:GuardianPhoneRow;status:GuardianPhoneStatus;reason:string;phone:string;student?:{id:string;name:string;className:string;grade:number};existing?:string};
type Candidate=SchoolStudent&{parentPhone?:unknown;parentName?:unknown};
const tokens=(name:string)=>{
 const parts=normalizeArabic(name.normalize("NFKC")).split(/\s+/).filter(Boolean);
 if(parts.length>=3&&(parts[0]==="عبد"||parts[0]==="ابو"&&parts[1]==="بكر"||parts[1]==="الدين"))parts.splice(0,2,parts[0]+parts[1]);
 return parts;
};
function nameKey(name:string){const p=tokens(name);return p.length>=2?p[0]+"|"+p[p.length-1]:""}
// Match spacing variants of a complete family name, such as a joined
// two-word surname, without edit distance or guessing at missing letters.
function suffixMatches(parts:string[],family:string){
 return [1,2,3].some(n=>n<parts.length&&parts.slice(-n).join("")===family);
}
function verifiedCompoundFamily(source:GuardianPhoneRow,s:Candidate){
 const student=tokens(source.name),guardian=tokens(source.guardian),registered=tokens(s.name);
 const recorded=tokens(clean(s.guardianName)||clean(s.parentName)||inferGuardianName(s.name));
 const inferred=tokens(inferGuardianName(s.name));
 if(student.length<2||student.length>4||guardian.length<2||recorded.length<2||inferred.length<2||registered.length<3)return false;
 const family=student.slice(1).join("");
 if(family.length<5||student[0]!==registered[0]||guardian[0]!==recorded[0]||guardian[0]!==inferred[0])return false;
 return suffixMatches(registered,family)&&suffixMatches(guardian,family)&&suffixMatches(recorded,family)&&suffixMatches(inferred,family);
}
// Convert only equivalent Saudi mobile representations, never repair an extra,
// missing or substituted subscriber digit. Keep the original text for review.
export function canonicalGuardianPhone(value:unknown){
 const number=westernDigits(value).replace(/[\s\-()]/g,"");
 if(/^05\d{8}$/.test(number))return number;
 if(/^5\d{8}$/.test(number))return "0"+number;
 if(/^(?:\+?966|00966)5\d{8}$/.test(number))return "0"+number.slice(-9);
 return "";
}
export function parseGuardianRows(input:unknown):GuardianPhoneRow[]{
 if(!Array.isArray(input)||!input.length||input.length>500)throw Error("يجب أن يتضمن الملف من 1 إلى 500 سجل.");
 return input.map(x=>{
  if(!x||typeof x!=="object")throw Error("صيغة الصف غير صحيحة.");
  const r=x as Record<string,unknown>;
  const grade=Number(r.grade),row=Number(r.row);
  if(![1,2,3].includes(grade)||!Number.isInteger(row)||row<1)throw Error("الصف الدراسي أو رقم السطر غير صالح.");
  return {grade,row,name:clean(r.name).slice(0,160),guardian:clean(r.guardian).slice(0,160),phone:clean(r.phone).slice(0,60)};
 });
}
export function matchGuardianPhones(rows:GuardianPhoneRow[],students:Candidate[]):GuardianPhoneMatch[]{
 const byName=new Map<string,Candidate[]>();
 const byGrade=new Map<number,Candidate[]>();
 for(const s of students){
  if(s.stage!=="secondary"||s.active===false)continue;
  byGrade.set(s.grade,[...(byGrade.get(s.grade)||[]),s]);
  const key=nameKey(s.name);if(!key)continue;
  const group=s.grade+"|"+key;byName.set(group,[...(byName.get(group)||[]),s]);
 }
 const matches:GuardianPhoneMatch[]=rows.map(source=>{
  const phone=canonicalGuardianPhone(source.phone);
  const result=(status:GuardianPhoneStatus,reason:string,student?:Candidate,existing?:string):GuardianPhoneMatch=>({source,status,reason,phone,...(student?{student:{id:student.id,name:student.name,className:student.className,grade:student.grade}}:{}),...(existing?{existing}:{})});
  if(!phone)return result("invalid","رقم الجوال غير صالح؛ يحتاج مراجعة");
  const key=nameKey(source.name);
  if(!key)return result("invalid","اسم الطالب لا يتضمن اسمًا أول وعائلة");
  const candidates=byName.get(source.grade+"|"+key)||[];
  const guardianKey=nameKey(source.guardian);
  let verified=candidates.filter(s=>{
   const recorded=clean(s.guardianName)||clean(s.parentName);
   const inferred=inferGuardianName(s.name);
   return !!guardianKey&&guardianKey===nameKey(recorded||inferred);
  });
  const compoundFallback=verified.length===0;
  if(compoundFallback)verified=(byGrade.get(source.grade)||[]).filter(s=>verifiedCompoundFamily(source,s));
  if(!candidates.length&&!verified.length)return result("unmatched","لا يوجد طالب بنفس الاسم الأول والعائلة في هذا الصف");
  if(verified.length!==1)return result("ambiguous",verified.length>1?"أكثر من طالب يطابق الاسم وولي الأمر":"اسم ولي الأمر لم يؤكد المطابقة",candidates.length===1?candidates[0]:undefined);
  const student=verified[0];
  const saved=[clean(student.guardianPhone),clean(student.parentPhone)].filter(Boolean);
  if(saved.length){
   const different=saved.some(v=>canonicalGuardianPhone(v)!==phone);
   return different?result("conflict","رقم مسجل مختلف؛ لم يُستبدل",student,saved.join(" / ")):result("already","الرقم مسجل بالفعل",student,saved[0]);
  }
  return result("ready",compoundFallback?"مطابقة الاسم الأول والعائلة المركبة والصف واسم الأب":"مطابقة الاسم الأول والعائلة والصف وولي الأمر",student);
 });
 // Never write twice to a target. Two incoming rows for one student are held
 // even if the number happens to be identical.
 const byTarget=new Map<string,GuardianPhoneMatch[]>();
 for(const m of matches)if(m.student&&(m.status==="ready"||m.status==="already"||m.status==="conflict"))byTarget.set(m.student.id,[...(byTarget.get(m.student.id)||[]),m]);
 for(const group of byTarget.values())if(group.length>1)for(const m of group){m.status="ambiguous";m.reason="أكثر من سطر في الملف لنفس الطالب؛ تحتاج مراجعة";}
 return matches;
}
export function guardianPhoneCounts(matches:GuardianPhoneMatch[]){
 const counts={ready:0,already:0,unmatched:0,ambiguous:0,conflict:0,invalid:0};
 for(const m of matches)counts[m.status]++;
 return counts;
}
