import type { ReactNode } from "react";
import TeacherWelcomeVoice from "./teacher-welcome-voice";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <>
    <TeacherWelcomeVoice />
    {/* The current dashboard renders its own daily tasks; do not mount the old listener. */}
    {children}
  </>;
}
