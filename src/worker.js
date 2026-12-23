import {pipeline,env,Tensor} from '@huggingface/transformers';
env.allowLocalModels=false;
let loaded={};
self.onmessage=async({data:{id,model,texts,src,tgt,prefix}})=>{
  try{
    if(!loaded[model]){
      for(const k in loaded){await (await loaded[k]).dispose?.();delete loaded[k]}
      const sizes={};
      loaded[model]=pipeline('translation','Xenova/'+model,{dtype:'q8',device:'wasm',progress_callback:p=>{
        if(p.status==='progress'&&p.total){sizes[p.file]=[p.loaded,p.total];const v=Object.values(sizes);
          postMessage({id,load:v.reduce((a,x)=>a+x[0],0),total:v.reduce((a,x)=>a+x[1],0)})}}});
      loaded[model].catch(()=>delete loaded[model]);
    }
    const p=await loaded[model];postMessage({id,ready:true});
    const out=[];
    for(let i=0;i<texts.length;i+=4){
      if(prefix){
        // Multilingual OPUS models take the target language as one leading token.
        const lead=p.tokenizer.convert_tokens_to_ids?.([prefix])?.[0]??p.tokenizer.get_vocab().get(prefix);
        if(lead==null)throw new Error('This language is missing from the model.');
        const ids=[lead,...p.tokenizer.encode(texts[i])].map(BigInt),n=[1,ids.length];
        const r=await p.model.generate({inputs:new Tensor('int64',ids,n),attention_mask:new Tensor('int64',ids.map(()=>1n),n),max_new_tokens:Math.min(400,40+texts[i].length)});
        out.push(p.tokenizer.batch_decode(r,{skip_special_tokens:true})[0]);
        postMessage({id,done:out.length,count:texts.length});i-=3;continue;
      }
      const b=texts.slice(i,i+4);
      const opt={max_new_tokens:Math.min(400,40+Math.max(...b.map(t=>t.length))),...(src?{src_lang:src,tgt_lang:tgt}:{})};
      const r=await p(b,opt);
      out.push(...r.flat().map(x=>x.translation_text));
      postMessage({id,done:out.length,count:texts.length});
    }
    postMessage({id,out});
  }catch(e){postMessage({id,error:String(e?.message||e)})}
};
