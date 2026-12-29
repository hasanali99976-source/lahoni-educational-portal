import type { ReactNode } from "react";
import "./school-register.css";

/** Attendance's isolated school register; React owns its visible counters. */
export default function AttendanceLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
