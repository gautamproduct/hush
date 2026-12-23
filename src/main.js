import './style.css';
import {h,size,okType,dropzone,picker,field,results,thumb} from './ui.js';
import {toolIcon} from './icons.js';
import {doc} from './demo.js';
import SAMPLE from './sample.json';
const $=s=>document.querySelector(s);
const root=document.documentElement;
$('#theme').onclick=()=>{const d=(root.dataset.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'))==='dark'?'light':'dark';root.dataset.theme=d;try{localStorage.theme=d}catch{}};
const find=$('#find');if(find)find.oninput=()=>{const q=find.value.trim().toLowerCase();let n=0;document.querySelectorAll('.cat').forEach(c=>{let k=0;c.querySelectorAll('li').forEach(l=>{const ok=l.textContent.toLowerCase().includes(q);l.hidden=!ok;k+=ok});c.hidden=!k;n+=k});$('#none').hidden=!!n};
const chips=$('#cats');if(chips)chips.onclick=e=>{const b=e.target.closest('button');if(!b)return;chips.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));document.querySelectorAll('.cat').forEach(c=>c.classList.toggle('off',!!b.dataset.c&&c.dataset.c!==b.dataset.c))};
const pair=$('#pair');if(pair){const r=pair.querySelector('input');r.oninput=()=>pair.style.setProperty('--x',r.value+'%');$('#demotabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;$('#demotabs').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));pair.querySelector('.after').innerHTML=doc(SAMPLE[b.dataset.l],b.dataset.l);$('#lab').textContent=b.textContent}}
const sweep=()=>{if(!pair)return;const r=pair.querySelector('input'),t0=performance.now(),f=t=>{const k=Math.min(1,(t-t0)/1200),v=85-50*(1-(1-k)**3);r.value=v;pair.style.setProperty('--x',v+'%');if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)};
if('IntersectionObserver'in window&&!matchMedia('(prefers-reduced-motion:reduce)').matches){root.classList.add('anim');const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add('in');if(x.target.classList.contains('demo'))sweep();io.unobserve(x.target)}}),{rootMargin:'0px 0px -6% 0px'});document.querySelectorAll('main>section').forEach(s=>io.observe(s))}
if($('#bench'))bench();if($('#tool'))tool($('#tool'));
const pics=new WeakMap(),pic=f=>{if(!pics.has(f))pics.set(f,thumb(f.name,f));return pics.get(f)};
async function bench(){
  const[{LANGS,langName,detect,translateAll,downloadMB,isRough,isReady,cancel},{ACCEPT,translateFile},{INDIC}]=await Promise.all([import('./translate.js'),import('./docs.js'),import('./indic.js')]);
  const fromB=$('#from'),toB=$('#to'),inp=$('#in'),out=$('#out'),go=$('#go'),st=$('#status'),bar=$('#progress'),files=$('#files'),res=$('#fileout');let list=[],busy=false;
  const panel=$('#langs'),search=$('#lsearch'),lists=$('#llists');let side=null;
  const native=c=>{try{const n=new Intl.DisplayNames(c,{type:'language',fallback:'none'}).of(c);return n&&n.toLowerCase()!==langName(c).toLowerCase()?n:''}catch{return''}},NAT=Object.fromEntries(LANGS.map(([c])=>[c,native(c)]));
  let recent=[];try{recent=JSON.parse(localStorage.recent||'[]').filter(c=>LANGS.some(l=>l[0]===c))}catch{}
  const state=(btn,v)=>{let cur=v;const paint=()=>btn.replaceChildren(h('b',{},cur==='auto'?(innerWidth<480?'Detect':'Detect language'):langName(cur)),NAT[cur]&&h('span',{lang:cur},NAT[cur])||'');paint();return{get value(){return cur},set value(x){cur=x;paint()}}};
  const shut=()=>{if(!side)return;const b=side==='from'?fromB:toB;panel.hidden=true;fromB.setAttribute('aria-expanded',false);toB.setAttribute('aria-expanded',false);side=null;b.focus()};
  const choose=c=>{(side==='from'?from:to).value=c;if(demo){demo=false;out.textContent=''}if(c!=='auto'){recent=[c,...recent.filter(x=>x!==c)].slice(0,5);try{localStorage.recent=JSON.stringify(recent)}catch{}}shut();refresh()};
  const drawLangs=()=>{const q=search.value.trim().toLowerCase(),cur=(side==='from'?from:to).value,hit=([c,n])=>!q||n.toLowerCase().includes(q)||NAT[c].toLowerCase().includes(q)||c===q,opt=c=>h('button',{type:'button','aria-current':c===cur?'true':null,onclick:()=>choose(c)},c==='auto'?'Detect language':langName(c),NAT[c]&&h('span',{lang:c},NAT[c])),grp=(t,cs)=>cs.length&&h('section',{},h('h3',{},t),h('div',{},cs.map(opt)));
    const g=[!q&&grp('Recent',[...(side==='from'?['auto']:[]),...recent]),grp('Indian languages',LANGS.filter(l=>INDIC[l[0]]&&hit(l)).map(l=>l[0])),grp(q?'Other languages':'All other languages',LANGS.filter(l=>!INDIC[l[0]]&&hit(l)).map(l=>l[0]))].filter(Boolean);lists.replaceChildren(...(g.length?g:[h('p',{className:'fine'},'No language matches that spelling.')]))};
  const openL=w=>{if(side===w){shut();return}if(busy)return;side=w;panel.hidden=false;fromB.setAttribute('aria-expanded',w==='from');toB.setAttribute('aria-expanded',w==='to');search.value='';search.placeholder=w==='from'?'Translate from…':'Translate to…';drawLangs();lists.scrollTop=0;search.focus({preventScroll:true})};
  fromB.onclick=()=>openL('from');toB.onclick=()=>openL('to');search.oninput=drawLangs;
  panel.onkeydown=e=>{const o=[...lists.querySelectorAll('button')],i=o.indexOf(document.activeElement);if(e.key==='Escape')shut();else if(e.key==='Enter'&&document.activeElement===search&&search.value.trim()&&o[0]){e.preventDefault();o[0].click()}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();(o[i+(e.key==='ArrowDown'?1:-1)]||search).focus()}};
  document.addEventListener('pointerdown',e=>{if(side&&!e.target.closest?.('#langs,.langbar')){panel.hidden=true;fromB.setAttribute('aria-expanded',false);toB.setAttribute('aria-expanded',false);side=null}});
  const nav=navigator.language.slice(0,2);const from=state(fromB,'auto'),to=state(toB,recent.find(c=>c!=='en')||(LANGS.some(l=>l[0]===nav)&&nav!=='en'?nav:/-IN$/i.test(navigator.language)?'hi':'es'));
  const src=()=>from.value==='auto'?(inp.value.trim()?detect(inp.value):null):from.value;
  const say=(t,err)=>{st.textContent=t;st.classList.toggle('error',!!err)};
  const refresh=()=>{$('#count').textContent=inp.value.length?inp.value.length.toLocaleString()+' characters':'';go.disabled=!busy&&!list.length&&!inp.value.trim();$('#clear').hidden=!inp.value&&!list.length;$('#bench').classList.toggle('hasfiles',!!list.length);
    files.replaceChildren(...list.map((f,i)=>h('li',{},pic(f),h('div',{},h('strong',{},f.name),h('span',{},size(f.size))),h('button',{className:'x',ariaLabel:'Remove '+f.name,disabled:busy,onclick:()=>{list.splice(i,1);refresh()}},'×'))));
    if(!busy)hint()};
  let demo=false,turn=0;const hint=async()=>{const s=src(),k=++turn;if(demo){say('An example. Click the text to write your own, or add a document.');return}if(!s||s===to.value){say(list.length?'Ready to translate. The language is detected from each file.':'');return}
    const pre=from.value==='auto'?'Detected '+langName(s)+'. ':'',ok=await isReady(s,to.value);if(k!==turn||busy)return;say(pre+(ok?'This pair is saved on your device and works offline.':`First use downloads ${downloadMB(s,to.value)} MB, then this pair works offline.`)+(isRough(s,to.value)?' It uses a less accurate model, so expect mistakes.':''))};
  const add=fs=>{undemo();const ok=fs.filter(f=>okType(f,ACCEPT));list.push(...ok.slice(0,10-list.length));res.replaceChildren();refresh();if(ok.length<fs.length)say('Some files were skipped because their type is not supported.',true);else if(list.length===10&&ok.length)say('Up to 10 files at a time.')};
  $('#pick').onclick=picker(ACCEPT,true,add);dropzone($('#bench'),add);
  addEventListener('paste',e=>{if(e.clipboardData.files.length){e.preventDefault();add([...e.clipboardData.files])}});
  if(!recent.length&&!inp.value){demo=true;to.value='hi';inp.value='Please pay the pending rent of ₹18,500 before 5 January. If it is late, a charge of ₹500 will be added.';out.textContent='कृपया 5 जनवरी से पहले ₹18,500 के लंबित किराए का भुगतान करें। यदि देर हो जाती है, तो ₹500 का शुल्क जोड़ा जाएगा।';out.lang='hi'}
  const undemo=()=>{if(!demo)return;demo=false;inp.value='';out.textContent='';refresh()};inp.addEventListener('focus',undemo);
  inp.oninput=refresh;document.querySelectorAll('[data-try]').forEach(b=>b.onclick=()=>{demo=false;list=[];res.replaceChildren();out.textContent='';inp.value=b.dataset.try;from.value='auto';if(to.value==='en')to.value='hi';refresh();inp.focus()});
  $('#swap').onclick=()=>{demo=false;const s=src()||'en';from.value=to.value;to.value=s;if(out.textContent&&!list.length){inp.value=out.textContent;out.textContent='';$('#copy').hidden=true}refresh()};
  $('#clear').onclick=()=>{demo=false;inp.value='';list=[];out.textContent='';res.replaceChildren();$('#copy').hidden=true;refresh()};
  $('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(out.textContent);say('Copied.')}catch{say('Copying was blocked by the browser.',true)}};
  const on=pre=>d=>{if(d.total){bar.hidden=false;bar.max=d.total;bar.value=d.load;say(`${pre}Downloading language model${d.steps>1?` ${d.step} of ${d.steps}`:''}: ${size(d.load)} of ${size(d.total)}`)}else if(d.ready){bar.removeAttribute('value');say(pre+'Translating…')}else if(d.done){bar.hidden=false;bar.max=d.count;bar.value=d.done;say(pre+`Translating: ${d.done} of ${d.count}`)}else if(d.note)say(pre+d.note)};
  go.onclick=async()=>{
    if(busy){cancel();return}demo=false;busy=true;turn++;go.textContent='Stop';$('#bench').classList.add('busy');out.textContent='';refresh();bar.hidden=false;bar.removeAttribute('value');say('Starting…');let end='',err=false;
    try{
      if(list.length){const done=[];for(const[i,f]of list.entries()){const pre=list.length>1?`${f.name} (${i+1} of ${list.length}). `:'';try{done.push(await translateFile(f,from.value,to.value,on(pre)))}catch(e){if(e.message==='Cancelled')throw e;err=true;end+=`${f.name}: ${e.message} `}res.replaceChildren(results(done))}end||='Done. Check names, dates and figures before you rely on it.'}
      else{const s=src();if(s===to.value)throw new Error(`This is already ${langName(s)}. Choose another target language.`);out.textContent=(await translateAll([inp.value],s,to.value,on('')))[0];out.lang=to.value;out.dir='auto';$('#copy').hidden=false;end=`${langName(s)} to ${langName(to.value)}, translated on this device.${isRough(s,to.value)?' This pair is less accurate, so check it carefully.':''}`}
    }catch(e){err=e.message!=='Cancelled';end=err?(/fetch|network|load/i.test(e.message)?'The language model could not be downloaded. Check your connection and try again.':e.message):'Stopped.'}
    busy=false;go.textContent='Translate';$('#bench').classList.remove('busy');bar.hidden=true;refresh();turn++;say(end,err);
  };
  inp.onkeydown=e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter'&&!go.disabled&&!busy)go.click()};refresh();
}
async function tool(el){
  const id=el.dataset.id,{TOOLS}=await import('./tools.js'),t=TOOLS.find(t=>t.id===id);
  if(t.visual)return(await import('./editor.js')).mountVisual(el,id);
  let list=[];const msg=h('div',{role:'status',className:'msg'}),ul=h('ul',{className:'files'}),fs=t.opts.map(o=>[o.k,field(o)]),go=h('button',{className:'primary',disabled:true},t.name),label=t.accept.replaceAll(',',', ').replaceAll('.','').toUpperCase();
  const add=async n=>{const ok=n.filter(f=>okType(f,t.accept));if(!ok.length){msg.replaceChildren(h('p',{className:'error'},`Choose ${label} files.`));return}list=t.multi?[...list,...ok]:[ok[0]];msg.replaceChildren();draw();if(t.prefill)try{const p=await t.prefill(list[0]);fs.forEach(([k,f])=>p[k]!=null&&f.set(p[k]))}catch(e){msg.replaceChildren(h('p',{className:'error'},e.message))}};
  const pick=picker(t.accept,!!t.multi,add),face=h('span',{className:'big'});face.innerHTML=toolIcon(t.id);
  const z=h('div',{className:'drop'},face,h('h2',{},matchMedia('(pointer:coarse)').matches?`Choose ${t.multi?'your files':'your file'}`:`Drop ${t.multi?'your files':'your file'} here`),h('button',{className:'primary',onclick:pick},t.multi?'Choose files':'Choose file'),h('p',{},label+'. Stays on this device.'));dropzone(el,add);
  const mv=(a,b)=>{list.splice(b,0,...list.splice(a,1));draw()};
  const draw=()=>{go.disabled=!list.length;z.hidden=!!list.length;work.hidden=!list.length;ul.replaceChildren(...list.map((f,i)=>h('li',{},pic(f),h('div',{},h('strong',{},f.name),h('span',{},size(f.size))),t.order&&h('button',{ariaLabel:'Move up '+f.name,disabled:!i,onclick:()=>mv(i,i-1)},'↑'),t.order&&h('button',{ariaLabel:'Move down '+f.name,disabled:i===list.length-1,onclick:()=>mv(i,i+1)},'↓'),h('button',{className:'x',ariaLabel:'Remove '+f.name,onclick:()=>{list.splice(i,1);msg.replaceChildren();draw()}},'×'))))};
  go.onclick=async()=>{go.disabled=true;msg.replaceChildren('Working…');try{const o=Object.fromEntries(fs.map(([k,f])=>[k,f.get()]));msg.replaceChildren(results(await t.run(list,o,s=>msg.textContent=s)))}catch(e){msg.replaceChildren(h('p',{className:'error'},/WinAnsi/.test(e.message)?'This font only supports Latin characters.':e.message))}go.disabled=!list.length};
  const work=h('div',{className:'split',hidden:true},h('div',{},ul,h('button',{onclick:pick},t.multi?'Add more files':'Choose a different file'),msg),h('div',{className:'options'},h('h2',{},t.opts.length?'Options':'Ready'),fs.map(f=>f[1].el),t.flat&&h('p',{className:'fine'},'Pages become images, so text in the result cannot be selected.'),go));
  el.replaceChildren(z,work);
}
