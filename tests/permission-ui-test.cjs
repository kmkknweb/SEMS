const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const nodes=new Map(),get=(id)=>{if(!nodes.has(id))nodes.set(id,{querySelectorAll:()=>[],addEventListener:()=>{},close:()=>{},innerHTML:'',value:'',disabled:false});return nodes.get(id);};
const c={console,window:{SEMS_CONFIG:{version:'1.0.0',uiVersion:'1.2.0',endpoint:'https://script.google.com/macros/s/test/exec'}},localStorage:{getItem:()=>null},sessionStorage:{getItem:()=>null},document:{getElementById:get,querySelectorAll:()=>[],addEventListener:()=>{}},URL,Intl,FormData:class{getAll(){return ['approve','accounting']}}};
vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),c);
const run=s=>vm.runInContext(s,c);
(async()=>{
 run(`S.user={user_id:'a',permissions:['admin']};S.boot={departments:[{department_id:'d',department_name:'ฝ่ายบัญชี'}],users:[{user_id:'a',full_name:'ผู้เสนอ',status:'ACTIVE',can_approve:true},{user_id:'p1',full_name:'ผู้อนุมัติหนึ่ง',status:'ACTIVE',can_approve:true,department_id:'d'},{user_id:'p2',full_name:'ผู้อนุมัติสอง',status:'ACTIVE',can_approve:true,department_id:'d'},{user_id:'x',full_name:'ไม่มีสิทธิ์',status:'ACTIVE',can_approve:false},{user_id:'i',full_name:'ปิดบัญชี',status:'INACTIVE',can_approve:true}]};S.detail={request:{request_id:'r',requester_id:'a'}};S.admin={permission_mode:'direct',departments:S.boot.departments};globalThis.capture=null;globalThis.calls=[];openModal=(t,b,h)=>{capture={t,b,h}};api=async(a,p)=>{calls.push({a,p});return {}};refresh=async()=>{};toast=()=>{};`);
 assert.equal(run('eligibleApprovers(S.detail.request,S.boot.users).map(x=>x.user_id).join(",")'),'p1,p2');
 run('submitForm()');assert.match(run('capture.b'),/id="approverSelect"/);assert.match(get('approverSelect').innerHTML,/ผู้อนุมัติหนึ่ง/);assert.doesNotMatch(get('approverSelect').innerHTML,/ไม่มีสิทธิ์|ปิดบัญชี|ผู้เสนอ/);
 const add=get('addApprover'),select=get('approverSelect');select.value='p2';select.onchange();assert.equal(add.disabled,false);add.onclick();assert.doesNotMatch(select.innerHTML,/ผู้อนุมัติสอง/);
 select.value='p1';select.onchange();add.onclick();assert.match(get('chosenOrder').innerHTML,/1\. ผู้อนุมัติสอง[\s\S]*2\. ผู้อนุมัติหนึ่ง/);
 await run("capture.h({approval_mode:'SEQUENTIAL'})");assert.equal(run('calls[0].p.approver_ids.join(",")'),'p2,p1');
 run('userForm({user_id:"u",permissions:["create","accounting","approve"]})');assert.match(run('capture.b'),/สร้างและเสนอขออนุมัติ \(ทุกบัญชีที่ใช้งาน\)/);assert.match(run('capture.b'),/value="accounting" checked/);assert.match(run('capture.b'),/value="approve" checked/);assert.doesNotMatch(run('capture.b'),/name="role_id"/);
 await run("capture.h({username:'test',email:'test@example.test',full_name:'Test',department_id:'d',status:'ACTIVE'}, {})");assert.equal(run("calls[1].p.permissions.join(',')"),'approve,accounting');
 run("S.admin.permission_mode='legacy'");assert.throws(()=>run('userForm({})'));
 console.log('PASS: dropdown filtering, multi-approver order, permission checkboxes and old backend guard.');
})().catch(e=>{console.error(e);process.exitCode=1});
