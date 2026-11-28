import {getDocument,GlobalWorkerOptions} from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import PizZip from "pizzip";
import {read,utils} from "xlsx";
import {createWorker} from "tesseract.js";
import {parseText} from "./import-data";
GlobalWorkerOptions.workerSrc=workerUrl;
export type Extracted={text:string;table:string[][];asset?:{mime:string;data:string};warnings:string[]};
const fileData=(f:Blob)=>new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error);r.readAsDataURL(f);});
export async function extractLocal(file:File,progress:(p:number)=>void):Promise<Extracted>{
 if(file.size>10*1024*1024)throw new Error("الحد الأقصى 10 ميغابايت");
 const ext=file.name.split(".").pop()?.toLowerCase();const bytes=await file.arrayBuffer();const warnings:string[]=[];let text="",table:string[][]=[],asset:Extracted["asset"];
 let worker:Awaited<ReturnType<typeof createWorker>>|undefined;
 const ocr=async(image:HTMLCanvasElement|File)=>{if(!worker)worker=await createWorker(["ara","fra"],1,{workerPath:"/board-ocr/worker.min.js",corePath:"/board-ocr/core",langPath:"/board-ocr/lang",gzip:true,logger:m=>{if(m.status==="recognizing text")progress(Math.round(m.progress*90));}});const result=await worker.recognize(image);warnings.push("نتائج OCR تتطلب مراجعة بشرية");return result.data.text;};
 try{
 if(ext==="pdf"){asset={mime:"application/pdf",data:await fileData(new Blob([bytes],{type:"application/pdf"}))};const doc=await getDocument({data:new Uint8Array(bytes),isEvalSupported:false,disableFontFace:true}).promise;try{if(doc.numPages>30)throw new Error("الحد الأقصى 30 صفحة لكل ملف PDF");for(let i=1;i<=doc.numPages;i++){const page=await doc.getPage(i);const content=await page.getTextContent();const items=content.items.filter((x):x is typeof x & {str:string;transform:number[]}=>"str" in x);const lines=new Map<number,{x:number;s:string}[]>();for(const item of items){const y=Math.round(item.transform[5]/3)*3;const line=lines.get(y)??[];line.push({x:item.transform[4],s:item.str});lines.set(y,line);}let pageText=[...lines.entries()].sort((a,b)=>b[0]-a[0]).map(([,cells])=>cells.sort((a,b)=>a.x-b.x).map(c=>c.s).join("  ")).join("\n");if(!pageText.trim()){const original=page.getViewport({scale:1});const viewport=page.getViewport({scale:Math.min(2,2200/Math.max(original.width,original.height))});const canvas=document.createElement("canvas");canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);await page.render({canvas,canvasContext:canvas.getContext("2d")!,viewport}).promise;pageText=await ocr(canvas);canvas.width=0;canvas.height=0;}text+=pageText+"\n";page.cleanup();progress(Math.round(i/doc.numPages*95));}}finally{await doc.destroy();}}
 else if(ext==="xlsx"||ext==="xls"){const book=read(bytes,{type:"array",sheetRows:501,cellFormula:false});for(const name of book.SheetNames){const rows=utils.sheet_to_json<string[]>(book.Sheets[name],{header:1,raw:false,defval:"",blankrows:false});table.push(...rows.map(r=>r.map(String)));}text=table.map(r=>r.join("\t")).join("\n");}
 else if(ext==="docx"){const zip=new PizZip(bytes);const xml=zip.file("word/document.xml")?.asText();if(!xml)throw new Error("DOCX غير صالح");const doc=new DOMParser().parseFromString(xml,"application/xml");const ns="http://schemas.openxmlformats.org/wordprocessingml/2006/main";const paragraphs=Array.from(doc.getElementsByTagNameNS(ns,"p"));text=paragraphs.map(p=>p.textContent??"").join("\n");const trs=Array.from(doc.getElementsByTagNameNS(ns,"tr"));table=trs.map(tr=>Array.from(tr.getElementsByTagNameNS(ns,"tc")).map(tc=>Array.from(tc.getElementsByTagNameNS(ns,"t")).map(t=>t.textContent??"").join(" ")));}
 else if(["png","jpg","jpeg","webp","bmp","tif","tiff"].includes(ext??"")){if(["png","jpg","jpeg","webp"].includes(ext??"")){const mime=ext==="png"?"image/png":ext==="webp"?"image/webp":"image/jpeg";asset={mime,data:await fileData(new Blob([bytes],{type:mime}))};}text=await ocr(file);}
 else if(ext==="csv"||ext==="txt"){text=new TextDecoder().decode(bytes);}
 else throw new Error("DOC القديم غير مدعوم للاستخراج المباشر؛ احفظه DOCX أولاً");
 if(!table.length)table=parseText(text);if(table.length>500){table=table.slice(0,500);warnings.push("تم الاقتصار على 500 سطر؛ راجع الوثيقة الأصلية");}if(text.length>100000){text=text.slice(0,100000);warnings.push("النص طويل؛ تم اختصاره للمعاينة");}
 progress(100);return {text,table,asset,warnings};
 }finally{if(worker)await worker.terminate();}
}
