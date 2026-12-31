import { randomUUID } from "node:crypto";
import { generateOmni } from "./omni-client.mjs";

const MIRAGE = "s-mirage-75m", OMNI = "s-omni-1";
const MIRAGE_ENGINE = "llama-75m-arabic-english-q4_0";
const OMNI_ENGINE = "Qwen/Qwen2.5-Omni-7B";
const MIME = new Set(["image/png","image/jpeg","audio/wav","audio/mpeg","video/mp4"]);
const MAX_BODY=24*1024*1024, MAX_MEDIA=8*1024*1024;
const allowedOrigins = new Set((process.env.S_AGENCY_ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean));
const bootId=randomUUID(), bootAt=new Date().toISOString(), recent=[];
const metrics = new Map([MIRAGE,OMNI,"invalid"].map(model=>[model,{received:0,succeeded:0,failed:0,pending:0,totalElapsedMs:0,terminal:0}]));
let active=0;
function begin(requested,selected) {
  const id=randomUUID(), started=Date.now(), m=metrics.get(selected) || metrics.get("invalid");
  m.received++;m.pending++;active++;
  return {id,requested,selected,started,m,finished:false};
}
function finish(r,status,engine=null,error=null) {
  if(r.finished) return null;
  r.finished=true;const elapsed=Date.now()-r.started;
  r.m.pending--;active--;r.m[status]++;r.m.totalElapsedMs+=elapsed;r.m.terminal++;
  const receipt={request_id:r.id,requested_model:r.requested,model_selected:r.selected,model_used:engine,status,elapsed_ms:elapsed,error_code:error,created_at:new Date(r.started).toISOString(),finished_at:new Date().toISOString()};
  recent.push(receipt);if(recent.length>100)recent.shift();return receipt;
}
function dashboard() {
  const models={};
  for(const [id,m] of metrics)models[id]={received:m.received,succeeded:m.succeeded,failed:m.failed,pending:m.pending,average_response_ms:m.terminal?Math.round(m.totalElapsedMs/m.terminal):null};
  return {service:"s-model-router",telemetry:"volatile_instance",durable:false,boot_id:bootId,started_at:bootAt,models,active_requests:active,queue:{state:"not_configured",pending_means:"actual in-flight requests on this isolate"},recent_receipts:recent.slice(-30)};
}
function cors(req) {
  const origin=req.headers.get("origin");
  return origin&&allowedOrigins.has(origin)?{"access-control-allow-origin":origin,"vary":"Origin","access-control-allow-methods":"GET, POST, OPTIONS","access-control-allow-headers":"authorization, content-type"}:{};
}
function json(req,data,status=200,receipt=null) {return Response.json(data,{status,headers:{"cache-control":"no-store",...cors(req),...(receipt?receiptHeaders(receipt):{})}});}
function receiptHeaders(r) {return {"x-s-model-request-id":r.request_id,"x-s-model-selected":r.model_selected,"x-s-model-status":r.status,"x-s-model-elapsed-ms":String(r.elapsed_ms)};}
function fail(req,status,message,rec=null,code="invalid_request") {return json(req,{error:{message,type:code,code},...(rec?{receipt:rec}:{})},status,rec);}
function config() {
  const authURL=process.env.S_AGENCY_SUPABASE_URL,publishable=process.env.S_AGENCY_SUPABASE_PUBLISHABLE_KEY,owner=process.env.S_AGENCY_OWNER_ID,mirage=process.env.S_MIRAGE_UPSTREAM;
  if(!authURL||!publishable||!owner||!mirage)return null;
  try {
    const a=new URL(authURL),m=new URL(mirage);
    if(a.protocol!=="https:"||m.protocol!=="https:"||a.username||a.password||m.username||m.password||m.search||m.hash||!m.hostname.endsWith(".neon.tech"))return null;
    return {authURL:a.href.replace(/\/$/,""),publishable,owner,mirage:m.href,omniURL:process.env.S_OMNI_BASE_URL||null,omniToken:process.env.S_OMNI_BEARER_TOKEN||null};
  }catch{return null;}
}
async function authorize(req,c) {
  const header=req.headers.get("authorization");
  if(!header||!/^Bearer [A-Za-z0-9._-]+$/.test(header)||header.length>12000)return false;
  try {
    const res=await fetch(c.authURL+"/auth/v1/user",{headers:{authorization:header,apikey:c.publishable},redirect:"error",signal:AbortSignal.timeout(8000)});
    if(!res.ok)return false;const user=await res.json();return user.id===c.owner;
  }catch{return false;}
}
let healthCache=null,healthAt=0;
async function mirageHealth(c) {
  if(!c)return false;
  if(healthCache!==null&&Date.now()-healthAt<60000)return healthCache;
  try{
    const u=new URL("/health",c.mirage);
    const p=await fetch(u,{redirect:"error",signal:AbortSignal.timeout(8000)});
    const j=p.ok?await p.json():null;healthCache=!!(j&&j.model===MIRAGE_ENGINE);
  }catch{healthCache=false}healthAt=Date.now();return healthCache;
}
function validateMedia(items) {
  if(!Array.isArray(items)||items.length>4)return null;let total=0,video=0;
  for(const item of items){
    if(!item||Object.keys(item).some(k=>!["mime_type","data_base64"].includes(k))||!MIME.has(item.mime_type)||typeof item.data_base64!=="string"||!item.data_base64.length||item.data_base64.length>Math.ceil(MAX_MEDIA*4/3)+4||!/^[A-Za-z0-9+/]+={0,2}$/.test(item.data_base64))return null;
    const bytes=Buffer.from(item.data_base64,"base64").length;total+=bytes;
    if(bytes>MAX_MEDIA||total>16*1024*1024||!bytes)return null;
    if(item.mime_type==="video/mp4"&&++video>1)return null;
  }return items;
}
function parsePayload(b,path) {
  if(!b||typeof b!=="object"||!["auto",MIRAGE,OMNI].includes(b.model))return {error:"Specify model auto, s-mirage-75m, or s-omni-1"};
  let prompt="",media=[],audio=false,useAudio=false;
  if(path==="/v1/generate"){
    if(typeof b.prompt!=="string")return {error:"prompt required"};
    prompt=b.prompt.trim(); media=validateMedia(b.media??[])??null;
    if(media===null)return {error:"Unsupported or oversized media; base64 bytes only"};
    if((b.audio_output!==undefined&&typeof b.audio_output!=="boolean")||(b.use_audio_in_video!==undefined&&typeof b.use_audio_in_video!=="boolean"))return {error:"Invalid audio options"};
    audio=!!b.audio_output;useAudio=!!b.use_audio_in_video;
  }else{
    if(b.tools?.length||b.functions?.length||(b.tool_choice&&b.tool_choice!=="none")||b.response_format)return {error:"Model tool/function and structured-output calls are not verified on these engines"};
    if(!Array.isArray(b.messages)||!b.messages.length||b.messages.length>24)return {error:"messages required"};
    const lines=[];
    for(const m of b.messages){
      if(!m||!["system","user","assistant"].includes(m.role)||m.tool_calls||m.function_call)return {error:"Unsupported message role or tool call"};
      if(typeof m.content==="string"){lines.push(b.messages.length===1&&m.role==="user"?m.content:m.role+": "+m.content);continue;}
      if(!Array.isArray(m.content))return {error:"Unsupported content"};
      for(const part of m.content){
        if(part?.type==="text"&&typeof part.text==="string"){lines.push(m.role+": "+part.text);continue;}
        if(part?.type==="image_url"){const url=typeof part.image_url==="string"?part.image_url:part.image_url?.url;const match=typeof url==="string"&&url.match(/^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/);if(!match)return {error:"Use embedded image bytes, not external URLs"};media.push({mime_type:match[1],data_base64:match[2]});continue;}
        return {error:"Use /v1/generate for audio or video bytes"};
      }
    }
    prompt=lines.join("\n").trim();media=validateMedia(media);if(media===null)return {error:"Unsupported or oversized media"};
  }
  if(!prompt||prompt.length>16000)return {error:"Prompt must contain 1-16000 characters"};
  const raw=b.max_tokens??b.max_completion_tokens??(b.model===OMNI||media.length||audio||prompt.length>250?256:24);
  if(!Number.isInteger(raw)||raw<1||raw>512)return {error:"max_tokens must be 1-512"};
  const heavy=media.length>0||audio||useAudio||prompt.length>250||raw>40;
  const selected=b.model==="auto"?(heavy?OMNI:MIRAGE):b.model;
  if(selected===MIRAGE&&heavy)return {error:"Explicit Mirage is short text only: 250 chars, 40 tokens, no media"};
  return {requested:b.model,selected,prompt,media,audio,useAudio,maxTokens:raw,stream:b.stream===true};
}
export default {async fetch(req) {
  const path=new URL(req.url).pathname,c=config();
  if(req.method==="OPTIONS")return allowedOrigins.has(req.headers.get("origin"))?new Response(null,{status:204,headers:cors(req)}):new Response(null,{status:403});
  if(req.method==="GET"&&(path==="/"||path==="/health"))return json(req,{service:"s-model-router",version:"1.1.0",configured:!!c,mirage:{id:MIRAGE,engine:MIRAGE_ENGINE,upstream_reachable:await mirageHealth(c),mode:"short_text",max_prompt_chars:250,max_output_tokens:40,tool_calls:false},omni:{id:OMNI,engine:OMNI_ENGINE,status:c?.omniURL&&c?.omniToken?"configured_unverified":"unavailable"},routing:"explicit or auto: short text → Mirage; media/long text/audio/heavy → Omni; no fallback",telemetry:"volatile_instance",durable:false,inference:"owner_authenticated_only"});
  if(!c)return fail(req,503,"Router configuration incomplete",null,"service_unavailable");
  if(!await authorize(req,c))return fail(req,401,"Existing S/Agency owner session required",null,"authentication_error");
  if(req.method==="GET"&&path==="/v1/metrics")return json(req,dashboard());
  if(req.method==="GET"&&path==="/v1/models")return json(req,{object:"list",data:[{id:MIRAGE,object:"model",created:0,owned_by:"s-agency",engine:MIRAGE_ENGINE,status:await mirageHealth(c)?"upstream_reachable":"unavailable"},{id:OMNI,object:"model",created:0,owned_by:"s-agency",engine:OMNI_ENGINE,status:c.omniURL&&c.omniToken?"configured_unverified":"unavailable"}]});
  if(req.method!=="POST"||!["/v1/chat/completions","/v1/generate"].includes(path))return fail(req,404,"Route not found");
  if(Number(req.headers.get("content-length")||0)>MAX_BODY){const rec=finish(begin("invalid","invalid"),"failed",null,"request_too_large");return fail(req,413,"Request too large",rec);}
  let b;try{const raw=await req.text();if(raw.length>MAX_BODY)throw new Error();b=JSON.parse(raw)}catch{const rec=finish(begin("invalid","invalid"),"failed",null,"invalid_json");return fail(req,400,"Invalid or oversized JSON",rec);}
  const p=parsePayload(b,path);
  if(p.error){const id=[MIRAGE,OMNI].includes(b?.model)?b.model:"invalid";const rec=finish(begin(b?.model||"invalid",id),"failed",null,"invalid_payload");return fail(req,422,p.error,rec);}
  const run=begin(p.requested,p.selected);
  if(p.selected===OMNI&&(!c.omniURL||!c.omniToken)){const rec=finish(run,"failed",null,"omni_unavailable");return fail(req,503,"S/Omni has no verified live inference endpoint; no fallback",rec,"model_unavailable");}
  try{
    let result,engine;
    if(p.selected===MIRAGE){
      const res=await fetch(c.mirage,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({message:p.prompt,max_tokens:p.maxTokens}),redirect:"error",signal:AbortSignal.timeout(90000)});
      if(!res.ok)throw new Error("mirage");
      result=await res.json();if(typeof result.text!=="string"||result.model!==MIRAGE_ENGINE)throw new Error("contract");engine=MIRAGE_ENGINE;
    }else{
      result=await generateOmni({baseURL:c.omniURL,token:c.omniToken,prompt:p.prompt,media:p.media,audioOutput:p.audio,useAudioInVideo:p.useAudio,maxTokens:p.maxTokens});engine=result.model;
    }
    const rec=finish(run,"succeeded",engine);
    if(path==="/v1/generate")return json(req,{id:run.id,model:p.selected,engine,text:result.text,...(result.audio?{audio:result.audio}:{}),receipt:rec},200,rec);
    const id="chatcmpl-"+run.id,created=Math.floor(Date.now()/1000);
    if(p.stream){const base={id,object:"chat.completion.chunk",created,model:p.selected};const body=[{...base,choices:[{index:0,delta:{role:"assistant",content:result.text},finish_reason:null}]},{...base,choices:[{index:0,delta:{},finish_reason:"stop"}]}].map(x=>"data: "+JSON.stringify(x)+"\n\n").join("")+"data: [DONE]\n\n";return new Response(body,{headers:{"content-type":"text/event-stream","cache-control":"no-store",...cors(req),...receiptHeaders(rec)}});}
    return json(req,{id,object:"chat.completion",created,model:p.selected,choices:[{index:0,message:{role:"assistant",content:result.text},finish_reason:"stop"}],system_fingerprint:engine,receipt:rec},200,rec);
  }catch{const rec=finish(run,"failed",null,"upstream_failed");return fail(req,502,"Selected model failed; no fallback",rec,"upstream_error");}
}};
