import {francAll} from 'franc-min';
import {INDIC} from './indic.js';
const BIG='af am ar ast az ba be bg bn br bs ca ceb cs cy da de el en es et fa ff fi fr fy ga gd gl gu ha he hi hr ht hu hy id ig ilo is it ja jv ka kk km kn ko lb lg ln lo lt lv mg mk ml mn mr ms my ne nl no ns oc or pa pl ps pt ro ru sd si sk sl so sq sr ss su sv sw ta th tl tn tr uk ur uz vi wo xh yi yo zh zu'.split(' ');
const dn=new Intl.DisplayNames('en',{type:'language'});
const NAME={ns:'Northern Sotho',mni:'Manipuri',brx:'Bodo',bn:'Bengali',doi:'Dogri',mai:'Maithili',sa:'Sanskrit',ks:'Kashmiri',kok:'Konkani',sat:'Santali',or:'Odia'};
export const LANGS=[...new Set([...BIG,...Object.keys(INDIC)])].map(c=>[c,NAME[c]||dn.of(c)]).sort((a,b)=>a[1].localeCompare(b[1]));
export const langName=c=>LANGS.find(l=>l[0]===c)?.[1]||c;
const TO=new Set('ar cs da de es et fi fr hi hu id it ja ko nl pl ru sv th uk vi zh af xh'.split(' '));
const FROM=new Set('af ar cs da de es fi fr hi hu id it nl ro ru sv uk vi xh zh'.split(' '));
const DIRECT=new Set('de-es de-fr es-de es-fr es-it es-ru fr-de fr-es fr-ru it-es it-fr nl-fr ru-es ru-fr ru-uk uk-ru'.split(' '));
const toEn=s=>s==='tr'?{model:'opus-mt-tc-big-tr-en'}:s==='pt'||s==='ro'?{model:'opus-mt-ROMANCE-en'}:TO.has(s)?{model:`opus-mt-${s}-en`}:null;
const fromEn=t=>t==='pt'?{model:'opus-mt-en-ROMANCE',prefix:'>>pt<<'}:FROM.has(t)?{model:`opus-mt-en-${t}`}:null;
export function route(s,t){
  // Indian languages go through English with IndicTrans2; the other side uses whichever model knows it.
  if(INDIC[s]||INDIC[t]){
    const a=s==='en'?null:INDIC[s]?{model:'indic-in',src:INDIC[s],tgt:'eng_Latn'}:toEn(s)||{model:'m2m100_418M',src:s,tgt:'en'};
    const b=t==='en'?null:INDIC[t]?{model:'indic-out',src:'eng_Latn',tgt:INDIC[t]}:fromEn(t)||{model:'m2m100_418M',src:'en',tgt:t};
    return[a,b].filter(Boolean);
  }
  if(DIRECT.has(s+'-'+t))return[{model:`opus-mt-${s}-${t}`}];
  const a=s==='en'?[]:[toEn(s)],b=t==='en'?[]:[fromEn(t)],r=[...a,...b];
  return r.every(Boolean)?r:[{model:'m2m100_418M',src:s,tgt:t}];
}
export const downloadMB=(s,t)=>route(s,t).reduce((n,r)=>n+(r.model==='indic-out'?310:r.model==='indic-in'?265:r.model.startsWith('m2m')?640:r.model.includes('big')?240:110),0);
export async function isReady(s,t){try{const urls=[];for(const n of await caches.keys())for(const r of await(await caches.open(n)).keys())urls.push(r.url);
  return route(s,t).every(r=>r.model.startsWith('indic')?urls.some(u=>u.includes(r.model==='indic-out'?'en-indic-dist':'indic-en-dist')&&u.endsWith('decoder_shared.onnx.data')):urls.some(u=>u.includes('/'+r.model+'/')&&/decoder.*onnx/.test(u))&&urls.some(u=>u.includes('/'+r.model+'/')&&/encoder.*onnx/.test(u)))}catch{return false}}
export const isRough=(s,t)=>route(s,t).some(r=>r.model.startsWith('m2m'));
const SHORT={en:'hello hi good morning evening night thanks thank please yes no name date address signature total amount invoice receipt agreement lease rent payment due page letter notice public pay your my we our',de:'hallo guten morgen tag abend danke bitte ja nein datum adresse unterschrift betrag rechnung nummer vertrag miete zahlung seite brief gesamt wir',es:'hola buenos buenas días dias tardes noches gracias favor sí fecha dirección firma importe factura número contrato alquiler pago página carta nombre amigo dónde está',fr:'bonjour bonsoir merci oui non nom adresse montant facture numéro contrat loyer paiement lettre tout monde voudrais nous',it:'ciao buongiorno buonasera grazie sì nome data indirizzo firma importo fattura numero contratto affitto pagamento pagina lettera tutti',pt:'olá bom boa dia tarde noite obrigado obrigada sim não nome endereço assinatura valor fatura contrato aluguel pagamento página carta',nl:'hallo goedemorgen goedendag dank bedankt alstublieft ja nee naam datum adres handtekening bedrag factuur nummer huur betaling pagina brief allemaal wij'};
export function detect(text){
  const s=text.slice(0,3000);
  for(const[re,c]of[[/[\u3040-\u30ff]/,'ja'],[/[\uac00-\ud7af]/,'ko'],[/[\u4e00-\u9fff]/,'zh'],[/[\u0e00-\u0e7f]/,'th'],[/[\u0370-\u03ff]/,'el'],[/[\u0590-\u05ff]/,'he']])if((s.match(new RegExp(re,'g'))||[]).length>s.length*.15)return c;
  // Scripts used by one language settle it; shared scripts need a closer look.
  const share=re=>(s.match(re)||[]).length>s.length*.15,has=(...w)=>{const t=new Set(s.match(/[\p{L}\p{M}]+/gu)||[]);return w.filter(x=>t.has(x)).length};
  for(const[re,c]of[[/[\u0b80-\u0bff]/g,'ta'],[/[\u0c00-\u0c7f]/g,'te'],[/[\u0c80-\u0cff]/g,'kn'],[/[\u0d00-\u0d7f]/g,'ml'],[/[\u0a80-\u0aff]/g,'gu'],[/[\u0a00-\u0a7f]/g,'pa'],[/[\u0b00-\u0b7f]/g,'or'],[/[\u1c50-\u1c7f]/g,'sat']])if(share(re))return c;
  if(share(/[\u0980-\u09ff]/g))return/[ৰৱ]/.test(s)?'as':'bn';
  if(share(/[\u0900-\u097f]/g)){const n={hi:has('है','हैं','का','की','के','में','और','से','को','पर','था','करें','नहीं'),mr:has('आहे','आहेत','आणि','चा','ची','चे','मध्ये','नाही','हा','ही','करा','होते','या')+(/ळ/.test(s)?1:0),ne:has('छ','छन्','को','र','मा','हो','गर्नुहोस्','लाई','भएको','छैन')+(/(मा|को|लाई|हरू)(?=\s|।|$)/.test(s)?1:0)};return Object.entries(n).sort((a,b)=>b[1]-a[1])[0][0]}
  if(/[ٹڈڑےں]/.test(s))return'ur';
  const words=s.toLowerCase().match(/\p{L}+/gu)||[];
  const W={en:'the and of to is in for with this that you are on',de:'der die das und ist nicht ein eine mit für den von zu ich sie',es:'el la los las de que y en un una por con para es',fr:'le la les des et est un une dans pour que vous je du',it:'il lo gli di che è un una per con della sono non',pt:'o os as do da que e em um uma para com não é',nl:'de het een en van is niet dat op te met voor'};
  let best='',n=0;for(const k in W){const set=new Set(W[k].split(' '));const c=words.filter(w=>set.has(w)).length;if(c>n){n=c;best=k}}
  if(n&&n>=words.length*.15)return best;
  const all=francAll(s,{minLength:3});
  // Letter statistics mislead on a few Latin-script words, so short text is judged by everyday and document words.
  if(words.join('').length<120&&/^[\u0000-\u024f\u1e00-\u1eff\s\p{P}\p{S}]*$/u.test(s)){let top='',m=0;for(const k in W){const f=W[k].split(' '),d=SHORT[k].split(' '),c=words.reduce((n,w)=>n+(d.includes(w)?2:f.includes(w)?1:0),0);if(c>m){m=c;top=k}}
    if(m)return top;if(!/[^\u0000-\u007f\u2010-\u203a₹€£]/.test(s))return'en'}
  for(const[c]of all){if(c==='und')break;let l=new Intl.Locale(c).language;l={nb:'no',nn:'no',arb:'ar',pes:'fa',cmn:'zh'}[l]||l;if(BIG.includes(l))return l}
  return best||'en';
}
const workers={};let seq=0;const waiting=new Map(),cache=new Map();
function call(msg,on){
  const file=msg.model.startsWith('indic')?'indic-worker.js':'worker.js';let worker=workers[file];
  if(!worker){worker=workers[file]=new Worker(new URL(file,document.baseURI),{type:'module'});
    worker.onmessage=({data})=>{const w=waiting.get(data.id);if(!w)return;if(data.error){waiting.delete(data.id);w.no(new Error(data.error))}else if(data.out){waiting.delete(data.id);w.ok(data.out)}else w.on(data)};
    worker.onerror=e=>{for(const w of waiting.values())w.no(new Error(e.message||'The translation worker failed to start.'));waiting.clear();delete workers[file]}}
  return new Promise((ok,no)=>{const id=++seq;waiting.set(id,{ok,no,on});worker.postMessage({...msg,id})});
}
export function cancel(){for(const k in workers){workers[k].terminate();delete workers[k]}for(const w of waiting.values())w.no(new Error('Cancelled'));waiting.clear()}
function split(t){
  const seg=[...new Intl.Segmenter(undefined,{granularity:'sentence'}).segment(t)].map(s=>s.segment),out=[];
  for(let s of seg){while(s.length>450){let i=s.lastIndexOf(' ',450);if(i<100)i=450;out.push(s.slice(0,i));s=s.slice(i)}out.push(s)}
  return out;
}
const NONLATIN=new Set('am ar ba be bg bn el fa gu he hi hy ja ka kk km kn ko lo mk ml mn mr my ne or pa ps ru sd si sr ta te th uk ur yi zh as brx doi ks kok mai mni sa sat'.split(' '));
const hasWords=t=>/[\p{L}\p{M}]{2}|[\u3040-\u9fff\uac00-\ud7af]/u.test(t)&&!/^\s*(https?:\/\/|www\.)\S+\s*$|^\s*\S+@\S+\.\S+\s*$/.test(t);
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
