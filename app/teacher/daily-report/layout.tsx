import type { ReactNode } from "react";
import DisciplineDownloadV4 from "./discipline-download-v4";
import "./discipline-pdf-v500.css";

export default function DailyReportLayout({ children }: { children: ReactNode }) {
  return <>
    <DisciplineDownloadV4 />
    {children}
  </>;
}
