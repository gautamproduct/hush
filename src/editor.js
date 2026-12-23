import {h,picker,dropzone,okType,results,field} from './ui.js';
import {toolIcon} from './icons.js';
import {PDFDocument,PDFName,PDFString,degrees,PDFTextField,PDFCheckBox,PDFDropdown,PDFRadioGroup,PDFOptionList} from '@cantoo/pdf-lib';
import {open,load,save,render,overlay,toUser,rot,visual,lines,addCanvas,wrap,stem} from './pdf.js';
const FONT='"Helvetica Neue",Arial,"Noto Sans",sans-serif';
const MODES={text:'Text',edit:'Edit text',image:'Image',sign:'Signature',stamp:'Stamp',highlight:'Highlight',white:'White out',link:'Link',redact:'Redact',crop:'Crop'};
const START={'sign-pdf':'sign','edit-pdf-text':'edit','add-text-to-pdf':'text','add-image-to-pdf':'image','highlight-pdf':'highlight','whiteout-pdf':'white','add-link-to-pdf':'link','add-stamps':'stamp','redact-pdf':'redact','crop-pdf':'crop',editor:'text'};
const HINT={text:'Click the page to add text.',edit:'Click a line of text to rewrite it.',image:'Click where the image should go.',sign:'Click where the signature should go.',stamp:'Click to place the stamp.',highlight:'Drag over the passage.',white:'Drag over what to cover.',link:'Drag an area, then enter its address.',redact:'Drag over what to remove. Affected pages are rebuilt as images, so nothing stays underneath.',crop:'Drag the area to keep.'};
export function mountVisual(root,id){
  const start=async fs=>{const f=fs.find(f=>okType(f,'.pdf'));if(!f){msg.textContent='Choose a PDF file.';return}msg.textContent='Opening…';try{await(id==='organize-pdf'?organise:id==='form-filler'?forms:edit)(root,f,id)}catch(e){msg.textContent=e.message}};
  const msg=h('p',{className:'msg',role:'status'}),pick=picker('.pdf',false,start),face=h('span',{className:'big'});face.innerHTML=toolIcon(id);const z=h('div',{className:'drop'},face,h('h2',{},'Drop your PDF here'),h('button',{className:'primary',onclick:pick},'Choose PDF'),h('p',{},'It opens on this device and is never uploaded.'),msg);
  dropzone(z,start);root.replaceChildren(z);
}
function finish(status,fn){return async e=>{const b=e.currentTarget;b.disabled=true;status.replaceChildren('Working…');try{status.replaceChildren(results([await fn()]))}catch(x){status.replaceChildren(h('p',{className:'error'},x.message))}b.disabled=false}}
async function organise(root,f){
  const p=await open(f);let ps=[],from=null;const grid=h('div',{className:'thumbs'}),status=h('div',{role:'status'});
  for(let i=0;i<p.numPages;i++)ps.push({i,r:0,url:(await render(await p.getPage(i+1),.35)).toDataURL('image/jpeg',.7)});
  const move=(a,b)=>{if(b<0||b>=ps.length)return;ps.splice(b,0,...ps.splice(a,1));draw()};
  const draw=()=>grid.replaceChildren(...ps.map((g,k)=>h('figure',{draggable:true,ondragstart:()=>from=k,ondragover:e=>e.preventDefault(),ondrop:e=>{e.preventDefault();if(from!=null)move(from,k);from=null}},h('div',{},h('img',{src:g.url,alt:`Page ${g.i+1}`,style:`transform:rotate(${g.r}deg)`})),h('figcaption',{},`Page ${g.i+1}`),h('span',{},[['←','Move earlier',()=>move(k,k-1)],['↻','Rotate',()=>{g.r=(g.r+90)%360;draw()}],['×','Remove',()=>{ps.splice(k,1);draw()}],['→','Move later',()=>move(k,k+1)]].map(([t,l,fn])=>h('button',{ariaLabel:`${l}: page ${g.i+1}`,title:l,onclick:fn},t))))));
  draw();root.replaceChildren(h('div',{className:'bar'},h('strong',{},f.name),h('button',{className:'primary',onclick:finish(status,async()=>{if(!ps.length)throw new Error('Keep at least one page.');const s=await load(f),d=await PDFDocument.create();(await d.copyPages(s,ps.map(g=>g.i))).forEach((q,k)=>{q.setRotation(degrees((rot(q)+ps[k].r)%360));d.addPage(q)});return{name:stem(f.name)+'-organised.pdf',blob:await save(d)}})},'Save PDF')),status,grid);
}
async function forms(root,f){
  const d=await load(f),fs=d.getForm().getFields(),status=h('div',{role:'status'}),set=[];if(!fs.length)throw new Error('This PDF has no form fields. Use Add text instead.');
  const els=fs.map(x=>{const n=x.getName();if(x instanceof PDFTextField){const c=field({label:n,v:x.getText()||'',area:x.isMultiline()});set.push(d=>d.getForm().getTextField(n).setText(c.get()));return c.el}
    if(x instanceof PDFCheckBox){const i=h('input',{type:'checkbox',checked:x.isChecked()});set.push(d=>d.getForm().getCheckBox(n)[i.checked?'check':'uncheck']());return h('label',{className:'check'},i,n)}
    if(x instanceof PDFDropdown||x instanceof PDFRadioGroup||x instanceof PDFOptionList){const s=[x.getSelected()].flat()[0]||'',c=field({label:n,choices:[['','Not selected'],...x.getOptions().map(o=>[o,o])],v:s}),g=x instanceof PDFDropdown?'getDropdown':x instanceof PDFRadioGroup?'getRadioGroup':'getOptionList';set.push(d=>{if(c.get())d.getForm()[g](n).select(c.get())});return c.el}}).filter(Boolean);
  const flat=h('input',{type:'checkbox'});
  root.replaceChildren(h('div',{className:'bar'},h('strong',{},f.name),h('button',{className:'primary',onclick:finish(status,async()=>{const d=await load(f);set.forEach(s=>s(d));if(flat.checked)d.getForm().flatten();try{return{name:stem(f.name)+'-filled.pdf',blob:await save(d)}}catch(e){if(/WinAnsi/.test(e.message))throw new Error('This form font only supports Latin characters.');throw e}})},'Save PDF')),status,h('div',{className:'formgrid'},els),h('label',{className:'check'},flat,'Lock the answers so they cannot be edited'));
}
async function edit(root,f,id){
  const p=await open(f);let mode=START[id]||'text',items=[],sel=null,sig=null,pic=null;const status=h('div',{role:'status'}),panel=h('aside',{className:'inspect'}),stage=h('div',{className:'stage'}),tb=h('div',{className:'modes',role:'toolbar',ariaLabel:'Editing tools'}),hint=h('p',{className:'hint'});
  const views=[];
  const setMode=m=>{mode=m;sel=null;[...tb.children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===m));hint.textContent=HINT[m];stage.dataset.mode=m;drawPanel();views.forEach(v=>v.draw())};
  for(const m in MODES)tb.append(h('button',{'data-m':m,onclick:()=>setMode(m)},MODES[m]));
  const redraw=()=>{views.forEach(v=>v.draw())},select=i=>{sel=i;drawPanel();redraw()};
  function drawPanel(){
    const k=[];const add=(o,key,then)=>{const c=field({...o,v:sel[key]});c.el.lastChild.addEventListener('input',e=>{sel[key]=o.type==='number'?Math.max(4,+e.target.value||4):e.target.value;then?.();redraw()});k.push(c.el)};
    if(sel){k.push(h('h2',{},MODES[sel.type]||'Selection'));if(sel.type==='text'){add({label:'Text',area:true},'text');add({label:'Size',type:'number',min:4,max:300},'size');add({label:'Colour',type:'color'},'color')}if(sel.type==='highlight')add({label:'Colour',type:'color'},'color');if(sel.type==='link')add({label:'Web address',ph:'https://'},'url');k.push(h('button',{onclick:()=>{items=items.filter(i=>i!==sel);sel=null;drawPanel();redraw()}},'Delete'))}
    else if(mode==='sign'){k.push(h('h2',{},'Your signature'));const c=h('canvas',{width:520,height:200,className:'pad',ariaLabel:'Draw your signature'}),x=c.getContext('2d');x.lineWidth=5;x.lineCap=x.lineJoin='round';x.strokeStyle='#10204a';let on=false;const at=e=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)*520/r.width,(e.clientY-r.top)*200/r.height]};
      c.onpointerdown=e=>{on=true;c.setPointerCapture(e.pointerId);x.beginPath();x.moveTo(...at(e))};c.onpointermove=e=>{if(on){x.lineTo(...at(e));x.stroke();sig={url:c.toDataURL(),r:2.6}}};c.onpointerup=()=>on=false;
      const n=field({label:'Or type your name'});n.el.lastChild.oninput=e=>{x.clearRect(0,0,520,200);x.fillStyle='#10204a';let s=90;x.font=`italic ${s}px "Snell Roundhand","Segoe Script",cursive`;s*=Math.min(1,480/x.measureText(e.target.value).width);x.font=`italic ${s}px "Snell Roundhand","Segoe Script",cursive`;x.fillText(e.target.value,20,125);sig=e.target.value?{url:c.toDataURL(),r:2.6}:null};
      k.push(c,n.el,h('button',{onclick:()=>{sig=null;drawPanel()}},'Clear'),h('p',{className:'fine'},'This adds a visible signature, not a certificate-based one.'))}
    else if(mode==='image')k.push(h('h2',{},'Image'),h('button',{onclick:picker('.png,.jpg,.jpeg,.webp',false,async([q])=>{if(!q)return;const u=await new Promise(r=>{const a=new FileReader;a.onload=()=>r(a.result);a.readAsDataURL(q)}),i=new Image();i.src=u;try{await i.decode();pic={url:u,r:i.width/i.height};hint.textContent='Now click where the image should go.'}catch{hint.textContent='That image could not be opened.'}})},'Choose image'));
    else if(mode==='stamp'){const c=field({label:'Stamp',choices:['APPROVED','DRAFT','PAID','CONFIDENTIAL','COPY','VOID'].map(s=>[s,s]),v:stamp});c.el.lastChild.onchange=e=>stamp=e.target.value;k.push(c.el)}
    else k.push(h('p',{className:'fine'},'Select anything you placed to change it.'));
    panel.replaceChildren(...k);
  }
  let stamp='APPROVED';
  for(let i=0;i<p.numPages;i++){
    const pg=await p.getPage(i+1),v=pg.getViewport({scale:1}),box=h('div',{className:'page',style:`aspect-ratio:${v.width}/${v.height};max-width:${Math.min(900,v.width*1.5)}px`,ariaLabel:`Page ${i+1}`});let cv=null,ls=null;
    new IntersectionObserver(async([e],o)=>{if(e.isIntersecting){o.disconnect();cv=await render(pg,2);box.prepend(cv)}},{rootMargin:'600px'}).observe(box);
    const at=e=>{const r=box.getBoundingClientRect();return[Math.min(v.width,Math.max(0,(e.clientX-r.left)/r.width*v.width)),Math.min(v.height,Math.max(0,(e.clientY-r.top)/r.height*v.height))]};
    const draw=()=>{box.querySelectorAll('.item').forEach(n=>n.remove());const q=box.clientWidth/v.width;for(const it of items.filter(t=>t.page===i)){
      const n=h('div',{className:`item ${it.type}${it===sel?' sel':''}`,tabIndex:0,style:`left:${it.x/v.width*100}%;top:${it.y/v.height*100}%;width:${it.w/v.width*100}%;height:${it.h/v.height*100}%`});
      if(it.type==='text'){n.textContent=it.text||' ';n.style.cssText+=`;font-size:${it.size*q}px;color:${it.color};height:auto;min-height:${it.h/v.height*100}%;${it.bg?`background:${it.bg}`:''}`}
      if(it.url_)n.append(h('img',{src:it.url_,alt:'',draggable:false}));if(it.type==='highlight')n.style.background=it.color;
      const h2=h('i',{className:'grip'});n.append(h2);
      n.onpointerdown=e=>{e.stopPropagation();e.preventDefault();if(sel!==it){select(it);return drag(e,it,false)}drag(e,it,e.target===h2)};n.onkeydown=e=>{if(e.key==='Delete'||e.key==='Backspace'){items=items.filter(z=>z!==it);sel=null;drawPanel();redraw()}if(e.key==='Enter')select(it)};box.append(n)}};
    const drag=(e,it,rs)=>{const[a,b]=at(e),o={...it},mv=e=>{const[x,y]=at(e);if(rs){it.w=Math.max(8,o.w+x-a);it.h=it.r?it.w/it.r:Math.max(6,o.h+y-b)}else{it.x=o.x+x-a;it.y=o.y+y-b}draw()},up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up)};addEventListener('pointermove',mv);addEventListener('pointerup',up)};
    const put=t=>{items.push(t);select(t);if(t.type==='text')requestAnimationFrame(()=>{const a=panel.querySelector('textarea');a?.focus();a?.select()})};
    box.onpointerdown=async e=>{if(e.button)return;const[x,y]=at(e),b={page:i,x,y};
      if(sel&&!['highlight','white','link','redact','crop'].includes(mode)&&mode!=='edit'){select(null);return}
      if(mode==='text'){e.preventDefault();put({...b,type:'text',w:Math.min(240,v.width-x),h:20,text:'Your text',size:14,color:'#111111'})}
      else if(mode==='edit'){e.preventDefault();ls??=(await lines(pg)).flatMap(r=>r.cells);const c=ls.find(c=>x>=c.x-2&&x<=c.x+c.w+2&&y>=c.y-2&&y<=c.y+c.h+3);if(!c){hint.textContent='No text there. Scanned pages have no text to edit.';return}ls.splice(ls.indexOf(c),1);const s=cv?.getContext('2d').getImageData(Math.max(0,c.x*cv.scale_-3),Math.max(0,c.y*cv.scale_-3),1,1).data||[255,255,255];put({...b,type:'text',x:c.x-1,y:c.y-1,w:Math.min(v.width-c.x,c.w*1.08+4),h:c.h+3,text:c.s,size:+c.size.toFixed(1),color:'#111111',bg:`rgb(${s[0]},${s[1]},${s[2]})`})}
      else if(mode==='image'||mode==='sign'||mode==='stamp'){const src=mode==='image'?pic:mode==='sign'?sig:mkStamp(stamp);if(!src){hint.textContent=mode==='image'?'Choose an image first.':'Draw or type your signature first.';return}const w=Math.min(v.width*.4,170);put({...b,type:mode,url_:src.url,r:src.r,w,h:w/src.r,x:x-w/2,y:y-w/src.r/2})}
      else{e.preventDefault();sel=null;if(mode==='crop')items=items.filter(t=>t.type!=='crop');const t={...b,type:mode,w:0,h:0,color:'#ffe14d',url:''};items.push(t);const mv=e=>{const[a,c]=at(e);t.x=Math.min(x,a);t.y=Math.min(y,c);t.w=Math.abs(a-x);t.h=Math.abs(c-y);draw()},up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);if(t.w<4||t.h<4)items=items.filter(z=>z!==t);else select(t);redraw()};addEventListener('pointermove',mv);addEventListener('pointerup',up)}};
    views.push({draw});stage.append(box);
  }
  const every=h('input',{type:'checkbox',checked:true});
  const make=async()=>{
    if(!items.length)throw new Error('Nothing has been added yet.');const src=await load(f),red=new Set(items.filter(t=>t.type==='redact').map(t=>t.page));let d=src;
    if(red.size){d=await PDFDocument.create();for(let i=0;i<p.numPages;i++){if(!red.has(i)){d.addPage((await d.copyPages(src,[i]))[0]);continue}const pg=await p.getPage(i+1),v=pg.getViewport({scale:1}),c=await render(pg,2.5),x=c.getContext('2d');x.fillStyle='#000';items.filter(t=>t.type==='redact'&&t.page===i).forEach(t=>x.fillRect(t.x*c.scale_,t.y*c.scale_,t.w*c.scale_,t.h*c.scale_));await addCanvas(d,c,v.width,v.height)}}
    const im={};for(const t of items)if(t.url_&&!im[t.url_]){const i=new Image();i.src=t.url_;await i.decode();im[t.url_]=i}
    for(let i=0;i<d.getPageCount();i++){const its=items.filter(t=>t.page===i&&!['redact','crop','link'].includes(t.type)),pg=d.getPage(i);
      if(its.length)await overlay(d,pg,x=>{for(const t of its){if(t.type==='highlight'){x.globalAlpha=.4;x.fillStyle=t.color;x.fillRect(t.x,t.y,t.w,t.h);x.globalAlpha=1}else if(t.type==='white'){x.fillStyle='#fff';x.fillRect(t.x,t.y,t.w,t.h)}else if(t.url_)x.drawImage(im[t.url_],t.x,t.y,t.w,t.h);else{x.font=`${t.size}px ${FONT}`;const l=wrap(x,t.text,t.w);if(t.bg){x.fillStyle=t.bg;x.fillRect(t.x,t.y,t.w,Math.max(t.h,l.length*t.size*1.25))}x.fillStyle=t.color;l.forEach((s,k)=>x.fillText(s,t.x,t.y+t.size*(.95+k*1.25)))}}},3);
      for(const t of items.filter(t=>t.page===i&&t.type==='link')){let u;try{u=new URL(/^[a-z]+:/i.test(t.url)?t.url:'https://'+t.url);if(!t.url||!/^(https?|mailto|tel):$/.test(u.protocol))throw 0}catch{throw new Error('Enter a valid web address for each link.')}const a=toUser(pg,t.x,t.y),b=toUser(pg,t.x+t.w,t.y+t.h);pg.node.addAnnot(d.context.register(d.context.obj({Type:'Annot',Subtype:'Link',Rect:[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])],Border:[0,0,0],A:{Type:'Action',S:'URI',URI:PDFString.of(u.href)}})))}}
    const c=items.find(t=>t.type==='crop');if(c){for(let i=0;i<d.getPageCount();i++){if(!every.checked&&i!==c.page)continue;const g=d.getPage(i),v=visual(g);const X=Math.min(c.x,v.w-1),Y=Math.min(c.y,v.h-1),a=toUser(g,X,Y),b=toUser(g,Math.min(v.w,X+c.w),Math.min(v.h,Y+c.h));g.setCropBox(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))}}
    return{name:stem(f.name)+'-edited.pdf',blob:await save(d)};
  };
  root.replaceChildren(h('div',{className:'bar'},h('strong',{},f.name),h('label',{className:'check croponly'},every,'Crop every page'),h('button',{className:'primary',onclick:finish(status,make)},'Save PDF')),status,tb,hint,h('div',{className:'editor'},stage,panel));
  root.classList.add('wide');setMode(mode);
}
function mkStamp(s){const c=document.createElement('canvas');c.width=600;c.height=170;const x=c.getContext('2d'),k=/APPROVED|PAID/.test(s)?'#17704a':/DRAFT|COPY/.test(s)?'#2a4a8a':'#b3261e';x.strokeStyle=x.fillStyle=k;x.lineWidth=10;x.strokeRect(10,10,580,150);x.font=`700 ${s.length>9?68:92}px ${FONT}`;x.textAlign='center';x.textBaseline='middle';x.fillText(s,300,90);return{url:c.toDataURL(),r:600/170}}
