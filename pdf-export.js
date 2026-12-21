// Offline PDF exporter: renders Thai via browser Canvas and builds a standard multi-page image PDF.
// No external PDF service, accounting transaction or uploaded data.
(function(global){
 'use strict';
 const W=1240,H=1754,M=84,BOTTOM=H-92,WIDTH=W-M*2;
 const MAROON='#631629',GOLD='#c29a52',INK='#28252a',LIGHT='#f4f0eb';
 const enc=new TextEncoder();
 function encodePdf(jpegs){
  const chunks=[],offsets=[0];let length=0;
  const push=x=>{const b=typeof x==='string'?enc.encode(x):x;chunks.push(b);length+=b.length;};
  const obj=(n,contents)=>{offsets[n]=length;push(n+' 0 obj\n');contents.forEach(push);push('\nendobj\n');};
  push('%PDF-1.4\n%SEMS\n');
  obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);
  obj(2,['<< /Type /Pages /Count '+jpegs.length+' /Kids ['+jpegs.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>']);
  jpegs.forEach((bytes,i)=>{
   const p=3+i*3,img=p+1,content=p+2;
   obj(p,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+img+' 0 R >> >> /Contents '+content+' 0 R >>']);
   obj(img,['<< /Type /XObject /Subtype /Image /Width '+W+' /Height '+H+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n',bytes,'\nendstream']);
   const stream='q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n';
   obj(content,['<< /Length '+enc.encode(stream).length+' >>\nstream\n'+stream+'endstream']);
  });
  const xref=length;push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');for(let i=1;i<offsets.length;i++)push(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
  push('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
  return new Blob(chunks,{type:'application/pdf'});
 }
 const font=(size,bold=false,thai=true)=>(bold?'700 ':'400 ')+size+'px '+(thai?'"Noto Sans Thai", Tahoma, sans-serif':'"Noto Sans", Arial, sans-serif');
 function scriptRuns(s){return String(s??'–').match(/[\u0e00-\u0e7f]+|[^\u0e00-\u0e7f]+/gu)||[' '];}
 function measure(ctx,s,size,bold){let w=0;for(const run of scriptRuns(s)){ctx.font=font(size,bold,/[\u0e00-\u0e7f]/u.test(run));w+=ctx.measureText(run).width;}return w;}
 function segments(s){try{return [...new Intl.Segmenter('th',{granularity:'grapheme'}).segment(s)].map(x=>x.segment);}catch{return Array.from(s);}}
 function lines(ctx,value,width,size,bold=false){
  ctx.font=font(size,bold);const arr=[];for(const paragraph of String(value??'–').split(/\r?\n/)){
   let line='';for(const grapheme of segments(paragraph)){if(line&&measure(ctx,line+grapheme,size,bold)>width){arr.push(line);line=grapheme;}else line+=grapheme;}arr.push(line||' ');
  }return arr;
 }
 async function logoImage(){
  return await new Promise(resolve=>{const img=new Image();const timer=setTimeout(()=>resolve(null),1500);img.onload=()=>{clearTimeout(timer);resolve(img)};img.onerror=()=>{clearTimeout(timer);resolve(null)};img.src=new URL('images/logo.png',document.baseURI).href;});
 }
 async function createPdf(doc){
  if(!doc||!doc.title||!Array.isArray(doc.blocks)||!doc.blocks.length)throw Error('ไม่มีข้อมูลเอกสารสำหรับ PDF');
  if(document.fonts?.ready)await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,1500))]);
  const logo=await logoImage(),pages=[];let canvas,ctx,y;
  function text(s,x,baseline,size=27,bold=false,color=INK){const align=ctx.textAlign;const width=measure(ctx,s,size,bold);if(align==='right'||align==='end')x-=width;else if(align==='center')x-=width/2;ctx.textAlign='left';ctx.fillStyle=color;for(const run of scriptRuns(s)){ctx.font=font(size,bold,/[\u0e00-\u0e7f]/u.test(run));ctx.fillText(run,x,baseline);x+=ctx.measureText(run).width;}ctx.textAlign=align;}
  function newPage(){
   canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('อุปกรณ์ไม่รองรับการสร้าง PDF');
   ctx.fillStyle='white';ctx.fillRect(0,0,W,H);ctx.textBaseline='alphabetic';
   const lx=logo?160:M;if(logo)ctx.drawImage(logo,M,53,62,62);
   text('ศาลเจ้าปึงเถ่ากงม่า ขอนแก่น',lx,82,29,true,MAROON);text(doc.title,lx,128,35,true,MAROON);
   if(doc.number)text(String(doc.number),M,173,27,true,INK);
   ctx.strokeStyle=GOLD;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(M,192);ctx.lineTo(W-M,192);ctx.stroke();y=224;
  }
  function finish(){
   ctx.strokeStyle='#ded9d4';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(M,H-71);ctx.lineTo(W-M,H-71);ctx.stroke();
   text('SEMS  •  '+(doc.number||doc.title),M,H-39,19,false,'#777');ctx.textAlign='right';text('หน้า '+(pages.length+1),W-M,H-39,19,false,'#777');ctx.textAlign='left';
   const raw=canvas.toDataURL('image/jpeg',.92).split(',')[1];if(!raw)throw Error('สร้างภาพเอกสารไม่สำเร็จ');
   pages.push(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)));canvas.width=1;canvas.height=1;
  }
  function next(){finish();newPage();}
  function ensure(h){if(y+h>BOTTOM)next();}
  function paragraph(value,{size=27,bold=false,color=INK,indent=0}={}){
   const lh=Math.ceil(size*1.55);
   const ls=lines(ctx,value,WIDTH-indent,size,bold);
   for(const line of ls){ensure(lh);text(line,M+indent,y+size,size,bold,color);y+=lh;}y+=9;
  }
  function section(title){ensure(86);y+=14;paragraph(title,{size:30,bold:true,color:MAROON});}
  function pairs(entries){for(const [k,v] of entries)paragraph(k+': '+(v===undefined||v===null||v===''?'–':v),{size:25});}
  function drawTable(cols,rows,weights){
   const n=cols.length;if(!n)return;
   const ws=weights?.length===n?weights:Array(n).fill(1),sum=ws.reduce((a,b)=>a+b,0),widths=ws.map(v=>WIDTH*v/sum);
   const fs=23,lh=35,pad=12;
   function cellLines(row,bold=false){return cols.map((_,i)=>lines(ctx,row[i]??'–',widths[i]-pad*2,fs,bold));}
   function rowDraw(cells,from,len,bold,bg){
    const height=len*lh+pad*2;ctx.fillStyle=bg;ctx.fillRect(M,y,WIDTH,height);
    let x=M;for(let i=0;i<n;i++){ctx.strokeStyle='#d9d2cb';ctx.lineWidth=1;ctx.strokeRect(x,y,widths[i],height);for(let j=0;j<len;j++)if(cells[i][from+j]!==undefined)text(cells[i][from+j],x+pad,y+pad+fs+j*lh,fs,bold,bold?MAROON:INK);x+=widths[i];}y+=height;
   }
   const head=cellLines(cols,true),headN=Math.max(...head.map(a=>a.length));
   function header(){rowDraw(head,0,headN,true,LIGHT);}
   ensure(headN*lh+pad*2+lh+pad*2);header();
   rows.forEach((r,i)=>{
    const cells=cellLines(r),count=Math.max(...cells.map(a=>a.length));let from=0;
    while(from<count){let capacity=Math.floor((BOTTOM-y-pad*2)/lh);
     if(capacity<1||(from===0&&count>capacity&&count*lh+pad*2<=BOTTOM-224-headN*lh-pad*2)){next();header();capacity=Math.floor((BOTTOM-y-pad*2)/lh);}
     const len=Math.min(count-from,capacity);if(len<=0)throw Error('ตารางกว้างหรือยาวเกินกำหนด');rowDraw(cells,from,len,false,i%2?'#faf8f6':'white');from+=len;
     if(from<count){next();header();}
    }
   });y+=14;
  }
  function signatures(labels){ensure(238);const w=WIDTH/2;for(let i=0;i<labels.length;i++){const x=M+(i%2)*w,top=y+Math.floor(i/2)*110;ctx.strokeStyle='#777';ctx.beginPath();ctx.moveTo(x+40,top+42);ctx.lineTo(x+w-40,top+42);ctx.stroke();ctx.textAlign='center';text(labels[i],x+w/2,top+72,24,true);text('วันที่ ____ / ____ / ______',x+w/2,top+100,21);ctx.textAlign='left';}y+=Math.ceil(labels.length/2)*110+18;}
  newPage();
  for(const block of doc.blocks){
   if(block.heading)section(block.heading);
   if(block.pairs)pairs(block.pairs);
   if(block.text!==undefined)paragraph(block.text,{bold:!!block.bold,color:block.bold?MAROON:INK});
   if(block.table)drawTable(block.table.columns,block.table.rows,block.table.weights);
   if(block.signatures)signatures(block.signatures);
  }
  finish();return encodePdf(pages);
 }
 async function download(doc){const blob=await createPdf(doc);if(blob.size<2000)throw Error('PDF ที่สร้างมีขนาดผิดปกติ');const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=String(doc.filename||doc.number||'SEMS').replace(/[\\/:*?"<>|]/g,'_')+'.pdf';document.body.appendChild(link);link.click();link.remove();return {url,filename:link.download,size:blob.size};}
 global.SEMSPDF={createPdf,download};
})(window);
