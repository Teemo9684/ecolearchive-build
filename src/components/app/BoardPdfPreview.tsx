import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
export function BoardPdfPreview({data}:{data:string}){
 const canvas=useRef<HTMLCanvasElement>(null);const [page,setPage]=useState(1),[count,setCount]=useState(0),[error,setError]=useState("");
 useEffect(()=>{setPage(1);setCount(0);setError("");},[data]);
 useEffect(()=>{let disposed=false;let cleanup:(()=>void)|undefined;let task:{cancel:()=>void}|undefined;
 void (async()=>{try{setError("");const pdf=await import("pdfjs-dist");const worker=await import("pdfjs-dist/build/pdf.worker.min.mjs?url");pdf.GlobalWorkerOptions.workerSrc=worker.default;const bytes=new Uint8Array(await (await fetch(data)).arrayBuffer());const loading=pdf.getDocument({data:bytes,isEvalSupported:false});cleanup=()=>{void loading.destroy();};const doc=await loading.promise;if(disposed){await loading.destroy();return;}setCount(doc.numPages);const p=await doc.getPage(Math.min(page,doc.numPages));if(disposed||!canvas.current)return;const original=p.getViewport({scale:1});const vp=p.getViewport({scale:Math.min(2,1400/Math.max(original.width,original.height))});const c=canvas.current;c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);const r=p.render({canvasContext:c.getContext("2d")!,viewport:vp});task=r;await r.promise;}catch(e){if(!disposed)setError(String(e));}})();
 return()=>{disposed=true;task?.cancel();cleanup?.();};
 },[data,page]);
 return <div className="space-y-2"><div className="flex gap-2 items-center"><Button variant="outline" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>السابق</Button><span>{page} / {count||"—"}</span><Button variant="outline" disabled={page>=count} onClick={()=>setPage(p=>p+1)}>التالي</Button></div>{error&&<p role="alert">تعذر المعاينة: {error}</p>}<div className="max-h-[420px] overflow-auto bg-muted rounded-lg"><canvas ref={canvas} className="w-full h-auto" aria-label="معاينة صفحة الوثيقة الأصلية"/></div></div>;
}
