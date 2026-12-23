// IndicTrans2 text preparation and decoding, independent of where the model files come from.
// Every Indian script except Arabic, Ol Chiki and Latin is mapped onto Devanagari for the model, then mapped back.
export const INDIC={as:'asm_Beng',bn:'ben_Beng',brx:'brx_Deva',doi:'doi_Deva',gu:'guj_Gujr',hi:'hin_Deva',kn:'kan_Knda',ks:'kas_Arab',kok:'gom_Deva',mai:'mai_Deva',ml:'mal_Mlym',mni:'mni_Beng',mr:'mar_Deva',ne:'npi_Deva',or:'ory_Orya',pa:'pan_Guru',sa:'san_Deva',sat:'sat_Olck',sd:'snd_Arab',ta:'tam_Taml',te:'tel_Telu',ur:'urd_Arab'};
const BASE={Deva:0x900,Beng:0x980,Guru:0xa00,Gujr:0xa80,Orya:0xb00,Taml:0xb80,Telu:0xc00,Knda:0xc80,Mlym:0xd00};
function shift(s,from,to){
  if(from==null||to==null||from===to)return s;
  return[...s].map(ch=>{const c=ch.codePointAt(0);let o=c-from;if(o<0||o>0x6f||o===0x64||o===0x65)return ch;
    // Tamil has one letter for each row of stops; aspirated and voiced letters fall back to it.
    if(to===BASE.Taml&&o>=0x15&&o<=0x28&&o!==0x1c){const k=(o-0x15)%5;if(k!==0&&k!==4)o-=k}
    return String.fromCodePoint(to+o)}).join('');
}
const DIGITS=[0x966,0x9e6,0xa66,0xae6,0xb66,0xbe6,0xc66,0xce6,0xd66,0x660,0x6f0,0x1c50];
const ascii=s=>s.replace(/\p{Nd}/gu,c=>{const p=c.codePointAt(0),b=DIGITS.find(b=>p>=b&&p<b+10);return b?String(p-b):c});
const CHILLU={'\u0d23\u0d4d\u200d':'\u0d7a','\u0d28\u0d4d\u200d':'\u0d7b','\u0d30\u0d4d\u200d':'\u0d7c','\u0d32\u0d4d\u200d':'\u0d7d','\u0d33\u0d4d\u200d':'\u0d7e','\u0d15\u0d4d\u200d':'\u0d7f','\u09a4\u09cd\u200d':'\u09ce'};
const KEEP=[/₹\s?\d[\d,.]*\d|₹\s?\d/g,/[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}/g,/\b(?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}(?:\/[\w/?#&=%.-]*)?/gi,/\d+(?:[-/.,:'+]\d+)+|~?\d+(?:\.\d+)?\s?%/g,/[A-Za-z0-9]*[#@]\w+/g];
export function prepare(text,src,tgt,protect=true){
  let s=text.normalize('NFC').replace(/[\u0d23\u0d28\u0d30\u0d32\u0d33\u0d15\u09a4][\u0d4d\u09cd]\u200d/g,m=>CHILLU[m]||m).replace(/[\u200b-\u200d\u2060\ufeff\r]/g,'');
  s=ascii(s).replace(/[`´‘‚’]/g,"'").replace(/[„“”«»]/g,'"').replace(/[–—]/g,'-').replace(/…/g,'...').replace(/(?<![A-Za-z])(?:Rs\.?|INR)\s*(?=\d)/g,'₹').replace(/\s+/g,' ').trim();
  const kept=[];
  if(protect)for(const re of KEEP)s=s.replace(re,m=>{if((m[0]!=='₹'&&m.replace(/[^\p{L}\p{N}]/gu,'').length<3)||/^<?ID\d+>?$/.test(m))return m;kept.push(m);return`<ID${kept.length}>`});
  // Separate punctuation, but keep 1,500 and 3.5 whole.
  s=s.replace(/([^\p{L}\p{M}\p{N}\s.,'\-])/gu,' $1 ').replace(/,(?!\d)|(?<!\d),/g,' , ').replace(/(\.{2,})/g,' $1 ');
  if(src==='eng_Latn')s=s.replace(/(?<![.\s])\.(?=\s*$|\s+["')\]]*\s*$)/,' .').replace(/(\p{L})'(\p{L})/gu,"$1 '$2").replace(/(^|\s)'(?=\p{L})(?!(s|t|re|ve|ll|d|m)\b)/gu,"$1' ").replace(/'(?=\s|$)/g," '");
  else s=s.replace(/(?<!\d)\.|\.(?!\d)/g,' . ').replace(/(?<!\d)-|-(?!\d)/g,' - ').replace(/'/g," ' ");
  s=s.replace(/\s+/g,' ').trim();
  return{text:`${src} ${tgt} ${shift(s,BASE[src.slice(4)],BASE.Deva)}`,kept};
}
/** Returns null when a protected number, link or address went missing, so the caller can retry without protection. */
export function finish(out,tgt,kept,quoted=true){
  let s=out,seen=new Set();
  if(kept.length){s=s.replace(/[<[]\s*[^<>[\]\d]{1,14}?\s*(\d+)\s*[>\]]/g,(m,n)=>{if(!kept[n-1])return m;seen.add(+n);return kept[n-1]});if(seen.size<kept.length)return null}
  if(tgt.endsWith('Arab'))s=s.replace(/ ([؟۔،])/g,'$1');
  if(tgt==='ory_Orya')s=s.replace(/ଯ଼/g,'ୟ');
  s=shift(s,BASE.Deva,BASE[tgt.slice(4)]);
  // Bengali and Assamese apostrophes come out of the model as a lone double quote.
  if(!quoted)s=s.replace(/(\p{L}|\p{M}) ?" ?(?=\p{L})/gu,"$1'").replace(/ ?" ?/g,' ');
  let open=false;s=s.replace(/ ?" ?/g,()=>(open=!open)?' "':'" ');
  s=s.replace(/\s+([,.!?;:%)\]}।॥])/g,'$1').replace(/([([{])\s+/g,'$1').replace(/(\p{L}|\p{M}|\d) ([-/]) (?=\p{L}|\d)/gu,'$1$2').replace(/ '\s?(s|t|re|ve|ll|d|m)\b/g,"'$1").replace(/n 't\b/g,"n't");
  return s.replace(/"\s+([,.!?;:।])/g,'"$1').replace(/\s+/g,' ').trim();
}
/** ort: an onnxruntime build. f: {enc, dec, past} sessions, {src, tgt} tokenizers and meta. */
export function engine(ort,f){
  const I=(a,d)=>new ort.Tensor('int64',BigInt64Array.from(a,BigInt),d),layers=(f.dec.outputNames.length-1)/4;
  const first=f.dec.outputNames,next=f.past.outputNames.filter((n,i)=>i===0||(i-1)%4<2);
  async function run(text,limit){
    const ids=f.src.encode(text).ids.map(i=>i<f.meta.src_dict_size?i:f.meta.unk_id).slice(-256),mask=I(ids.map(()=>1),[1,ids.length]);
    const enc=await f.enc.run({input_ids:I(ids,[1,ids.length]),attention_mask:mask}),h=enc[f.enc.outputNames[0]];
    let r=await f.dec.run({input_ids:I([2],[1,1]),encoder_hidden_states:h,encoder_attention_mask:mask}),kv={},out=[];
    for(let i=0;i<layers;i++)['decoder.key','decoder.value','encoder.key','encoder.value'].forEach((k,j)=>kv[`past_key_values.${i}.${k}`]=r[first[1+i*4+j]]);
    for(let step=0;step<limit;step++){
      const L=r[first[0]]??r[next[0]],v=L.dims[2],d=L.data,o=d.length-v,m=out.length;let best=3,b=-Infinity;
      // Stop loops: never write the same four tokens twice in a row.
      let ban=-1;if(m>=7&&[1,2,3].every(q=>out[m-q]===out[m-q-4]))ban=out[m-4];
      for(let i=0;i<v;i++)if(d[o+i]>b&&i!==ban){b=d[o+i];best=i}
      if(best===2)break;out.push(best);
      r=await f.past.run({input_ids:I([best],[1,1]),encoder_attention_mask:mask,...kv},next);
      for(let i=0;i<layers;i++){kv[`past_key_values.${i}.decoder.key`]=r[next[1+i*2]];kv[`past_key_values.${i}.decoder.value`]=r[next[2+i*2]]}
    }
    return f.tgt.decode(out.map(i=>i<f.meta.tgt_dict_size?i:f.meta.unk_id),{skip_special_tokens:true});
  }
  // The model sometimes writes 330,000 as 330, 000. Restore any figure to the way the source wrote it.
  const figures=(r,text)=>{
    // A label's colon can come back as the look-alike visarga sign.
    let colons=(ascii(text).match(/:(?=\s|$)/g)||[]).length-(r.match(/:(?=\s|$)/g)||[]).length;r=r.replace(/[\u0903\u0983\u0a83\u0b03\u0b83\u0c03\u0c83\u0d03](?=\s|$)/g,m=>colons-->0?':':m);
    for(const n of new Set(ascii(text).match(/\d+(?:[-/.,:]\d+)+/g)||[]))r=r.replace(new RegExp(n.split(/([-/.,:])/).map((x,i)=>i%2?`\\s*\\${x}\\s*`:`(?<!\\d)${x}(?!\\d)`).join(''),'g'),n);return r};
  return async(text,src,tgt)=>{
    const lim=Math.min(250,30+text.length),q=/["„“”«»]/.test(text);let p=prepare(text,src,tgt),r=finish(await run(p.text,lim),tgt,p.kept,q);
    if(r===null){p=prepare(text,src,tgt,false);r=finish(await run(p.text,lim),tgt,[],q)}
    return figures(r,text);
  };
}
