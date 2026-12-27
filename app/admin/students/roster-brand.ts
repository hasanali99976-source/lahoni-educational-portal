// Document identity shared by the admin roster preview, PDF and Excel exports.
// Uses only local, already-published brand assets. No database access.
export const ROSTER_PLATFORM="منصة بيت الموهبة والإبداع";
export const ROSTER_PARENT="تابعة لبوابة أستاذ لحوني التعليمية";
export const ROSTER_SCHOOL="مدارس التهذيب";
export const ROSTER_URL="lahooni-mawhiba.vercel.app";
export const ROSTER_SCHOOL_LOGO="/icons/altahtheeb-bait-almawhiba-logo.svg";
export const ROSTER_PORTAL_LOGO="/icons/lahooni-identity-320.jpg";
const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]||c));
export const rosterIssueDate=()=>new Intl.DateTimeFormat("ar-SA-u-ca-gregory",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:"Asia/Riyadh"}).format(new Date());

export function rosterLetterhead(title:string){
  const school=escapeHtml(new URL(ROSTER_SCHOOL_LOGO,window.location.origin).href);
  const portal=escapeHtml(new URL(ROSTER_PORTAL_LOGO,window.location.origin).href);
  return `<header class="brand"><img class="logo school-logo" src="${school}" alt="شعار مدارس التهذيب"><div class="brand-copy"><small>${ROSTER_SCHOOL}</small><b>${ROSTER_PLATFORM}</b><small>${ROSTER_PARENT}</small><h1>${escapeHtml(title)}</h1></div><img class="logo portal-logo" src="${portal}" alt="شعار المنصة"></header>`;
}

type XlsxModule=typeof import("xlsx");
type RosterBook=ReturnType<XlsxModule["utils"]["book_new"]>;
type Identity={title:string;stage:string;scope:string;count:number|null;template?:boolean};
type ZipEntry={content?:ArrayLike<number>;size?:number};
type ZipFile={FullPaths:string[];FileIndex:ZipEntry[]};
type CfbApi={
 read:(data:Uint8Array,options:{type:"array"})=>ZipFile;
 write:(zip:ZipFile,options:{fileType:"zip";type:"array";compression:boolean})=>ArrayBuffer|ArrayLike<number>;
 utils:{cfb_add:(zip:ZipFile,path:string,data:Uint8Array)=>unknown};
};
const xmlEnc=new TextEncoder(),xmlDec=new TextDecoder();
const relNs="http://schemas.openxmlformats.org/package/2006/relationships";
const officeNs="http://schemas.openxmlformats.org/officeDocument/2006/relationships";

function pngLogo(src:string):Promise<Uint8Array>{
 return new Promise((resolve,reject)=>{
  const image=new Image();
  const timeout=window.setTimeout(()=>reject(Error("تأخر تحميل الشعار")),8000);
  image.onload=()=>{
   window.clearTimeout(timeout);
   try{
    const canvas=document.createElement("canvas");canvas.width=canvas.height=128;
    const ctx=canvas.getContext("2d");if(!ctx)throw Error("تعذر تجهيز الشعار");
    ctx.fillStyle="#ffffff";ctx.fillRect(0,0,128,128);
    const ratio=Math.min(118/image.naturalWidth,118/image.naturalHeight);
    const width=image.naturalWidth*ratio,height=image.naturalHeight*ratio;
    ctx.drawImage(image,(128-width)/2,(128-height)/2,width,height);
    canvas.toBlob(blob=>{if(!blob){reject(Error("تعذر حفظ الشعار"));return}blob.arrayBuffer().then(buf=>resolve(new Uint8Array(buf)),reject)},"image/png");
   }catch(error){reject(error)}
  };
  image.onerror=()=>{window.clearTimeout(timeout);reject(Error("تعذر تحميل الشعار"))};
  image.src=src;
 });
}

function pictureAnchor(col:number,id:number){
 const size=76*9525;
 return `<xdr:oneCellAnchor><xdr:from><xdr:col>${col}</xdr:col><xdr:colOff>40000</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>40000</xdr:rowOff></xdr:from><xdr:ext cx="${size}" cy="${size}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${id}" name="Roster identity logo ${id}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${id}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${size}" cy="${size}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
}
function attachIdentityDrawing(cfb:CfbApi,zip:ZipFile,sheetNumber:number,school:Uint8Array,portal:Uint8Array){
 const find=(path:string)=>{const index=zip.FullPaths.findIndex(p=>p===path||p.endsWith("/"+path));return index>=0?zip.FileIndex[index]:null};
 const read=(path:string)=>{const item=find(path);if(!item?.content)throw Error("Missing XLSX part "+path);return xmlDec.decode(Uint8Array.from(item.content))};
 const write=(path:string,content:string|Uint8Array)=>{
  const bytes=typeof content==="string"?xmlEnc.encode(content):content;
  const existing=find(path);
  if(existing){existing.content=bytes;existing.size=bytes.length}else cfb.utils.cfb_add(zip,path,bytes);
 };
 const sheetPath=`xl/worksheets/sheet${sheetNumber}.xml`;
 let sheet=read(sheetPath);
 if(!sheet.includes("xmlns:r="))sheet=sheet.replace("<worksheet ","<worksheet xmlns:r=\""+officeNs+"\" ");
 if(!sheet.includes("</worksheet>"))throw Error("Invalid XLSX worksheet");
 write(sheetPath,sheet.replace("</worksheet>",'<drawing r:id="rIdRosterBrand"/></worksheet>'));
 const sheetRels=`xl/worksheets/_rels/sheet${sheetNumber}.xml.rels`;
 const sheetRel='<Relationship Id="rIdRosterBrand" Type="'+officeNs+'/drawing" Target="../drawings/roster-brand.xml"/>';
 write(sheetRels,find(sheetRels)?read(sheetRels).replace("</Relationships>",sheetRel+"</Relationships>"):'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="'+relNs+'">'+sheetRel+'</Relationships>');
 write("xl/drawings/roster-brand.xml",`<?xml version="1.0" encoding="UTF-8"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${officeNs}">${pictureAnchor(0,1)}${pictureAnchor(2,2)}</xdr:wsDr>`);
 write("xl/drawings/_rels/roster-brand.xml.rels",`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${relNs}"><Relationship Id="rId1" Type="${officeNs}/image" Target="../media/roster-school.png"/><Relationship Id="rId2" Type="${officeNs}/image" Target="../media/roster-portal.png"/></Relationships>`);
 write("xl/media/roster-school.png",school);
 write("xl/media/roster-portal.png",portal);
 let types=read("[Content_Types].xml");
 const additions=(/Extension="png"/i.test(types)?"":'<Default Extension="png" ContentType="image/png"/>')+'<Override PartName="/xl/drawings/roster-brand.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>';
 write("[Content_Types].xml",types.replace("</Types>",additions+"</Types>"));
}

function addIdentitySheet(XLSX:XlsxModule,book:RosterBook,identity:Identity){
 // Roster data stays on sheet 1, with its original header row. Imports must never
 // mistake branding text or instructions for students.
 const rows:(string|number|null)[][]=[[""],[""],[""],[""],[""],[ROSTER_PLATFORM],[ROSTER_PARENT],[ROSTER_SCHOOL],["الملف",identity.title],["المرحلة",identity.stage],["النطاق",identity.scope],["تاريخ الإصدار",rosterIssueDate()],["رابط المنصة",ROSTER_URL]];
 if(identity.count!==null)rows.push(["عدد الطلاب",identity.count]);
 if(identity.template)rows.push(["طريقة الاستخدام","اكتب أسماء الطلاب والصف والفصل في ورقة البيانات الأولى، ثم ارفع الملف من بوابة الإدارة."]);
 const sheet=XLSX.utils.aoa_to_sheet(rows);
 sheet["!cols"]=[{wch:23},{wch:54},{wch:20}];
 sheet["!rows"]=Array.from({length:14},(_,i)=>({hpt:i<5?16:22}));
 sheet["!merges"]=[5,6,7].map(r=>({s:{r,c:0},e:{r,c:2}}));
 XLSX.utils.book_append_sheet(book,sheet,"هوية المنصة");
 book.Props={...(book.Props||{}),Title:identity.title,Subject:ROSTER_PLATFORM,Author:"الأستاذ حسن علي الطويل",Company:ROSTER_SCHOOL};
}

export async function writeBrandedRosterExcel(XLSX:XlsxModule,book:RosterBook,filename:string,identity:Identity):Promise<boolean>{
 addIdentitySheet(XLSX,book,identity);
 try{
  // Use SheetJS's bundled ZIP/CFB reader; no extra dependency or server call.
  const cfb=(XLSX as unknown as {CFB?:CfbApi}).CFB;
  if(!cfb?.read||!cfb?.write||!cfb.utils?.cfb_add)throw Error("XLSX drawing unavailable");
  const [school,portal]=await Promise.all([pngLogo(ROSTER_SCHOOL_LOGO),pngLogo(ROSTER_PORTAL_LOGO)]);
  const raw=XLSX.write(book,{bookType:"xlsx",type:"array",compression:true}) as ArrayBuffer;
  const zip=cfb.read(new Uint8Array(raw),{type:"array"});
  attachIdentityDrawing(cfb,zip,book.SheetNames.length,school,portal);
  const packed=cfb.write(zip,{fileType:"zip",type:"array",compression:true});
  const bytes=packed instanceof ArrayBuffer?new Uint8Array(packed):Uint8Array.from(packed);
  const url=URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
  const anchor=document.createElement("a");anchor.href=url;anchor.download=filename;document.body.appendChild(anchor);anchor.click();anchor.remove();
  // Let iOS/Safari finish the download before releasing the object URL.
  window.setTimeout(()=>URL.revokeObjectURL(url),60000);
  return true;
 }catch(error){
  // A valid, branded workbook is still available if an older browser cannot
  // prepare drawings. The user is told that only the images were omitted.
  console.warn("Roster logo embedding unavailable",error);
  XLSX.writeFile(book,filename);
  return false;
 }
}
