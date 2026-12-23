import {PDFDocument,StandardFonts} from '@cantoo/pdf-lib';import fs from 'fs';
const d=await PDFDocument.create(),f=await d.embedFont(StandardFonts.Helvetica);
for(let i=1;i<=3;i++){const p=d.addPage([595,842]);p.drawText('Secret name: Ravi',{x:60,y:760,size:20,font:f});p.drawText('Public line '+i,{x:60,y:700,size:14,font:f})}
const t=d.getForm().createTextField('Full name');t.addToPage(d.getPage(0),{x:60,y:600,width:200,height:22});
fs.writeFileSync('.claude/serve/test/s.pdf',await d.save());
