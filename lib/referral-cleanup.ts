// Keep a counselor referral and the student-side projection together.  No grade,
// attendance, account or unrelated note fields belong to this operation.
type Data = Record<string, unknown>;
const text = (value: unknown) => String(value ?? "").trim();
const record = (value: unknown): Data | null => value && typeof value === "object" && !Array.isArray(value) ? value as Data : null;
export function referralActive(data: Data) {
  return !["محذوفة","ملغاة","deleted","cancelled","canceled"].includes(text(data.status).toLowerCase());
}
export function referralExplicit(data: Data) {
  return data.teacherCreated === true || data.explicitTeacherAction === true || text(data.source) === "teacher_action";
}
export function referralAliases(data: Data) {
  return [...new Set([data.studentId, data.studentCode, data.accessCode, data.rosterStudentId].map(text).filter(Boolean))];
}
export function sameReferralStudent(data: Data, aliases: Set<string>) {
  return referralAliases(data).some(alias=>aliases.has(alias.toUpperCase()));
}
export function visibleReferral(data: Data, teacherId: string, subjectId: string) {
  return referralActive(data) && referralExplicit(data) && data.visibleToStudent !== false &&
    (!text(data.teacherId) || text(data.teacherId) === teacherId) &&
    (!text(data.subjectId) || text(data.subjectId).split("--")[0] === subjectId);
}
export function referralNotice(data: Data & { id: string }) {
  return {title:"إحالة للمرشد الطلابي",message:text(data.reason || data.message),referralType:text(data.referralType)||"other",
    subject:text(data.subject),teacherName:text(data.teacherName),teacherCreated:true,source:"teacher_action",
    referralId:data.id,createdAt:text(data.createdAt)};
}
function pointsTo(value: unknown, id: string, allowOwnId=false) {
  const item=record(value); if(!item)return false;
  return text(item.referralId)===id || (allowOwnId && text(item.id)===id);
}
function isReferralNote(note: Data) {
  return ["referral","refer","إحالة","احالة"].includes(text(note.type).toLowerCase()) || /إحالة|احالة/.test(text(note.label));
}
/** Only remove entries that explicitly point to the deleted record. */
export function referralMirrorPatch(current: Data, removed: Data & { id: string }, remaining: Array<Data & { id: string }>) {
  const patch:Data={};
  for(const field of ["referrals","counselorReferrals","alerts"]){
    const items=current[field];
    if(!Array.isArray(items))continue;
    const next=items.filter(item=>!pointsTo(item,removed.id,field!=="alerts"));
    if(next.length!==items.length)patch[field]=next;
  }
  const notes=current.teacherNotes;
  if(Array.isArray(notes)){
    const next=notes.filter(value=>{const n=record(value);return !n||!pointsTo(n,removed.id)||!isReferralNote(n)});
    if(next.length!==notes.length){
      const counts:Record<string,number>={};
      next.forEach(value=>{const n=record(value);const key=text(n?.type)||"other";counts[key]=(counts[key]||0)+1;});
      patch.teacherNotes=next;patch.teacherNote=text(record(next[0])?.message);patch.teacherNoteCount=next.length;patch.teacherNoteCounts=counts;
    }
  }
  const old=record(current.parentCounselorLastNotice);
  const oldId=text(old?.referralId);
  // Legacy, unlinked notices are not assumed to be the deleted referral unless
  // their timestamp and entire message identify the same action exactly.
  const sameLegacy=!!old&&!oldId&&!!text(removed.createdAt)&&text(old.createdAt)===text(removed.createdAt)&&
    text(old.message)===text(removed.reason||removed.message)&&text(old.subject)===text(removed.subject);
  const removedNotice=oldId===removed.id||sameLegacy;
  if(removed.visibleToStudent!==false||removedNotice){
    const latest=[...remaining].sort((a,b)=>text(b.createdAt).localeCompare(text(a.createdAt))||b.id.localeCompare(a.id))[0];
    if(latest){
      patch.parentCounselorNoticeCount=remaining.length;
      // Do not replace a separate unlinked historical notice if it is newer.
      if(!old||removedNotice||oldId||text(old.createdAt)<=text(latest.createdAt))patch.parentCounselorLastNotice=referralNotice(latest);
    }else if(removedNotice||!old){
      patch.parentCounselorNoticeCount=0;
      if(removedNotice)patch.parentCounselorLastNotice=null;
    }else if(!oldId){
      patch.parentCounselorNoticeCount=1;
    }
  }
  return patch;
}
