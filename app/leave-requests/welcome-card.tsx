"use client";

import { useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";

// The same direct student-portal destination as the approved StudentDirectQr.
// The student's code is displayed separately, never encoded into a public URL.
export const STUDENT_PORTAL_URL = "https://lahooni-mawhiba.vercel.app/student";

type Props = { name: string; code: string; className: string; text: string };

export default function WelcomeCard({name,code,className,text}: Props) {
  const card = useRef<HTMLDivElement>(null);
  const [file,setFile] = useState<File|null>(null);
  const [preparing,setPreparing] = useState(false);
  const [status,setStatus] = useState("");
  const [nativeShare,setNativeShare] = useState(false);

  async function prepareCard() {
    if (!card.current || preparing || file) return;
    const element = card.current;
    setPreparing(true);
    setStatus("");
    try {
      await document.fonts.ready;
      await Promise.all(Array.from(element.querySelectorAll("img")).map(img => img.decode().catch(() => {})));
      if (Array.from(element.querySelectorAll("img")).some(img => !img.naturalWidth)) {
        throw new Error("لم تُحمّل الشعارات بعد. حاول مرة أخرى.");
      }
      const {default: html2canvas} = await import("html2canvas");
      const canvas = await html2canvas(element,{backgroundColor:"#ffffff",scale:3,logging:false,useCORS:false});
      const blob = await new Promise<Blob>((resolve,reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("تعذر إنشاء صورة البطاقة.")),"image/png"));
      const png = new File([blob],`student-entry-${code.replace(/[^a-zA-Z0-9]/g,"") || "card"}.png`,{type:"image/png"});
      setFile(png);
      try { setNativeShare(typeof navigator.share === "function" && !!navigator.canShare?.({files:[png]})); } catch { setNativeShare(false); }
      setStatus("تم تجهيز البطاقة. اختر النسخ أو الحفظ لإرفاقها بالرسالة.");
    } catch(e) {
      setStatus(e instanceof Error ? e.message : "تعذر تجهيز البطاقة. أعد المحاولة.");
    } finally { setPreparing(false); }
  }

  function downloadCard() {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url),10000);
    setStatus("بدأ تنزيل البطاقة. بعد حفظها، أرفقها في محادثة ولي الأمر.");
  }

  async function copyCard() {
    if (!file) return;
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") throw new Error("unsupported");
      await navigator.clipboard.write([new ClipboardItem({"image/png":file})]);
      setStatus("تم نسخ صورة البطاقة. الصقها في محادثة ولي الأمر.");
    } catch { setStatus("نسخ الصور غير متاح من هذا المتصفح؛ استخدم حفظ الصورة."); }
  }

  async function shareCard() {
    if (!file || !nativeShare) return;
    try {
      // The system chooser does not target a specific WhatsApp recipient.
      // The teacher must select this student's guardian manually.
      await navigator.share({files:[file],text});
      setStatus("تم فتح المشاركة؛ تحقق من اختيار المحادثة الصحيحة.");
    } catch(e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setStatus("تعذرت المشاركة المباشرة؛ استخدم حفظ الصورة أو نسخها.");
    }
  }

  return <section className="ws-welcome-panel">
    <div className="ws-welcome-panel-title"><h3>بطاقة دخول الطالب</h3><span>{file ? "جاهزة للإرفاق" : "معاينة خاصة بالطالب"}</span></div>
    <div className="ws-entry-card" ref={card} dir="rtl">
      <div className="ws-entry-edge"/>
      <header className="ws-entry-header">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/altahdheeb-school-logo.svg" alt="شعار مدارس التهذيب"/>
        <div><strong>منصة بيت الموهبة والإبداع</strong><small>بوابة أستاذ لحوني التعليمية</small></div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/bait-almawhiba-192.png" alt="شعار منصة بيت الموهبة والإبداع"/>
      </header>
      <div className="ws-entry-title"><strong>أهلًا بك في رحلتك التعليمية</strong><span>بوابة الطالب وولي الأمر</span></div>
      <div className="ws-entry-student"><small>اسم الطالب</small><b>{name}</b><span>{className}</span></div>
      <div className="ws-entry-access">
        <div className="ws-entry-credentials"><span>كود الدخول الخاص بك</span><bdi className="ws-entry-code"><b>{code.slice(0,2)}</b><strong>{code.slice(2)}</strong></bdi><small>أدخل الحرفين ثم الأرقام الأربعة</small></div>
        <div className="ws-entry-qr"><QRCodeCanvas value={STUDENT_PORTAL_URL} size={148} level="H" includeMargin aria-label="باركود دخول بوابة الطالب وولي الأمر"/><b>امسح للانتقال للبوابة</b></div>
      </div>
      <footer className="ws-entry-foot"><span>في حال عدم توفر الكود، تواصل مع إدارة المدرسة.</span><b>مدارس التهذيب الأهلية</b></footer>
    </div>
    <div className="ws-welcome-tools">
      {!file ? <button type="button" className="ws-card-prepare" disabled={preparing} onClick={prepareCard}>{preparing ? "جارٍ تجهيز الصورة…" : "تجهيز صورة البطاقة"}</button> : <>
        <button type="button" onClick={copyCard}>نسخ الصورة</button>
        <button type="button" onClick={downloadCard}>حفظ الصورة</button>
        {nativeShare && <button type="button" className="ws-card-prepare" onClick={shareCard}>مشاركة البطاقة والرسالة</button>}
      </>}
    </div>
    {status && <p className="ws-card-status" role="status">{status}</p>}
    <p className="ws-welcome-explain">أرسل النص عبر زر واتساب، ثم أرفق صورة البطاقة في نفس المحادثة. المشاركة من الجوال تتطلب اختيار ولي الأمر الصحيح.</p>
  </section>;
}
