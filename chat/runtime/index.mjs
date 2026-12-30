import { createHash } from 'node:crypto';
const D=512,H=8,KH=4,HD=64,L=24,F=1408,V=8194;
const MODEL_URL='https://github.com/s-os-agency/s-models/releases/download/chat-baseline-75m-q4-v1/mirage-bilingual-q4.gguf',MODEL_SHA='57c57efc6e69c079d9eb3241b6323f0e2049179f086b213c9f55ba68cd7e32e8';
let loading=null,model=null,busy=false;
function parseGGUF(buf){
 const dv=new DataView(buf.buffer,buf.byteOffset,buf.byteLength);let p=0;
 const u32=()=>{let v=dv.getUint32(p,true);p+=4;return v},u64=()=>{let v=Number(dv.getBigUint64(p,true));p+=8;return v};
 const str=()=>{let n=u64();let v=buf.subarray(p,p+n).toString('utf8');p+=n;return v};
 function val(t){let v;switch(t){case 0:v=dv.getUint8(p);p++;return v;case 1:v=dv.getInt8(p);p++;return v;case 2:v=dv.getUint16(p,true);p+=2;return v;case 3:v=dv.getInt16(p,true);p+=2;return v;case 4:return u32();case 5:v=dv.getInt32(p,true);p+=4;return v;case 6:v=dv.getFloat32(p,true);p+=4;return v;case 7:v=dv.getUint8(p);p++;return Boolean(v);case 8:return str();case 9:let ty=u32(),n=u64();return Array.from({length:n},()=>val(ty));case 10:return u64();case 11:v=Number(dv.getBigInt64(p,true));p+=8;return v;case 12:v=dv.getFloat64(p,true);p+=8;return v;default:throw Error('GGUF metadata type '+t)}}
 if(u32()!==0x46554747 || u32()!==3)throw Error('GGUF invalid');const nt=u64(),nm=u64(),meta={};
 for(let i=0;i<nm;i++){let k=str();meta[k]=val(u32())}
 const infos=[];for(let i=0;i<nt;i++){let name=str(),nd=u32(),dims=Array.from({length:nd},u64),typ=u32(),offset=u64();infos.push({name,dims,typ,offset})}
 const al=meta['general.alignment']||32,base=Math.ceil(p/al)*al,T={};
 const half=h=>{let s=h&0x8000?-1:1,e=(h>>10)&31,f=h&1023;return e===0?s*(f/1024)*2**-14:e===31?(f?NaN:s*Infinity):s*(1+f/1024)*2**(e-15)};
 for(const i of infos){const n=i.dims.reduce((a,b)=>a*b,1),a=new Float32Array(n),off=base+i.offset;
  if(i.typ===0){for(let k=0;k<n;k++)a[k]=dv.getFloat32(off+4*k,true)}
  else if(i.typ===2){for(let k=0,o=off;k<n;k+=32,o+=18){let d=half(dv.getUint16(o,true));for(let j=0;j<16;j++){let q=dv.getUint8(o+2+j);a[k+j]=((q&15)-8)*d;a[k+j+16]=((q>>4)-8)*d}}}
  else throw Error('Unsupported tensor '+i.name+' '+i.typ);T[i.name]=a;
 }
 return {T,meta};
}
function tokenizer(meta){
 const vocab=meta['tokenizer.ggml.tokens'],merges=meta['tokenizer.ggml.merges'],vid=new Map(vocab.map((x,i)=>[x,i]));
 const ranks=new Map(merges.map((x,i)=>[x,i]));const b2u=[],u2b=new Map(),base=[];for(let i=33;i<=126;i++)base.push(i);for(let i=161;i<=172;i++)base.push(i);for(let i=174;i<=255;i++)base.push(i);let n=0;for(let i=0;i<256;i++){let cp=base.includes(i)?i:256+n++;let c=String.fromCharCode(cp);b2u[i]=c;u2b.set(c,i)}
 const pat=/'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu;
 const enc=s=>{const ids=[];for(const piece of s.match(pat)||[]){let a=Array.from(Buffer.from(piece,'utf8'),b=>b2u[b]);while(a.length>1){let best=Infinity,bi=-1;for(let i=0;i<a.length-1;i++){let r=ranks.get(a[i]+' '+a[i+1]);if(r!==undefined&&r<best){best=r;bi=i}}if(bi<0)break;a.splice(bi,2,a[bi]+a[bi+1])}for(let v of a)ids.push(vid.get(v)??3)}return ids};
 const dec=ids=>Buffer.from(ids.flatMap(id=>Array.from(vocab[id]||'').map(c=>u2b.get(c)).filter(x=>x!==undefined))).toString('utf8');
 return {enc,dec};
}
function mv(W,x,out){const d=x.length;for(let j=0,o=0;j<out.length;j++,o+=d){let a=0,b=0,c=0,e=0;let k=0;for(;k+3<d;k+=4){a+=W[o+k]*x[k];b+=W[o+k+1]*x[k+1];c+=W[o+k+2]*x[k+2];e+=W[o+k+3]*x[k+3]}for(;k<d;k++)a+=W[o+k]*x[k];out[j]=a+b+c+e}}
function rms(x,w,out){let ss=0;for(let v of x)ss+=v*v;const f=1/Math.sqrt(ss/x.length+1e-5);for(let j=0;j<x.length;j++)out[j]=x[j]*f*w[j]}
function run(m,prompt,maxNew){
 const {T,tok}=m,ids=[1,8192,...tok.enc(prompt),8193];if(ids.length>440)throw Error('Prompt too long');
 const K=Array.from({length:L},()=>new Float32Array(512*KH*HD)),VV=Array.from({length:L},()=>new Float32Array(512*KH*HD));
 const x=new Float32Array(D),xn=new Float32Array(D),q=new Float32Array(D),k=new Float32Array(KH*HD),v=new Float32Array(KH*HD),att=new Float32Array(D),proj=new Float32Array(D),g=new Float32Array(F),u=new Float32Array(F),logits=new Float32Array(V),scores=new Float32Array(512);
 function rope(a,num,pos){for(let h=0;h<num;h++)for(let j=0;j<HD;j+=2){let o=h*HD+j,theta=pos/10000**(j/HD),c=Math.cos(theta),s=Math.sin(theta),aa=a[o],bb=a[o+1];a[o]=aa*c-bb*s;a[o+1]=aa*s+bb*c}}
 function forward(id,pos){
  x.set(T['token_embd.weight'].subarray(id*D,(id+1)*D));
  for(let l=0;l<L;l++){const b='blk.'+l+'.';
   rms(x,T[b+'attn_norm.weight'],xn);mv(T[b+'attn_q.weight'],xn,q);mv(T[b+'attn_k.weight'],xn,k);mv(T[b+'attn_v.weight'],xn,v);rope(q,H,pos);rope(k,KH,pos);K[l].set(k,pos*KH*HD);VV[l].set(v,pos*KH*HD);
   att.fill(0);
   for(let h=0;h<H;h++){const kh=Math.floor(h*KH/H),qo=h*HD,ko=kh*HD;let mx=-Infinity;
    for(let j=0;j<=pos;j++){let dot=0,off=j*KH*HD+ko;for(let t=0;t<HD;t++)dot+=q[qo+t]*K[l][off+t];let z=dot/8;scores[j]=z;if(z>mx)mx=z}
    let sm=0;for(let j=0;j<=pos;j++){scores[j]=Math.exp(scores[j]-mx);sm+=scores[j]}
    for(let j=0;j<=pos;j++){let w=scores[j]/sm,off=j*KH*HD+ko;for(let t=0;t<HD;t++)att[qo+t]+=w*VV[l][off+t]}
   }
   mv(T[b+'attn_output.weight'],att,proj);for(let i=0;i<D;i++)x[i]+=proj[i];
   rms(x,T[b+'ffn_norm.weight'],xn);mv(T[b+'ffn_gate.weight'],xn,g);mv(T[b+'ffn_up.weight'],xn,u);for(let i=0;i<F;i++)g[i]=(g[i]/(1+Math.exp(-g[i])))*u[i];mv(T[b+'ffn_down.weight'],g,proj);for(let i=0;i<D;i++)x[i]+=proj[i];
  }
  rms(x,T['output_norm.weight'],xn);mv(T['output.weight']||T['token_embd.weight'],xn,logits);
 }
 const gen=[];let pos=0;for(let id of ids)forward(id,pos++);
 for(let step=0;step<maxNew&&pos<512;step++){let best=-Infinity,bi=2;const seen=new Set([...ids,...gen]);for(let i=0;i<V;i++){if(i===0||i===1||i===8192||i===8193)continue;let z=logits[i];if(seen.has(i))z=z>0?z/1.10:z*1.10;if(z>best){best=z;bi=i}}if(bi===2)break;gen.push(bi);if(step+1<maxNew)forward(bi,pos++)}
 return tok.dec(gen).trim();
}
async function load(){
 if(model)return model;
 if(!loading)loading=(async()=>{const r=await fetch(MODEL_URL);if(!r.ok)throw Error('Model storage HTTP '+r.status);const buf=Buffer.from(await r.arrayBuffer());if(buf.length!==42626656||createHash('sha256').update(buf).digest('hex')!==MODEL_SHA)throw Error('Model integrity mismatch');const p=parseGGUF(buf);return model={T:p.T,tok:tokenizer(p.meta)}})().catch(e=>{loading=null;throw e});
 return loading;
}
export default {async fetch(req){const u=new URL(req.url);
 if(req.method==='GET'&&['/','/health'].includes(u.pathname))return Response.json({service:'mirage-bilingual-js',model:'llama-75m-arabic-english-q4_0',model_bytes:42626656,model_loaded:!!model,languages:['ar','en'],api_version:'1.0'});
 if(req.method!=='POST'||u.pathname!=='/chat')return Response.json({error:'Not found'},{status:404});
 if(busy)return Response.json({error:'Busy; retry shortly'},{status:429});
 busy=true;try{let b=await req.text();if(b.length>8192)throw Error('Request too big');let d=JSON.parse(b),p=d.message||d.text||d.prompt;if(typeof p!=='string'||p.length<1||p.length>250)return Response.json({error:'Provide a short message'},{status:400});let n=Math.min(40,Math.max(1,Number(d.max_tokens)||24));let m=await load();let answer=run(m,p,n);return Response.json({model:'llama-75m-arabic-english-q4_0',text:answer,api_version:'1.0'})}catch(e){return Response.json({error:String(e).slice(0,200)},{status:503})}finally{busy=false}
}};
export {parseGGUF,tokenizer,run}
