/** Compact, deterministic student monitoring indicators. No network or writes. */
export type MonitorFocus = "all"|"attention"|"absence"|"support"|"referrals"|"incomplete";
export type MasteryState = "mastered"|"support"|"incomplete";
export type MonitorAttendance = {present:number;absent:number;late:number;escaped:number;excused:number};
type MonitorRecord = {attendance:MonitorAttendance;referralCount:number;mastery:MasteryState};
export const REPEATED_ABSENCE = 3;
export function monitorReasons(r:MonitorRecord) {
 const reasons:string[]=[];
 if(r.attendance.absent>=REPEATED_ABSENCE) reasons.push("غياب متكرر");
 if(r.attendance.escaped>0) reasons.push("هروب");
 if(r.mastery==="support") reasons.push("دعم تحصيلي");
 if(r.referralCount>0) reasons.push("إحالة");
 return reasons;
}
export function matchesMonitorFocus(r:MonitorRecord,focus:MonitorFocus) {
 switch(focus){
  case "attention":return monitorReasons(r).length>0;
  case "absence":return r.attendance.absent>=REPEATED_ABSENCE;
  case "support":return r.mastery==="support";
  case "referrals":return r.referralCount>0;
  case "incomplete":return r.mastery==="incomplete";
  default:return true;
 }
}
export function monitorSummary(records:MonitorRecord[]) {
 const counts={all:records.length,attention:0,absence:0,support:0,referrals:0,incomplete:0};
 const attendance:MonitorAttendance={present:0,absent:0,late:0,escaped:0,excused:0};
 let referralCount=0,mastered=0;
 for(const r of records){
  if(matchesMonitorFocus(r,"attention"))counts.attention++;
  if(matchesMonitorFocus(r,"absence"))counts.absence++;
  if(matchesMonitorFocus(r,"support"))counts.support++;
  if(matchesMonitorFocus(r,"referrals"))counts.referrals++;
  if(matchesMonitorFocus(r,"incomplete"))counts.incomplete++;
  if(r.mastery==="mastered")mastered++;
  referralCount+=r.referralCount;
  for(const key of Object.keys(attendance) as (keyof MonitorAttendance)[]) attendance[key]+=Number(r.attendance[key])||0;
 }
 const total=Object.values(attendance).reduce((sum,n)=>sum+n,0);
 return {counts,attendance,total,referralCount,mastered,attendanceRate:total?Math.round(attendance.present/total*1000)/10:null};
}
