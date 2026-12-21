// ===== START Utilities.gs =====
let cacheRows_={}, db_=null;
function props_(){return PropertiesService.getScriptProperties();}
function database_(){if(!db_){const id=props_().getProperty('SEMS_SHEET_ID');need_(id,'ตั้งค่า SEMS_SHEET_ID');db_=SpreadsheetApp.openById(id);}return db_;}
function folder_(){const id=props_().getProperty('SEMS_FOLDER_ID');need_(id,'ตั้งค่า SEMS_FOLDER_ID');return DriveApp.getFolderById(id);}
function json_(v){return ContentService.createTextOutput(JSON.stringify(v)).setMimeType(ContentService.MimeType.JSON);}
function need_(ok,msg){if(!ok){const e=new Error(msg);e.userMessage=msg;throw e;}}
function locked_(fn){const l=LockService.getScriptLock();need_(l.tryLock(25000),'ระบบกำลังบันทึกข้อมูลอื่น กรุณาลองใหม่');try{return fn();}finally{SpreadsheetApp.flush();l.releaseLock();}}
function now_(){return new Date().toISOString();}
function id_(){return Utilities.getUuid();}
function random_(){return (id_()+id_()).replace(/-/g,'');}
function truth_(v){return v===true||String(v).toLowerCase()==='true';}
function txt_(v,max=5000){return String(v??'').trim().slice(0,max);}
function required_(v,label,max){const s=txt_(v,max);need_(s,label+' จำเป็นต้องระบุ');return s;}
function number_(v,label,min=0,max=1e10){const n=Number(v);need_(v!==''&&v!==null&&Number.isFinite(n)&&n>=min&&n<=max,label+' ไม่ถูกต้อง');return Math.round(n*100)/100;}
function year_(v){const n=Number(v);need_(Number.isInteger(n)&&n>=2500&&n<=2700,'ปี พ.ศ. ไม่ถูกต้อง');return n;}
function today_(){return Utilities.formatDate(new Date(),'Asia/Bangkok','yyyy-MM-dd');}
function date_(v,optional=false){if(!v&&optional)return '';const s=String(v||'');need_(/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s,'วันที่ไม่ถูกต้อง');return s;}
function safeCell_(v){return typeof v==='string'&&/^[=+@\-]/.test(v)?"'"+v:v??'';}
function headers_(sh){return sh.getLastColumn()?sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String):[];}
function sheet_(n){need_(Object.prototype.hasOwnProperty.call(SCHEMA,n),'ตารางไม่ถูกต้อง');const sh=database_().getSheetByName(n);need_(!!sh,'ไม่พบตาราง '+n);return sh;}
function rows_(n){if(!cacheRows_[n]){const sh=sheet_(n),cols=SCHEMA[n].split(',');cacheRows_[n]=sh.getLastRow()<2?[]:sh.getRange(2,1,sh.getLastRow()-1,cols.length).getValues().map((r,i)=>Object.assign({_row:i+2},Object.fromEntries(cols.map((k,j)=>[k,r[j] instanceof Date?(/(_date|^due_date)$/.test(k)?Utilities.formatDate(r[j],'Asia/Bangkok','yyyy-MM-dd'):r[j].toISOString()):r[j]])))).filter(r=>r[cols[0]]!=='');}return cacheRows_[n];}
function get_(n,id){const k=SCHEMA[n].split(',')[0],r=rows_(n).find(x=>String(x[k])===String(id));need_(!!r,'ไม่พบข้อมูล');return r;}
function maybe_(n,id){return rows_(n).find(x=>String(x[SCHEMA[n].split(',')[0]])===String(id));}
function add_(n,obj){const sh=sheet_(n),cols=SCHEMA[n].split(',');sh.appendRow(cols.map(k=>safeCell_(obj[k])));delete cacheRows_[n];return obj;}
function update_(n,id,patch){const r=get_(n,id),next={...r,...patch},cols=SCHEMA[n].split(',');sheet_(n).getRange(r._row,1,1,cols.length).setValues([cols.map(k=>safeCell_(next[k]))]);delete cacheRows_[n];return strip_(next);}
function remove_(n,id){const r=get_(n,id);sheet_(n).deleteRow(r._row);delete cacheRows_[n];}
function strip_(r){const {_row,...o}=r;return o;}
function list_(n,fn=()=>true){return rows_(n).filter(fn).map(strip_);}
function log_(u,action,module,ref,oldVal='',newVal=''){add_('ACTIVITY_LOG',{activity_id:id_(),user_id:u.user_id,action,module,reference_id:ref,old_value:txt_(JSON.stringify(oldVal),10000),new_value:txt_(JSON.stringify(newVal),10000),created_at:now_()});}
function setting_(k,d){const r=maybe_('SETTINGS',k);return r?r.value:d;}
function perm_(u,p){return u.permissions.includes('admin')||u.permissions.includes(p);}
function requirePerm_(u,p){need_(perm_(u,p),'คุณไม่มีสิทธิ์ดำเนินการนี้');}
function active_(r){return r.status==='ACTIVE';}
const DIRECT_PERMS_=['approve','accounting','cash','view_all','admin'];
const DIRECT_PREFIX_='DIRECT:';
function normalizeExtraPerms_(values){return DIRECT_PERMS_.filter(k=>Array.isArray(values)&&values.includes(k));}
function directPermissionId_(values){need_(Array.isArray(values)&&values.every(k=>DIRECT_PERMS_.includes(k)),'สิทธิ์ผู้ใช้งานไม่ถูกต้อง');return DIRECT_PREFIX_+normalizeExtraPerms_(values).join(',');}
function rolePermissions_(id){
 // All ACTIVE users may propose. Auth checks account status separately. Legacy roles preserve their existing additional permissions.
 const key=String(id||'');
 let extra=[];
 if(key.startsWith(DIRECT_PREFIX_))extra=normalizeExtraPerms_(key.slice(DIRECT_PREFIX_.length).split(','));
 else{const old=maybe_('ROLES',key);if(old&&active_(old))extra=normalizeExtraPerms_(String(old.permissions||'').split(','));}
 return ['create',...extra];
}
function publicUser_(r){return {user_id:r.user_id,username:r.username,email:r.email,full_name:r.full_name,department_id:r.department_id,role_id:r.role_id,status:r.status,must_change_password:truth_(r.must_change_password),permissions:rolePermissions_(r.role_id),permission_mode:'direct'};}
function userNames_(){return rows_('USERS').map(r=>{const permissions=rolePermissions_(r.role_id);return {user_id:r.user_id,full_name:r.full_name,department_id:r.department_id,status:r.status,can_approve:active_(r)&&permissions.some(x=>['approve','admin'].includes(x)),can_cash:active_(r)&&permissions.some(x=>['cash','admin'].includes(x))};});}
function same_(a,b){return String(a)===String(b);}
function page_(arr,p){const limit=Math.min(100,Math.max(1,Number(p.limit)||30)),offset=Math.max(0,Math.floor(Number(p.offset)||0));return {rows:arr.slice(offset,offset+limit),total:arr.length,offset,limit};}
// ===== END Utilities.gs =====

