"use client";

import { useMemo, useState, type ComponentType } from "react";

export type ContactStatus = "prepared" | "sent" | "delivered" | "failed";
export type ContactEntry = { id:string; code:string; studentName:string; className:string; text:string; template:string; source:"share"|"whatsapp"; attachmentIntended:boolean; phoneLast4:string; status:ContactStatus; createdAt:string; confirmedAt?:string; sentAt?:string; deliveredAt?:string; failureReason?:string; verification:string };
export type ContactPhase = "idle"|"loading"|"preparing"|"ready"|"confirmed"|"error";
export type ContactEvent = { id:number; time:number; phase:ContactPhase; title:string; subtitle:string };
type Glyph = ComponentType<{name:string}>;
type Confirm = (entry:ContactEntry,status:Exclude<ContactStatus,"prepared">,reason?:string)=>void;

export function playContactRing() {
  try {
    const Audio = window.AudioContext || (window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if (!Audio) return;
    const ctx = new Audio();
    const close = () => { if(ctx.state!=="closed") void ctx.close().catch(()=>{}); };
    const ring = () => {
      try {
        const t=ctx.currentTime+.02, gain=ctx.createGain();
        gain.gain.setValueAtTime(0,t);
        for(const start of [0,.31]) {
          gain.gain.setValueAtTime(0,t+start);
          gain.gain.linearRampToValueAtTime(.038,t+start+.025);
          gain.gain.setValueAtTime(.038,t+start+.17);
          gain.gain.linearRampToValueAtTime(0,t+start+.22);
        }
        gain.connect(ctx.destination);
        [510,660].forEach((frequency,i)=>{
          const osc=ctx.createOscillator();
          osc.type="sine"; osc.frequency.value=frequency; osc.connect(gain);
          if(i===1) osc.onended=()=>{gain.disconnect();close();};
          osc.start(t);osc.stop(t+.57);
        });
      } catch { close(); }
    };
    if(ctx.state==="suspended") void ctx.resume().then(ring,close); else ring();
  } catch { /* Audio is optional. Never interrupt a communication. */ }
}
const stamp=(v:string|number)=>new Date(v).toLocaleString("ar-SA",{calendar:"gregory",numberingSystem:"latn",timeZone:"Asia/Riyadh",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false});
const clock=(v:number)=>new Date(v).toLocaleTimeString("ar-SA",{numberingSystem:"latn",timeZone:"Asia/Riyadh",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false});
const phaseLabels:Record<ContactPhase,string>={idle:"المركز جاهز",loading:"تحميل بيانات المدرسة",preparing:"تجهيز الرسالة وتوثيقها",ready:"المحادثة جاهزة للمراجعة",confirmed:"تم حفظ تأكيد المعلم",error:"تحتاج العملية مراجعة"};
const statusLabels:Record<ContactStatus,string>={prepared:"بانتظار تأكيد الإرسال",sent:"إرسال مؤكد يدويًا",delivered:"وصول مؤكد يدويًا",failed:"لم يتم الإرسال"};
const templateLabels:Record<string,string>={welcome:"ترحيب",summary:"متابعة شاملة",grades:"الدرجات",brief:"ملخص",note:"ملاحظة",allNotes:"الملاحظات",cases:"الغياب والحالات"};
const reasonLabels:Record<string,string>={no_whatsapp:"الرقم غير متاح في واتساب بحسب تحقق المعلم",not_sent:"لم تُرسل الرسالة",other:"تعذر التواصل"};

export function OperationsRoom({Icon,busy,phase,events,target,lastLoaded,sound,onSound,ready,missing,notes,prepared,total,openReady,openMissing,openNotes,openPrepared,openLog,openWelcome}:{Icon:Glyph;busy:boolean;phase:ContactPhase;events:ContactEvent[];target:string;lastLoaded:number|null;sound:boolean;onSound:()=>void;ready:number|null;missing:number|null;notes:number;prepared:number;total:number;openReady:()=>void;openMissing:()=>void;openNotes:()=>void;openPrepared:()=>void;openLog:()=>void;openWelcome:()=>void}) {
  const state=busy?"loading":phase;
  const active=state==="preparing"||state==="loading";
  return <section className="ws-ops-room" data-phase={state} aria-label="غرفة عمليات التواصل الأسري">
    <header className="ops-header"><div className="ops-heading"><span className="ops-emblem"><Icon name="headset"/><i/></span><div><h2>غرفة عمليات التواصل الأسري</h2><p>متابعة البيانات · تجهيز المحادثات · توثيق التواصل</p></div></div><div className="ops-header-actions"><button type="button" className="ops-sound" aria-pressed={sound} onClick={onSound}><Icon name={sound?"volume":"mute"}/>{sound?"الصوت مفعّل":"الصوت مكتوم"}</button><button type="button" className="ops-log-link" onClick={openLog} disabled={busy}><Icon name="note"/> توثيق التواصل <Icon name="chevron"/></button></div></header>
    <div className="ops-grid">
      <section className="ops-terminal"><div className="ops-zone-title"><Icon name="headset"/> محطة الاتصال <span className="ops-live"><i/>{active?"قيد المعالجة":state==="error"?"تنبيه":"جاهز للعمل"}</span></div>
        <div className="ops-terminal-main">
          <div className="ops-radar" aria-hidden="true"><i className="ops-orbit orbit1"/><i className="ops-orbit orbit2"/><i className="ops-orbit orbit3"/><i className="ops-sweep"/><span className="ops-radar-core"><Icon name="headset"/></span><i className="ops-radar-dot"/></div>
          <div className="ops-terminal-text" aria-live="polite"><b>{phaseLabels[state]}</b><span>{target && state!=="loading"?target:lastLoaded?`آخر تحميل للبيانات: ${clock(lastLoaded)}`:"بانتظار تحميل البيانات"}</span><div className={"ops-wave"+(active?" moving":"")} aria-hidden="true">{[13,26,34,18,29,42,20,32,12,24,16].map((h,i)=><i key={i} style={{height:h,animationDelay:`${i*80}ms`}}/>)}</div></div>
        </div>
        <div className="ops-flow"><div className={!busy&&lastLoaded?"done":busy?"working":""}><Icon name="users"/><span>بيانات المدرسة</span></div><i/><div className={state==="preparing"?"working":state==="ready"||state==="confirmed"?"done":""}><Icon name="chat"/><span>تجهيز الرسالة</span></div><i/><div className={state==="confirmed"?"done":state==="ready"?"working":""}><Icon name="check"/><span>تأكيد المعلم</span></div></div>
      </section>
      <section className="ops-queue"><div className="ops-zone-title"><Icon name="grid"/> مؤشرات الاتصال <span>{busy?"—":total} طالبًا</span></div>
        <div className="ops-metrics"><button className="ops-metric emerald" onClick={openReady} disabled={busy||ready===null}><Icon name="phone"/><strong>{ready===null||busy?"—":ready}</strong><span>أرقام متوفرة</span></button><button className="ops-metric amber" onClick={openMissing} disabled={busy||missing===null}><Icon name="alert"/><strong>{missing===null||busy?"—":missing}</strong><span>دون رقم</span></button><button className="ops-metric purple" onClick={openNotes} disabled={busy}><Icon name="note"/><strong>{busy?"—":notes}</strong><span>طلاب لديهم ملاحظات</span></button><button className="ops-metric blue" onClick={openPrepared} disabled={busy}><Icon name="chat"/><strong>{busy?"—":prepared}</strong><span>جهزت محادثاتهم هذه الجلسة</span></button></div>
        <div className="ops-quality"><span>توفر الأرقام</span><div><i style={{width:ready!==null&&total?Math.min(100,ready/total*100)+"%":"0%"}}/></div><b dir="ltr">{!busy&&ready!==null&&total?Math.round(ready/total*100)+"%":"—"}</b></div>
      </section>
      <section className="ops-activity"><div className="ops-zone-title"><Icon name="clock"/> نشاط الجلسة <span>آخر العمليات</span></div><div className="ops-event-list" aria-live="polite">{events.length?events.slice(0,4).map(e=><article className={"ops-event "+e.phase} key={e.id}><i/><div><strong>{e.title}</strong><small>{e.subtitle}</small></div><time dir="ltr">{clock(e.time)}</time></article>):<div className="ops-no-event"><Icon name="clock"/> لم تُسجل عمليات في هذه الجلسة.</div>}</div><button type="button" className="ops-welcome" onClick={openWelcome} disabled={busy}><Icon name="chat"/> إرسال الترحيب وبطاقة الدخول <Icon name="chevron"/></button></section>
    </div>
  </section>;
}
export function ConfirmationControls({entry,Icon,onConfirm,confirming}:{entry:ContactEntry;Icon:Glyph;onConfirm:Confirm;confirming:boolean}) {
  return <div className={"ops-confirm "+entry.status}><div><span className="ops-status-mark"><Icon name={entry.status==="failed"?"alert":entry.status==="prepared"?"clock":"check"}/></span><div><strong>{statusLabels[entry.status]}</strong><small>{entry.status==="prepared"?"أرسل الرسالة في واتساب أولًا، ثم عد لتوثيق النتيجة.":entry.status==="failed"?reasonLabels[entry.failureReason||"other"]:"تم التوثيق بإقرار المعلم، وليس تحققًا آليًا من واتساب."}</small></div></div>
    {(entry.status==="prepared"||entry.status==="sent")&&<div className="ops-confirm-buttons">{entry.status==="prepared"&&<button className="ops-confirm-send" disabled={confirming} onClick={()=>onConfirm(entry,"sent")}><Icon name="check"/> أؤكد الإرسال</button>}<button className="ops-confirm-deliver" disabled={confirming} onClick={()=>onConfirm(entry,"delivered")}><Icon name="check"/> أؤكد الوصول</button>{entry.status==="prepared"&&<><button className="ops-confirm-fail" disabled={confirming} onClick={()=>onConfirm(entry,"failed","no_whatsapp")}>الرقم بدون واتساب</button><button className="ops-confirm-fail" disabled={confirming} onClick={()=>onConfirm(entry,"failed","not_sent")} title="حذف محاولة التجهيز غير المرسلة">لم أرسل · حذف</button></>}</div>}
  </div>;
}
export function CommunicationLog({Icon,entries,loading,loaded,error,nextCursor,onRefresh,onMore,onConfirm,confirming,query,cls,teacher,subject,collectEntries}:{Icon:Glyph;entries:ContactEntry[];loading:boolean;loaded:boolean;error:string;nextCursor:string|null;onRefresh:()=>void;onMore:()=>void;onConfirm:Confirm;confirming:string|null;query:string;cls:string;teacher:string;subject:string;collectEntries:()=>Promise<ContactEntry[]>}) {
  const [status,setStatus]=useState<"all"|ContactStatus>("all");
  const [template,setTemplate]=useState("all");
  const [exporting,setExporting]=useState(false);
  const [exportFeedback,setExportFeedback]=useState("");
  const [exportError,setExportError]=useState(false);
  const matches=(e:ContactEntry)=>(!(e.status==="failed"&&e.failureReason==="not_sent"))&&(cls==="all"||e.className===cls)&&(!query.trim()||e.studentName.includes(query.trim())||e.code.toLowerCase().includes(query.trim().toLowerCase()))&&(template==="all"||e.template===template);
  const scoped=useMemo(()=>entries.filter(matches),[entries,cls,query,template]);
  const counts=useMemo(()=>Object.fromEntries((["prepared","sent","delivered","failed"] as const).map(s=>[s,scoped.filter(e=>e.status===s).length])) as Record<ContactStatus,number>,[scoped]);
  const filtered=scoped.filter(e=>status==="all"||e.status===status);
  async function exportReport(){
    if(exporting||loading||confirming)return;
    setExporting(true);setExportError(false);setExportFeedback("جارٍ جمع السجلات المطلوبة وإعداد التقرير الكامل…");
    try{
      const all=await collectEntries();
      const selected=all.filter(matches).filter(e=>status==="all"||e.status===status);
      if(!selected.length){setExportFeedback("لا توجد رسائل مطابقة لاختيارك لتنزيلها.");return;}
      const {downloadCommunicationReport}=await import("./bridge-communication-pdf");
      await downloadCommunicationReport({entries:selected,teacher,subject,scope:cls==="all"?"جميع الفصول المختارة":cls,typeLabel:template==="all"?"جميع أنواع الرسائل":templateLabels[template],statusLabel:status==="all"?"جميع الحالات":statusLabels[status],search:query.trim(),templateLabels,statusLabels,reasonLabels});
      setExportFeedback(`تم تجهيز تقرير ${selected.length} سجل للتنزيل.`);
    }catch(e){setExportError(true);setExportFeedback(e instanceof Error?e.message:"تعذر إعداد PDF؛ أعد المحاولة.");}
    finally{setExporting(false);}
  }
  return <section className="ops-journal" aria-label="سجل توثيق التواصل"><header><div><h3><Icon name="note"/> سجل توثيق التواصل</h3><p>سجل الرسائل المجهزة والمؤكدة · حالات الإرسال والوصول بتأكيد المعلم.</p></div><div className="ops-journal-actions"><button onClick={onRefresh} disabled={loading||exporting||!!confirming}><Icon name="refresh"/> {loading?"جارٍ التحميل":"تحديث السجل"}</button><button className="ops-pdf-button" onClick={exportReport} disabled={exporting||loading||!!confirming||(!filtered.length&&!nextCursor&&loaded)}><Icon name="note"/> {exporting?"جارٍ إعداد PDF":"تحميل تقرير PDF"}</button></div></header>
    <div className="ops-journal-filters"><label><span>نوع الرسالة</span><select value={template} onChange={e=>{setTemplate(e.target.value);setExportFeedback("");}} disabled={exporting}><option value="all">جميع أنواع الرسائل</option>{Object.entries(templateLabels).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label><div className="ops-export-hint"><Icon name="note"/><span>التقرير يشمل جميع السجلات المطابقة لنوع الرسالة والفصل والحالة والبحث، حتى الصفحات الأقدم.</span></div></div>
    <div className="ops-journal-metrics">{(["prepared","sent","delivered","failed"] as const).map(s=><button className={"journal-stat "+s} key={s} disabled={exporting} aria-pressed={status===s} onClick={()=>{setStatus(status===s?"all":s);setExportFeedback("");}}><strong>{counts[s]}</strong><span>{statusLabels[s]}</span></button>)}</div>
    <div className="ops-journal-bar"><span>{filtered.length} من {scoped.length} سجل محمّل{nextCursor?" · توجد سجلات أقدم":""}</span><button className="ops-show-all" onClick={()=>setStatus("all")} disabled={status==="all"||exporting}>عرض جميع الحالات</button></div>
    {exportFeedback&&<p className={exportError?"ops-journal-error":"ops-export-feedback"} role={exportError?"alert":"status"}>{exportFeedback}</p>}
    {error&&<p className="ops-journal-error" role="alert">{error}</p>}
    {loading&&!loaded&&<p className="ops-journal-empty">جارٍ تحميل سجلات التواصل…</p>}
    {!loading&&!filtered.length&&<p className="ops-journal-empty">{loaded?"لا توجد سجلات مطابقة في الصفحات المحمّلة.":"لم يُحمّل السجل بعد."}</p>}
    <div className="ops-journal-entries">{filtered.map(e=><article key={e.id} className="ops-journal-entry"><div className="ops-journal-identity"><Icon name="users"/><div><strong>{e.studentName}</strong><small>{e.className} · {templateLabels[e.template]||"رسالة"} · رقم ينتهي بـ <bdi>{e.phoneLast4}</bdi></small></div><time dir="ltr">{stamp(e.createdAt)}</time></div><details><summary>عرض النص المجهز{e.attachmentIntended?" · بطاقة دخول مهيأة":""}</summary><p>{e.text}</p><small>النص كما جُهز من المنصة؛ قد يختلف إذا عُدّل داخل واتساب.</small></details><ConfirmationControls Icon={Icon} entry={e} onConfirm={onConfirm} confirming={!!confirming||exporting}/>{e.confirmedAt&&<small className="ops-confirm-date">آخر تأكيد: <bdi>{stamp(e.confirmedAt)}</bdi></small>}</article>)}</div>
    {nextCursor&&<button className="ops-load-more" onClick={onMore} disabled={loading||exporting}>{loading?"تحميل…":"تحميل السجلات الأقدم"}</button>}
    <p className="ops-journal-foot">لا تُحفظ المحاولة عند اختيار «لم أرسل». لا تعد المحادثة المفتوحة رسالة مرسلة؛ أكد النتيجة من واتساب بنفسك.</p>
  </section>;
}
