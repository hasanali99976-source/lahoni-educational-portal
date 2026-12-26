import { NextRequest, NextResponse } from "next/server";

const QR_LOCK_COOKIE = "lahooni_student_qr_lock";
const STUDENT_CODE_PATTERN = /^(TH|MT)[123]\d{3}$/;
const LOCK_MAX_AGE = 60 * 60 * 4;
const OFFICIAL_HOSTS = new Set(["tahdheeb-history.vercel.app"]);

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

function setStudentLock(response: NextResponse) {
  response.cookies.set(QR_LOCK_COOKIE, "1", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: LOCK_MAX_AGE });
  response.headers.set("Cache-Control", "no-store, max-age=0");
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
  const staffSession = Boolean(request.cookies.get("lahooni_portal_v2_session")?.value);
  // Existing staff can use their own authenticated session. Student-only sessions
  // stay on the student portal even after returning to its login screen.
  if (staffSession && !directStudentBarcode && !locked) return NextResponse.next();
  if (directStudentBarcode && !locked && !staffSession && request.method === "GET") return setStudentLock(NextResponse.next());
  if (!locked) return NextResponse.next();
  if (studentPage || studentApi) return NextResponse.next();

  // An explicit visit to the communications center can show its own sign-in
  // even on a shared device previously used for a student barcode. Do not
  // re-use an old staff cookie while the student lock is active.
  if (pathname === "/leave-requests" && request.method === "GET") {
    const response = NextResponse.next();
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
  // Only fresh credential verification may release the barcode lock.
  if (pathname === "/api/teacher-login" && request.method === "POST") {
    return NextResponse.next();
  }
  if (pathname === "/api/teacher-session" && request.method === "GET") {
    return NextResponse.json({ authenticated: false }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  }
  // Keep fonts, images and other static assets available; never bypass an API.
  if (request.method === "GET" && !pathname.startsWith("/api/") && /\.(?:png|jpe?g|webp|avif|svg|gif|ico|woff2?|ttf|otf|mp3|wav|css|js)$/i.test(pathname)) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ ok: false, message: "هذه الجلسة مخصصة لبوابة الطالب فقط." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }

  const target = request.nextUrl.clone();
  target.pathname = "/student";
  target.search = "";
  target.searchParams.set("entry", "qr-locked");
  const response = NextResponse.redirect(target, 307);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|icons/|manifest.webmanifest|sw.js).*)"],
};
