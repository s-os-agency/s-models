import React from 'react';
import {createRoot} from 'react-dom/client';
import {AssistantRuntimeProvider, useLocalRuntime, type ChatModelAdapter, SimpleImageAttachmentAdapter} from '@assistant-ui/react';
import {Thread} from '@/components/assistant-ui/elements/thread.aui';
import {TooltipProvider} from '@/components/ui/tooltip';
import './style.css';
const adapter:ChatModelAdapter={
 async run({messages,abortSignal}){
  const last=messages.filter(m=>m.role==='user').at(-1);
  const text=last?.content.filter(p=>p.type==='text').map(p=>p.text).join(' ')||'';
  const image=last?.content.find(p=>p.type==='image');
  let url='/api/chat', body:any={message:text.slice(0,250),max_tokens:40};
  if(image&&image.type==='image'){
    const img=new Image();img.src=image.image;await img.decode();
    const ratio=Math.min(1,512/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio));
    const ctx=c.getContext('2d')!;ctx.drawImage(img,0,0,c.width,c.height);const rgba=ctx.getImageData(0,0,c.width,c.height).data;
    const rgb=new Uint8Array(c.width*c.height*3);for(let i=0,j=0;i<rgba.length;i+=4){rgb[j++]=rgba[i];rgb[j++]=rgba[i+1];rgb[j++]=rgba[i+2];}
    let encoded='';for(let i=0;i<rgb.length;i+=8192)encoded+=String.fromCharCode(...rgb.subarray(i,i+8192));url='/api/describe';body={rgb_base64:btoa(encoded),width:c.width,height:c.height};
  }
  const res=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:abortSignal});
  if(!res.ok)throw new Error('Mirage API '+res.status);
  const data=await res.json();const reply=data.text||data.description||data.caption||JSON.stringify(data);
  return {content:[{type:'text',text:reply}]};
 }
}
function App(){const runtime=useLocalRuntime(adapter,{adapters:{attachments:new SimpleImageAttachmentAdapter()}});
return <AssistantRuntimeProvider runtime={runtime}><TooltipProvider><div className="mirage-shell"><header className="mirage-header"><div className="mirage-icon">M</div><div><strong>Mirage</strong><small>S/Models · AR / EN</small></div><span className="mirage-pill">42.6 MB · Preview</span></header><main><Thread/></main></div></TooltipProvider></AssistantRuntimeProvider>}
createRoot(document.getElementById('root')!).render(<App/>)
