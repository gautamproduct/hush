import JSZip from 'jszip';
import {PDFDocument} from '@cantoo/pdf-lib';
import {open,render,lines,blocks,addCanvas,save,canvas,wrap,stem} from './pdf.js';
import {translateAll,detect} from './translate.js';
export const ACCEPT='.pdf,.docx,.pptx,.xlsx,.html,.htm,.md,.txt,.csv,.json,.srt,.vtt,.epub,.xml,.png,.jpg,.jpeg,.webp';
const ext=f=>f.name.split('.').pop().toLowerCase();
const xml=s=>new DOMParser().parseFromString(s,'application/xml');
const ser=d=>new XMLSerializer().serializeToString(d);
const near=(n,name)=>{while(n&&n.localName!==name)n=n.parentNode;return n};
/** Spread translated text over the original runs so bold, links and colours stay roughly in place. */
function spread(nodes,text){
  if(nodes.length===1){set(nodes[0],text);return}
  const total=nodes.reduce((n,x)=>n+x.textContent.length,0)||1,words=text.match(/\S+\s*|\s+/g)||[];let w=0,seen=0,used=0;
  nodes.forEach((n,i)=>{seen+=n.textContent.length;let s='';const goal=text.length*seen/total;
    while(w<words.length&&(i===nodes.length-1||used+words[w].length/2<goal)){s+=words[w];used+=words[w++].length}set(n,s)});
}
function set(n,t){n.textContent=t;if(n.localName==='t'&&n.prefix==='w')n.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve')}
async function groups(gs,tr){const live=gs.filter(g=>g.some(n=>n.textContent.trim()));const out=await tr(live.map(g=>g.map(n=>n.textContent).join('')));live.forEach((g,i)=>spread(g,out[i]))}
async function office(f,tr,re,para,textName='t'){
  const z=await JSZip.loadAsync(await f.arrayBuffer()),docs=[],gs=[];
  for(const p of Object.keys(z.files).filter(p=>re.test(p))){const d=xml(await z.file(p).async('string'));docs.push([p,d]);
    for(const e of d.getElementsByTagNameNS('*',para)){const g=[...e.getElementsByTagNameNS('*',textName)].filter(t=>near(t,para)===e&&!near(t,'rPh'));if(g.length)gs.push(g)}}
  await groups(gs,tr);docs.forEach(([p,d])=>z.file(p,ser(d)));
  return z.generateAsync({type:'blob',mimeType:f.type||'application/octet-stream',compression:'DEFLATE'});
}
function htmlGroups(d){
  const BLOCK=/^(p|div|li|td|th|h[1-6]|title|dt|dd|figcaption|blockquote|section|article|body|a|button|label|caption|text|option|summary)$/i,map=new Map(),w=d.createTreeWalker(d,NodeFilter.SHOW_TEXT);
  while(w.nextNode()){const n=w.currentNode;let e=n.parentElement;if(!n.data.trim()||!e||e.closest('script,style,code,pre,noscript'))continue;while(e.parentElement&&!BLOCK.test(e.localName))e=e.parentElement;if(!map.has(e))map.set(e,[]);map.get(e).push(n)}
  return[...map.values()];
}
async function html(s,tr,type,lang){const d=new DOMParser().parseFromString(s,type);await groups(htmlGroups(d),tr);d.documentElement.setAttribute('lang',lang);return type==='text/html'?'<!DOCTYPE html>\n'+d.documentElement.outerHTML:ser(d)}
async function byLine(s,tr,pick){const ls=s.split('\n'),ix=[],pre=[],tx=[];ls.forEach((l,i)=>{const m=pick(l,i);if(m){ix.push(i);pre.push(m[0]);tx.push(m[1])}});const o=await tr(tx);ix.forEach((i,k)=>ls[i]=pre[k]+o[k]);return ls.join('\n')}
export function csvRows(s,sep=','){const rows=[[]];let c='',q=false;for(let i=0;i<s.length;i++){const ch=s[i];if(q){if(ch==='"'){if(s[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}else if(ch==='"')q=true;else if(ch===sep){rows.at(-1).push(c);c=''}else if(ch==='\n'){rows.at(-1).push(c.replace(/\r$/,''));c='';rows.push([])}else c+=ch}if(c||rows.at(-1).length)rows.at(-1).push(c);else rows.pop();return rows}
export const csvText=rows=>rows.map(r=>r.map(c=>/[",\n]/.test(c)?`"${String(c).replace(/"/g,'""')}"`:c).join(',')).join('\n');
export async function ocr(c,lang,on){
  const{createWorker}=await import('tesseract.js');
  const L={en:'eng',de:'deu',es:'spa',fr:'fra',it:'ita',pt:'por',nl:'nld',ru:'rus',uk:'ukr',pl:'pol',hi:'hin',bn:'ben',ta:'tam',te:'tel',as:'asm',or:'ori',ne:'nep',sa:'san',mai:'hin',doi:'hin',brx:'hin',kok:'mar',mni:'ben',sd:'snd',gu:'guj',kn:'kan',ml:'mal',mr:'mar',pa:'pan',ur:'urd',ar:'ara',fa:'fas',he:'heb',ja:'jpn',ko:'kor',zh:'chi_sim',th:'tha',vi:'vie',tr:'tur',el:'ell',cs:'ces',sv:'swe',da:'dan',fi:'fin',no:'nor',hu:'hun',ro:'ron',bg:'bul',id:'ind'}[lang]||'eng';
  const w=await createWorker(L,1,{logger:m=>on?.({note:m.status==='recognizing text'?'Reading scanned text':'Getting text recognition ready'})});
  try{const{data}=await w.recognize(c,{},{blocks:true});return(data.blocks||[]).flatMap(b=>b.paragraphs.map(p=>({s:p.text.replace(/-\n/g,'').replace(/\s+/g,' ').trim(),x:p.bbox.x0,y:p.bbox.y0,w:p.bbox.x1-p.bbox.x0,h:p.bbox.y1-p.bbox.y0,n:p.lines.length,size:(p.bbox.y1-p.bbox.y0)/p.lines.length*.8}))).filter(b=>b.s)}
  finally{await w.terminate()}
}
/** Paint translated paragraphs over the originals. k = canvas pixels per unit. */
function repaint(c,bs,out,k){
  const x=c.getContext('2d'),W=c.width;x.textBaseline='alphabetic';
  bs.forEach((b,i)=>{
    const X=b.x*k-2,Y=b.y*k-2,w=b.w*k+4,h=b.h*k+6,d=x.getImageData(Math.max(0,X),Math.max(0,Y),Math.max(1,w),Math.max(1,h)).data,n={};
    let bg='255,255,255',top=0;for(let j=0;j<d.length;j+=16){const key=(d[j]>>3)+','+(d[j+1]>>3)+','+(d[j+2]>>3);const e=n[key]??=[0,d[j]+','+d[j+1]+','+d[j+2]];if(++e[0]>top){top=e[0];bg=e[1]}}
    const B=bg.split(',').map(Number);let far=0,fg='0,0,0';for(let j=0;j<d.length;j+=4){const q=Math.abs(d[j]-B[0])+Math.abs(d[j+1]-B[1])+Math.abs(d[j+2]-B[2]);if(q>far){far=q;fg=d[j]+','+d[j+1]+','+d[j+2]}}
    b.p={X,Y,w,h,bg,fg}});
  for(const{p}of bs){x.fillStyle=`rgb(${p.bg})`;x.fillRect(p.X,p.Y,p.w,p.h)}
  bs.forEach((b,i)=>{
    const right=Math.min(W-8,...bs.filter(o=>o!==b&&o.x>=b.x+b.w-1&&o.y<b.y+b.h&&o.y+o.h>b.y).map(o=>o.x*k-6));
    const max=b.n===1?Math.max(b.w*k,right-b.x*k):b.w*k*1.03;let s=b.size*k,ls;
    for(;;s*=.94){x.font=`${s}px "Helvetica Neue",Arial,"Noto Sans",sans-serif`;ls=wrap(x,out[i],max);if(ls.length*s*1.2<=b.h*k+s*.35||s<6)break}
    const lead=ls.length>1?Math.max(s*1.15,(b.h*k-s)/(ls.length-1||1)>s*1.6?s*1.3:(b.h*k-s*1.1)/(ls.length-1)):0,rtl=/[\u0590-\u08ff]/.test(out[i]);
    x.fillStyle=`rgb(${b.p.fg})`;x.direction=rtl?'rtl':'ltr';x.textAlign=rtl?'right':'left';
    ls.forEach((l,j)=>x.fillText(l,rtl?(b.x+b.w)*k:b.x*k,b.y*k+s*.86+j*lead));x.direction='ltr';x.textAlign='left'});
}
async function pdf(f,tr,src,on){
  const p=await open(f),doc=await PDFDocument.create();
  for(let i=1;i<=p.numPages;i++){on({note:`Page ${i} of ${p.numPages}`});
    const pg=await p.getPage(i),v=pg.getViewport({scale:1}),c=await render(pg,2.5);let bs=blocks(await lines(pg)),k=c.scale_;
    if(!bs.length){bs=await ocr(c,src,on);k=1}
    if(bs.length)repaint(c,bs,await tr(bs.map(b=>b.s)),k);
    await addCanvas(doc,c,v.width,v.height)}
  return save(doc);
}
async function image(f,tr,src,on){const b=await createImageBitmap(f),c=canvas(b.width,b.height,'#fff');c.getContext('2d').drawImage(b,0,0);const bs=await ocr(c,src,on);if(!bs.length)throw new Error('No readable text was found in this image.');repaint(c,bs,await tr(bs.map(x=>x.s)),1);return new Promise(r=>c.toBlob(r,'image/png'))}
export async function sample(f){
  const e=ext(f);
  if(e==='pdf'){const p=await open(f);let s='';for(let i=1;i<=Math.min(3,p.numPages);i++)s+=(await lines(await p.getPage(i))).map(r=>r.cells.map(c=>c.s).join(' ')).join(' ');return s}
  if(/^(docx|pptx|xlsx|epub)$/.test(e)){const z=await JSZip.loadAsync(await f.arrayBuffer());let s='';for(const p of Object.keys(z.files).filter(p=>/word\/document\.xml|slides\/slide\d+\.xml|sharedStrings|worksheets\/sheet\d+\.xml|\.x?html$/.test(p)).slice(0,5))s+=xml(await z.file(p).async('string')).documentElement.textContent+' ';return s}
  if(/^(png|jpe?g|webp)$/.test(e))return'';
  return(await f.text()).replace(/<[^>]+>/g,' ');
}
export async function translateFile(f,src,tgt,on){
  const e=ext(f);
  if(src==='auto'){const s=await sample(f);if(!s.trim())throw new Error('This looks like a scan. Choose the language it is written in, then try again.');src=detect(s)}
  const tr=t=>translateAll(t,src,tgt,on),name=x=>`${stem(f.name)}.${tgt}.${x||e}`,txt=(s,t='text/plain')=>new Blob([s],{type:t+';charset=utf-8'});let b,n=name();
  if(e==='pdf')b=await pdf(f,tr,src,on);
  else if(e==='docx')b=await office(f,tr,/^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$/,'p');
  else if(e==='pptx')b=await office(f,tr,/^ppt\/(slides\/slide|notesSlides\/notesSlide|charts\/chart|diagrams\/data)\d+\.xml$/,'p');
  else if(e==='xlsx'){b=await office(f,tr,/^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/,'si');b=await office(new File([b],f.name,{type:f.type}),tr,/^xl\/worksheets\/sheet\d+\.xml$/,'is')}
  else if(e==='epub'){const z=await JSZip.loadAsync(await f.arrayBuffer());for(const p of Object.keys(z.files).filter(p=>/\.x?html?$/i.test(p)))z.file(p,await html(await z.file(p).async('string'),tr,'application/xhtml+xml',tgt));b=await z.generateAsync({type:'blob',mimeType:'application/epub+zip'})}
  else if(/^(png|jpe?g|webp)$/.test(e)){b=await image(f,tr,src,on);n=name('png')}
  else{const s=await f.text();
    if(/^html?$/.test(e))b=txt(await html(s,tr,'text/html',tgt),'text/html');
    else if(e==='xml'){const d=xml(s),g=[],w=d.createTreeWalker(d,NodeFilter.SHOW_TEXT);while(w.nextNode())g.push([w.currentNode]);await groups(g,tr);b=txt(ser(d),'application/xml')}
    else if(e==='md'){let code=false;b=txt(await byLine(s,tr,l=>{if(/^\s*```/.test(l)){code=!code;return}if(code||!l.trim()||/^\s*([-*_]\s*){3,}$|^\s*\|?[\s:|-]+\|?$/.test(l))return;const m=l.match(/^(\s*(?:#{1,6}\s+|[-*+]\s+(?:\[.\]\s+)?|\d+[.)]\s+|>\s*)*)(.*)$/);return[m[1],m[2]]}),'text/markdown')}
    else if(e==='srt'||e==='vtt')b=txt(await byLine(s,tr,l=>/-->|^\s*\d+\s*$|^WEBVTT/.test(l)||!l.trim()?null:['',l]));
    else if(e==='csv'){const r=csvRows(s),o=await tr(r.flat());let i=0;b=txt(csvText(r.map(a=>a.map(()=>o[i++]))),'text/csv')}
    else if(e==='json'){let j;try{j=JSON.parse(s)}catch{throw new Error('This JSON file has a syntax error.')}const a=[];const walk=(v,fn)=>typeof v==='string'?fn(v):Array.isArray(v)?v.map(q=>walk(q,fn)):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,q])=>[k,walk(q,fn)])):v;walk(j,v=>a.push(v));const o=await tr(a);let i=0;b=txt(JSON.stringify(walk(j,()=>o[i++]),null,2),'application/json')}
    else if(e==='txt')b=txt(await byLine(s,tr,l=>l.trim()?['',l]:null));
    else throw new Error('This file type is not supported.')}
  return{name:n,blob:b,src};
}
