"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";

// Same generic entrance as the approved student QR. Never encode the student's code in the URL.
export const STUDENT_PORTAL_URL = "https://lahooni-mawhiba.vercel.app/student";
export type WelcomeAttachment = {code:string;file:File};
type Props = {name:string;code:string;className:string;teacher:string;subject:string;onReady:(attachment:WelcomeAttachment|null)=>void};

const W=960, H=930;
function box(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,fill:string|CanvasGradient,stroke?:string) {
  ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
  ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();}
}
function coverLogo(ctx:CanvasRenderingContext2D,img:HTMLImageElement,x:number,y:number,size:number){
  box(ctx,x,y,size,size,18,"#ffffff","#c7dae1");
  const factor=Math.min((size-14)/img.naturalWidth,(size-14)/img.naturalHeight);
  const w=img.naturalWidth*factor,h=img.naturalHeight*factor;
  ctx.save();ctx.beginPath();ctx.rect(x+7,y+7,size-14,size-14);ctx.clip();
  ctx.drawImage(img,x+(size-w)/2,y+(size-h)/2,w,h);ctx.restore();
}
function drawCard(canvas:HTMLCanvasElement,qr:HTMLCanvasElement,school:HTMLImageElement,brand:HTMLImageElement,props:Omit<Props,"onReady">,fontFamily:string){
  const context=canvas.getContext("2d");if(!context)throw new Error("تعذر إنشاء الصورة في هذا المتصفح.");
  const ctx:CanvasRenderingContext2D=context;
  const font=fontFamily || 'Arial, sans-serif';
  function line(text:string,x:number,y:number,size:number,max:number,color:string,bold=true,align:CanvasTextAlign="center",direction:CanvasDirection="rtl"){
    ctx.direction=direction;ctx.textAlign=align;ctx.textBaseline="middle";
    let actual=size;ctx.font=`${bold?700:400} ${actual}px ${font}`;
    while(ctx.measureText(text).width>max && actual>15){actual-=1;ctx.font=`${bold?700:400} ${actual}px ${font}`;}
    ctx.fillStyle=color;ctx.fillText(text,x,y,max);
  }
  ctx.fillStyle="#ffffff";ctx.fillRect(0,0,W,H);
  box(ctx,10,10,940,910,30,"#ffffff","#12666b");
  ctx.fillStyle="#d3a449";ctx.fillRect(38,18,884,7);
  ctx.fillStyle="#0b716e";ctx.fillRect(255,18,667,7);
  ctx.fillStyle="#173f55";ctx.fillRect(652,18,270,7);
  coverLogo(ctx,school,816,48,100);coverLogo(ctx,brand,44,48,100);
  line("منصة بيت الموهبة والإبداع",480,80,37,636,"#163e55");
  line("بوابة أستاذ لحوني التعليمية",480,125,25,636,"#326d73");
  const grad=ctx.createLinearGradient(34,175,926,295);grad.addColorStop(0,"#153e59");grad.addColorStop(1,"#087c70");
  box(ctx,34,167,892,135,19,grad);
  line("أهلًا بكم في فصل دراسي جديد",480,205,42,850,"#ffffff");
  line("ولي أمر الطالب الكريم، نسعد بشراكتكم في رحلة التعلم والتميّز",480,260,26,850,"#ffe2a1",false);
  box(ctx,34,317,892,132,17,"#eff8f6","#c1ded7");
  line("اسم الطالب",480,344,24,850,"#557d7e",false);
  line(props.name,480,387,40,850,"#113e54");
  line(props.className,480,427,25,850,"#3f6777",false);
  box(ctx,390,468,536,319,18,"#faf4df","#dec785");
  line("كود الدخول الخاص بك",658,510,30,500,"#6e551d");
  box(ctx,420,548,476,100,14,"#ffffff","#dbc57f");
  // Keep the complete code together and left-to-right.
  const code=props.code.trim();
  const pre=code.slice(0,2),rest=code.slice(2);
  ctx.direction="ltr";ctx.textAlign="left";ctx.textBaseline="middle";ctx.font=`700 66px ${font}`;
  const preWidth=ctx.measureText(pre).width,whole=ctx.measureText(code).width;
  const codeX=658-whole/2;
  ctx.fillStyle="#957023";ctx.fillText(pre,codeX,600);
  ctx.fillStyle="#087a72";ctx.fillText(rest,codeX+preWidth,600);
  line("أدخل الحرفين ثم الأرقام الأربعة",658,683,27,510,"#69551e",false);
  line("بوابة الطالب وولي الأمر",658,739,29,510,"#154e55");
  box(ctx,34,468,336,319,18,"#ffffff","#c6dce0");
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(qr,70,482,264,264);
  ctx.imageSmoothingEnabled=true;
  line("امسح الباركود للدخول",202,767,22,314,"#14685f");
  ctx.strokeStyle="#dac897";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(34,804);ctx.lineTo(926,804);ctx.stroke();
  line("عند عدم توفر الكود، يرجى التواصل مع إدارة المدرسة.",480,829,24,870,"#476775",false);
  const teacher=props.teacher.trim();
  if(teacher)line(`معلم ${props.subject || "المادة"}: ${teacher}`,480,866,25,870,"#0b635d");
  line("مدارس التهذيب الأهلية",480,902,22,870,"#153e54");
}

export default function WelcomeCard({name,code,className,teacher,subject,onReady}:Props){
  const card=useRef<HTMLCanvasElement>(null),qrWrap=useRef<HTMLDivElement>(null),school=useRef<HTMLImageElement>(null),brand=useRef<HTMLImageElement>(null);
  const [file,setFile]=useState<File|null>(null);
  const [status,setStatus]=useState("");
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let cancelled=false;
    setFile(null);setStatus("");onReady(null);
    async function render(){
      try {
        if(!card.current||!qrWrap.current||!school.current||!brand.current)throw new Error("تعذر تجهيز عناصر البطاقة.");
        const c=card.current,q=qrWrap.current.querySelector("canvas"),s=school.current,b=brand.current;
        if(!q)throw new Error("تعذر تجهيز الباركود.");
        await Promise.all([document.fonts.ready,s.decode(),b.decode()]);
        if(cancelled)return;
        drawCard(c,q,s,b,{name,code,className,teacher,subject},getComputedStyle(c).fontFamily);
        const blob=await new Promise<Blob>((resolve,reject)=>c.toBlob(value=>value?resolve(value):reject(new Error("تعذر تجهيز الصورة.")),"image/png"));
        if(cancelled)return;
        const png=new File([blob],`student-entry-${code.replace(/[^a-zA-Z0-9]/g,"")||"card"}.png`,{type:"image/png"});
        setFile(png);onReady({code,file:png});
      }catch{if(!cancelled)setStatus("تعذر تجهيز صورة البطاقة. اضغط إعادة المحاولة.");}
    }
    void render();
    return ()=>{cancelled=true;};
  },[name,code,className,teacher,subject,attempt,onReady]);
  function download(){
    if(!file)return;
    const url=URL.createObjectURL(file),a=document.createElement("a");
    a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),10000);
    setStatus("بدأ تنزيل البطاقة. يمكنك إرفاقها في محادثة ولي الأمر.");
  }
  async function copy(){
    if(!file)return;
    try{
      if(!navigator.clipboard?.write||typeof ClipboardItem==="undefined")throw new Error("unsupported");
      await navigator.clipboard.write([new ClipboardItem({"image/png":file})]);
      setStatus("تم نسخ البطاقة؛ الصقها في المحادثة.");
    }catch{setStatus("نسخ الصورة غير متاح؛ استخدم حفظ الصورة.");}
  }
  return <section className="ws-welcome-panel ws-canvas-welcome">
    <div className="ws-welcome-panel-title"><h3>بطاقة الدخول المخصصة</h3><span>{file?"الصورة جاهزة":"جارٍ التجهيز"}</span></div>
    <div className="ws-card-assets" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={school} src="/icons/altahdheeb-school-logo.svg" alt=""/>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={brand} src="/icons/bait-almawhiba-192.png" alt=""/>
      <div ref={qrWrap}><QRCodeCanvas value={STUDENT_PORTAL_URL} size={336} level="H" includeMargin/></div>
    </div>
    <div className="ws-card-preview">
      {!file&&!status&&<div className="ws-card-loading"><span className="bridge-spinner"/>جارٍ توليد بطاقة الطالب…</div>}
      <canvas ref={card} width={W} height={H} className={file?"ws-card-image":"ws-card-image pending"} role="img" aria-label={`بطاقة دخول ${name}، ${className}، الكود ${code}، مع باركود بوابة الطالب`}/>
    </div>
    <div className="ws-welcome-tools">{file?<><button type="button" onClick={copy}>نسخ الصورة</button><button type="button" onClick={download}>حفظ الصورة</button></>:status?<button type="button" onClick={()=>setAttempt(x=>x+1)}>إعادة تجهيز البطاقة</button>:null}</div>
    {status&&<p className="ws-card-status" role="status">{status}</p>}
  </section>;
}
