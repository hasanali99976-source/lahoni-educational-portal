import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CALENDAR_EFFECTIVE_FROM, TERM_TWO_START, TERM_TWO_END, riyadhCalendarDate, calendarApplies, schoolClosureReason, schoolAttendanceLockReason } from "../lib/school-calendar.ts";

test("preserve every existing first-term day, including saved weekend records", () => {
  for(let d=new Date("2026-08-23T12:00:00Z");d.toISOString().slice(0,10)<CALENDAR_EFFECTIVE_FROM;d.setUTCDate(d.getUTCDate()+1)){
    const date=d.toISOString().slice(0,10);
    assert.equal(calendarApplies(date),false);
    assert.equal(schoolClosureReason(date),"");
    assert.equal(schoolAttendanceLockReason(date,"2026-12-26"),"");
  }
});
test("official calendar boundary dates", () => {
  for(const date of ["2027-01-08","2027-01-16","2027-01-22","2027-01-23","2027-02-19","2027-02-21","2027-02-22","2027-02-26","2027-03-13","2027-05-07","2027-05-22","2027-06-25"]) assert.notEqual(schoolClosureReason(date),"",date);
  for(const date of ["2027-01-07",TERM_TWO_START,"2027-02-18","2027-02-23","2027-02-25","2027-03-14","2027-05-06","2027-05-23",TERM_TWO_END]) assert.equal(schoolClosureReason(date),"",date);
});
test("93 teaching days, including exam days, as supplied by the school", () => {
  let count=0;
  for(let d=new Date(TERM_TWO_START+"T12:00:00Z");d.toISOString().slice(0,10)<=TERM_TWO_END;d.setUTCDate(d.getUTCDate()+1)) if(!schoolClosureReason(d.toISOString().slice(0,10))) count++;
  assert.equal(count,93);
});
test("midnight Saudi time and future days", () => {
  assert.equal(riyadhCalendarDate(new Date("2027-01-16T20:59:59Z")),"2027-01-16");
  assert.equal(riyadhCalendarDate(new Date("2027-01-16T21:00:00Z")),"2027-01-17");
  assert.notEqual(schoolAttendanceLockReason(TERM_TWO_START,"2027-01-16"),"");
  assert.equal(schoolAttendanceLockReason(TERM_TWO_START,TERM_TWO_START),"");
});
test("calendar checks exist on every teacher write, central shared reader and calculated report paths", () => {
  const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
  const route=read("app/api/teacher/attendance/record/route.ts");
  for(const verb of ["PUT","PATCH","DELETE"]) {
    const body=route.split("export async function "+verb+"(")[1]?.split("export async function ")[0];
    assert.ok(body?.includes("schoolAttendanceLockReason(ctx.date)"),verb);
    assert.ok(body.indexOf("schoolAttendanceLockReason(ctx.date)") < body.indexOf("try {"),verb);
  }
  for(const path of ["lib/server/shared-read-cache.ts","app/api/student/profile/route.ts","app/api/teacher/attendance-report/route.ts","app/teacher/daily-report/daily-attendance-insights.tsx","app/teacher/discipline/page.tsx"]) assert.match(read(path),/schoolClosureReason/,path);
});
