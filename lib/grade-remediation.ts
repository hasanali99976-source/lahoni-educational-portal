import { calculateGradePlanResult, roundGrade, type GradePlan, type GradeStudentLike } from "./grade-plan";

export type RemediationRecord = {
  planId: string; planVersion: number; scopeId: string; scopeLabel: string;
  beforeEarned: number; beforeMaximum: number; createdAt: string; updatedAt: string; text: string;
};
export type RemediationStudent = GradeStudentLike & {
  id: string; code: string; name: string; class: string;
  gradeDeductions?: { planId?: string; scope?: "plan"|"section"|"item"; sectionId?: string; amount?: number; reversedAt?: string }[];
  gradeRemediation?: Record<string, RemediationRecord>;
};
export type RemediationCase = {
  key: string; student: RemediationStudent; scopeId: string; label: string; earned: number; maximum: number;
  percentage: number; low: boolean; record?: RemediationRecord;
};
export type RemediationScope = { id: string; label: string; count: number };
export type RemediationSnapshot = { plan: GradePlan; students: RemediationStudent[]; cases: RemediationCase[]; scopes: RemediationScope[]; alertCount: number };

export function treatmentKey(plan: GradePlan, scopeId: string) {
  return [plan.id, "v"+plan.version, scopeId].join("__");
}
export function buildRemediationSnapshot(plan: GradePlan, students: RemediationStudent[]): RemediationSnapshot {
  const totalLabel = plan.mode === "units" ? "مجموع الوحدات" : plan.mode === "periods" ? "مجموع الفترتين" : "مجموع الخطة";
  const scopes: RemediationScope[] = plan.sections.map(section => ({ id: "section-"+section.id, label: section.label, count: 0 }));
  if (plan.sections.length > 1) scopes.push({ id: "total", label: totalLabel, count: 0 });
  const cases: RemediationCase[] = [];
  for (const student of students) {
    const result = calculateGradePlanResult(plan, student);
    const deductions = (Array.isArray(student.gradeDeductions) ? student.gradeDeductions : []).filter(item => !item.reversedAt && (!item.planId || item.planId === plan.id));
    const amount = (items: typeof deductions) => items.reduce((sum,item) => sum + (Number.isFinite(Number(item.amount)) ? Math.max(0,Number(item.amount)) : 0),0);
    for (const scope of scopes) {
      const section = result.sections.find(item => scope.id === "section-"+item.id);
      const complete = scope.id === "total" ? result.complete && result.sections.every(item => item.complete) : section?.complete;
      const maximum = scope.id === "total" ? result.maximum : section?.maximum || 0;
      if (!complete || maximum <= 0) continue;
      const raw = scope.id === "total" ? result.earned : section?.earned || 0;
      const deduction = scope.id === "total" || plan.sections.length === 1
        ? amount(deductions)
        : amount(deductions.filter(item => (item.scope === "item" || item.scope === "section") && item.sectionId === section?.id));
      const earned = Math.max(0, roundGrade(raw-deduction));
      const low = earned*100 < maximum*60;
      const key = treatmentKey(plan,scope.id), record = student.gradeRemediation?.[key];
      if (low) scope.count++;
      if (low || record) cases.push({ key, student, scopeId:scope.id, label:scope.label, earned, maximum, percentage:roundGrade(earned/maximum*100), low, record });
    }
  }
  return { plan, students, cases, scopes, alertCount:new Set(cases.filter(item=>item.low).map(item=>item.student.code)).size };
}
