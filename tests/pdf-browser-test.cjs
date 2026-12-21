const {chromium}=require('playwright');const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||chromium.executablePath(),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage({acceptDownloads:true,viewport:{width:412,height:915},isMobile:true});
 await page.route('https://fonts.googleapis.com/**',route=>route.abort());
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
 await page.evaluate(()=>{
  S.user={user_id:'a',permissions:['admin']};S.boot={numbering_v2:true,departments:[{department_id:'D1',department_name:'สำนักงาน'}],users:[{user_id:'a',full_name:'เจ้าหน้าที่'}]};
  S.route='voucher';S.detailSource='requests';S.requestId='r';
  const items=Array.from({length:36},(_,i)=>({description:'รายการจัดซื้อกระดาษและอุปกรณ์สำนักงาน '+(i+1),quantity:1,unit:'ชุด',unit_price:100,amount:100}));
  const voucher={voucher_no:'PV-2569-0001',purchase_date:'2026-12-21',payee:'ร้านทดสอบขอนแก่น',invoice_no:'INV-001',total:3600,approved:3600,difference:0,percentage:0,items,source:'manual'};
  const r={request_id:'r',request_no:'PO-2569-0001',title:'ทดสอบเอกสารใบสำคัญจ่าย',department_id:'D1',status:'APPROVED',expense_type:'จัดซื้อ',amount:3600,year:2569};
  S.detail={request:r,voucher,items,quotes:[],approvals:[],handoffs:[],documents:[]};
  document.getElementById('loginView').hidden=true;document.getElementById('appView').hidden=false;
  document.getElementById('main').innerHTML=renderVoucher(r,voucher,S.detail);
 });
 const download=page.waitForEvent('download',{timeout:30000});await page.getByRole('button',{name:'ดาวน์โหลด PDF'}).click();const f=await download;assert.equal(f.suggestedFilename(),'PV-2569-0001.pdf');
 const file=path.resolve(process.env.SEMS_PDF_TEST_DIR||'/tmp','PV-2569-0001.pdf');await f.saveAs(file);assert.ok(fs.statSync(file).size>10000);assert.equal(fs.readFileSync(file).subarray(0,8).toString(),'%PDF-1.4');
 console.log('PASS: mobile viewport real browser PDF download',file,fs.statSync(file).size,'bytes');
 await browser.close();
})().catch(e=>{console.error(e);process.exitCode=1});
