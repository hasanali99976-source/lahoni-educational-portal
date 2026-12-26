import { NextRequest, NextResponse } from "next/server";

const QR_LOCK_COOKIE = "lahooni_student_qr_lock";
const STUDENT_CODE_PATTERN = /^(TH|MT)[123]\d{3}$/;
const STAFF_SESSION_COOKIE = "lahooni_portal_v2_session";
const OFFICIAL_HOSTS = new Set(["tahdheeb-history.vercel.app", "lahooni-mawhiba.vercel.app"]);

function requestHost(request: NextRequest) {
  return String(request.headers.get("x-forwarded-host") || request.headers.get("host") || "")
    .split(",")[0].trim().toLowerCase().split(":")[0];
}

function isStaleDeploymentApiRequest(request: NextRequest, pathname: string) {
  if (!pathname.startsWith("/api/")) return false;
  const host = requestHost(request);
  if (!host || host === "localhost" || host === "127.0.0.1") return false;
  return host.endsWith(".vercel.app") && !OFFICIAL_HOSTS.has(host);
}

function isTeacherPrefetch(request: NextRequest, pathname: string) {
  if (request.method !== "GET" || !pathname.startsWith("/teacher/")) return false;
  const purpose = request.headers.get("purpose")?.toLowerCase();
  const secPurpose = request.headers.get("sec-purpose")?.toLowerCase();
  return purpose === "prefetch" || secPurpose?.includes("prefetch") === true || request.headers.get("next-router-prefetch") === "1" || request.headers.get("x-middleware-prefetch") === "1";
}

// A student barcode is an isolated entry, not a permanent site-wide lock.
// Clear earlier QR restrictions and any staff session on the shared device.
function clearStudentEntryCookies(response: NextResponse, clearStaff: boolean) {
  const options = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: 0 };
  response.cookies.set(QR_LOCK_COOKIE, "", options);
  if (clearStaff) response.cookies.set(STAFF_SESSION_COOKIE, "", options);
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Next.js 16 uses proxy.ts. Keep the teacher drain guard here instead of a second middleware file.
  if (isTeacherPrefetch(request, pathname)) {
    return new NextResponse(null, { status: 204, headers: { "Cache-Control": "private, max-age=60", "X-Lahooni-Drain-Guard": "teacher-prefetch-blocked" } });
  }

  if (isStaleDeploymentApiRequest(request, pathname)) {
    return NextResponse.json({ ok: false, message: "استخدم الرابط الرسمي للبوابة." }, { status: 421, headers: { "Cache-Control": "no-store" } });
  }

  const queryCode = String(request.nextUrl.searchParams.get("code") || "").trim().toUpperCase();
  const directStudentBarcode = pathname === "/student" && STUDENT_CODE_PATTERN.test(queryCode);
  const locked = request.cookies.get(QR_LOCK_COOKIE)?.value === "1";

  const studentPage = pathname === "/student" || pathname.startsWith("/student/");
  const studentApi = pathname === "/api/student" || pathname.startsWith("/api/student/");
  const staffSession = Boolean(request.cookies.get(STAFF_SESSION_COOKIE)?.value);

  // Entering a private student barcode must never carry an existing staff
  // session into the student experience. Student data uses its own access key.
  if (directStudentBarcode && request.method === "GET") {
    return clearStudentEntryCookies(NextResponse.next(), staffSession);
  }

  // Migrate browsers carrying the previous four-hour global QR cookie.
  // Normal portal URLs must stay on their originally requested path.
  if (!locked || studentPage || studentApi) return NextResponse.next();

  const isAsset = request.method === "GET" && !pathname.startsWith("/api/") &&
    /\.(?:png|jpe?g|webp|avif|svg|gif|ico|woff2?|ttf|otf|mp3|wav|css|js)$/i.test(pathname);
  if (isAsset) return NextResponse.next();

  if (pathname.startsWith("/api/") || request.method !== "GET") {
    // Do not reuse staff credentials left behind by older QR entry versions.
    return clearStudentEntryCookies(
      NextResponse.json({ ok: false, authenticated: false, message: "أعد فتح البوابة المطلوبة وسجّل الدخول." }, { status: 401 }),
      staffSession
    );
  }

  // If an old staff cookie is present, expire it before server-rendering the
  // requested portal. Redirect once to the SAME URL, never to /student.
  if (staffSession) return clearStudentEntryCookies(NextResponse.redirect(request.nextUrl.clone(), 307), true);
  return clearStudentEntryCookies(NextResponse.next(), false);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|icons/|manifest.webmanifest|sw.js).*)"],
};
