export function h(tag,props={},...kids){const e=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(v==null||v===false)continue;if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k in e&&k!=='list'&&k!=='style')e[k]=v;else e.setAttribute(k,v===true?'':v)}e.append(...kids.flat().filter(k=>k!=null&&k!==false));return e}
export const size=n=>n<1e3?n+' B':n<1e6?(n/1e3).toFixed(0)+' KB':(n/1e6).toFixed(1)+' MB';
export function download(name,blob){const u=URL.createObjectURL(blob);h('a',{href:u,download:name}).click();setTimeout(()=>URL.revokeObjectURL(u),6e4)}
export const okType=(f,accept)=>accept.split(',').some(a=>f.name.toLowerCase().endsWith(a));
export function dropzone(el,cb){let n=0;el.addEventListener('dragenter',e=>{e.preventDefault();n++;el.classList.add('over')});el.addEventListener('dragover',e=>e.preventDefault());el.addEventListener('dragleave',()=>{if(--n<=0){n=0;el.classList.remove('over')}});el.addEventListener('drop',e=>{e.preventDefault();n=0;el.classList.remove('over');if(e.dataTransfer.files.length)cb([...e.dataTransfer.files])})}
export function picker(accept,multiple,cb){const i=h('input',{type:'file',accept,multiple,hidden:true,onchange:()=>{cb([...i.files]);i.value=''}});document.body.append(i);return()=>i.click()}
export function field(o){const id='f'+Math.random().toString(36).slice(2);let c;
  if(o.choices)c=h('select',{id},o.choices.map(([v,l])=>h('option',{value:v,selected:v===o.v},l)));
  else if(o.area)c=h('textarea',{id,rows:6,placeholder:o.ph||'',value:o.v||''});
  else c=h('input',{id,type:o.type||'text',value:o.v??'',placeholder:o.ph||'',min:o.min,max:o.max,autocomplete:'off'});
  return{el:h('div',{className:'field'},h('label',{htmlFor:id},o.label),c),get:()=>{if(o.type==='number'){const v=c.valueAsNumber;if(!Number.isFinite(v)||v<o.min||v>o.max)throw new Error(`${o.label} must be between ${o.min} and ${o.max}.`)}return c.value},set:v=>c.value=v}}
const EXT=n=>n.split('.').pop().toUpperCase().slice(0,5);
/** A small picture of the first page, or the file type when there is nothing to draw. */
export function thumb(name,blob){const el=h('div',{className:'thumb'},h('span',{},EXT(name)));
  (async()=>{let c;if(/\.pdf$/i.test(name)){const{open,render}=await import('./pdf.js');const p=await open(blob),g=await p.getPage(1),v=g.getViewport({scale:1});c=await render(g,260/v.width);c.setAttribute('aria-hidden','true')}
    else if(/\.(png|jpe?g|webp|bmp)$/i.test(name)){const b=await createImageBitmap(blob),k=Math.min(1,260/b.width);c=h('canvas',{width:b.width*k,height:b.height*k,ariaHidden:'true'});c.getContext('2d').drawImage(b,0,0,c.width,c.height)}
    if(c)el.replaceChildren(c)})().catch(()=>{});return el}
export function results(outs){return h('ul',{className:'results'},outs.map(o=>h('li',{},thumb(o.name,o.blob),h('div',{},h('strong',{},o.name),h('span',{},size(o.blob.size)+(o.note?'. '+o.note:''))),h('button',{className:'primary',onclick:()=>download(o.name,o.blob)},'Download'),o.text&&h('pre',{},o.text))))}
