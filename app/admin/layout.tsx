import { requireSession } from "../../lib/server/portal-auth";
import AdminLogin from "./admin-login";
import AdminShell from "./admin-shell";
import "./admin-rebuild.css";
import "./admin-login-current.css";
import "./admin-workspace.css";

// The signed admin cookie is checked at request time, before rendering either
// surface. This must never be cached as public/shared HTML.
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession("admin");
  if (!session) return <AdminLogin />;
  return <AdminShell>{children}</AdminShell>;
}
