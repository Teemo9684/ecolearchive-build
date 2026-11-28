import {categories,digits,sensitive} from "./import-data";
import {schemas,validateSection} from "./import-schema";
import type {BoardPage} from "./model";
export type ChartDatum={label:string;values:number[]};
export function chartData(category:number,rows:string[][]):{labels:string[];data:ChartDatum[]}|null{
 if(validateSection(rows,category).length)return null;
 const numeric=category===1?[2,3]:category===2?[1,2]:[3,4,5].includes(category)?[1]:category===6?[3]:[];
 if(!numeric.length)return null;
 const data=rows.filter(r=>!/^\s*(total|المجموع|مجموع)\s*$/i.test(r[0])).map(r=>({label:r[0],values:numeric.map(i=>Number(digits(r[i])))}));
 if(!data.length||data.some(d=>d.values.some(v=>!Number.isSafeInteger(v)||v<0)))return null;
 return {labels:numeric.map(i=>schemas[category][i].label),data};
}
export function publicImportCheck(category:number,rows:string[][],body:string){if(sensitive(rows.flat().join(" ")+" "+body))throw new Error("توجد مؤشرات معلومات شخصية؛ راجع المحتوى");if(category>=3&&category<=5&&rows.some(r=>!/^\d{1,6}$/.test(digits(r[1]??""))))throw new Error("اعرض الإحصاءات الإجمالية للطاقم فقط");}
export function formatDisplayPages(category:number,rows:string[][],body:string,id:()=>string):BoardPage[]{
 const [kind,title]=categories[category];publicImportCheck(category,rows,body);if(validateSection(rows,category).length)throw new Error("صحح الحقول قبل الحفظ");
 const chunkSize=kind==="statistics"?12:10;const result:BoardPage[]=[];
 for(let offset=0;offset<rows.length;offset+=chunkSize){const chunk=rows.slice(offset,offset+chunkSize);const index=offset/chunkSize+1;const name=title+(rows.length>chunkSize?" — "+index:"");
 // Use existing wire kinds only for matching column layout. Other layouts are readable label/value pairs.
 const exact=category===0||category===8||category===9||category===10||category===13;
 if(category===1){const data=chunk.filter(r=>!/^\s*(total|المجموع|مجموع)\s*$/i.test(r[0]));if(data.length)result.push({id:id(),kind:"statistics",title:name,body:offset===0?body:"",seconds:25,enabled:false,rows:data.map(c=>({id:id(),cells:c.slice(0,4).map(digits)}))});}
 else if(exact){result.push({id:id(),kind,title:name,body:offset===0?body:"",seconds:25,enabled:false,rows:chunk.map(c=>({id:id(),cells:c.slice(0,schemas[category].length)}))});}
 else{result.push({id:id(),kind:"identity",title:name,body:offset===0?body:"",seconds:25,enabled:false,rows:chunk.map(c=>({id:id(),cells:[c[0],schemas[category].slice(1).map((f,j)=>c[j+1]?f.label+": "+c[j+1]:"").filter(Boolean).join(" · ")]}))});}
 }
 return result;
}
