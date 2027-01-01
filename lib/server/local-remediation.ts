// Source-grounded emergency worksheet. No external request, generated facts, or student data.
type Question={text:string;options:string[];correctIndex:number;skill:string};
type Candidate={word:string;key:string;kind:"year"|"term";start:number;end:number};
const simplify=(word:string)=>word.normalize("NFKC").replace(/[\u064B-\u065F\u0670\u0640]/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
const common=new Set("وهذا وهذه وذلك وتلك الذي التي الذين اللاتي والتي وكان وكانت ويكون تكون يكون كانت ويمكن ولذلك ولهذا وأيضًا أيضا وكذلك خلالها خلالهما عليها عليهم عليه إليها إليها بينها بينها فيها منها فيها إليها هناك حيث وكيف عندما وعندما بعدها قبلها إليها والتي وأصبح أصبحت أصبحت إضافة بالإضافة بصورة بشكل بطريقة بصورة بالدرس الدروس الوحدة الوحدات الفصل الفصول الصفحة الصفحات النشاط الأنشطة السؤال الأسئلة الإجابة الإجابات الطلاب الطالب المعلم المعلمة اذكر اكتب اختر ناقش استنتج قارن اقرأ الكتاب المقرر التقويم التدريبات المملكة العربية السعودية".split(" ").map(simplify));
const keyOf=(word:string)=>simplify(word).replace(/^ال(?=.{4,})/,"");
function candidates(line:string):Candidate[]{
  const result:Candidate[]=[];
  for(const match of line.matchAll(/(?<![\p{L}\p{N}])(?:[0-9٠-٩۰-۹]{3,4}|[\p{Script=Arabic}\p{M}]{5,})(?![\p{L}\p{N}])/gu)){
    const word=match[0],start=match.index??0,key=keyOf(word);
    const kind=/^[0-9٠-٩۰-۹]+$/.test(word)?"year":"term";
    if(kind==="term"&&(key.length<4||common.has(simplify(word))||common.has(key)))continue;
    result.push({word,key,kind,start,end:start+word.length});
  }
  return result;
}
function shuffled<T>(items:T[]):T[]{
  const copy=[...items];
  for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}
  return copy;
}
export function buildLocalRemediation(raw:string,count:number){
  const source=raw.slice(0,150_000).normalize("NFKC").replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069\u0640]/g,"").replace(/\r/g,"\n");
  // Do not try to guess content from an unreadable or badly ordered scan.
  const arabic=(source.match(/\p{Script=Arabic}/gu)||[]).length;
  if(arabic<180||!/(?:^|\s)(?:في|من|إلى|على|عن|بين|التي|الذي|وقد|كان|تم|أن)(?:\s|$)/u.test(source))throw new Error("local_unreadable_source");
  const sentences=source.split(/(?:[.!؟؛]+|\n{2,})\s*/u).flatMap((part)=>{
    const words=part.replace(/\s+/g," ").trim().split(" ").filter(Boolean);
    if(words.length<7)return [];
    const chunks:string[]=[];
    for(let offset=0;offset<words.length;offset+=26){
      const chunk=words.slice(offset,offset+26);
      if(chunk.length>=7){const value=chunk.join(" ");if(value.length>=35&&value.length<=310&&!/^(?:نشاط|التقويم|أجب|اختر|السؤال|الصفحة|تدريب)/u.test(value)&&!/[@�]/u.test(value))chunks.push(value);}
    }
    return chunks;
  });
  const lines=[...new Set(sentences)].slice(0,500);
  const analyzed=lines.map(text=>({text,items:candidates(text)}));
  const pool=new Map<string,Candidate>();
  for(const row of analyzed)for(const item of row.items)if(!pool.has(item.kind+":"+item.key))pool.set(item.kind+":"+item.key,item);
  const available=[...pool.values()];
  const used=new Set<string>();const questions:Question[]=[];const facts:string[]=[];
  // Spread the worksheet through the document; use dates when there are enough distinct years.
  const ordered=analyzed.length>count*2?Array.from({length:Math.min(analyzed.length,count*3)},(_,index)=>analyzed[Math.floor(index*analyzed.length/Math.min(analyzed.length,count*3))]):analyzed;
  for(const row of [...ordered,...analyzed]){
    if(questions.length>=count)break;
    if(facts.includes(row.text))continue;
    const optionsFor=shuffled(row.items).sort((a,b)=>Number(b.kind==="year")-Number(a.kind==="year"));
    for(const answer of optionsFor){
      if(used.has(answer.key)||row.items.filter(x=>x.key===answer.key).length!==1)continue;
      const rowKeys=new Set(row.items.map(x=>x.key));
      const distractors=available.filter(x=>x.kind===answer.kind&&x.key!==answer.key&&!rowKeys.has(x.key)&&(x.kind==="year"||Math.abs(x.word.length-answer.word.length)<=4));
      const preferred=distractors.filter(x=>x.kind==="year"||x.word.startsWith("ال")===answer.word.startsWith("ال"));
      const pick=shuffled(preferred.length>=3?preferred:distractors).slice(0,3);
      if(pick.length!==3)continue;
      const options=shuffled([answer.word,...pick.map(x=>x.word)]);
      const blank=row.text.slice(0,answer.start)+" (ـــــــ) "+row.text.slice(answer.end);
      questions.push({text:"أكمل المقطع كما ورد في محتوى الدرس: «"+blank.replace(/\s+/g," ").trim()+"»",options,correctIndex:options.indexOf(answer.word),skill:answer.kind==="year"?"استرجاع التاريخ من المصدر":"استرجاع المفهوم من سياق الدرس"});
      used.add(answer.key);facts.push(row.text);break;
    }
  }
  if(questions.length<3)throw new Error("local_insufficient_source");
  const samples=Array.from({length:Math.min(3,facts.length)},(_,index)=>facts[Math.floor(index*facts.length/Math.min(3,facts.length))]);
  const objectives=["استرجاع المعلومات والمصطلحات الأساسية الواردة في مقاطع الدرس المحددة.","ربط المعلومات بسياقها الصحيح في النص والتمييز بين المصطلحات أو التواريخ المتقاربة."];
  const review=samples.map(text=>"اقرأ المقطع وحدد الفكرة الأساسية: «"+text+"»");
  const practice=["أغلق الملف وأكمل عبارات الاختبار من الذاكرة، ثم ارجع إلى النص للتحقق.","لخّص كل مقطع من المراجعة بجملة واحدة وحدد المصطلح أو التاريخ الرئيس.","أعد حل الأسئلة التي أخطأت فيها بعد مراجعة موضعها في المصدر."];
  return {questions,learningPlan:{objectives,review,practice,followUp:"ينفذ المعلم إعادة تقييم بعد المراجعة، ويراجع مواضع الخطأ فرديًا ويحدد مدى تحقق الهدف العلاجي قبل تعديل أي درجة."}};
}
