import {francAll} from 'franc-min';
const BIG='af am ar ast az ba be bg bn br bs ca ceb cs cy da de el en es et fa ff fi fr fy ga gd gl gu ha he hi hr ht hu hy id ig ilo is it ja jv ka kk km kn ko lb lg ln lo lt lv mg mk ml mn mr ms my ne nl no ns oc or pa pl ps pt ro ru sd si sk sl so sq sr ss su sv sw ta th tl tn tr uk ur uz vi wo xh yi yo zh zu'.split(' ');
const dn=new Intl.DisplayNames('en',{type:'language'});
export const LANGS=BIG.map(c=>[c,c==='ns'?'Northern Sotho':dn.of(c)]).sort((a,b)=>a[1].localeCompare(b[1]));
export const langName=c=>LANGS.find(l=>l[0]===c)?.[1]||c;
const TO=new Set('ar cs da de es et fi fr hi hu id it ja ko nl pl ru sv th uk vi zh af xh'.split(' '));
const FROM=new Set('af ar cs da de es fi fr hi hu id it nl ro ru sv uk vi xh zh'.split(' '));
const DIRECT=new Set('de-es de-fr es-de es-fr es-it es-ru fr-de fr-es fr-ru it-es it-fr nl-fr ru-es ru-fr ru-uk uk-ru'.split(' '));
const toEn=s=>s==='tr'?{model:'opus-mt-tc-big-tr-en'}:s==='pt'||s==='ro'?{model:'opus-mt-ROMANCE-en'}:TO.has(s)?{model:`opus-mt-${s}-en`}:null;
const fromEn=t=>t==='pt'?{model:'opus-mt-en-ROMANCE',prefix:'>>pt<<'}:FROM.has(t)?{model:`opus-mt-en-${t}`}:null;
export function route(s,t){
  if(DIRECT.has(s+'-'+t))return[{model:`opus-mt-${s}-${t}`}];
  const a=s==='en'?[]:[toEn(s)],b=t==='en'?[]:[fromEn(t)],r=[...a,...b];
  return r.every(Boolean)?r:[{model:'m2m100_418M',src:s,tgt:t}];
}
export const downloadMB=(s,t)=>route(s,t).reduce((n,r)=>n+(r.model.startsWith('m2m')?640:r.model.includes('big')?240:110),0);
export const isRough=(s,t)=>route(s,t)[0].model.startsWith('m2m');
export function detect(text){
  const s=text.slice(0,3000);
  for(const[re,c]of[[/[\u3040-\u30ff]/,'ja'],[/[\uac00-\ud7af]/,'ko'],[/[\u4e00-\u9fff]/,'zh'],[/[\u0e00-\u0e7f]/,'th'],[/[\u0370-\u03ff]/,'el'],[/[\u0590-\u05ff]/,'he']])if((s.match(new RegExp(re,'g'))||[]).length>s.length*.15)return c;
  const words=s.toLowerCase().match(/\p{L}+/gu)||[];
  const W={en:'the and of to is in for with this that you are on',de:'der die das und ist nicht ein eine mit für den von zu ich sie',es:'el la los las de que y en un una por con para es',fr:'le la les des et est un une dans pour que vous je du',it:'il lo gli di che è un una per con della sono non',pt:'o os as do da que e em um uma para com não é',nl:'de het een en van is niet dat op te met voor'};
  let best='',n=0;for(const k in W){const set=new Set(W[k].split(' '));const c=words.filter(w=>set.has(w)).length;if(c>n){n=c;best=k}}
  if(n&&n>=words.length*.15)return best;
  for(const[c]of francAll(s,{minLength:3})){if(c==='und')break;let l=new Intl.Locale(c).language;l={nb:'no',nn:'no',arb:'ar',pes:'fa',cmn:'zh'}[l]||l;if(BIG.includes(l))return l}
  return best||'en';
}
let worker,seq=0;const waiting=new Map(),cache=new Map();
function call(msg,on){
  if(!worker){worker=new Worker(new URL('./worker.js',document.baseURI),{type:'module'});
    worker.onmessage=({data})=>{const w=waiting.get(data.id);if(!w)return;if(data.error){waiting.delete(data.id);w.no(new Error(data.error))}else if(data.out){waiting.delete(data.id);w.ok(data.out)}else w.on(data)};
    worker.onerror=e=>{for(const w of waiting.values())w.no(new Error(e.message||'The translation worker failed to start.'));waiting.clear();worker=null}}
  return new Promise((ok,no)=>{const id=++seq;waiting.set(id,{ok,no,on});worker.postMessage({...msg,id})});
}
export function cancel(){worker?.terminate();worker=null;for(const w of waiting.values())w.no(new Error('Cancelled'));waiting.clear()}
function split(t){
  const seg=[...new Intl.Segmenter(undefined,{granularity:'sentence'}).segment(t)].map(s=>s.segment),out=[];
  for(let s of seg){while(s.length>450){let i=s.lastIndexOf(' ',450);if(i<100)i=450;out.push(s.slice(0,i));s=s.slice(i)}out.push(s)}
  return out;
}
const NONLATIN=new Set('am ar ba be bg bn el fa gu he hi hy ja ka kk km kn ko lo mk ml mn mr my ne or pa ps ru sd si sr ta th uk ur yi zh'.split(' '));
const hasWords=t=>/\p{L}{2}|[\u3040-\u9fff\uac00-\ud7af]/u.test(t)&&!/^\s*(https?:\/\/|www\.)\S+\s*$|^\s*\S+@\S+\.\S+\s*$/.test(t);
/** Translate many strings. Whitespace, numbers, links and emails pass through untouched. */
export async function translateAll(texts,s,t,on=()=>{}){
  if(s===t)return[...texts];
  let parts=texts.map(x=>split(x).map(p=>{const m=p.match(/^(\s*)([\s\S]*?)(\s*)$/);return{a:m[1],b:m[2].replace(/\s+/g,' '),c:m[3],go:hasWords(m[2])&&(NONLATIN.has(s)||/\p{Script=Latin}/u.test(m[2]))}}));
  const key=b=>s+'|'+t+'|'+b,need=[...new Set(parts.flat().filter(p=>p.go&&!cache.has(key(p.b))).map(p=>p.b))];
  if(need.length){
    let cur=need;const steps=route(s,t);
    for(let i=0;i<steps.length;i++)cur=await call({...steps[i],texts:cur},d=>on({...d,step:i+1,steps:steps.length}));
    need.forEach((n,i)=>cache.set(key(n),cur[i]));
  }
  return parts.map(ps=>ps.map(p=>p.a+(p.go?cache.get(key(p.b)):p.b)+p.c).join(''));
}
