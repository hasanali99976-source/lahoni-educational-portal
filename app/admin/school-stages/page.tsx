import { redirect } from "next/navigation";

// The roster already provides grade and class selectors. Keep all legacy
// links valid without showing six duplicate destinations.
export default function SchoolStagesPage() {
  redirect("/admin/students?stage=secondary");
}
