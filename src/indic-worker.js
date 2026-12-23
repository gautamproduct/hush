import * as ort from 'onnxruntime-web/wasm';
import {Tokenizer} from '@huggingface/tokenizers';
import {engine} from './indic.js';
ort.env.wasm.wasmPaths=`https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
ort.env.wasm.numThreads=1;
// Pinned revisions, so the files can never change underneath the site.
const REPO={'indic-out':'indictrans2-en-indic-dist-200M-ONNX-int8/resolve/1eaa43a3fb76f382f1b22c76e56f6ab4926ad68b/','indic-in':'indictrans2-indic-en-dist-200M-ONNX-int8/resolve/a7ecdc0ba73148c6e1d051ca372332471d8aff4f/'};
const SIZE={'indic-out':308.6e6,'indic-in':265.4e6},FILES=['tokenizer_meta.json','tokenizer_src.json','tokenizer_tgt.json','encoder_model.onnx','encoder_model.onnx.data','decoder_model.onnx','decoder_with_past_model.onnx','decoder_shared.onnx.data'];
const loaded={};
async function get(url,tick){
  let cache;try{cache=await caches.open('hush-models');const hit=await cache.match(url);if(hit){const b=new Uint8Array(await hit.arrayBuffer());tick(b.length);return b}}catch{}
  const r=await fetch(url);if(!r.ok)throw new Error('network: model file unavailable');
  const rd=r.body.getReader(),parts=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;tick(value.length)}
  const b=new Uint8Array(n);let o=0;for(let i=0;i<parts.length;i++){b.set(parts[i],o);o+=parts[i].length;parts[i]=null}
  try{await cache?.put(url,new Response(b))}catch{}
  return b;
}
async function load(model,id){
  let n=0,last=0;const tick=k=>{n+=k;if(n-last>1e6){last=n;postMessage({id,load:Math.min(n,SIZE[model]),total:SIZE[model]})}},f={};
  await Promise.all(FILES.map(async k=>{f[k]=await get('https://huggingface.co/hari31416/'+REPO[model]+k,tick)}));
  const J=k=>JSON.parse(new TextDecoder().decode(f[k])),S=(k,d)=>ort.InferenceSession.create(f[k],{executionProviders:['wasm'],externalData:[{path:d,data:f[d]}]});
  const enc=await S('encoder_model.onnx','encoder_model.onnx.data'),dec=await S('decoder_model.onnx','decoder_shared.onnx.data'),past=await S('decoder_with_past_model.onnx','decoder_shared.onnx.data');
  return{run:engine(ort,{enc,dec,past,src:new Tokenizer(J('tokenizer_src.json'),{}),tgt:new Tokenizer(J('tokenizer_tgt.json'),{}),meta:J('tokenizer_meta.json')}),free:()=>Promise.all([enc,dec,past].map(s=>s.release()))};
}
self.onmessage=async({data:{id,model,texts,src,tgt}})=>{
  try{
    if(!loaded[model]){
      if((navigator.deviceMemory||8)<8)for(const k in loaded){await loaded[k].free();delete loaded[k]}
      loaded[model]=await load(model,id);
    }
    postMessage({id,ready:true});const out=[];
    for(const t of texts){out.push(await loaded[model].run(t,src,tgt));postMessage({id,done:out.length,count:texts.length})}
    postMessage({id,out});
  }catch(e){const m=String(e?.message||e);postMessage({id,error:/memory|alloc|bad_alloc|range/i.test(m)?'This device does not have enough free memory for this language. Close other tabs or try a computer.':m})}
};
