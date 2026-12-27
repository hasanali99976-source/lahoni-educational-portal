// Read-only aggregation shared by the period reports and the cached cumulative endpoint.
export type AbsenceRecord={date:string;classId:string;className:string;records:Record<string,{name:string;status:string}>};
export type AbsenceClass={id:string;name:string};
export type AbsenceStudent={id:string;name:string;classId:string;className:string};
export type InsightDay={date:string;present:number;absent:number};
export type InsightClass={classId:string;className:string;days:InsightDay[]};
export type InsightStudent={id:string;name:string;classDays:{classId:string;className:string;dates:string[]}[]};
export type InsightData={classes:InsightClass[];students:InsightStudent[]};
export function buildAbsenceInsights(records:AbsenceRecord[]):InsightData {
  const unique=new Map<string,AbsenceRecord>();
  for(const row of records){if(row.date&&row.classId)unique.set(row.date+"__"+row.classId,row);}
  const byClass=new Map<string,InsightClass>(),byStudent=new Map<string,{id:string;name:string;classes:Map<string,{classId:string;className:string;dates:Set<string>}>}>();
  for(const row of unique.values()){
    const name=row.className||row.classId;
    const group=byClass.get(row.classId)||{classId:row.classId,className:name,days:[]};
    const day:InsightDay={date:row.date,present:0,absent:0};
    for(const [id,value] of Object.entries(row.records||{})){
      if(value.status==="present")day.present++;
      else if(value.status==="absent"){
        day.absent++;
        const student=byStudent.get(id)||{id,name:value.name||"طالب",classes:new Map()};
        const item=student.classes.get(row.classId)||{classId:row.classId,className:name,dates:new Set<string>()};
        item.dates.add(row.date);student.classes.set(row.classId,item);byStudent.set(id,student);
      }
    }
    group.days.push(day);byClass.set(row.classId,group);
  }
  return {classes:[...byClass.values()].map(c=>({...c,days:c.days.sort((a,b)=>a.date.localeCompare(b.date))})),
    students:[...byStudent.values()].map(s=>({id:s.id,name:s.name,classDays:[...s.classes.values()].map(c=>({...c,dates:[...c.dates].sort()}))}))};
}
export function scopeAbsenceInsights(data:InsightData,ids:string[],roster:AbsenceStudent[]=[],classes:AbsenceClass[]=[]){
  const included=(id:string)=>!ids.length||ids.includes(id);
  const known=new Map(classes.filter(c=>included(c.id)).map(c=>[c.id,c.name]));
  const classData=new Map(data.classes.filter(c=>included(c.classId)).map(c=>[c.classId,c]));
  for(const c of classData.values())known.set(c.classId,c.className);
  const daily=new Map<string,{date:string;present:number;absent:number;classes:number}>();
  const classRows=[...known].map(([id,name])=>{
    const days=classData.get(id)?.days||[];let present=0,absent=0;
    for(const day of days){present+=day.present;absent+=day.absent;const d=daily.get(day.date)||{date:day.date,present:0,absent:0,classes:0};d.present+=day.present;d.absent+=day.absent;d.classes++;daily.set(day.date,d);}
    return {id,name,present,absent,days:days.length,rate:present+absent?100*absent/(present+absent):null};
  }).sort((a,b)=>b.absent-a.absent||a.name.localeCompare(b.name,"ar",{numeric:true}));
  const present=classRows.reduce((n,c)=>n+c.present,0),absent=classRows.reduce((n,c)=>n+c.absent,0);
  const ranks=new Map<string,{id:string;name:string;className:string;count:number;dates:string[]}>();
  for(const s of roster.filter(s=>included(s.classId)))ranks.set(s.id,{id:s.id,name:s.name,className:s.className,count:0,dates:[]});
  for(const s of data.students){
    const groups=s.classDays.filter(c=>included(c.classId));if(!groups.length)continue;
    const dates=[...new Set(groups.flatMap(g=>g.dates))].sort();
    if(!dates.length)continue;
    ranks.set(s.id,{id:s.id,name:s.name,className:[...new Set(groups.map(g=>g.className))].join("، "),count:dates.length,dates});
  }
  const students=[...ranks.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,"ar"));
  return {classRows,students,absent,present,recorded:present+absent,rate:present+absent?100*absent/(present+absent):null,
    absentStudents:students.filter(s=>s.count>0).length,recordedClasses:classRows.filter(c=>c.days>0).length,
    recordedDays:daily.size,daily:[...daily.values()].sort((a,b)=>a.date.localeCompare(b.date))};
}
export const ABSENCE_GRADE_NAMES=["","الأول الثانوي","الثاني الثانوي","الثالث الثانوي"];
export function absenceScopeLabel(ids:string[],classes:AbsenceClass[]){
  if(!ids.length)return "جميع فصول المرحلة الثانوية";
  const grade=Number(ids[0].split("-")[0]),gradeIds=classes.filter(c=>Number(c.id.split("-")[0])===grade).map(c=>c.id);
  if(gradeIds.length&&gradeIds.length===ids.length&&gradeIds.every(id=>ids.includes(id)))return "جميع فصول "+ABSENCE_GRADE_NAMES[grade];
  if(ids.length===1)return classes.find(c=>c.id===ids[0])?.name||ids[0];
  return ids.length+" فصول محددة";
}

export type AbsenceGradeSummary={grade:number;name:string;absent:number;recordedClasses:number;totalClasses:number};
// Same scoped class totals used by the existing report. No extra reads, and a
// class without a saved register is never treated as a class with zero absence.
export function summarizeAbsenceGrades(classRows:ReturnType<typeof scopeAbsenceInsights>["classRows"]):AbsenceGradeSummary[]{
  const grouped=new Map<number,AbsenceGradeSummary>();
  for(const row of classRows){
    const grade=Number(row.id.split("-")[0]);
    if(![1,2,3].includes(grade))continue;
    const total=grouped.get(grade)||{grade,name:ABSENCE_GRADE_NAMES[grade],absent:0,recordedClasses:0,totalClasses:0};
    total.absent+=row.absent;
    total.totalClasses++;
    if(row.days>0)total.recordedClasses++;
    grouped.set(grade,total);
  }
  return [...grouped.values()].sort((a,b)=>a.grade-b.grade);
}
