import {normalize,digits,validateStats,suggestStats} from "./import-data";
type Field={label:string;aliases:string[];numeric?:boolean;optional?:boolean};
const f=(label:string,aliases:string,numeric=false,optional=false):Field=>({label,aliases:[label,...aliases.split("|")],numeric,optional});
const label=f("البيان","المؤشر|designation|rubrique|libelle|intitule");
const value=f("القيمة","العدد|valeur|nombre|effectif");
const count=f("العدد","nombre|effectif|total",true);
const date=f("التاريخ","date|jour|اليوم");
const activity=f("النشاط","الموضوع|activity|activite|objet|evenement");
const time=f("التوقيت","الساعة|heure|horaire",false,true);
const place=f("المكان","lieu|salle",false,true);
const male=f("ذكور","الذكور|garcons|hommes|masculin",true);
const female=f("إناث","الإناث|filles|femmes|feminin",true);
const total=f("المجموع","total|المجموع العام",true,true);
export const schemas:Field[][]=[
[label,value],
[f("المستوى","السنة|القسم|niveau|classe"),f("الأفواج","groupes|divisions|عدد الأفواج",true),male,female,total],
[f("العمر","السن|age",true),male,female,total],
[f("الرتبة","الصفة|المادة|grade|fonction|matiere"),count],
[f("الوظيفة","الرتبة|fonction|poste|grade"),count],
[f("الفئة","الرتبة|المهنة|categorie|fonction|poste"),count],
[f("المستوى","niveau|classe"),f("الفوج","groupe|division"),f("الحجرة","salle|local",false,true),f("عدد التلاميذ","effectif|eleves",true)],
[f("الحجرة","salle|local"),f("الفوج","groupe|classe"),f("الفترة","دوام|session|vacation",false,true)],
[date,activity,time,place],
[f("اليوم","jour"),f("الحصة","المادة|الفترة|matiere|seance"),f("من","بداية|debut|de"),f("إلى","نهاية|fin|a")],
[date,activity,time,place],
[f("الصفة","الوظيفة|fonction|responsable"),f("الموعد","التوقيت|horaire|rendez-vous|jour")],
[f("العنوان","titre|objet"),f("المحتوى","texte|contenu",false,true)],
[date,f("الإعلان","الخبر|المحتوى|annonce|actualite|information")]
];
const keywords=["بطاقة تقنية|fiche technique","احصائيات التلاميذ|effectifs eleves","هرم الاعمار|pyramide des ages","الطاقم التربوي|enseignants","الطاقم الاداري|administratif","العمال المهنيون|ouvriers","التنظيم التربوي|organisation pedagogique","الخريطة التربوية|carte scolaire","المناوبات|رزنامة|permanence|calendrier","التوقيت الاسبوعي|emploi du temps","الاختبارات|التكوين|examens|formation","استقبال الاولياء|reception parents","وثيقة رسمية|document officiel","الاخبار|الاعلانات|actualites"];
const match=(cell:string,field:Field)=>field.aliases.some(a=>normalize(a)===normalize(cell));
// Match two-level headings without filling blank data cells or inventing numbers.
export function combineHeaders(a:string[],b:string[]):string[]{return Array.from({length:Math.max(a.length,b.length)},(_,i)=>[a[i],b[i]].filter(Boolean).join(" ").trim());}
function headingMapping(rows:string[][],fields:Field[]){for(let i=0;i<Math.min(rows.length,40);i++){for(const depth of [1,2]){if(i+depth>rows.length)continue;const h=depth===1?rows[i]:combineHeaders(rows[i],rows[i+1]);const indexes=fields.map(f=>h.findIndex((cell,j)=>match(cell,f)||(depth===2&&(match(rows[i][j]??"",f)||match(rows[i+1][j]??"",f)))));const assigned=indexes.filter(j=>j>=0);if(fields.every((f,j)=>f.optional||indexes[j]>=0)&&new Set(assigned).size===assigned.length)return {start:i+depth,indexes};}}return null;}
export function mapSection(table:string[][],category:number){if(category===1){const s=suggestStats(table);if(s)return {rows:s.filter(r=>!/^\s*(niveau|المستوى|السنة|classe)\s*$/i.test(r[0])||/^\d+$/.test(r[1])),matched:true};}const fields=schemas[category];if(!fields)return {rows:table,matched:false};const header=headingMapping(table,fields);if(!header)return {rows:table.map(r=>fields.map((_,i)=>r[i]??"")),matched:false};const mapping=header.indexes;return {matched:true,rows:table.slice(header.start).filter(r=>r.some(Boolean)&&!fields.filter(x=>!x.optional).every(x=>r.some(c=>match(c,x)))).map(r=>mapping.map((j,i)=>j<0?"":fields[i].numeric?digits(r[j]??"").trim():(r[j]??"").trim()))};}
export function classify(table:string[][],text:string){const all=normalize(text);const scored=schemas.map((_,i)=>({i,score:(mapSection(table,i).matched?3:0)+keywords[i].split("|").reduce((n,k)=>n+(all.includes(normalize(k))?5:0),0)})).sort((a,b)=>b.score-a.score);return {category:scored[0].score>0?scored[0].i:12,ambiguous:scored[0].score===0||scored[0].score===scored[1].score};}
export function validateSection(rows:string[][],category:number){if(category===1)return validateStats(rows);const fields=schemas[category];if(!fields)return ["قسم غير صالح"];const issues:string[]=[];const seen=new Set<string>();if(!rows.length)return ["لا توجد بيانات"];rows.forEach((r,i)=>{const key=r.map(normalize).join("|");if(seen.has(key))issues.push("السطر "+(i+1)+": مكرر");seen.add(key);fields.forEach((field,j)=>{const v=r[j]?.trim()??"";if(!v&&!field.optional)issues.push("السطر "+(i+1)+": "+field.label+" ناقص");else if(v&&field.numeric&&!/^\d{1,6}$/.test(digits(v)))issues.push("السطر "+(i+1)+": "+field.label+" غير صالح");});if(category===2&&r[3]&&Number(digits(r[3]))!==Number(digits(r[1]))+Number(digits(r[2])))issues.push("السطر "+(i+1)+": مجموع الأعمار غير مطابق");if(category===9&&r[2]&&r[3]){const valid=(v:string)=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v);if(!valid(r[2])||!valid(r[3])||r[2]>=r[3])issues.push("السطر "+(i+1)+": توقيت غير صحيح");}});return issues;}
export function formatSection(rows:string[][],category:number){return rows.map(r=>schemas[category].map((f,i)=>r[i]?f.label+": "+r[i]:"").filter(Boolean).join(" · ")).join("\n");}
