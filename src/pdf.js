import * as pdfjs from 'pdfjs-dist';
import {PDFDocument,degrees} from '@cantoo/pdf-lib';
const base=new URL('./pdfjs/',document.baseURI).href;
pdfjs.GlobalWorkerOptions.workerSrc=base+'pdf.worker.min.mjs';
export {pdfjs};
export const bytes=async f=>new Uint8Array(await f.arrayBuffer());
export const pdfBlob=u=>new Blob([u],{type:'application/pdf'});
export const stem=n=>n.replace(/\.[^.]+$/,'');
export async function open(f,password){
  try{return await pdfjs.getDocument({data:await bytes(f),password,cMapUrl:base+'cmaps/',cMapPacked:true,standardFontDataUrl:base+'standard_fonts/',wasmUrl:base+'wasm/',iccUrl:base+'iccs/',isEvalSupported:false}).promise}
  catch(e){throw new Error(e.name==='PasswordException'?'This PDF needs a password. Use Unlock PDF first.':'This file could not be read as a PDF.')}
}
export async function load(f,password){
  try{return await PDFDocument.load(await bytes(f),{password,updateMetadata:false})}
  catch(e){throw new Error(/encrypt|password/i.test(e.message)?(password?'That password did not work.':'This PDF is protected. Use Unlock PDF first.'):'This file could not be read as a PDF.')}
}
export const save=async(doc,o)=>pdfBlob(await doc.save(o));
export function canvas(w,h,fill){const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));const x=c.getContext('2d',{willReadFrequently:true});if(fill){x.fillStyle=fill;x.fillRect(0,0,c.width,c.height)}return c}
export async function render(page,scale=2){
  const v=page.getViewport({scale});const s=Math.min(1,Math.sqrt(16e6/(v.width*v.height)));
  const vp=s<1?page.getViewport({scale:scale*s}):v,c=canvas(vp.width,vp.height,'#fff');
  await page.render({canvas:c,canvasContext:c.getContext('2d'),viewport:vp}).promise;c.scale_=scale*s;return c;
}
export const toBlob=(c,t='image/png',q)=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('The page is too large to draw.')),t,q));
export async function addCanvas(doc,c,w,h,type='image/jpeg',q=.88){
  const b=await bytes(await toBlob(c,type,q)),img=type==='image/png'?await doc.embedPng(b):await doc.embedJpg(b);
  const p=doc.addPage([w,h]);p.drawImage(img,{x:0,y:0,width:w,height:h});return p;
}
/** Rebuild a PDF as page images after passing each page through fn. */
export async function raster(f,{scale=2,q=.85,fn=c=>c,on=()=>{}}={}){
  const src=await open(f),doc=await PDFDocument.create();
  for(let i=1;i<=src.numPages;i++){on(i,src.numPages);const p=await src.getPage(i),v=p.getViewport({scale:1});
    const c=await fn(await render(p,scale),i-1,v)||null;if(c)await addCanvas(doc,c,v.width,v.height,'image/jpeg',q)}
  return save(doc);
}
export function pages(str,n){
  if(!str?.trim())return[...Array(n).keys()];
  const out=[];
  for(const part of str.split(',')){const m=part.trim().match(/^(\d+)?\s*(-)?\s*(\d+)?$/);if(!m||!(m[1]||m[3]))throw new Error(`"${part.trim()}" is not a page range. Try 1-3, 5.`);
    let a=+(m[1]||1),b=m[2]?+(m[3]||n):a;if(a<1||b>n||a>n||b<1)throw new Error(`This PDF has ${n} pages.`);
    const d=a<=b?1:-1;for(let i=a;i!==b+d;i+=d)out.push(i-1)}
  return out;
}
export const rot=p=>((p.getRotation().angle%360)+360)%360;
export function visual(p){const b=p.getCropBox(),r=rot(p);return r%180?{w:b.height,h:b.width}:{w:b.width,h:b.height}}
/** Visual point (origin top left) to PDF user space. */
export function toUser(p,x,y){const b=p.getCropBox(),r=rot(p);
  const[u,v]=r===0?[x,b.height-y]:r===90?[y,x]:r===180?[b.width-x,y]:[b.width-y,b.height-x];return[b.x+u,b.y+v]}
/** Draw onto a page with canvas, upright whatever its rotation. Works for every script. */
export async function overlay(doc,p,draw,scale=2){
  const{w,h}=visual(p),c=canvas(w*scale,h*scale),x=c.getContext('2d');x.scale(scale,scale);await draw(x,w,h);
  const img=await doc.embedPng(await bytes(await toBlob(c))),[ox,oy]=toUser(p,0,h);
  p.drawImage(img,{x:ox,y:oy,width:w,height:h,rotate:degrees(rot(p))});
}
/** Text of a page as lines of cells, in visual coordinates. */
export async function lines(page,rotation){
  const v=page.getViewport({scale:1,rotation}),tc=await page.getTextContent(),it=[];
  for(const t of tc.items){if(!t.str?.trim())continue;const m=pdfjs.Util.transform(v.transform,t.transform),s=Math.hypot(m[2],m[3])||10;
    if(Math.abs(m[1])>Math.abs(m[0]))continue;
    it.push({s:t.str,x:m[4],y:m[5]-s*.82,w:t.width,h:s*1.08,size:s,font:t.fontName})}
  it.sort((a,b)=>a.y-b.y||a.x-b.x);const rows=[];
  for(const t of it){const r=rows.find(r=>Math.abs(r.y+r.h/2-(t.y+t.h/2))<Math.min(r.h,t.h)*.45);if(r)r.items.push(t);else rows.push({y:t.y,h:t.h,items:[t]})}
  const out=[];
  for(const r of rows){r.items.sort((a,b)=>a.x-b.x);let cell;r.cells=[];
    for(const t of r.items){const gap=cell?t.x-(cell.x+cell.w):0;
      if(cell&&gap<t.size*1.1){cell.s+=(gap>t.size*.15&&!/\s$/.test(cell.s)&&!/^\s/.test(t.s)?' ':'')+t.s;cell.w=t.x+t.w-cell.x;cell.h=Math.max(cell.h,t.h);cell.size=Math.max(cell.size,t.size)}
      else r.cells.push(cell={...t})}
    out.push({y:r.y,h:r.h,cells:r.cells})}
  return out;
}
/** Merge neighbouring lines into paragraphs. */
export function blocks(rows){
  const out=[];
  for(const r of rows)for(const c of r.cells){
    const b=out.findLast(b=>Math.abs(b.x-c.x)<c.size*1.2&&Math.abs(b.size-c.size)<c.size*.15&&c.y-(b.y+b.h)<c.size*.75&&c.y>b.y&&!/^\s*([•\-–*▪]|\d+[.)])\s/.test(c.s)&&r.cells.length===1&&b.solo);
    if(b&&b.lastW>b.w*.6){b.s=/[a-z]-$/.test(b.s)?b.s.slice(0,-1)+c.s:b.s+' '+c.s;b.w=Math.max(b.w,c.w);b.h=c.y+c.h-b.y;b.lastW=c.w;b.n++}
    else out.push({...c,solo:r.cells.length===1,lastW:c.w,n:1})}
  return out;
}
export async function textOf(pdf){const out=[];for(let i=1;i<=pdf.numPages;i++){const g=await pdf.getPage(i);let l=await lines(g);for(const r of[0,90,180,270])if(!l.length)l=await lines(g,r);out.push(l.map(r=>r.cells.map(c=>c.s).join('\t')).join('\n'))}return out}
export function wrap(x,text,w){
  const out=[];
  for(const para of text.split('\n')){let line='';
    for(const t of para.match(/\s+|[\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]|[^\s\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]+/g)||['']){
      if(line&&x.measureText(line+t.trimEnd()).width>w){out.push(line.trimEnd());line=t.trimStart()}else line+=t}
    out.push(line.trimEnd())}
  return out;
}
