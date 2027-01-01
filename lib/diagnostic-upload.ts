// Small requests stay below Vercel's function payload limit. Large PDFs are
// partitioned into bounded temporary-cache segments, never Firestore documents.
export const DIAGNOSTIC_UPLOAD_MAX = 20 * 1024 * 1024;
export const DIAGNOSTIC_UPLOAD_PART = 3 * 1024 * 1024;
export const DIAGNOSTIC_CACHE_SEGMENT = 640 * 1024;
export const DIAGNOSTIC_UPLOAD_TTL = 15 * 60;
export type DiagnosticUpload = { id:string; name:string; size:number };
export function diagnosticUploadDescriptor(id:unknown,name:unknown,size:unknown):DiagnosticUpload|null{
  const uploadId=String(id||"").trim(),sourceName=String(name||"").trim().slice(0,180),bytes=Number(size);
  if(!/^[a-f0-9-]{36}$/i.test(uploadId)||!/\.(pdf|txt|md|csv|json)$/i.test(sourceName)||!Number.isInteger(bytes)||bytes<=0||bytes>DIAGNOSTIC_UPLOAD_MAX)return null;
  return {id:uploadId,name:sourceName,size:bytes};
}
export function diagnosticUploadParts(size:number){
  if(!Number.isInteger(size)||size<=0||size>DIAGNOSTIC_UPLOAD_MAX)return [];
  return Array.from({length:Math.ceil(size/DIAGNOSTIC_UPLOAD_PART)},(_,index)=>{
    const start=index*DIAGNOSTIC_UPLOAD_PART,end=Math.min(size,start+DIAGNOSTIC_UPLOAD_PART);
    const segments=Array.from({length:Math.ceil((end-start)/DIAGNOSTIC_CACHE_SEGMENT)},(_,segment)=>{
      const offset=segment*DIAGNOSTIC_CACHE_SEGMENT,length=Math.min(DIAGNOSTIC_CACHE_SEGMENT,end-start-offset);
      return {part:index,segment,offset,length};
    });
    return {index,start,end,length:end-start,segments};
  });
}
