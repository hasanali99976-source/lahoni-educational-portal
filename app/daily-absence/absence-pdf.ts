import {jsPDF} from "jspdf";
import html2canvas from "html2canvas";
import {westernDigits} from "../../lib/school-roster";
import type {AbsenceGradeSummary} from "../../lib/daily-absence-insights";

export type AbsencePdfRow={name:string;section:string;date?:string;count?:number;grade?:number};
type Options={title:string;scope:string;from:string;to:string;rows:AbsencePdfRow[];recorded:boolean;ranking?:boolean;filename:string;gradeSummary?:AbsenceGradeSummary[]};

const esc=(v:unknown)=>String(v??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]||ch));
const fmt=(d:string,calendar:string,long=false)=>{
 const dt=new Date(d+"T12:00:00+03:00");if(!Number.isFinite(dt.getTime()))return d;
 return new Intl.DateTimeFormat("ar-SA-u-ca-"+calendar,{day:"numeric",month:long?"long":"2-digit",year:"numeric",timeZone:"Asia/Riyadh",numberingSystem:"latn"}).format(dt);
};
const range=(from:string,to:string,calendar:string)=>fmt(from,calendar,true)+(to!==from?" – "+fmt(to,calendar,true):"");
const WIDTH=794,HEIGHT=1123;
const signatures='<div style="display:flex;justify-content:space-between;gap:14px;border-top:1px solid #bed5de;padding:10px 2px 4px;font-size:12px;line-height:1.55"><div><b>مشرف متابعة الغياب: الأستاذ صادق الخلف</b><br>التوقيع: __________________</div><div><b>وكيل شؤون الطلاب: الأستاذ جهاد الهاشم</b><br>التوقيع: __________________</div></div>';
function gradeSummaryMarkup(rows:AbsenceGradeSummary[]){
 if(!rows.length)return "";
 const number=(n:number)=>n.toLocaleString("ar-SA-u-nu-latn");
 const cell="padding:5px 10px;border:1px solid #cedce3;vertical-align:middle;";
 return '<section style="flex:none;border:1px solid #d3e1e6;border-radius:6px;overflow:hidden">'+
 '<div style="padding:6px 10px;background:#e8f1f4;color:#174b61;font-size:13px;font-weight:900">ملخص الغياب حسب الصف · السجلات المحفوظة</div>'+
 '<table dir="rtl" style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px;text-align:right"><colgroup><col style="width:44%"><col style="width:29%"><col style="width:27%"></colgroup><thead><tr style="background:#174b61;color:#fff"><th style="'+cell+'">الصف</th><th style="'+cell+'text-align:center">حالات الغياب</th><th style="'+cell+'text-align:center">الفصول المرصودة</th></tr></thead><tbody>'+
 rows.map((r,i)=>'<tr style="background:'+(i%2?"#f2f7fa":"#fff")+'"><td style="'+cell+'font-weight:800">'+esc(r.name)+'</td><td style="'+cell+'text-align:center;color:'+(r.recordedClasses?"#a43442":"#647783")+';font-weight:900">'+(r.recordedClasses?number(r.absent):"لا يوجد رصد")+'</td><td style="'+cell+'text-align:center;color:#31566d">'+number(r.recordedClasses)+' / '+number(r.totalClasses)+'</td></tr>').join("")+'</tbody></table></section>';
}
function markup(options:Options,rows:AbsencePdfRow[],offset:number,page:number,pages:number,last:boolean){
 const showDates=!options.ranking&&options.from!==options.to;
 const cell="padding:5px 8px;border:1px solid #cedce3;vertical-align:middle;line-height:1.35;overflow-wrap:anywhere;";
 const head="padding:6px 8px;border:1px solid #3c6274;color:#fff;font-size:13px;font-weight:800;";
 const cols=options.ranking?'<col style="width:7%"><col style="width:49%"><col style="width:31%"><col style="width:13%">':showDates?'<col style="width:7%"><col style="width:43%"><col style="width:24%"><col style="width:13%"><col style="width:13%">':'<col style="width:8%"><col style="width:60%"><col style="width:32%">';
 const tone=(g:number|undefined)=>g===1?"#e5f1fa":g===2?"#eee8f7":g===3?"#fbefd9":"#e5f1f1";
 const table=rows.length?'<table dir="rtl" style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13.5px;text-align:right;margin:0;max-width:100%"><colgroup>'+cols+'</colgroup><thead><tr style="background:#174b61"><th style="'+head+'text-align:center">م</th><th style="'+head+'">اسم الطالب</th><th style="'+head+'text-align:center">الصف والفصل</th>'+(options.ranking?'<th style="'+head+'text-align:center">أيام الغياب</th>':showDates?'<th style="'+head+'text-align:center">ميلادي</th><th style="'+head+'text-align:center">هجري</th>':'')+'</tr></thead><tbody>'+rows.map((r,i)=>{
   const boundary=i>0&&rows[i-1].section!==r.section?"border-top:2px solid #779dad;":"";
   return '<tr style="background:'+(i%2?"#f2f7fa":"#fff")+'"><td style="'+cell+boundary+'text-align:center;color:#31566d;font-size:12px">'+(offset+i+1)+'</td><td style="'+cell+boundary+'font-weight:800;color:#183b4d">'+esc(r.name)+'</td><td style="'+cell+boundary+'text-align:center;background:'+tone(r.grade)+';color:#234c62;font-size:12.5px;font-weight:750">'+esc(westernDigits(r.section))+'</td>'+(options.ranking?'<td style="'+cell+boundary+'text-align:center;color:#a43442;font-weight:900">'+esc(r.count)+'</td>':showDates?'<td style="'+cell+boundary+'text-align:center;font-size:11.5px;white-space:nowrap">'+esc(fmt(r.date||"","gregory"))+'</td><td style="'+cell+boundary+'text-align:center;font-size:11.5px;white-space:nowrap">'+esc(fmt(r.date||"","islamic-umalqura"))+'</td>':'')+'</tr>';
 }).join("")+"</tbody></table>":'<div style="padding:18px;border:1px solid #d6e3e9;background:#f4f8fa;border-radius:5px;text-align:center;font-size:14px;font-weight:700">'+(options.recorded?"لا توجد حالات غياب مسجلة في السجلات المحددة.":"لا توجد سجلات محفوظة في الفترة والنطاق المحددين. عدم وجود سجل لا يعني حضور الطلاب.")+'</div>';
 return '<div style="width:'+WIDTH+'px;height:'+HEIGHT+'px;min-height:0;max-width:none;max-height:none;box-sizing:border-box;padding:20px 23px;flex:none;display:flex;flex-direction:column;gap:8px;background:#fff;color:#173b50;font-family:Tajawal,Tahoma,Arial,sans-serif;line-height:1.4;border:1px solid #d2dfe5;overflow:visible">'
 +'<header style="flex:none;display:grid;grid-template-columns:49px minmax(0,1fr) 49px;align-items:center;gap:9px;border-bottom:3px solid #d6aa53;background:#153f55;color:#fff;border-radius:7px;padding:8px 11px;text-align:center">'
 +'<img alt="شعار مدارس التهذيب" src="/icons/altahtheeb-bait-almawhiba-logo.svg" style="width:46px;height:46px;object-fit:contain;background:#fff;border-radius:7px;padding:3px;box-sizing:border-box">'
 +'<div><div style="font-size:11.5px;color:#f2cf83;font-weight:800">مدارس التهذيب الأهلية · المرحلة الثانوية</div><h1 style="font-size:21px;line-height:1.25;margin:2px 0 1px;color:#fff;font-weight:900">'+esc(options.title)+'</h1><div style="font-size:12px;color:#e1eff4;font-weight:750">'+esc(westernDigits(options.scope))+'</div></div>'
 +'<img alt="شعار المنصة" src="/icons/bait-almawhiba-192.png" style="width:46px;height:46px;object-fit:contain;background:#fff;border-radius:7px;padding:2px;box-sizing:border-box"></header>'
 +'<div style="display:flex;flex:none;align-items:center;justify-content:space-between;gap:8px;border:1px solid #d6e4e9;background:#f0f6f8;border-radius:5px;padding:6px 9px;font-size:11.5px;line-height:1.4;color:#33576b;font-weight:800"><span>الميلادي: '+esc(range(options.from,options.to,"gregory"))+'</span><span>الهجري: '+esc(range(options.from,options.to,"islamic-umalqura"))+'</span></div>'
 +(offset===0?gradeSummaryMarkup(options.gradeSummary||[]):"")
 +'<div style="flex:none;min-width:0">'+table+'</div>'
 +'<div style="flex:none;margin-top:auto" data-pdf-footer="true">'+(last?signatures:"")+'<footer style="display:flex;justify-content:space-between;gap:6px;border-top:1px solid #d9e4e9;padding:6px 0 0;font-size:11px;color:#426377;font-weight:700"><span>منصة بيت الموهبة والإبداع · السجلات المحفوظة فقط</span><span>'+(last?(options.ranking?"الطلاب المتغيبون: ":"إجمالي الحالات: ")+options.rows.length+" · ":"")+'صفحة '+page+' من '+pages+'</span></footer></div></div>';
}
export async function downloadAbsencePdf(options:Options){
 const node=document.createElement("div");node.dir="rtl";
 node.style.cssText="position:fixed;left:-12000px;top:0;width:"+WIDTH+"px;height:auto;display:block;background:#fff;padding:0;margin:0;z-index:-1;overflow:visible;box-sizing:border-box;direction:rtl";
 document.body.appendChild(node);
 try{
  await document.fonts.ready;
  const fits=(rows:AbsencePdfRow[],offset:number,last:boolean)=>{
    node.innerHTML=markup(options,rows,offset,99,99,last);
    const main=node.firstElementChild as HTMLElement,foot=node.querySelector("[data-pdf-footer]") as HTMLElement;
    if(!main||!foot)return false;
    return main.scrollHeight<=HEIGHT+1&&foot.getBoundingClientRect().bottom<=main.getBoundingClientRect().bottom-18;
  };
  const chunks:{rows:AbsencePdfRow[];offset:number}[]=[];
  if(!options.rows.length)chunks.push({rows:[],offset:0});
  let start=0;
  // Fit the actual wrapped text on the page, instead of cutting a fixed number
  // of rows or shrinking the page until names become unreadable.
  while(start<options.rows.length){
   let low=1,high=Math.min(42,options.rows.length-start),best=0;
   while(low<=high){const n=Math.floor((low+high)/2);if(fits(options.rows.slice(start,start+n),start,start+n===options.rows.length)){best=n;low=n+1}else high=n-1;}
   if(!best)best=1;
   chunks.push({rows:options.rows.slice(start,start+best),offset:start});start+=best;
  }
  const pdf=new jsPDF({orientation:"portrait",unit:"mm",format:"a4",compress:true});
  for(let i=0;i<chunks.length;i++){
   const chunk=chunks[i];node.innerHTML=markup(options,chunk.rows,chunk.offset,i+1,chunks.length,i===chunks.length-1);
   await Promise.all(Array.from(node.querySelectorAll("img")).map(img=>img.complete?Promise.resolve():new Promise<void>(resolve=>{const done=()=>resolve();img.addEventListener("load",done,{once:true});img.addEventListener("error",done,{once:true});})));
   const main=node.firstElementChild as HTMLElement;
   const actualHeight=Math.max(HEIGHT,main.scrollHeight);
   // Single unusually long record can never be silently cropped.
   if(actualHeight>HEIGHT)main.style.height=actualHeight+"px";
   const canvas=await html2canvas(node,{scale:1.5,backgroundColor:"#fff",logging:false,width:WIDTH,height:Math.max(actualHeight,node.scrollHeight),windowWidth:WIDTH,windowHeight:Math.max(actualHeight,node.scrollHeight),scrollY:0});
   if(i)pdf.addPage("a4","portrait");
   const factor=Math.min(202/canvas.width,289/canvas.height);
   const w=canvas.width*factor,h=canvas.height*factor;
   pdf.addImage(canvas.toDataURL("image/jpeg",.93),"JPEG",(210-w)/2,(297-h)/2,w,h);
  }
  pdf.save(options.filename);
 }finally{node.remove();}
}
