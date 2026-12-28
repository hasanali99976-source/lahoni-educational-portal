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

type CompactMetric={id:string;label:string;value:string;detail?:string;icon:string;tone:string;disabled?:boolean;onClick:()=>void;percent?:number};
type OperationsRoomProps={
  Icon:Glyph;busy:boolean;phase:ContactPhase;events:ContactEvent[];target:string;lastLoaded:number|null;
  sound:boolean;onSound:()=>void;scope:string;classLabel:string;selectedMetric:string;
  teacher:string;channels:Array<{workspaceKey:string;subjectName:string;gradeLabel:string}>;
  activeChannel:string;switchLocked:boolean;refreshLocked:boolean;onChannel:(key:string)=>void;onRefresh:()=>void;
  ready:number|null;missing:number|null;notes:number;notesStudents:number;prepared:number;total:number;
  gradeAverage:number;attendanceAverage:number;cases:number;studentsWithCases:number;
  openStudents:()=>void;openGrades:()=>void;openAttendance:()=>void;openCases:()=>void;
  openReady:()=>void;openMissing:()=>void;openNotes:()=>void;openPrepared:()=>void;
};
export function OperationsRoom({Icon,busy,phase,events,target,lastLoaded,sound,onSound,scope,classLabel,selectedMetric,teacher,channels,activeChannel,switchLocked,refreshLocked,onChannel,onRefresh,ready,missing,notes,notesStudents,prepared,total,gradeAverage,attendanceAverage,cases,studentsWithCases,openStudents,openGrades,openAttendance,openCases,openReady,openMissing,openNotes,openPrepared}:OperationsRoomProps) {
  const state=busy?"loading":phase;
  const [showActivity,setShowActivity]=useState(false);
  const active=state==="preparing"||state==="loading";
  const operationStep=state==="preparing"?0:state==="ready"?1:state==="confirmed"?2:-1;
  const number=(n:number|null)=>busy||n===null?"—":String(n);
  const pct=(n:number)=>busy||!total?"—":Math.round(n)+"%";
  const unknown=ready!==null&&missing!==null?Math.max(0,total-ready-missing):0;
  const metrics:CompactMetric[]=[
    {id:"students",label:"الطلاب",value:number(total),detail:classLabel,icon:"users",tone:"blue",onClick:openStudents},
    {id:"grades",label:"متوسط التحصيل",value:pct(gradeAverage),icon:"chart",tone:"purple",onClick:openGrades,percent:busy||!total?undefined:gradeAverage},
    {id:"attendance",label:"متوسط الحضور",value:pct(attendanceAverage),icon:"check",tone:"cyan",onClick:openAttendance,percent:busy||!total?undefined:attendanceAverage},
    {id:"cases",label:"طلاب لديهم حالات",value:number(studentsWithCases),detail:busy?"—":cases+" حالة",icon:"alert",tone:"rose",onClick:openCases},
    {id:"notes",label:"ملاحظات وإحالات",value:number(notes),detail:busy?"—":notesStudents+" طالبًا",icon:"note",tone:"amber",onClick:openNotes},
    {id:"ready",label:"أرقام متوفرة",value:number(ready),detail:busy||ready===null?"غير متحققة":"من "+total,icon:"phone",tone:"emerald",onClick:openReady,disabled:ready===null},
    {id:"missing",label:"بدون رقم",value:number(missing),detail:busy||missing===null?"غير متحققة":unknown?unknown+" غير متحقق":"",icon:"alert",tone:"orange",onClick:openMissing,disabled:missing===null},
    {id:"prepared",label:"محادثات جُهزت",value:number(prepared),detail:"هذه الجلسة",icon:"chat",tone:"sky",onClick:openPrepared},
  ];
  return <section className="ws-ops-room ops-compact" data-phase={state} aria-label="مركز الاتصالات ومؤشرات التحصيل والمتابعة">
    <header className="ops-compact-head ops-workstation">
      <div className="ops-operator">
        <span className="ops-operator-avatar" aria-hidden="true"><Icon name="headset"/></span>
        <div className="ops-operator-name"><small>المعلم المسؤول</small><strong>{teacher||"—"}</strong></div>
      </div>
      <div className="ops-channel-workspace">
        <div className="ops-channel-caption"><span><Icon name="book"/> قنوات المواد</span><small>{scope}</small></div>
        {channels.length>0 ? <>
          <div className={`ops-channel-tabs${channels.length>3?" is-many":""}`} role="group" aria-label="المواد المسندة">
            {channels.map(channel=><button type="button" key={channel.workspaceKey} className="ops-channel-button" aria-pressed={activeChannel===channel.workspaceKey} disabled={switchLocked} onClick={()=>onChannel(channel.workspaceKey)}>
              <span className="ops-channel-dot" aria-hidden="true"/><span className="ops-channel-label"><b>{channel.subjectName}</b><small>{channel.gradeLabel}</small></span>{activeChannel===channel.workspaceKey&&<span className="ops-channel-check"><Icon name="check"/></span>}
            </button>)}
          </div>
          <select className={`ops-channel-select${channels.length>3?" is-many":""}`} aria-label="اختيار المادة المسندة" value={activeChannel} disabled={switchLocked} onChange={e=>onChannel(e.target.value)}>
            {!channels.some(c=>c.workspaceKey===activeChannel)&&<option value="">اختر المادة</option>}
            {channels.map(channel=><option key={channel.workspaceKey} value={channel.workspaceKey}>{channel.subjectName} · {channel.gradeLabel}</option>)}
          </select>
        </>:<span className="ops-no-channel">{busy?"جارٍ تحميل المواد…":"لا توجد مواد مسندة"}</span>}
      </div>
      <div className="ops-compact-state ops-station-signal" aria-live="polite">
        <span className="ops-signal-glyph" aria-hidden="true"><Icon name={state==="error"?"alert":state==="confirmed"?"check":"headset"}/><i/></span>
        <div className="ops-signal-copy"><strong>{phaseLabels[state]}</strong><small>{target&&state!=="loading"?target:lastLoaded?`آخر تحديث: ${clock(lastLoaded)}`:"بانتظار البيانات"}</small><div className="ops-stage-rail" aria-label="مرحلة عملية التواصل">{["تجهيز","مراجعة","تأكيد"].map((label,i)=><span key={label} aria-current={operationStep===i?"step":undefined}><i/>{label}</span>)}</div></div><span className={`ops-mini-wave${active?" moving":""}`} aria-hidden="true">{[8,17,11,24,13,19,7].map((height,i)=><i key={i} style={{height,animationDelay:`${i*60}ms`}}/>)}</span>
      </div>
      <div className="ops-compact-actions" aria-label="أدوات مركز الاتصال">
        <button type="button" className="ops-compact-action ops-refresh-action" title="تحديث البيانات" aria-label={busy?"جارٍ تحديث البيانات":"تحديث البيانات"} disabled={refreshLocked} onClick={onRefresh}><Icon name="refresh"/><span>تحديث</span></button>
        <button type="button" className="ops-compact-action ops-audio" title={sound?"كتم صوت الاتصال":"تشغيل صوت الاتصال"} aria-label={sound?"كتم صوت الاتصال":"تشغيل صوت الاتصال"} aria-pressed={sound} onClick={onSound}><Icon name={sound?"volume":"mute"}/></button>
        <button type="button" className="ops-compact-action" aria-expanded={showActivity} aria-controls="ops-compact-history" onClick={()=>setShowActivity(v=>!v)}><Icon name="clock"/><span>النشاط</span><span className="ops-chevron" aria-hidden="true">{showActivity?"−":"+"}</span></button>
        </div>
    </header>
    <div className="ops-compact-metrics" aria-label="مؤشرات الفصل المختار والاتصال">
      {metrics.map(m=><button type="button" key={m.id} className={`ops-compact-metric metric-${m.tone}`} disabled={busy||m.disabled} aria-pressed={selectedMetric===m.id} onClick={m.onClick}>
        <span className="ops-compact-label"><span className="ops-metric-icon"><Icon name={m.icon}/></span><span>{m.label}</span><span className="ops-metric-affordance" aria-hidden="true"><Icon name={selectedMetric===m.id?"check":"chevron"}/></span></span>
        <span className="ops-compact-value"><strong dir="ltr">{m.value}</strong>{m.detail&&<small>{m.detail}</small>}</span>
        {m.percent!==undefined&&<span className="ops-compact-track" aria-hidden="true"><i style={{width:Math.max(0,Math.min(100,m.percent))+"%"}}/></span>}
      </button>)}
    </div>
    <div id="ops-compact-history" className="ops-compact-history" hidden={!showActivity}>
      <div className="ops-compact-history-title"><Icon name="clock"/><b>آخر نشاط الجلسة</b><span>نشاط محلي للعملية الحالية</span></div>
      <div className="ops-compact-events">{events.length?events.slice(0,6).map(e=><article className={"ops-event "+e.phase} key={e.id}><i/><div><strong>{e.title}</strong><small>{e.subtitle}</small></div><time dir="ltr">{clock(e.time)}</time></article>):<div className="ops-no-event">لم تُسجل عمليات في هذه الجلسة.</div>}</div>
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
