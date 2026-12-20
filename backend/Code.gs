// ===== START Code.gs — SEMS 1.0.0 =====
const VERSION = '1.0.0';
const PURCHASE_SCHEMA_VERSION = '1.1.0';
const WEB = 'https://kmkknweb.github.io/SEMS/';
const SCHEMA = {
 SETTINGS:'key,value,description',
 USERS:'user_id,username,email,full_name,department_id,role_id,password_hash,password_salt,status,must_change_password,created_at,updated_at',
 ROLES:'role_id,role_name,permissions,status',
 DEPARTMENTS:'department_id,department_name,status',
 SESSIONS:'session_id,token_hash,user_id,created_at,expires_at,revoked_at',
 SUPPLIERS:'supplier_id,supplier_name,contact_person,phone,email,address,notes,status',
 REQUESTS:'request_id,request_no,year,title,expense_type,department_id,requester_id,description,reason,amount,selected_quotation_id,selection_reason,approval_mode,approval_round,status,created_at,updated_at,due_date,receiving_note,received_at,purchase_actual_json',
 REQUEST_ITEMS:'item_id,request_id,description,quantity,unit,unit_price,amount',
 QUOTATIONS:'quotation_id,request_id,supplier_id,quotation_no,quotation_date,amount,delivery_days,warranty,conditions,notes,created_at',
 APPROVALS:'approval_id,request_id,approval_round,approver_id,step_order,status,decision,comments,assigned_at,decision_at',
 DOCUMENTS:'document_id,reference_type,reference_id,year,file_name,drive_file_id,mime_type,uploaded_by,uploaded_at,status',
 PETTY_CASH_FUNDS:'fund_id,fund_name,department_id,custodian_id,authorized_amount,status',
 PETTY_CASH_TRANSACTIONS:'transaction_id,fund_id,year,transaction_date,transaction_type,description,amount,recorded_by,created_at,status',
 ACCOUNTING_HANDOFF:'handoff_id,reference_type,reference_id,year,sent_by,sent_at,received_by,received_at,status,notes',
 NOTIFICATIONS:'notification_id,event_code,reference_id,recipient_id,channel,status,message,created_at',
 ACTIVITY_LOG:'activity_id,user_id,action,module,reference_id,old_value,new_value,created_at'
};
function doGet() { return json_({system:'SEMS',version:VERSION,purchase_schema:PURCHASE_SCHEMA_VERSION,ready:props_().getProperty('SEMS_READY')==='1'}); }
function doPost(e) {
 try {
  const p=JSON.parse(e.postData.contents||'{}');
  need_(p.version===VERSION,'เวอร์ชันเว็บไซต์และ Apps Script ไม่ตรงกัน');
  need_(props_().getProperty('SEMS_READY')==='1','ยังไม่ได้ติดตั้งระบบ กรุณารัน setupSEMS');
  const actions={
   login:login_, logout:logout_, me:(p,u)=>publicUser_(u), password:changePassword_,
   bootstrap:bootstrap_, requests:listRequests_, request:requestDetail_,
   saveRequest:saveRequest_, saveItem:saveItem_, deleteItem:deleteItem_,
   savePurchaseItems:savePurchaseItems_, savePurchaseActual:savePurchaseActual_,
   saveQuote:saveQuote_, deleteQuote:deleteQuote_, chooseQuote:chooseQuote_,
   submit:submit_, decide:decide_, receive:receive_, handoff:handoff_, close:closeRequest_,
   cancel:cancelRequest_, email:sendApprovalEmail_, saveSupplier:saveSupplier_,
   cash:cash_, saveCash:saveCash_, voidCash:voidCash_, cashHandoff:cashHandoff_,
   saveFund:saveFund_, upload:upload_, download:download_, removeDoc:removeDoc_,
   admin:admin_, saveUser:saveUser_, resetPassword:resetPassword_, saveRole:saveRole_,
   saveDepartment:saveDepartment_, saveSetting:saveSetting_, history:history_
  };
  need_(Object.prototype.hasOwnProperty.call(actions,p.action),'ไม่พบคำสั่ง');
  const read=['me','bootstrap','requests','request','cash','download','admin','history'];
  const run=()=>{
   const u=p.action==='login'?null:authenticate_(p.token);
   if(u && truth_(u.must_change_password)) need_(['me','password','logout'].includes(p.action),'กรุณาเปลี่ยนรหัสผ่านก่อนใช้งาน');
   return actions[p.action](p,u);
  };
  const data=read.includes(p.action)?run():locked_(run);
  return json_({ok:true,version:VERSION,data:data===undefined?null:data});
 }catch(err){ console.error(err.stack||err); return json_({ok:false,version:VERSION,error:err.userMessage||'ระบบไม่สามารถดำเนินการได้ กรุณาลองใหม่หรือติดต่อผู้ดูแล'}); }
}
function testConnection(){
 const db=database_(), folder=folder_();
 const actual=Object.keys(SCHEMA).map(n=>({name:n,valid:!!db.getSheetByName(n)&&headers_(db.getSheetByName(n)).join(',')===SCHEMA[n]}));
 console.log(JSON.stringify({version:VERSION,database:db.getName(),folder:folder.getName(),tables:actual,success:actual.every(x=>x.valid)}));
}
// Set the three Script Properties SEMS_SHEET_ID, SEMS_FOLDER_ID, SEMS_ADMIN_EMAIL before running.
// setupSEMS never deletes sheets or existing records. Run manually in the editor only.
function setupSEMS(){
 locked_(()=>{
  const p=props_(), db=database_(), folder=folder_();
  need_(!p.getProperty('SEMS_READY'),'ติดตั้งแล้ว ไม่ต้องติดตั้งซ้ำ');
  const email=String(p.getProperty('SEMS_ADMIN_EMAIL')||'').trim();
  need_(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'กำหนด SEMS_ADMIN_EMAIL ก่อน');
  // Block public sharing before credentials or real records are created.
  const file=DriveApp.getFileById(db.getId());
  if(file.getSharingAccess()!==DriveApp.Access.PRIVATE) file.setSharing(DriveApp.Access.PRIVATE,DriveApp.Permission.VIEW);
  if(folder.getSharingAccess()!==DriveApp.Access.PRIVATE) folder.setSharing(DriveApp.Access.PRIVATE,DriveApp.Permission.VIEW);
  need_(file.getSharingAccess()===DriveApp.Access.PRIVATE && folder.getSharingAccess()===DriveApp.Access.PRIVATE,'โปรดตั้ง Google Sheets และโฟลเดอร์เป็นจำกัดการเข้าถึง');
  Object.keys(SCHEMA).forEach(n=>{
   const cols=SCHEMA[n].split(',');
   let sh=db.getSheetByName(n);
   if(!sh) sh=db.insertSheet(n);
   if(sh.getLastRow()===0) sh.getRange(1,1,1,cols.length).setValues([cols]);
   need_(headers_(sh).join(',')===SCHEMA[n],'หัวตารางไม่ตรง: '+n);
   sh.setFrozenRows(1);
   cols.forEach((k,i)=>{if(/(_date|_at)$/.test(k)||k==='due_date'||k==='expires_at'||k==='revoked_at'||k==='username'||k==='email'||k==='phone')sh.getRange(2,i+1,Math.max(1,sh.getMaxRows()-1),1).setNumberFormat('@');});
  });
  need_(rows_('USERS').length===0,'พบผู้ใช้เดิม ไม่สร้าง Admin ซ้ำ');
  p.setProperty('SEMS_PEPPER',random_()+random_());
  if(!rows_('ROLES').length){
   add_('ROLES',{role_id:'ADMIN',role_name:'ผู้ดูแลระบบ',permissions:'admin,create,approve,accounting,cash,view_all',status:'ACTIVE'});
   add_('ROLES',{role_id:'STAFF',role_name:'เจ้าหน้าที่',permissions:'create,cash',status:'ACTIVE'});
   add_('ROLES',{role_id:'APPROVER',role_name:'ผู้อนุมัติ',permissions:'approve',status:'ACTIVE'});
   add_('ROLES',{role_id:'ACCOUNTING',role_name:'ฝ่ายบัญชี',permissions:'accounting,view_all',status:'ACTIVE'});
  }
  if(!rows_('DEPARTMENTS').length) ['สำนักงาน','เลขานุการ','จัดซื้อ','สถานที่','พิธีการ','ประชาสัมพันธ์และไอที','การเงิน'].forEach((n,i)=>add_('DEPARTMENTS',{department_id:'D'+(i+1),department_name:n,status:'ACTIVE'}));
  if(!rows_('SETTINGS').length) add_('SETTINGS',{key:'max_upload_mb',value:8,description:'ขนาดไฟล์สูงสุด MB (1–8)'});
  const pass=random_().slice(0,18)+'!9a', salt=random_();
  add_('USERS',{user_id:id_(),username:'admin',email:email,full_name:'ผู้ดูแลระบบ',department_id:'D1',role_id:'ADMIN',password_hash:passwordHash_(pass,salt),password_salt:salt,status:'ACTIVE',must_change_password:true,created_at:now_(),updated_at:now_()});
  p.setProperty('SEMS_READY','1');
  console.log('ติดตั้ง SEMS สำเร็จ | Username: admin | รหัสผ่านชั่วคราว: '+pass);
 });
}
// Existing installations: append one new column without deleting records, users or settings.
// Run in the Apps Script editor, before deploying the updated web app.
function upgradePurchaseSEMS(){
 locked_(()=>{
  need_(props_().getProperty('SEMS_READY')==='1','ยังไม่ได้ติดตั้งระบบ');
  const db=database_(), sh=db.getSheetByName('REQUESTS');
  need_(!!sh,'ไม่พบตาราง REQUESTS');
  const old=SCHEMA.REQUESTS.split(',').slice(0,-1).join(','), current=headers_(sh).join(',');
  need_(current===old||current===SCHEMA.REQUESTS,'หัวตาราง REQUESTS ไม่ตรง กรุณาตรวจสอบก่อนอัปเกรด');
  if(current===old){const col=SCHEMA.REQUESTS.split(',').length;if(sh.getMaxColumns()<col)sh.insertColumnsAfter(sh.getMaxColumns(),col-sh.getMaxColumns());sh.getRange(1,col).setValue('purchase_actual_json');}
  delete cacheRows_.REQUESTS;
  need_(headers_(sh).join(',')===SCHEMA.REQUESTS,'อัปเกรดไม่สำเร็จ');
  console.log('SEMS '+PURCHASE_SCHEMA_VERSION+' : อัปเกรดสำเร็จ (16 ชีตเดิม) — รัน testConnection ต่อ');
 });
}
// ===== END Code.gs =====
