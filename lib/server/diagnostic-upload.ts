import "server-only";
import { createHash } from "node:crypto";
import { getCache } from "@vercel/functions";
import { DIAGNOSTIC_UPLOAD_TTL, diagnosticUploadParts, type DiagnosticUpload } from "../diagnostic-upload";

function uploadKey(teacherId:string,subjectId:string,uploadId:string) {
  return "remedial-source-v1:"+createHash("sha256").update(JSON.stringify([teacherId,subjectId,uploadId])).digest("hex");
}
const segmentKey=(root:string,part:number,segment:number)=>root+":"+part+":"+segment;
type StoredSegment={name:string;size:number;part:number;segment:number;data:string};
function validSegment(value:unknown,upload:DiagnosticUpload,part:number,segment:number,length:number):Buffer {
  if(!value||typeof value!=="object")throw new Error("upload_expired");
  const source=value as StoredSegment;
  if(source.name!==upload.name||source.size!==upload.size||source.part!==part||source.segment!==segment||typeof source.data!=="string")throw new Error("upload_expired");
  const bytes=Buffer.from(source.data,"base64");
  if(bytes.length!==length)throw new Error("upload_expired");
  return bytes;
}
export async function saveDiagnosticUploadPart(teacherId:string,subjectId:string,upload:DiagnosticUpload,index:number,file:File){
  const part=diagnosticUploadParts(upload.size)[index];
  if(!Number.isInteger(index)||!part||file.size!==part.length)throw new Error("invalid_upload_part");
  const bytes=Buffer.from(await file.arrayBuffer()),root=uploadKey(teacherId,subjectId,upload.id),cache=getCache();
  await Promise.all(part.segments.map(item=>{
    const value:StoredSegment={name:upload.name,size:upload.size,part:index,segment:item.segment,data:bytes.subarray(item.offset,item.offset+item.length).toString("base64")};
    return cache.set(segmentKey(root,index,item.segment),value,{ttl:DIAGNOSTIC_UPLOAD_TTL,tags:[root],name:"Temporary remedial lesson upload"});
  }));
}
export async function readDiagnosticUpload(teacherId:string,subjectId:string,upload:DiagnosticUpload) {
  const root=uploadKey(teacherId,subjectId,upload.id),cache=getCache(),segments=diagnosticUploadParts(upload.size).flatMap(part=>part.segments);
  const parts:Buffer[]=[];
  // Bound cache concurrency even when a PDF spans many segments.
  for(let start=0;start<segments.length;start+=8){
    const group=segments.slice(start,start+8);
    const results=await Promise.all(group.map(async item=>validSegment(await cache.get(segmentKey(root,item.part,item.segment)),upload,item.part,item.segment,item.length)));
    parts.push(...results);
  }
  const buffer=Buffer.concat(parts);
  if(buffer.length!==upload.size)throw new Error("upload_expired");
  return buffer;
}
export async function clearDiagnosticUpload(teacherId:string,subjectId:string,upload:DiagnosticUpload){
  // Expire this upload only. Other teachers' sources and persistent data are unaffected.
  await getCache().expireTag(uploadKey(teacherId,subjectId,upload.id));
}
