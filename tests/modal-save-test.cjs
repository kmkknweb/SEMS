const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const base=path.resolve(__dirname,'..'),app=fs.readFileSync(path.join(base,'app.js'),'utf8');
const nodes=new Map(),listeners={};
function make(){return {hidden:false,disabled:false,open:true,textContent:'บันทึก',className:'',elements:[],classList:{add(){},remove(){},contains(){return false}},setAttribute(){},removeAttribute(){},querySelectorAll(){return[]},addEventListener(name,f){this.listeners??={};this.listeners[name]=f},showModal(){this.open=true},close(){this.open=false}}}
function get(id){if(!nodes.has(id))nodes.set(id,make());return nodes.get(id)}
const c={console,window:{SEMS_CONFIG:{version:'1.0.0',uiVersion:'1.1.1',endpoint:'https://script.google.com/macros/s/test/exec'}},localStorage:{getItem:()=>null},sessionStorage:{getItem:()=>null},document:{querySelectorAll:()=>[],getElementById:get,addEventListener(){}},URL,Intl,setTimeout,clearTimeout,AbortController,FormData:class{*[Symbol.iterator](){yield ['title','test']}}};
vm.createContext(c);vm.runInContext(app,c);
const run=s=>vm.runInContext(s,c),form=get('modalForm'),save=get('modalSave'),error=get('modalError'),event={preventDefault(){}};
(async()=>{
 assert.equal(form.noValidate,true);
 let focused=false;const invalid={willValidate:true,validity:{valid:false,valueMissing:true},labels:[{textContent:'ชื่อเรื่อง'}],classList:{add(){}},setAttribute(){},scrollIntoView(){},focus(){focused=true}};
 form.elements=[invalid];run('globalThis.saves=0;submitHandler=async()=>{saves++}');
 await form.listeners.submit(event);assert.equal(run('saves'),0);assert.match(error.textContent,/ชื่อเรื่อง/);assert.equal(focused,true);assert.equal(save.disabled,false);
 const row={parentElement:{querySelectorAll:()=>[{},row]}};
 form.elements=[{...invalid,validity:{valid:false,stepMismatch:true},labels:[{textContent:'ราคาต่อหน่วย'}],closest:()=>row}];
 await form.listeners.submit(event);assert.match(error.textContent,/รายการที่ 2.*ราคาต่อหน่วย/);
 form.elements=[];run('submitHandler=async()=>{saves++;throw Error("บรรทัดไม่ครบ")}');
 await form.listeners.submit(event);assert.equal(run('saves'),1);assert.equal(error.textContent,'บรรทัดไม่ครบ');assert.equal(save.disabled,false);
 run('submitHandler=async()=>{saves++;await new Promise(r=>globalThis.finish=r);return true}');
 let pending=form.listeners.submit(event);assert.equal(save.disabled,true);assert.match(save.textContent,/กำลังบันทึก/);assert.match(error.textContent,/กำลังส่งข้อมูล/);
 await form.listeners.submit(event);assert.equal(run('saves'),2);run('finish()');await pending;assert.equal(get('modal').open,false);
 get('modal').open=true;run('submitHandler=async()=>{throw uncertainError("saveRequest","รอการตอบกลับเกินกำหนด")}');
 await form.listeners.submit(event);assert.equal(save.disabled,true);assert.match(error.textContent,/ตรวจรายการก่อนกดบันทึกซ้ำ/);
 console.log('PASS: invalid fields and row messages, async pending, second click blocked, handled server error, success and uncertain result.');
})().catch(e=>{console.error(e);process.exitCode=1});
