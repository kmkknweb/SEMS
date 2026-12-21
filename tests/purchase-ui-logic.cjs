const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const base=path.resolve(__dirname,'..'),app=fs.readFileSync(path.join(base,'app.js'),'utf8'),node={querySelectorAll:()=>[],addEventListener:()=>{}};
const c={console,window:{SEMS_CONFIG:{version:'1.0.0',uiVersion:'1.1.0',endpoint:'https://script.google.com/macros/s/test/exec'}},localStorage:{getItem:()=>null},sessionStorage:{getItem:()=>null},document:{querySelectorAll:()=>[],getElementById:()=>node,addEventListener:()=>{}},URL,Intl};
vm.createContext(c);vm.runInContext(app,c);
(async()=>{
 const run=s=>vm.runInContext(s,c);
 assert.equal(run('lineAmount(2.5,12.34)'),30.85);
 assert.equal(run('sumPurchase([{amount:12.34},{amount:20.01}])'),32.35);
 assert.match(run('purchaseEditor([{description:"<script>",quantity:2,unit:"ชิ้น",unit_price:30}])'),/&lt;script&gt;/);
 assert.match(run('purchaseEditor()'),/เพิ่มบรรทัด/);
 run(`S.user={user_id:'a',permissions:['admin']}; S.boot={purchase_v2:true,departments:[{department_id:'D1',department_name:'สำนักงาน'}],users:[{user_id:'a',full_name:'ทดสอบ'}]}; S.requestId='r'; const mock={request:{request_id:'r',request_no:'SEMS-2569-0001',title:'ทดสอบ',department_id:'D1',status:'APPROVED',expense_type:'จัดซื้อ',amount:100},items:[{item_id:'1',description:'กระดาษ',amount:100}],purchase_actual:{items:[{estimate_item_id:'1',description:'กระดาษ',quantity:2,unit:'รีม',unit_price:70,amount:140}],approved:100,total:140,difference:40,percentage:40,requires_explanation:true,explanation:'ราคาปรับขึ้น',purchase_date:'2026-12-20',payee:'ร้านทดสอบ',saved_by:'a'},quotes:[],approvals:[],handoffs:[],documents:[],history:[]}; api=async()=>mock;`);
 const comp=run('purchaseComparison(mock)');assert.match(comp,/เกิน 20%/);assert.match(comp,/140.00/);assert.match(comp,/ราคาปรับขึ้น/);
 const voucher=await run('voucherPage()');assert.match(voucher,/ใบสำคัญจ่าย/);assert.match(voucher,/140.00/);assert.match(voucher,/ไม่ใช่หลักฐานว่าได้จ่ายเงินแล้ว/);
 const detail=await run('detailPage()');assert.match(detail,/ผลการซื้อจริง/);assert.match(detail,/ใบสำคัญจ่าย/);assert.match(detail,/ส่งเอกสารให้บัญชี/);
 run('mock.purchase_actual=null');const pending=await run('detailPage()');assert.doesNotMatch(pending,/data-action="handoff"/);assert.match(pending,/บันทึกผลซื้อจริง/);await assert.rejects(run('voucherPage()'));
 // Accounting navigation is review-only, including when logged in as admin.
 run("S.route='accounting';S.detailSource='accounting';S.status='HANDED_OFF';S.boot.accounting_v2=true;mock.request.status='HANDED_OFF';");
 const review=await run('detailPage()');assert.match(review,/data-action="close"/);assert.match(review,/data-id="accounting"/);assert.doesNotMatch(review,/data-action="(?:newItem|newRequest|upload|editRequest|handoff|newQuote|newSupplier|purchaseActual)"/);
 run("api=async()=>({stats:{},rows:[mock.request,{request_id:'draft',status:'DRAFT',title:'not sent'}],total:1,limit:30,offset:0})");
 const accountList=await run('requestPage()');assert.doesNotMatch(accountList,/สร้างเอกสาร|not sent/);assert.match(accountList,/รับเอกสารและปิดงานแล้ว/);
 run("S.route='requests'");assert.match(await run('requestPage()'),/สร้างเอกสาร/);
 run("S.route='accounting';S.user.permissions=['create']");await assert.rejects(run('requestPage()'));
 console.log('PASS: purchase UI calculations, escaping, actual comparison, voucher and handoff visibility.');
})().catch(e=>{console.error(e);process.exitCode=1});
