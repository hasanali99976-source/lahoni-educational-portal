"use client";

import { jsPDF } from "jspdf";
import { createPrintCanvas, drawImageContain, ensurePrintFontsReady, fitPrintSize, loadPortalPrintLogo, printLine, roundedRect, setPrintFont } from "../../lib/portal-print-system";
import type { ContactEntry, ContactStatus } from "./bridge-operations";

type Options = {
  entries: ContactEntry[];
  teacher:string; subject:string; scope:string; typeLabel:string; statusLabel:string; search:string;
  templateLabels:Record<string,string>; statusLabels:Record<ContactStatus,string>; reasonLabels:Record<string,string>;
};
const W=1240,H=1754,M=52,R=W-M,WIDTH=W-2*M,FLOOR=H-104;
const NAVY="#12354c",TEAL="#087d78",GOLD="#c99b49",INK="#17394d",MUTED="#5a7586",LINE="#bbd4df";
const tones:Record<ContactStatus,{bg:string;ink:string;line:string}> = {
  prepared:{bg:"#fff2d6",ink:"#80541a",line:"#dcba72"},
  sent:{bg:"#e3f0ff",ink:"#1c6090",line:"#8ebce3"},
  delivered:{bg:"#e1f5eb",ink:"#175f45",line:"#81c6a7"},
  failed:{bg:"#ffe9ec",ink:"#a03a4d",line:"#d99dab"}
};
function stamp(value?:string){
  if(!value)return "—";
  const dt=new Date(value);
  return Number.isFinite(dt.getTime())?new Intl.DateTimeFormat("ar-SA",{calendar:"gregory",numberingSystem:"latn",dateStyle:"short",timeStyle:"short",timeZone:"Asia/Riyadh",hour12:false}).format(dt):"—";
}
function text(ctx:CanvasRenderingContext2D,value:string,x:number,y:number,size=26,weight=700,color=INK,align:CanvasTextAlign="right",maxWidth?:number){
  const fontSize=maxWidth?fitPrintSize(ctx,value,maxWidth,size,Math.max(14,size-8),weight):size;
  setPrintFont(ctx,fontSize,weight);ctx.textBaseline="middle";ctx.textAlign=align;ctx.direction="rtl";ctx.fillStyle=color;
  if(maxWidth)ctx.fillText(value,x,y,maxWidth);else ctx.fillText(value,x,y);
}
/** Wrap using the browser's Arabic-aware measurement, retaining all paragraphs and words. */
function wrap(ctx:CanvasRenderingContext2D,value:string,maxWidth:number):string[]{
  setPrintFont(ctx,25,500);
  const rows:string[]=[];
  const fits=(t:string)=>ctx.measureText(t).width<=maxWidth;
  for(const paragraph of value.replace(/\r\n?/g,"\n").split("\n")){
    if(!paragraph.trim()){rows.push("");continue;}
    let current="";
    for(const word of paragraph.trim().split(/\s+/)){
      const next=current?current+" "+word:word;
      if(fits(next)){current=next;continue;}
      if(current){rows.push(current);current="";}
      if(fits(word)){current=word;continue;}
      let chunk="";
      for(const ch of Array.from(word)){
        if(chunk&&!fits(chunk+ch)){rows.push(chunk);chunk=ch;}else chunk+=ch;
      }
      current=chunk;
    }
    if(current)rows.push(current);
  }
  return rows.length?rows:["—"];
}
export async function downloadCommunicationReport(options:Options){
  if(!options.entries.length)throw Error("لا توجد سجلات مطابقة للتقرير.");
  await ensurePrintFontsReady();
  const [school,portal]=await Promise.all([loadPortalPrintLogo("/icons/altahtheeb-bait-almawhiba-logo.svg"),loadPortalPrintLogo("/icons/lahooni-identity-320.jpg")]);
  const {canvas,ctx}=createPrintCanvas(W,H);
  const pdf=new jsPDF({orientation:"portrait",unit:"mm",format:"a4",compress:true});
  const issue=stamp(new Date().toISOString());
  const counts=(["prepared","sent","delivered","failed"] as const).map(status=>({status,count:options.entries.filter(e=>e.status===status).length}));
  let page=0,y=0;
  function begin(){
    ctx.fillStyle="#f7fafb";ctx.fillRect(0,0,W,H);
    ctx.fillStyle=NAVY;ctx.fillRect(0,0,W,166);
    ctx.fillStyle=TEAL;ctx.fillRect(0,0,W,9);ctx.fillStyle=GOLD;ctx.fillRect(0,9,W,4);
    roundedRect(ctx,M,28,105,105,15,"#ffffff");roundedRect(ctx,R-105,28,105,105,15,"#ffffff");
    if(portal)drawImageContain(ctx,portal,M+6,34,93,93,4);
    if(school)drawImageContain(ctx,school,R-99,34,93,93,4);
    text(ctx,"مدارس التهذيب الأهلية",W/2,49,23,700,"#d4ebec","center",850);
    text(ctx,"منصة بيت الموهبة والإبداع",W/2,85,34,900,"#ffffff","center",850);
    text(ctx,"تابعة لبوابة أستاذ لحوني التعليمية",W/2,125,22,700,"#f3d48e","center",850);
    text(ctx,"تقرير توثيق التواصل الأسري",R,206,36,900,NAVY,"right",WIDTH);
    roundedRect(ctx,M,237,WIDTH,116,14,"#ffffff",LINE);
    text(ctx,"المعلم: "+options.teacher,R-18,263,24,800,INK,"right",WIDTH-36);
    text(ctx,"المادة: "+options.subject,R-18,298,22,700,MUTED,"right",WIDTH-36);
    text(ctx,"النطاق: "+options.scope,R-18,331,22,700,MUTED,"right",WIDTH-36);
    roundedRect(ctx,M,364,WIDTH,66,12,"#e7f3f5","#b4d6da");
    text(ctx,options.typeLabel+"  ·  "+options.statusLabel+(options.search?"  ·  البحث: "+options.search:""),R-18,397,24,800,TEAL,"right",WIDTH-36);
    y=444;
    if(page===0){
      const gap=12,cardW=(WIDTH-gap*3)/4;
      counts.forEach(({status,count},i)=>{
        const x=R-cardW-i*(cardW+gap),tone=tones[status];
        roundedRect(ctx,x,y,cardW,84,12,tone.bg,tone.line);
        text(ctx,String(count),x+cardW/2,y+28,34,900,tone.ink,"center");
        text(ctx,options.statusLabels[status],x+cardW/2,y+62,17,800,tone.ink,"center",cardW-20);
      });
      y+=99;
      text(ctx,"إجمالي السجلات: "+options.entries.length,R,y+15,25,800,NAVY);
      y+=40;
    }
  }
  function finish(){
    printLine(ctx,M,H-84,R,H-84,"#bfd4de",2);
    text(ctx,"التأكيدات من المعلم · النص كما جُهّز في المنصة",R,H-58,18,700,MUTED,"right",WIDTH-290);
    text(ctx,"تاريخ الإصدار: "+issue,M,H-58,17,600,MUTED,"left",425);
    text(ctx,"صفحة "+(page+1),W/2,H-28,18,800,TEAL,"center");
    if(page>0)pdf.addPage("a4","portrait");
    pdf.addImage(canvas.toDataURL("image/jpeg",0.88),"JPEG",0,0,210,297,undefined,"FAST");
    page++;
  }
  begin();
  for(let index=0;index<options.entries.length;index++){
    const entry=options.entries[index],tone=tones[entry.status]||tones.prepared;
    const lines=wrap(ctx,entry.text||"—",WIDTH-56);
    let position=0,part=0;
    // Cards may span pages: repeat metadata and do not truncate message content.
    while(position<lines.length){
      const head=part?110:154, lineHeight=34, extra=20;
      if(FLOOR-y<head+lineHeight+extra){finish();if(page%5===0)await new Promise<void>(r=>setTimeout(r,0));begin();}
      const count=Math.max(1,Math.min(lines.length-position,Math.floor((FLOOR-y-head-extra)/lineHeight)));
      const height=head+count*lineHeight+extra;
      roundedRect(ctx,M,y,WIDTH,height,15,"#ffffff",LINE);
      roundedRect(ctx,M+2,y+2,WIDTH-4,head-10,13,tone.bg);
      ctx.fillStyle=tone.line;ctx.fillRect(R-7,y+10,5,head-26);
      text(ctx,`${index+1}. ${entry.studentName}${part?" (تابع)":""}`,R-18,y+32,29,900,NAVY,"right",WIDTH-260);
      roundedRect(ctx,M+14,y+13,222,36,9,"#ffffff",tone.line);
      text(ctx,options.statusLabels[entry.status],M+125,y+31,17,800,tone.ink,"center",204);
      text(ctx,entry.className+" · "+(options.templateLabels[entry.template]||"رسالة")+" · رقم ينتهي بـ "+(entry.phoneLast4||"—"),R-18,y+70,22,750,INK,"right",WIDTH-38);
      if(!part){
        text(ctx,"التجهيز: "+stamp(entry.createdAt)+" · آخر تأكيد: "+stamp(entry.confirmedAt),R-18,y+106,21,700,MUTED,"right",WIDTH-38);
        const detail=entry.status==="failed"?(options.reasonLabels[entry.failureReason||"other"]||"تعذر التواصل"):entry.attachmentIntended?"بطاقة الدخول مهيأة · لا يعني ذلك وصولها":"رسالة نصية";
        text(ctx,detail,R-18,y+132,18,650,tone.ink,"right",WIDTH-38);
      } else text(ctx,"متابعة نص الرسالة المجهز",R-18,y+95,18,700,MUTED,"right",WIDTH-38);
      lines.slice(position,position+count).forEach((line,i)=>text(ctx,line,R-28,y+head+i*lineHeight+17,25,500,INK,"right",WIDTH-56));
      y+=height+13; position+=count; part++;
      if(position<lines.length){finish();if(page%5===0)await new Promise<void>(r=>setTimeout(r,0));begin();}
    }
  }
  finish();
  const date=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Riyadh",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()).replace(/\//g,"-");
  pdf.save(`تقرير-توثيق-التواصل-${date}.pdf`);
  canvas.width=1;canvas.height=1;
}
