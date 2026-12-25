"use client";

const PAGE_WIDTH_MM=184;
const PAGE_HEIGHT_MM=265;
const ROOT_CLASS="student-cert-print-root";
const PRINT_STATE="student-cert-printing";

function clearPrinting(root:HTMLElement){
  root.remove();
  if(!document.querySelector(".student-cert-print-root[data-print-active=\"true\"]")){
    document.documentElement.classList.remove(PRINT_STATE);
    document.body.classList.remove(PRINT_STATE);
  }
}
function removeOldRoots(){
  document.querySelectorAll(`.${ROOT_CLASS}`).forEach(node=>node.remove());
  document.documentElement.classList.remove(PRINT_STATE);
  document.body.classList.remove(PRINT_STATE);
}
function waitForCertificateAssets(root:HTMLElement){
  const images=Array.from(root.querySelectorAll("img"));
  const tasks:Promise<unknown>[]=[...images.map(img=>typeof img.decode==="function"?img.decode().catch(()=>undefined):Promise.resolve())];
  if(document.fonts?.ready)tasks.push(document.fonts.ready.catch(()=>undefined));
  return Promise.race([Promise.all(tasks),new Promise(resolve=>window.setTimeout(resolve,1800))]);
}
async function prepareCertificatePages(){
  const source=document.querySelector<HTMLElement>(".student-cert-print");
  const originals=Array.from(source?.querySelectorAll<HTMLElement>(":scope > .student-cert-sheet")||[]);
  if(!source||!originals.length)throw new Error("No certificate selected");
  removeOldRoots();
  const root=document.createElement("div");
  root.className=ROOT_CLASS;
  root.setAttribute("aria-hidden","true");
  root.style.setProperty("font-family",getComputedStyle(source).fontFamily,"important");
  const pages=originals.map((sourceSheet,index)=>{
    const page=document.createElement("div");
    page.className="student-cert-page";
    page.dataset.certificatePage=String(index);
    const copy=sourceSheet.cloneNode(true) as HTMLElement;
    copy.removeAttribute("id");
    page.appendChild(copy);
    root.appendChild(page);
    return page;
  });
  document.body.appendChild(root);
  try{
    await waitForCertificateAssets(root);
    for(const page of pages){
      const sheet=page.firstElementChild as HTMLElement;
      // Size each certificate against the real A4 content box. A longer plan
      // is reduced as a whole, never cropped or split into a second page.
      const availableHeight=page.clientHeight-2;
      const availableWidth=page.clientWidth-1;
      const actualHeight=Math.max(sheet.scrollHeight,sheet.getBoundingClientRect().height);
      const actualWidth=Math.max(sheet.scrollWidth,sheet.getBoundingClientRect().width);
      const scale=Math.min(1,availableHeight/Math.max(1,actualHeight),availableWidth/Math.max(1,actualWidth));
      sheet.style.setProperty("--cert-print-scale",String(scale));
    }
    return {root,pages};
  }catch(error){root.remove();throw error;}
}

export async function printStudentCertificates(){
  const {root}=await prepareCertificatePages();
  const cleanup=()=>{window.removeEventListener("afterprint",cleanup);clearPrinting(root);};
  root.dataset.printActive="true";
  document.documentElement.classList.add(PRINT_STATE);
  document.body.classList.add(PRINT_STATE);
  window.addEventListener("afterprint",cleanup,{once:true});
  try{
    // The original portal stays intact. Only the prepared pages are in the
    // print flow, so scroll containers and hidden UI cannot add blank pages.
    window.print();
  }catch(error){cleanup();throw error;}
}

export async function downloadStudentCertificates(){
  const {root,pages}=await prepareCertificatePages();
  try{
    const [{default:html2canvas},{jsPDF}]=await Promise.all([import("html2canvas"),import("jspdf")]);
    const pdf=new jsPDF({orientation:"portrait",unit:"mm",format:"a4",compress:true});
    for(let index=0;index<pages.length;index++){
      const canvas=await html2canvas(pages[index],{
        backgroundColor:"#ffffff",scale:2.2,logging:false,useCORS:true,removeContainer:true,
        onclone:(clonedDocument)=>{
          const clone=clonedDocument.querySelector<HTMLElement>(`.${ROOT_CLASS}`);
          if(!clone)return;
          for(const sibling of Array.from(clonedDocument.body.children))if(sibling!==clone)(sibling as HTMLElement).style.display="none";
          Object.assign(clone.style,{position:"absolute",top:"0",left:"0",right:"auto",bottom:"auto",margin:"0",visibility:"visible",zIndex:"0"});
          for(const page of Array.from(clone.children) as HTMLElement[])if(page.dataset.certificatePage!==String(index))page.style.display="none";
        }
      });
      if(!canvas.width||!canvas.height)throw new Error("Empty certificate image");
      if(index)pdf.addPage("a4","portrait");
      pdf.addImage(canvas.toDataURL("image/jpeg",0.96),"JPEG",(210-PAGE_WIDTH_MM)/2,(297-PAGE_HEIGHT_MM)/2,PAGE_WIDTH_MM,PAGE_HEIGHT_MM);
      canvas.width=0;canvas.height=0;
    }
    pdf.save(pages.length===1?"شهادة-التحصيل.pdf":"شهادات-التحصيل.pdf");
  }finally{clearPrinting(root);}
}
