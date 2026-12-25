import fs from "node:fs";

const pagePath = "app/teacher/discipline/page.tsx";
const apiPath = "app/api/teacher/discipline/route.ts";
const page = fs.readFileSync(pagePath, "utf8");
const api = fs.readFileSync(apiPath, "utf8");
const failures = [];
const shared = fs.readFileSync("lib/server/shared-read-cache.ts", "utf8");
const attendanceReader = shared.split("export function readSubjectAttendance(")[1]?.split("export function readSubjectTimetable(")[0] || "";
const disciplineReader = fs.readFileSync("lib/server/discipline-attendance.ts", "utf8");
const usesSharedReader = /readDisciplineAttendance\(\s*session\.userId\s*,\s*subjectId\s*\)/.test(api) && /readSubjectAttendance\(\s*teacherId\s*,\s*subjectId\s*,\s*ATTENDANCE_START_DATE\s*\)/.test(disciplineReader);

if (/firebase\/firestore|\bonSnapshot\s*\(|\bgetDocs\s*\(|\bcollection\s*\(/.test(page)) {
  failures.push("صفحة الانضباط يجب ألا تقرأ Firestore مباشرة من المتصفح.");
}
if (!/\/api\/teacher\/discipline/.test(page)) {
  failures.push("صفحة الانضباط يجب أن تعتمد على API الخادمي الآمن.");
}
if (!usesSharedReader || !/unstable_cache\s*\(/.test(attendanceReader) || !/revalidate:\s*60/.test(attendanceReader) || !/guardQuery\(/.test(attendanceReader)) {
  failures.push("API الانضباط يجب أن يبقى خلف كاش خادمي.");
}
if (!usesSharedReader || !/if\s*\(from\)\s*query\s*=\s*query\.where\(\s*["']date["']\s*,\s*["']>=["']\s*,\s*from\s*\)/.test(attendanceReader)) {
  failures.push("API الانضباط يجب أن يقرأ الحضور من تاريخ البداية فقط.");
}

if (failures.length) {
  console.error("فشل فحص استنزاف الانضباط:\n");
  failures.forEach(item => console.error(`- ${item}`));
  process.exit(1);
}
console.log("نجح فحص الانضباط: لا توجد مراقبة Firestore مباشرة، والقراءة الخادمية محدودة ومخزنة مؤقتًا.");
