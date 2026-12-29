import type { ReactNode } from "react";
import "./attendance-glass-register.css";
import AttendanceVisibleCounterSync from "./attendance-visible-counter-sync";

export default function AttendanceLayout({ children }: { children: ReactNode }) {
  return <>
    <AttendanceVisibleCounterSync />
    {children}
  </>;
}
