"use client";
import { useCallback, useSyncExternalStore } from "react";
import { buildRemediationSnapshot, type RemediationRecord, type RemediationSnapshot } from "./grade-remediation";
const snapshots = new Map<string, RemediationSnapshot>();
const listeners = new Set<() => void>();
const subscribe = (fn:()=>void) => { listeners.add(fn); return ()=>{listeners.delete(fn)}; };
const empty = () => null;
export function remediationScope(session:{teacherId?:string|null;subjectKey?:string|null;workspaceKey?:string|null;activeGrade?:number|null}) {
  return session.teacherId && session.subjectKey ? JSON.stringify([session.teacherId,session.subjectKey,session.workspaceKey||session.subjectKey,session.activeGrade||null]) : "";
}
export function setRemediationSnapshot(scope:string, snapshot:RemediationSnapshot|null) {
  if (!scope) return;
  if (snapshot) snapshots.set(scope,snapshot); else snapshots.delete(scope);
  listeners.forEach(fn=>fn());
}
export function useRemediationSnapshot(scope:string) {
  const get = useCallback(()=> snapshots.get(scope)||null,[scope]);
  return useSyncExternalStore(subscribe,get,empty);
}
export function saveRemediationInSnapshot(scope:string, code:string, key:string, record:RemediationRecord) {
  const snapshot=snapshots.get(scope);
  if (!snapshot) return;
  const students=snapshot.students.map(student=>student.code===code?{...student,gradeRemediation:{...student.gradeRemediation,[key]:record}}:student);
  setRemediationSnapshot(scope,buildRemediationSnapshot(snapshot.plan,students));
}

export function saveRemediationBatchInSnapshot(scope:string, updates: {code:string;key:string;record:RemediationRecord}[]) {
  const snapshot=snapshots.get(scope);
  if(!snapshot)return;
  const byCode=new Map(updates.map(item=>[item.code,item]));
  const students=snapshot.students.map(student=>{const update=byCode.get(student.code);return update?{...student,gradeRemediation:{...student.gradeRemediation,[update.key]:update.record}}:student});
  setRemediationSnapshot(scope,buildRemediationSnapshot(snapshot.plan,students));
}
