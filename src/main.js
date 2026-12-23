import './style.css';
import {h,size,download,okType,dropzone,picker,field,results} from './ui.js';
const $=s=>document.querySelector(s);
const root=document.documentElement;
$('#theme').onclick=()=>{const d=(root.dataset.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'))==='dark'?'light':'dark';root.dataset.theme=d;try{localStorage.theme=d}catch{}};
const find=$('#find');if(find)find.oninput=()=>{const q=find.value.trim().toLowerCase();let n=0;document.querySelectorAll('.cat').forEach(c=>{let k=0;c.querySelectorAll('li').forEach(l=>{const ok=l.textContent.toLowerCase().includes(q);l.hidden=!ok;k+=ok});c.hidden=!k;n+=k});$('#none').hidden=!!n};
if($('#bench'))bench();if($('#tool'))tool($('#tool'));
async function bench(){
  const[{LANGS,langName,detect,translateAll,downloadMB,isRough,cancel},{ACCEPT,translateFile}]=await Promise.all([import('./translate.js'),import('./docs.js')]);
  const from=$('#from'),to=$('#to'),inp=$('#in'),out=$('#out'),go=$('#go'),st=$('#status'),bar=$('#progress'),files=$('#files'),res=$('#fileout');let list=[],busy=false;
  from.append(...LANGS.map(([v,l])=>h('option',{value:v},l)));to.append(...LANGS.map(([v,l])=>h('option',{value:v},l)));
  const nav=navigator.language.slice(0,2);to.value=LANGS.some(l=>l[0]===nav)&&nav!=='en'?nav:/-IN$/i.test(navigator.language)?'hi':'es';
  const src=()=>from.value==='auto'?(inp.value.trim()?detect(inp.value):null):from.value;
  const say=(t,err)=>{st.textContent=t;st.classList.toggle('error',!!err)};
  const refresh=()=>{$('#count').textContent=inp.value.length?inp.value.length.toLocaleString()+' characters':'';go.disabled=!busy&&!list.length&&!inp.value.trim();$('#clear').hidden=!inp.value&&!list.length;$('#bench').classList.toggle('hasfiles',!!list.length);
    files.replaceChildren(...list.map((f,i)=>h('li',{},h('div',{},h('strong',{},f.name),h('span',{},size(f.size))),h('button',{ariaLabel:'Remove '+f.name,disabled:busy,onclick:()=>{list.splice(i,1);refresh()}},'×'))));
    if(busy)return;const s=src();say(s&&s!==to.value?`${from.value==='auto'?'Detected '+langName(s)+'. ':''}First use of this pair downloads about ${downloadMB(s,to.value)} MB, then works from this device.${isRough(s,to.value)?' This language uses a less accurate model, so expect mistakes.':''}`:'')};
  const add=fs=>{const ok=fs.filter(f=>okType(f,ACCEPT));list.push(...ok.slice(0,10-list.length));res.replaceChildren();refresh();if(ok.length<fs.length)say('Some files were skipped because their type is not supported.',true);else if(list.length===10&&ok.length)say('Up to 10 files at a time.')};
  $('#pick').onclick=picker(ACCEPT,true,add);dropzone($('#bench'),add);
  addEventListener('paste',e=>{if(e.clipboardData.files.length){e.preventDefault();add([...e.clipboardData.files])}});
  inp.oninput=refresh;from.onchange=to.onchange=refresh;
  $('#swap').onclick=()=>{const s=src()||'en';from.value=to.value;to.value=s;if(out.textContent&&!list.length){inp.value=out.textContent;out.textContent='';$('#copy').hidden=true}refresh()};
  $('#clear').onclick=()=>{inp.value='';list=[];out.textContent='';res.replaceChildren();$('#copy').hidden=true;refresh()};
  $('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(out.textContent);say('Copied.')}catch{say('Copying was blocked by the browser.',true)}};
  const on=pre=>d=>{if(d.total){bar.hidden=false;bar.max=d.total;bar.value=d.load;say(`${pre}Downloading language model${d.steps>1?` ${d.step} of ${d.steps}`:''}: ${size(d.load)} of ${size(d.total)}`)}else if(d.ready){bar.removeAttribute('value');say(pre+'Translating…')}else if(d.done){bar.hidden=false;bar.max=d.count;bar.value=d.done;say(pre+`Translating: ${d.done} of ${d.count}`)}else if(d.note)say(pre+d.note)};
  go.onclick=async()=>{
    if(busy){cancel();return}busy=true;go.textContent='Stop';refresh();bar.hidden=false;bar.removeAttribute('value');say('Starting…');let end='',err=false;
    try{
      if(list.length){const done=[];for(const[i,f]of list.entries()){const pre=list.length>1?`${f.name} (${i+1} of ${list.length}). `:'';try{done.push(await translateFile(f,from.value,to.value,on(pre)))}catch(e){if(e.message==='Cancelled')throw e;err=true;end+=`${f.name}: ${e.message} `}res.replaceChildren(results(done))}end||='Done. Check names, dates and figures before you rely on it.'}
      else{const s=src();if(s===to.value)throw new Error(`This is already ${langName(s)}. Choose another target language.`);out.textContent=(await translateAll([inp.value],s,to.value,on('')))[0];out.lang=to.value;out.dir='auto';$('#copy').hidden=false;end=`${langName(s)} to ${langName(to.value)}, translated on this device.${isRough(s,to.value)?' This pair is less accurate, so check it carefully.':''}`}
    }catch(e){err=e.message!=='Cancelled';end=err?(/fetch|network|load/i.test(e.message)?'The language model could not be downloaded. Check your connection and try again.':e.message):'Stopped.'}
    busy=false;go.textContent='Translate';bar.hidden=true;refresh();say(end,err);
  };
  inp.onkeydown=e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter'&&!go.disabled&&!busy)go.click()};refresh();
}
async function tool(el){
  const id=el.dataset.id,{TOOLS}=await import('./tools.js'),t=TOOLS.find(t=>t.id===id);
  if(t.visual)return(await import('./editor.js')).mountVisual(el,id);
  let list=[];const msg=h('div',{role:'status',className:'msg'}),ul=h('ul',{className:'files'}),fs=t.opts.map(o=>[o.k,field(o)]),go=h('button',{className:'primary',disabled:true},t.name),label=t.accept.replaceAll(',',', ').replaceAll('.','').toUpperCase();
  const add=async n=>{const ok=n.filter(f=>okType(f,t.accept));if(!ok.length){msg.replaceChildren(h('p',{className:'error'},`Choose ${label} files.`));return}list=t.multi?[...list,...ok]:[ok[0]];msg.replaceChildren();draw();if(t.prefill)try{const p=await t.prefill(list[0]);fs.forEach(([k,f])=>p[k]!=null&&f.set(p[k]))}catch(e){msg.replaceChildren(h('p',{className:'error'},e.message))}};
  const pick=picker(t.accept,!!t.multi,add),z=h('div',{className:'drop'},h('h2',{},`Drop ${t.multi?'files':'a file'} here`),h('p',{},label+'. Processed on this device, never uploaded.'),h('button',{onclick:pick},t.multi?'Choose files':'Choose file'));dropzone(el,add);
  const mv=(a,b)=>{list.splice(b,0,...list.splice(a,1));draw()};
  const draw=()=>{go.disabled=!list.length;ul.replaceChildren(...list.map((f,i)=>h('li',{},h('div',{},h('strong',{},f.name),h('span',{},size(f.size))),t.order&&h('button',{ariaLabel:'Move up '+f.name,disabled:!i,onclick:()=>mv(i,i-1)},'↑'),t.order&&h('button',{ariaLabel:'Move down '+f.name,disabled:i===list.length-1,onclick:()=>mv(i,i+1)},'↓'),h('button',{ariaLabel:'Remove '+f.name,onclick:()=>{list.splice(i,1);draw()}},'×'))))};
  go.onclick=async()=>{go.disabled=true;msg.replaceChildren('Working…');try{const o=Object.fromEntries(fs.map(([k,f])=>[k,f.get()]));msg.replaceChildren(results(await t.run(list,o,s=>msg.textContent=s)))}catch(e){msg.replaceChildren(h('p',{className:'error'},/WinAnsi/.test(e.message)?'This font only supports Latin characters.':e.message))}go.disabled=!list.length};
  el.replaceChildren(h('div',{className:'split'},h('div',{},z,ul),h('div',{className:'options'},fs.map(f=>f[1].el),t.flat&&h('p',{className:'fine'},'Pages become images, so text in the result cannot be selected.'),go,msg)));
}
