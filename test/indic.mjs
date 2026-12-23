// node test/indic.mjs <en-indic|indic-en|old> <lang,lang> [n]
import ort from 'onnxruntime-node';import {Tokenizer} from '@huggingface/tokenizers';import fs from 'fs';import {engine,INDIC} from '../src/indic.js';
const[,,dir,ls,n=15]=process.argv,M='.claude/models/',R=(l)=>fs.readFileSync(`${M}flores/flores200_dataset/devtest/${l}.devtest`,'utf8').split('\n').slice(100,100+ +n);
const chrf=(h,r)=>{let P=0,Q=0;for(let k=1;k<=6;k++){const g=s=>{const m=new Map();s=s.replace(/\s/g,'');for(let i=0;i+k<=s.length;i++){const x=s.slice(i,i+k);m.set(x,(m.get(x)||0)+1)}return m},a=g(h),b=g(r);let c=0,A=0,B=0;for(const[x,v]of a){A+=v;c+=Math.min(v,b.get(x)||0)}for(const v of b.values())B+=v;P+=A?c/A:0;Q+=B?c/B:0}P/=6;Q/=6;return P+Q?100*5*P*Q/(4*P+Q):0};
let tr;
if(dir==='old'){const{pipeline,env}=await import('@huggingface/transformers');env.cacheDir=M+'hf';const p=await pipeline('translation','Xenova/m2m100_418M',{dtype:'q8'});tr=(t,s,d)=>p(t,{src_lang:s,tgt_lang:d,max_new_tokens:200}).then(r=>r[0].translation_text)}
else{const D=M+dir+'/',J=f=>JSON.parse(fs.readFileSync(D+f)),S=f=>ort.InferenceSession.create(D+f,{intraOpNumThreads:3});
 const[enc,dec,past]=await Promise.all(['encoder_model.onnx','decoder_model.onnx','decoder_with_past_model.onnx'].map(S));const e=engine(ort,{enc,dec,past,src:new Tokenizer(J('tokenizer_src.json'),{}),tgt:new Tokenizer(J('tokenizer_tgt.json'),{}),meta:J('tokenizer_meta.json')});tr=(t,s,d)=>e(t,s==='en'?'eng_Latn':INDIC[s],d==='en'?'eng_Latn':INDIC[d])}
for(const pair of ls.split(',')){const[s,d]=pair.split('-'),c=x=>x==='en'?'eng_Latn':INDIC[x],a=R(c(s)),b=R(c(d));let sum=0,t=Date.now(),eg;for(let i=0;i<a.length;i++){const h=await tr(a[i],s,d);sum+=chrf(h,b[i]);if(i===1)eg=h}console.log(`${dir} ${pair} chrF ${(sum/a.length).toFixed(1)} ${((Date.now()-t)/a.length/1000).toFixed(1)}s/sentence | ${eg}`)}
process.exit(0);
