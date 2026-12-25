import type { ReactNode } from "react";

// The current roster renders the real table and QR card directly; no DOM observer is needed.
export default function StudentsLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
