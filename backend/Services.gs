// ===== START Services.gs =====
// Requests and approval documents
const TYPES_=['จัดซื้อ','จ้างงาน/ผู้รับเหมา','ค่าใช้จ่ายทั่วไป','เร่งด่วน','ประจำ','เบิกคืน'];
const NUMBER_PREFIX_={'จัดซื้อ':'PO','จ้างงาน/ผู้รับเหมา':'WO','ค่าใช้จ่ายทั่วไป':'EX','เร่งด่วน':'UR','ประจำ':'RC','เบิกคืน':'RB'};
function numberingReady_(){return ['REQUESTS','PETTY_CASH_TRANSACTIONS'].every(n=>headers_(sheet_(n)).join(',')===SCHEMA[n]);}
function nextDocumentNo_(prefix,y){
 const year=year_(y);need_([...Object.values(NUMBER_PREFIX_),'PV','PC'].includes(prefix),'ประเภทเลขเอกสารไม่ถูกต้อง');
 const key='number_seq:'+year+':'+prefix,stem=prefix+'-'+year+'-',counter=maybe_('SETTINGS',key);
 let max=counter?Number(counter.value):0;need_(Number.isSafeInteger(max)&&max>=0,'ตัวนับเลขเอกสารไม่ถูกต้อง');
 const table=prefix==='PC'?'PETTY_CASH_TRANSACTIONS':'REQUESTS',field=prefix==='PC'?'transaction_no':prefix==='PV'?'voucher_no':'request_no';
 rows_(table).forEach(r=>{const value=String(r[field]||'');if(value.startsWith(stem)&&/^\d+$/.test(value.slice(stem.length)))max=Math.max(max,Number(value.slice(stem.length)));});
 need_(Number.isSafeInteger(max+1),'เลขเอกสารเกินกำหนด');const next=max+1;
 if(counter)update_('SETTINGS',key,{value:next});else add_('SETTINGS',{key,value:next,description:'ตัวนับเลขเอกสารภายใน'});
 return stem+String(next).padStart(4,'0');
}
function resetNumbering_(p,u){
 requirePerm_(u,'admin');const year=year_(p.year);need_(p.confirm==='RESET '+year,'กรุณาพิมพ์ RESET '+year+' เพื่อยืนยัน');
 need_(!rows_('REQUESTS').some(r=>same_(r.year,year))&&!rows_('PETTY_CASH_TRANSACTIONS').some(t=>same_(t.year,year)),'ยังมีเอกสารหรือรายการเงินสดย่อยในปีนี้ (รวมรายการยกเลิก) ต้องนำข้อมูลทดสอบออกอย่างครบถ้วนก่อน ระบบจะไม่ลบข้อมูลให้');
 const keys=rows_('SETTINGS').filter(r=>String(r.key).startsWith('number_seq:'+year+':')).map(r=>r.key);
 keys.forEach(key=>remove_('SETTINGS',key));log_(u,'RESET_NUMBERING','SETTINGS',String(year),'',keys);return {year,reset:keys.length};
}
function voucherRecord_(r){
 if(!r.voucher_no&&!r.voucher_json)return null;
 need_(r.voucher_no&&r.voucher_json,'ข้อมูลใบสำคัญจ่ายไม่สมบูรณ์');let v;try{v=JSON.parse(String(r.voucher_json));}catch(e){need_(false,'ข้อมูลใบสำคัญจ่ายผิดรูปแบบ');}
 need_(v&&Array.isArray(v.items)&&v.items.length&&Number.isFinite(v.total),'ข้อมูลใบสำคัญจ่ายไม่สมบูรณ์');return {...v,voucher_no:String(r.voucher_no)};
}
function saveVoucher_(p,u){
 const r=request_(u,p.request_id),ready=['APPROVED','RECEIVED','HANDED_OFF','CLOSED'].includes(r.status);
 need_(ready&&((perm_(u,'create')&&(perm_(u,'admin')||same_(r.requester_id,u.user_id)))||(perm_(u,'accounting')&&['HANDED_OFF','CLOSED'].includes(r.status))),'ยังไม่พร้อมหรือไม่มีสิทธิ์จัดทำใบสำคัญจ่าย');
 const prior=voucherRecord_(r),actual=purchaseActual_(r);let snapshot;
 if(actual){
  need_(!actual.requires_explanation||!!txt_(actual.explanation),'กรุณาระบุคำชี้แจงก่อนจัดทำใบสำคัญจ่าย');
  if(prior&&prior.source==='purchase'&&same_(prior.source_revision,actual.revision))return prior;
  snapshot={...actual,source:'purchase',source_revision:actual.revision};
 }else{
  need_(r.expense_type!=='จัดซื้อ'||['HANDED_OFF','CLOSED'].includes(r.status),'กรุณาบันทึกผลซื้อจริงก่อน');
  if(!p.details&&prior)return prior;
  const d=p.details||{},total=number_(d.amount,'ยอดตามหลักฐาน',.01,1e10),approved=number_(r.amount,'ยอดอนุมัติ',.01,1e10);
  const delta=Math.round(total*100)-Math.round(approved*100),base=Math.round(approved*100),requires_explanation=Math.abs(delta)*100>20*base;
  snapshot={source:'manual',purchase_date:date_(d.purchase_date),payee:required_(d.payee,'ชื่อผู้รับเงิน',250),invoice_no:txt_(d.invoice_no,150),items:[{description:required_(d.description,'รายการตามหลักฐาน',2000),quantity:1,unit:'รายการ',unit_price:total,amount:total}],total,approved,difference:delta/100,percentage:Math.round(delta/base*10000)/100,requires_explanation,explanation:requires_explanation?required_(d.explanation,'คำชี้แจงส่วนต่างเกิน 20%',2000):txt_(d.explanation,2000)};
 }
 const voucherNo=r.voucher_no||nextDocumentNo_('PV',r.year);
 const record={...snapshot,issued_by:prior?.issued_by||u.user_id,issued_at:prior?.issued_at||now_(),updated_by:u.user_id,updated_at:now_()};
 const json=JSON.stringify(record);need_(json.length<=45000,'รายละเอียดใบสำคัญจ่ายยาวเกินกำหนด');
 update_('REQUESTS',r.request_id,{voucher_no:voucherNo,voucher_json:json,updated_at:now_()});
 log_(u,'SAVE_VOUCHER','REQUESTS',r.request_id,prior||'',{voucher_no:voucherNo,...record});return {voucher_no:voucherNo,...record};
}
function canView_(u,r){return perm_(u,'view_all')||(perm_(u,'accounting')&&['HANDED_OFF','CLOSED'].includes(r.status))||same_(r.requester_id,u.user_id)||rows_('APPROVALS').some(a=>same_(a.request_id,r.request_id)&&same_(a.approver_id,u.user_id));}
function request_(u,id){const r=get_('REQUESTS',id);need_(canView_(u,r),'คุณไม่มีสิทธิ์ดูเอกสารนี้');return r;}
function owner_(u,r){requirePerm_(u,'create');need_(perm_(u,'admin')||same_(r.requester_id,u.user_id),'เฉพาะเจ้าของเอกสารหรือผู้ดูแล');}
function editable_(u,r){owner_(u,r);need_(['DRAFT','RETURNED','REJECTED'].includes(r.status),'สถานะนี้ไม่สามารถแก้ไขได้');}
function bootstrap_(p,u){return {user:publicUser_(u),departments:list_('DEPARTMENTS'),users:userNames_(),suppliers:list_('SUPPLIERS'),funds:fundsFor_(u),types:TYPES_,purchase_v2:purchaseReady_(),accounting_v2:true,numbering_v2:numberingReady_(),max_upload_mb:Number(setting_('max_upload_mb',8)),year:Number(today_().slice(0,4))+543};}
function listRequests_(p,u){
 const accounting=p.scope==='accounting';if(accounting)requirePerm_(u,'accounting');if(p.mine==='approval')requirePerm_(u,'approve');
 const year=year_(p.year),query=txt_(p.query,150).toLowerCase();
 let arr=list_('REQUESTS',r=>canView_(u,r)&&(!accounting||['HANDED_OFF','CLOSED'].includes(r.status))&&(same_(r.year,year)||(p.include_open&&!['CLOSED','CANCELLED','REJECTED'].includes(r.status))));
 const stats={};arr.forEach(r=>stats[r.status]=(stats[r.status]||0)+1);
 const pending=rows_('APPROVALS').filter(a=>same_(a.approver_id,u.user_id)&&a.status==='PENDING').map(a=>a.request_id);
 arr=arr.filter(r=>(!p.status||r.status===p.status)&&(p.mine!=='approval'||pending.includes(r.request_id))&&(!query||[r.request_no,r.voucher_no,r.title,r.description].join(' ').toLowerCase().includes(query)));
 arr=arr.map(({purchase_actual_json,voucher_json,...r})=>r);arr.sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at)));return {...page_(arr,p),stats,pending:pending.length};
}
function requestDetail_(p,u){const r=request_(u,p.request_id),id=r.request_id,items=list_('REQUEST_ITEMS',v=>same_(v.request_id,id)),quotes=list_('QUOTATIONS',v=>same_(v.request_id,id)),approvals=list_('APPROVALS',v=>same_(v.request_id,id)),handoffs=list_('ACCOUNTING_HANDOFF',v=>v.reference_type==='REQUEST'&&same_(v.reference_id,id));const refs=new Set([id,...quotes.map(q=>q.quotation_id),...handoffs.map(h=>h.handoff_id)]);const {purchase_actual_json,voucher_json,...publicRequest}=strip_(r);return {request:publicRequest,purchase_actual:purchaseActual_(r),voucher:voucherRecord_(r),items,quotes,approvals,handoffs,documents:list_('DOCUMENTS',d=>active_(d)&&refs.has(d.reference_id)).map(docPublic_),history:list_('ACTIVITY_LOG',a=>same_(a.reference_id,id)).reverse()};}
function saveRequest_(p,u){
 requirePerm_(u,'create');const old=p.request_id?request_(u,p.request_id):null;if(old)editable_(u,old);
 const y=old?old.year:year_(p.year),dept=perm_(u,'admin')?required_(p.department_id,'ฝ่าย',80):u.department_id;deptValid_(dept);
 need_(TYPES_.includes(p.expense_type),'ประเภทไม่ถูกต้อง');if(old&&/^(PO|WO|EX|UR|RC|RB)-/.test(String(old.request_no)))need_(p.expense_type===old.expense_type,'ประเภทสัมพันธ์กับเลขเอกสาร หากเลือกผิดให้ยกเลิกและสร้างใหม่');
 if(p.purchase_items!==undefined)need_(purchaseReady_(),'กรุณาอัปเกรดฐานข้อมูลก่อน');
 const initialItems=p.purchase_items===undefined?null:purchaseItems_(p.purchase_items,false);
 need_(!initialItems||(!old&&p.expense_type==='จัดซื้อ'),'เพิ่มรายการหลายบรรทัดได้เฉพาะเอกสารจัดซื้อใหม่');
 const patch={title:required_(p.title,'ชื่อเรื่อง',250),expense_type:p.expense_type,department_id:dept,description:txt_(p.description),reason:txt_(p.reason),due_date:date_(p.due_date,true),updated_at:now_()};
 if(!old||(!old.selected_quotation_id&&!rows_('REQUEST_ITEMS').some(i=>same_(i.request_id,old.request_id))))patch.amount=number_(p.amount||0,'จำนวนเงิน');
 if(old){update_('REQUESTS',old.request_id,patch);log_(u,'EDIT','REQUESTS',old.request_id,'',patch);return old.request_id;}
 const id=id_(),requestNo=nextDocumentNo_(NUMBER_PREFIX_[p.expense_type],y);
 add_('REQUESTS',{request_id:id,request_no:requestNo,year:y,requester_id:u.user_id,approval_round:0,status:'DRAFT',created_at:now_(),...patch,...(initialItems&&initialItems.length?{amount:0}:{})});if(initialItems&&initialItems.length){appendPurchaseItems_(id,initialItems);recalc_(get_('REQUESTS',id));}log_(u,'CREATE','REQUESTS',id);return id;
}
function recalc_(r){const items=rows_('REQUEST_ITEMS').filter(i=>same_(i.request_id,r.request_id));const q=r.selected_quotation_id?maybe_('QUOTATIONS',r.selected_quotation_id):null;const amount=q?Number(q.amount):Math.round(items.reduce((s,i)=>s+Number(i.amount),0)*100)/100;update_('REQUESTS',r.request_id,{amount,updated_at:now_()});}
function saveItem_(p,u){const r=request_(u,p.request_id);editable_(u,r);const q=number_(p.quantity,'จำนวน',0.01),price=number_(p.unit_price,'ราคาต่อหน่วย');const patch={request_id:r.request_id,description:required_(p.description,'รายการ',500),quantity:q,unit:txt_(p.unit,50),unit_price:price,amount:Math.round(q*price*100)/100};if(p.item_id){need_(same_(get_('REQUEST_ITEMS',p.item_id).request_id,r.request_id),'รายการไม่ตรง');update_('REQUEST_ITEMS',p.item_id,patch);}else add_('REQUEST_ITEMS',{item_id:id_(),...patch});recalc_(r);return true;}
function deleteItem_(p,u){const i=get_('REQUEST_ITEMS',p.item_id),r=request_(u,i.request_id);editable_(u,r);remove_('REQUEST_ITEMS',i.item_id);recalc_(r);return true;}
// Purchase estimate and actual result. The approved amount and estimate lines stay unchanged after approval.
function purchaseReady_(){return headers_(sheet_('REQUESTS')).join(',')===SCHEMA.REQUESTS;}
function purchaseItems_(input,actual){
 need_(Array.isArray(input)&&input.length<=50&&(!actual||input.length>0),'ระบุรายการ 1–50 บรรทัด');
 const rows=input.map((v,i)=>{
  need_(v&&typeof v==='object','รายการไม่ถูกต้อง');
  const quantity=number_(v.quantity,'จำนวนรายการ '+(i+1),0.01,1e7), unit_price=number_(v.unit_price,'ราคาต่อหน่วยรายการ '+(i+1),0,1e9);
  const amount=number_(Math.round(Math.round(quantity*100)*Math.round(unit_price*100)/100)/100,'ยอดรายการ '+(i+1),0,1e10);
  return {description:required_(v.description,'ชื่อรายการ '+(i+1),300),quantity,unit:required_(v.unit,'หน่วยรายการ '+(i+1),50),unit_price,amount,...(actual?{estimate_item_id:txt_(v.estimate_item_id,80)}:{})};
 });
 purchaseTotal_(rows);
 return rows;
}
function purchaseTotal_(rows){return number_(rows.reduce((n,r)=>n+Math.round(Number(r.amount)*100),0)/100,'ยอดรวมรายการ',0,1e10);}
function appendPurchaseItems_(requestId,items){
 if(!items.length)return;
 const sh=sheet_('REQUEST_ITEMS'),cols=SCHEMA.REQUEST_ITEMS.split(','),start=sh.getLastRow()+1;
 const records=items.map(i=>({...i,request_id:requestId,item_id:id_()}));
 if(start+records.length-1>sh.getMaxRows())sh.insertRowsAfter(sh.getMaxRows(),start+records.length-1-sh.getMaxRows());
 sh.getRange(start,1,records.length,cols.length).setValues(records.map(r=>cols.map(k=>safeCell_(r[k]))));delete cacheRows_.REQUEST_ITEMS;
}
function savePurchaseItems_(p,u){
 requirePerm_(u,'create');need_(purchaseReady_(),'กรุณาอัปเกรดฐานข้อมูลก่อน');const r=request_(u,p.request_id);editable_(u,r);need_(r.expense_type==='จัดซื้อ','ใช้เฉพาะเอกสารจัดซื้อ');
 const items=purchaseItems_(p.items,false);need_(items.length,'เพิ่มอย่างน้อยหนึ่งรายการ');
 purchaseTotal_([...rows_('REQUEST_ITEMS').filter(i=>same_(i.request_id,r.request_id)),...items]);
 appendPurchaseItems_(r.request_id,items);recalc_(r);log_(u,'ADD_PURCHASE_ITEMS','REQUESTS',r.request_id,'',items);return true;
}
function purchaseActual_(r){
 if(!r.purchase_actual_json)return null;
 let v;try{v=JSON.parse(String(r.purchase_actual_json));}catch(e){need_(false,'ข้อมูลผลซื้อจริงผิดรูปแบบ กรุณาติดต่อผู้ดูแล');}
 need_(v&&Array.isArray(v.items)&&v.items.length>0&&Number.isFinite(v.total),'ข้อมูลผลซื้อจริงไม่สมบูรณ์');return v;
}
function savePurchaseActual_(p,u){
 requirePerm_(u,'create');need_(purchaseReady_(),'กรุณาอัปเกรดฐานข้อมูลก่อน');const r=request_(u,p.request_id);owner_(u,r);
 need_(r.expense_type==='จัดซื้อ'&&['APPROVED','RECEIVED'].includes(r.status),'บันทึกผลซื้อจริงได้หลังอนุมัติและก่อนส่งบัญชีเท่านั้น');
 const previous=purchaseActual_(r);need_(String(p.expected_revision||'')===String(previous?.revision||''),'ข้อมูลถูกแก้ไขแล้ว กรุณาเปิดเอกสารใหม่');
 const items=purchaseItems_(p.items,true), estimate=rows_('REQUEST_ITEMS').filter(i=>same_(i.request_id,r.request_id)), allowed=new Set(estimate.map(i=>String(i.item_id))), seen=new Set();
 items.forEach(i=>{if(i.estimate_item_id){need_(allowed.has(i.estimate_item_id)&&!seen.has(i.estimate_item_id),'รายการอ้างอิงไม่ตรงหรือซ้ำ');seen.add(i.estimate_item_id);}});
 const total=purchaseTotal_(items),approved=number_(r.amount,'ยอดอนุมัติ',0.01,1e10);
 need_(total>0,'ยอดซื้อจริงต้องมากกว่าศูนย์');
 const deltaC=Math.round(total*100)-Math.round(approved*100), approvedC=Math.round(approved*100), requires_explanation=Math.abs(deltaC)*100>20*approvedC;
 const explanation=requires_explanation?required_(p.explanation,'คำชี้แจงส่วนต่างเกิน 20%',2000):txt_(p.explanation,2000);
 const actual={items,total,approved,difference:deltaC/100,percentage:Math.round(deltaC/approvedC*10000)/100,requires_explanation,explanation,purchase_date:date_(p.purchase_date),payee:required_(p.payee,'ชื่อผู้รับเงิน / ผู้ขาย',250),invoice_no:txt_(p.invoice_no,150),saved_by:u.user_id,saved_at:now_(),revision:id_()};
 const json=JSON.stringify(actual);need_(json.length<=45000,'รายละเอียดผลซื้อจริงยาวเกินกำหนด');
 update_('REQUESTS',r.request_id,{purchase_actual_json:json,updated_at:now_()});add_('ACTIVITY_LOG',{activity_id:id_(),user_id:u.user_id,action:'SAVE_PURCHASE_ACTUAL',module:'REQUESTS',reference_id:r.request_id,old_value:previous?JSON.stringify(previous):'',new_value:json,created_at:now_()});return actual;
}
function saveSupplier_(p,u){requirePerm_(u,'create');const id=p.supplier_id||id_();const patch={supplier_name:required_(p.supplier_name,'ชื่อผู้รับเหมา/ผู้ขาย',250),contact_person:txt_(p.contact_person,150),phone:txt_(p.phone,80),email:txt_(p.email,200),address:txt_(p.address,500),notes:txt_(p.notes),status:p.status==='INACTIVE'?'INACTIVE':'ACTIVE'};if(p.supplier_id){requirePerm_(u,'admin');update_('SUPPLIERS',id,patch);}else add_('SUPPLIERS',{supplier_id:id,...patch});log_(u,'SAVE','SUPPLIERS',id,'',patch);return id;}
function saveQuote_(p,u){const r=request_(u,p.request_id);editable_(u,r);need_(active_(get_('SUPPLIERS',p.supplier_id)),'ผู้ขายถูกปิด');const id=p.quotation_id||id_(),patch={request_id:r.request_id,supplier_id:p.supplier_id,quotation_no:txt_(p.quotation_no,100),quotation_date:date_(p.quotation_date,true),amount:number_(p.amount,'ราคา'),delivery_days:txt_(p.delivery_days,100),warranty:txt_(p.warranty,250),conditions:txt_(p.conditions),notes:txt_(p.notes)};if(p.quotation_id){need_(same_(get_('QUOTATIONS',id).request_id,r.request_id),'ใบเสนอราคาไม่ตรง');update_('QUOTATIONS',id,patch);}else add_('QUOTATIONS',{quotation_id:id,...patch,created_at:now_()});if(r.selected_quotation_id===id)recalc_(r);log_(u,'SAVE_QUOTE','REQUESTS',r.request_id,'',id);return id;}
function deleteQuote_(p,u){const q=get_('QUOTATIONS',p.quotation_id),r=request_(u,q.request_id);editable_(u,r);need_(!rows_('DOCUMENTS').some(d=>active_(d)&&d.reference_type==='QUOTATION'&&same_(d.reference_id,q.quotation_id)),'นำเอกสารแนบออกก่อนลบใบเสนอราคา');remove_('QUOTATIONS',q.quotation_id);if(same_(r.selected_quotation_id,q.quotation_id)){update_('REQUESTS',r.request_id,{selected_quotation_id:'',selection_reason:''});recalc_({...r,selected_quotation_id:''});}log_(u,'DELETE_QUOTE','REQUESTS',r.request_id,'',q.quotation_id);return true;}
function chooseQuote_(p,u){const r=request_(u,p.request_id);editable_(u,r);const q=get_('QUOTATIONS',p.quotation_id);need_(same_(q.request_id,r.request_id),'ใบเสนอราคาไม่ตรง');update_('REQUESTS',r.request_id,{selected_quotation_id:q.quotation_id,selection_reason:required_(p.selection_reason,'เหตุผลที่เลือก'),amount:Number(q.amount),updated_at:now_()});return true;}
function submit_(p,u){
 const r=request_(u,p.request_id);editable_(u,r);need_(Number(r.amount)>0,'ระบุยอดที่เสนอขอก่อนส่ง');need_(!rows_('QUOTATIONS').some(q=>same_(q.request_id,r.request_id))||!!r.selected_quotation_id,'เลือกใบเสนอราคาก่อนส่ง');
 const ids=Array.isArray(p.approver_ids)?Array.from(new Set(p.approver_ids)):[];need_(ids.length>0&&ids.length<=20,'เลือกผู้อนุมัติ 1–20 คน');
 ids.forEach(id=>{const a=get_('USERS',id);need_(active_(a)&&rolePermissions_(a.role_id).some(x=>x==='approve'||x==='admin')&&!same_(id,r.requester_id),'ผู้อนุมัติไม่ถูกต้อง หรือเป็นเจ้าของเอกสาร');});
 const mode=p.approval_mode==='SEQUENTIAL'?'SEQUENTIAL':'PARALLEL',round=Number(r.approval_round||0)+1;
 // If submission is retried after a partial failure, remove only uncommitted next-round rows.
 rows_('APPROVALS').filter(a=>same_(a.request_id,r.request_id)&&same_(a.approval_round,round)).forEach(a=>remove_('APPROVALS',a.approval_id));
 ids.forEach((id,i)=>add_('APPROVALS',{approval_id:id_(),request_id:r.request_id,approval_round:round,approver_id:id,step_order:i+1,status:mode==='PARALLEL'||i===0?'PENDING':'WAITING',assigned_at:now_()}));
 update_('REQUESTS',r.request_id,{approval_mode:mode,approval_round:round,status:'PENDING',updated_at:now_()});log_(u,'SUBMIT','REQUESTS',r.request_id,'',ids);return r.request_id;
}
function decide_(p,u){
 requirePerm_(u,'approve');const r=request_(u,p.request_id);need_(r.status==='PENDING','เอกสารไม่ได้รออนุมัติ');let arr=rows_('APPROVALS').filter(a=>same_(a.request_id,r.request_id)&&same_(a.approval_round,r.approval_round));const a=arr.find(a=>same_(a.approver_id,u.user_id)&&a.status==='PENDING');need_(!!a,'ยังไม่ถึงลำดับของคุณหรือคุณได้พิจารณาแล้ว');need_(['APPROVED','REJECTED','RETURNED'].includes(p.decision),'ผลไม่ถูกต้อง');const comments=p.decision==='APPROVED'?txt_(p.comments):required_(p.comments,'เหตุผล');
 update_('APPROVALS',a.approval_id,{status:p.decision,decision:p.decision,comments,decision_at:now_()});
 arr=rows_('APPROVALS').filter(a=>same_(a.request_id,r.request_id)&&same_(a.approval_round,r.approval_round));let status='PENDING';
 if(p.decision!=='APPROVED'){status=p.decision;arr.filter(x=>['PENDING','WAITING'].includes(x.status)).forEach(x=>update_('APPROVALS',x.approval_id,{status:'CANCELLED'}));}
 else if(arr.every(x=>x.status==='APPROVED'))status='APPROVED';
 else if(r.approval_mode==='SEQUENTIAL'){const next=arr.filter(x=>x.status==='WAITING').sort((a,b)=>a.step_order-b.step_order)[0];if(next)update_('APPROVALS',next.approval_id,{status:'PENDING',assigned_at:now_()});}
 update_('REQUESTS',r.request_id,{status,updated_at:now_()});log_(u,'DECIDE','REQUESTS',r.request_id,'',p.decision);return status;
}
function receive_(p,u){const r=request_(u,p.request_id);owner_(u,r);need_(r.status==='APPROVED','ต้องอนุมัติก่อนบันทึกตรวจรับ');update_('REQUESTS',r.request_id,{status:'RECEIVED',receiving_note:required_(p.receiving_note,'รายละเอียดการตรวจรับ'),received_at:date_(p.received_at),updated_at:now_()});log_(u,'RECEIVE','REQUESTS',r.request_id);return true;}
function handoff_(p,u){const r=request_(u,p.request_id);owner_(u,r);need_(['APPROVED','RECEIVED'].includes(r.status),'ยังไม่พร้อมส่งเอกสารให้บัญชี');if(r.expense_type==='จัดซื้อ'&&purchaseReady_())need_(!!purchaseActual_(r),'กรุณาบันทึกผลซื้อจริงและคำชี้แจง (ถ้ามี) ก่อนส่งบัญชี');const id=id_();add_('ACCOUNTING_HANDOFF',{handoff_id:id,reference_type:'REQUEST',reference_id:r.request_id,year:r.year,sent_by:u.user_id,sent_at:now_(),status:'SENT',notes:txt_(p.notes)});update_('REQUESTS',r.request_id,{status:'HANDED_OFF',updated_at:now_()});log_(u,'HANDOFF','REQUESTS',r.request_id);return id;}
function closeRequest_(p,u){requirePerm_(u,'accounting');const r=request_(u,p.request_id);need_(r.status==='HANDED_OFF','ต้องส่งเอกสารให้บัญชีก่อน');const h=rows_('ACCOUNTING_HANDOFF').find(h=>h.reference_type==='REQUEST'&&same_(h.reference_id,r.request_id)&&h.status==='SENT');need_(!!h,'ไม่พบการส่งเอกสาร');update_('ACCOUNTING_HANDOFF',h.handoff_id,{received_by:u.user_id,received_at:now_(),status:'RECEIVED',notes:txt_([h.notes,p.notes].filter(Boolean).join('\n'))});update_('REQUESTS',r.request_id,{status:'CLOSED',updated_at:now_()});log_(u,'CLOSE','REQUESTS',r.request_id);return true;}
function cancelRequest_(p,u){const r=request_(u,p.request_id);owner_(u,r);need_(['DRAFT','RETURNED','REJECTED','PENDING'].includes(r.status),'ยกเลิกสถานะนี้ไม่ได้');const reason=required_(p.reason,'เหตุผล');rows_('APPROVALS').filter(a=>same_(a.request_id,r.request_id)&&['WAITING','PENDING'].includes(a.status)).forEach(a=>update_('APPROVALS',a.approval_id,{status:'CANCELLED'}));update_('REQUESTS',r.request_id,{status:'CANCELLED',updated_at:now_()});log_(u,'CANCEL','REQUESTS',r.request_id,'',reason);return true;}
function sendApprovalEmail_(p,u){const r=request_(u,p.request_id);need_(r.status==='PENDING','เอกสารไม่ได้รออนุมัติ');need_(perm_(u,'admin')||same_(r.requester_id,u.user_id)||rows_('APPROVALS').some(a=>same_(a.request_id,r.request_id)&&same_(a.approver_id,u.user_id)),'ไม่มีสิทธิ์ส่ง');const ids=rows_('APPROVALS').filter(a=>same_(a.request_id,r.request_id)&&same_(a.approval_round,r.approval_round)&&a.status==='PENDING').map(a=>a.approver_id);const results=[];ids.forEach(id=>{const a=get_('USERS',id);let status='FAILED';try{need_(active_(a)&&!!a.email,'ไม่พบอีเมล');MailApp.sendEmail({to:a.email,subject:'SEMS: เอกสารรอพิจารณา '+r.request_no,body:'เรียน '+a.full_name+'\nมีเอกสารรอพิจารณาในระบบ SEMS\n'+WEB+'?request='+encodeURIComponent(r.request_id)+'\nกรุณาเข้าสู่ระบบเพื่อดูเอกสาร'});status='SENT';}catch(e){console.error(e);}add_('NOTIFICATIONS',{notification_id:id_(),event_code:'APPROVAL',reference_id:r.request_id,recipient_id:id,channel:'EMAIL',status,message:r.request_no,created_at:now_()});results.push({name:a.full_name,status});});return results;}
function history_(p,u){if(p.request_id){request_(u,p.request_id);return page_(list_('ACTIVITY_LOG',a=>same_(a.reference_id,p.request_id)).reverse(),p);}requirePerm_(u,'admin');return page_(list_('ACTIVITY_LOG').reverse(),p);}
// Petty cash: records only, no actual payment.
function fundVisible_(u,f){return perm_(u,'admin')||perm_(u,'accounting')||same_(f.custodian_id,u.user_id);}
function fundsFor_(u){return list_('PETTY_CASH_FUNDS',f=>fundVisible_(u,f));}
function fund_(u,id,write=false){const f=get_('PETTY_CASH_FUNDS',id);need_(fundVisible_(u,f),'ไม่มีสิทธิ์เข้าถึงกองเงิน');if(write){need_(active_(f)&&(perm_(u,'admin')||(perm_(u,'cash')&&same_(u.user_id,f.custodian_id))),'ไม่มีสิทธิ์บันทึกกองเงิน');}return f;}
function signed_(t){return (t.transaction_type==='RECEIVE'?1:-1)*Number(t.amount);}
function cash_(p,u){const f=fund_(u,p.fund_id),y=year_(p.year),all=list_('PETTY_CASH_TRANSACTIONS',t=>same_(t.fund_id,f.fund_id)&&t.status==='ACTIVE');let balance=Math.round(all.filter(t=>Number(t.year)<y).reduce((s,t)=>s+signed_(t),0)*100)/100;const opening=balance;const list=all.filter(t=>same_(t.year,y)).sort((a,b)=>String(a.transaction_date).localeCompare(String(b.transaction_date))||String(a.created_at).localeCompare(String(b.created_at))).map(t=>({...t,balance:balance=Math.round((balance+signed_(t))*100)/100}));const result=page_(list.reverse(),p),refs=new Set(result.rows.map(t=>t.transaction_id));return {...result,fund:strip_(f),opening,balance,documents:list_('DOCUMENTS',d=>d.reference_type==='CASH'&&refs.has(d.reference_id)&&active_(d)).map(docPublic_),handoffs:list_('ACCOUNTING_HANDOFF',h=>h.reference_type==='CASH'&&refs.has(h.reference_id))};}
function checkCashBalance_(id,add,exclude){let arr=rows_('PETTY_CASH_TRANSACTIONS').filter(t=>same_(t.fund_id,id)&&active_(t)&&!same_(t.transaction_id,exclude));if(add)arr.push(add);arr.sort((a,b)=>String(a.transaction_date).localeCompare(String(b.transaction_date))||String(a.created_at).localeCompare(String(b.created_at)));let bal=0;for(const t of arr){bal=Math.round((bal+signed_(t))*100)/100;need_(bal>=0,'ยอดเงินสดคงเหลือติดลบ ณ วันที่ '+t.transaction_date);}}
function saveCash_(p,u){const f=fund_(u,p.fund_id,true);need_(['RECEIVE','SPEND','RETURN'].includes(p.transaction_type),'ประเภทไม่ถูกต้อง');const date=date_(p.transaction_date),year=Number(date.slice(0,4))+543;const t={transaction_id:id_(),fund_id:f.fund_id,year,transaction_date:date,transaction_type:p.transaction_type,description:required_(p.description,'รายละเอียด'),amount:number_(p.amount,'จำนวนเงิน',0.01),recorded_by:u.user_id,created_at:now_(),status:'ACTIVE'};checkCashBalance_(f.fund_id,t);t.transaction_no=nextDocumentNo_('PC',year);add_('PETTY_CASH_TRANSACTIONS',t);log_(u,'CREATE','PETTY_CASH_TRANSACTIONS',t.transaction_id);return t.transaction_id;}
function voidCash_(p,u){const t=get_('PETTY_CASH_TRANSACTIONS',p.transaction_id);fund_(u,t.fund_id,true);need_(active_(t),'รายการถูกยกเลิกแล้ว');need_(!rows_('ACCOUNTING_HANDOFF').some(h=>h.reference_type==='CASH'&&same_(h.reference_id,t.transaction_id)),'ส่งให้บัญชีแล้ว');const reason=required_(p.reason,'เหตุผล');checkCashBalance_(t.fund_id,null,t.transaction_id);update_('PETTY_CASH_TRANSACTIONS',t.transaction_id,{status:'VOID'});log_(u,'VOID','PETTY_CASH_TRANSACTIONS',t.transaction_id,'',reason);return true;}
function cashHandoff_(p,u){const t=get_('PETTY_CASH_TRANSACTIONS',p.transaction_id);fund_(u,t.fund_id,!p.confirm);need_(active_(t),'รายการไม่อยู่ในสถานะใช้งาน');const h=rows_('ACCOUNTING_HANDOFF').find(h=>h.reference_type==='CASH'&&same_(h.reference_id,t.transaction_id));if(p.confirm){requirePerm_(u,'accounting');need_(h&&h.status==='SENT','ยังไม่มีการส่งเอกสาร');update_('ACCOUNTING_HANDOFF',h.handoff_id,{status:'RECEIVED',received_by:u.user_id,received_at:now_()});return true;}need_(!h,'ส่งแล้ว');add_('ACCOUNTING_HANDOFF',{handoff_id:id_(),reference_type:'CASH',reference_id:t.transaction_id,year:t.year,sent_by:u.user_id,sent_at:now_(),status:'SENT',notes:txt_(p.notes)});return true;}
function saveFund_(p,u){requirePerm_(u,'admin');deptValid_(p.department_id);const cust=get_('USERS',p.custodian_id);need_(active_(cust)&&rolePermissions_(cust.role_id).some(x=>x==='cash'||x==='admin'),'ผู้ถือเงินต้องมีสิทธิ์เงินสดย่อย');const id=p.fund_id||id_(),patch={fund_name:required_(p.fund_name,'ชื่อกองเงิน',200),department_id:p.department_id,custodian_id:p.custodian_id,authorized_amount:number_(p.authorized_amount||0,'วงเงิน'),status:p.status==='INACTIVE'?'INACTIVE':'ACTIVE'};if(p.fund_id)update_('PETTY_CASH_FUNDS',id,patch);else add_('PETTY_CASH_FUNDS',{fund_id:id,...patch});log_(u,'SAVE_FUND','PETTY_CASH_FUNDS',id,'',patch);return id;}
// Documents — private files; only accessible through checked request/fund ownership.
function docRef_(u,type,id,write){
 let r;
 if(type==='PURCHASE_ACTUAL'){r=request_(u,id);need_(r.expense_type==='จัดซื้อ','ไม่ใช่เอกสารจัดซื้อ');if(write){owner_(u,r);need_(['APPROVED','RECEIVED'].includes(r.status)&&!!purchaseActual_(r),'บันทึกผลซื้อจริงก่อนแนบหลักฐาน หรือเอกสารถูกส่งให้บัญชีแล้ว');}return r.year;}
 if(type==='REQUEST'||type==='RECEIVING'){r=request_(u,id);if(write){if(type==='REQUEST')editable_(u,r);else{owner_(u,r);need_(['APPROVED','RECEIVED'].includes(r.status),'ยังไม่สามารถแนบเอกสารตรวจรับ');}}return r.year;}
 if(type==='QUOTATION'){const q=get_('QUOTATIONS',id);r=request_(u,q.request_id);if(write)editable_(u,r);return r.year;}
 if(type==='CASH'){const t=get_('PETTY_CASH_TRANSACTIONS',id);fund_(u,t.fund_id,write);if(write)need_(active_(t)&&!rows_('ACCOUNTING_HANDOFF').some(h=>h.reference_type==='CASH'&&same_(h.reference_id,id)),'รายการปิดการแก้ไขแล้ว');return t.year;}
 if(type==='HANDOFF'){const h=get_('ACCOUNTING_HANDOFF',id);need_(h.reference_type==='REQUEST','ประเภทไม่ถูกต้อง');r=request_(u,h.reference_id);if(write){owner_(u,r);need_(h.status==='SENT','บัญชีรับเอกสารแล้ว');}return h.year;}
 need_(false,'ประเภทเอกสารไม่ถูกต้อง');
}
function docPublic_(d){const {drive_file_id,...safe}=d;return strip_(safe);}
function childFolder_(parent,name){const it=parent.getFoldersByName(name);return it.hasNext()?it.next():parent.createFolder(name);}
function upload_(p,u){const y=docRef_(u,p.reference_type,p.reference_id,true),mime=p.mime_type,allowed=['application/pdf','image/jpeg','image/png','image/webp'];need_(allowed.includes(mime),'รองรับ PDF, JPG, PNG และ WEBP');const filename=required_(p.file_name,'ชื่อไฟล์',180).replace(/[\\/]/g,'_'),max=Math.min(8,Number(setting_('max_upload_mb',8)))*1024*1024;need_(typeof p.content==='string'&&p.content.length<=Math.ceil(max/3)*4+4,'ไฟล์ใหญ่เกินกำหนด');const bytes=Utilities.base64Decode(p.content),h=bytes.slice(0,12).map(x=>x&255);need_(bytes.length>0&&bytes.length<=max,'ขนาดไฟล์ไม่ถูกต้อง');const good=mime==='application/pdf'?h.slice(0,5).join(',')==='37,80,68,70,45':mime==='image/jpeg'?h.slice(0,3).join(',')==='255,216,255':mime==='image/png'?h.slice(0,8).join(',')==='137,80,78,71,13,10,26,10':h.slice(0,4).join(',')==='82,73,70,70'&&h.slice(8,12).join(',')==='87,69,66,80';need_(good,'เนื้อหาไฟล์ไม่ตรงกับชนิดไฟล์');
 // SEMS document folders may be shared by link at the owner's choice. Preserve existing Drive sharing; SEMS still checks authorization in docRef_.
 const root=folder_(),f=childFolder_(childFolder_(childFolder_(root,String(y)),p.reference_type),p.reference_id);const file=f.createFile(Utilities.newBlob(bytes,mime,filename));const id=id_();try{add_('DOCUMENTS',{document_id:id,reference_type:p.reference_type,reference_id:p.reference_id,year:y,file_name:filename,drive_file_id:file.getId(),mime_type:mime,uploaded_by:u.user_id,uploaded_at:now_(),status:'ACTIVE'});}catch(e){file.setTrashed(true);throw e;}return id;
}
function download_(p,u){const d=get_('DOCUMENTS',p.document_id);need_(active_(d),'เอกสารถูกนำออก');docRef_(u,d.reference_type,d.reference_id,false);const file=DriveApp.getFileById(d.drive_file_id);need_(file.getSize()<=8*1024*1024,'ไฟล์มีขนาดเกินกำหนด');return {file_name:d.file_name,mime_type:d.mime_type,content:Utilities.base64Encode(file.getBlob().getBytes())};}
function removeDoc_(p,u){const d=get_('DOCUMENTS',p.document_id);need_(active_(d),'เอกสารถูกนำออกแล้ว');docRef_(u,d.reference_type,d.reference_id,true);update_('DOCUMENTS',d.document_id,{status:'REMOVED'});log_(u,'REMOVE_DOCUMENT','DOCUMENTS',d.document_id);return true;}
// ===== END Services.gs =====

