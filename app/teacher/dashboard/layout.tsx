import type { ReactNode } from "react";
import DashboardClassLinks from "./dashboard-class-links";
import TimetableAutoSync from "../timetable/timetable-auto-sync";
import TeacherSubjectGateway from "./teacher-subject-gateway";
import TeacherWelcomeVoice from "./teacher-welcome-voice";
import "./teacher-subject-gateway-v600.css";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <>
    <TeacherWelcomeVoice />
    <TimetableAutoSync />
    <TeacherSubjectGateway />
    <DashboardClassLinks />
    {/* The current dashboard renders its own daily tasks; do not mount the old listener. */}
    {children}
  </>;
}
