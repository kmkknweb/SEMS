'use strict';
const $=id=>document.getElementById(id), V=window.SEMS_CONFIG.version;
const S={token:'',user:null,boot:null,year:new Date().getFullYear()+543,route:'home',detailSource:'requests',offset:0,query:'',status:'',include_open:false,detail:null,fund:null,adminTab:'users',endpoint:localStorage.getItem('sems.endpoint')||window.SEMS_CONFIG.endpoint};
const STATUS={DRAFT:'ฉบับร่าง',PENDING:'รออนุมัติ',WAITING:'รอลำดับ',APPROVED:'อนุมัติแล้ว',RETURNED:'ส่งกลับแก้ไข',REJECTED:'ไม่อนุมัติ',RECEIVED:'รับเอกสารแล้ว',HANDED_OFF:'ส่งให้บัญชีแล้ว',CLOSED:'ปิดงาน',CANCELLED:'ยกเลิก',ACTIVE:'ใช้งาน',INACTIVE:'ปิดใช้งาน',SENT:'ส่งแล้ว',FAILED:'ส่งไม่สำเร็จ',VOID:'ยกเลิก'};
const ACTIONS={CREATE:'สร้างเอกสาร',EDIT:'แก้ไข',SUBMIT:'ส่งขออนุมัติ',DECIDE:'พิจารณา',RECEIVE:'ตรวจรับ',HANDOFF:'ส่งให้บัญชี',CLOSE:'ปิดงาน',CANCEL:'ยกเลิก',SAVE_QUOTE:'บันทึกใบเสนอราคา',ADD_PURCHASE_ITEMS:'เพิ่มรายการจัดซื้อ',SAVE_PURCHASE_ACTUAL:'บันทึกยอดซื้อจริง',SAVE_VOUCHER:'จัดทำใบสำคัญจ่าย',RESET_NUMBERING:'เริ่มเลขเอกสารใหม่',DELETE_QUOTE:'ลบใบเสนอราคา'};
const PERMS={create:'สร้างและเสนอขออนุมัติ',approve:'อนุมัติเอกสาร',accounting:'รับเอกสารฝ่ายบัญชี',cash:'จัดการเงินสดย่อย',view_all:'ดูเอกสารทุกฝ่าย',admin:'จัดการระบบ (Admin)'};
const EXTRA_PERMS=['approve','accounting','cash','view_all','admin'];
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>Number(n||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
const dateFormat=x=>x?new Date(x).toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'numeric'}):'–';
const dateInput=x=>x?String(x).slice(0,10):'';
const today=()=>{const parts=Object.fromEntries(new Intl.DateTimeFormat('en',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));return parts.year+'-'+parts.month+'-'+parts.day;};
const has=p=>S.user&&(S.user.permissions.includes('admin')||S.user.permissions.includes(p));
const dept=id=>S.boot?.departments.find(d=>d.department_id===id)?.department_name||'–';
const user=id=>S.boot?.users.find(u=>u.user_id===id)?.full_name||'–';
const supplier=id=>S.boot?.suppliers.find(u=>u.supplier_id===id)?.supplier_name||'–';
const badge=s=>'<span class="badge '+esc(s)+'">'+esc(STATUS[s]||s)+'</span>';
const btn=(label,action,id='',cls='')=>'<button type="button" class="'+esc(cls)+'" data-action="'+esc(action)+'" data-id="'+esc(id)+'">'+esc(label)+'</button>';
const actions=(...x)=>'<div class="actions">'+x.filter(Boolean).join('')+'</div>';
const field=(name,label,value='',type='text',req=false,extra='')=>'<label>'+esc(label)+'<input name="'+esc(name)+'" type="'+esc(type)+'" value="'+esc(value)+'" '+(req?'required ':'')+extra+'></label>';
const area=(name,label,value='',req=false)=>'<label class="span2">'+esc(label)+'<textarea name="'+esc(name)+'" '+(req?'required':'')+'>'+esc(value)+'</textarea></label>';
const sel=(name,label,list,value='',req=true)=>'<label>'+esc(label)+'<select name="'+esc(name)+'" '+(req?'required':'')+'>'+list.map(([id,n])=>'<option value="'+esc(id)+'" '+(String(id)===String(value)?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>';
const options=(r,k,n)=>r.map(x=>[x[k],x[n]]);
const gridFields=(...x)=>'<div class="fields">'+x.join('')+'</div>';
const empty=(title='ยังไม่มีรายการ',desc='')=>'<div class="empty"><strong>'+esc(title)+'</strong>'+esc(desc)+'</div>';
const card=(title,html,controls='')=>'<section class="card"><div class="card-title"><h2>'+esc(title)+'</h2>'+controls+'</div>'+html+'</section>';
const head=(title,desc='',buttons='')=>'<div class="page-head"><div><h1>'+esc(title)+'</h1>'+(desc?'<p class="sub">'+esc(desc)+'</p>':'')+'</div>'+buttons+'</div>';
const table=(cols,rows)=>rows.length?'<div class="table-wrap"><table><thead><tr>'+cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':empty();
const kv=(label,val)=>'<div><small>'+esc(label)+'</small><strong>'+esc(val||'–')+'</strong></div>';
function toast(msg,fail=false){const t=$('toast');t.textContent=msg;t.className='show'+(fail?' fail':'');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.className='',5000);}
function busy(on){$('busy').hidden=!on;}
function validEndpoint(url){return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url);}
const MUTATING_ACTIONS=new Set(['saveRequest','saveItem','deleteItem','savePurchaseItems','savePurchaseActual','saveVoucher','resetNumbering','saveQuote','deleteQuote','chooseQuote','submit','decide','receive','handoff','close','cancel','email','saveSupplier','saveCash','voidCash','cashHandoff','saveFund','upload','removeDoc','saveUser','resetPassword','saveDepartment','saveSetting','password']);
function uncertainError(action,message){
 const e=Error(message+(MUTATING_ACTIONS.has(action)?' — ยังยืนยันผลบันทึกไม่ได้ กรุณากลับไปตรวจรายการก่อนกดบันทึกซ้ำ':''));
 e.uncertain=MUTATING_ACTIONS.has(action);return e;
}
async function api(action,p={}){
 if(!validEndpoint(S.endpoint))throw Error('ยังไม่ได้ตั้งค่าการเชื่อมต่อ Apps Script');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),90000);
 let resp,r;
 try{
  resp=await fetch(S.endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...p,action,version:V,token:S.token}),signal:controller.signal});
  if(!resp.ok)throw uncertainError(action,'เซิร์ฟเวอร์ตอบกลับ HTTP '+resp.status);
  try{r=await resp.json();}catch(e){throw uncertainError(action,'Apps Script ไม่ตอบกลับในรูปแบบที่รองรับ');}
 }catch(e){
  if(e.uncertain!==undefined)throw e;
  throw uncertainError(action,controller.signal.aborted?'รอการตอบกลับเกิน 90 วินาที':'เชื่อมต่อไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตและ Apps Script');
 }finally{clearTimeout(timer);}
 if(!r||r.version!==V)throw uncertainError(action,'Apps Script ไม่ตอบกลับด้วยโปรโตคอล SEMS '+V);
 if(!r.ok){if(/หมดอายุการเข้าสู่ระบบ|กรุณาเข้าสู่ระบบใหม่/.test(r.error)){clearSession();}if(/ระบบไม่สามารถดำเนินการได้/.test(r.error))throw uncertainError(action,r.error);throw Error(r.error||'ดำเนินการไม่สำเร็จ');}return r.data;
}
// UI release is independent from the Apps Script protocol version.
const UI_VERSION=window.SEMS_CONFIG.uiVersion||V;
document.querySelectorAll('[data-ui-version]').forEach(el=>{el.textContent='v'+UI_VERSION;el.title='SEMS เว็บไซต์ v'+UI_VERSION;});
const eyeIcon=hidden=>'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'+(hidden?'':'<path d="m3 3 18 18"/>')+'</svg>';
function enhancePasswords(root){
 root.querySelectorAll('input[type="password"]').forEach(input=>{
  if(input.closest('.password-wrap'))return;
  const wrap=document.createElement('span'),button=document.createElement('button');wrap.className='password-wrap';button.className='password-toggle';button.type='button';
  input.before(wrap);wrap.append(input,button);
  const display=show=>{input.type=show?'text':'password';button.setAttribute('aria-pressed',String(show));button.setAttribute('aria-label',show?'ซ่อนรหัสผ่าน':'แสดงรหัสผ่าน');button.title=show?'ซ่อนรหัสผ่าน':'แสดงรหัสผ่าน';button.innerHTML=eyeIcon(!show);};
  button.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();display(input.type==='password');});display(false);
 });
}
function resetLoginPassword(){const form=$('loginForm');form.querySelectorAll('.password-toggle[aria-pressed="true"]').forEach(b=>b.click());form.reset();}
enhancePasswords($('loginForm'));
function saveSession(token,remember){S.token=token;localStorage.removeItem('sems.token');sessionStorage.removeItem('sems.token');(remember?localStorage:sessionStorage).setItem('sems.token',token);}
function clearSession(){if(exportedPdfUrl){URL.revokeObjectURL(exportedPdfUrl);exportedPdfUrl='';}S.voucherDraft=null;S.token='';S.user=null;S.boot=null;S.detail=null;localStorage.removeItem('sems.token');sessionStorage.removeItem('sems.token');$('appView').hidden=true;$('loginView').hidden=false;resetLoginPassword();if($('modal').open)$('modal').close();}
let submitHandler,modalRevision=0,modalSaving=false,modalUncertain=false;
function modalMessage(message='',progress=false){
 const el=$('modalError');el.textContent=message;el.className=progress?'save-progress':'error';el.hidden=!message;
}
function focusInvalid(el){
 if(!el)return;
 el.classList.add('field-invalid');el.setAttribute('aria-invalid','true');el.scrollIntoView?.({block:'center',behavior:'auto'});el.focus?.({preventScroll:true});
}
function fieldProblem(el){
 const label=(el.labels?.[0]?.textContent||el.getAttribute('aria-label')||el.name||'ช่องนี้').trim();
 const row=el.closest?.('.purchase-row'),rows=row?[...row.parentElement.querySelectorAll('.purchase-row')]:[];
 const prefix=row?'รายการที่ '+(rows.indexOf(row)+1)+': ':'';
 const v=el.validity;
 if(v.valueMissing)return prefix+'กรุณากรอก '+label;
 if(v.badInput||v.typeMismatch)return prefix+label+' ไม่ถูกต้อง';
 if(v.rangeUnderflow)return prefix+label+' ต้องไม่น้อยกว่า '+el.min;
 if(v.rangeOverflow)return prefix+label+' ต้องไม่เกิน '+el.max;
 if(v.stepMismatch)return prefix+label+' กรุณากรอกตัวเลขทศนิยมไม่เกิน 2 ตำแหน่ง';
 if(v.tooShort)return prefix+label+' ต้องมีอย่างน้อย '+el.minLength+' ตัวอักษร';
 if(v.tooLong)return prefix+label+' ยาวเกินกำหนด';
 return prefix+label+' ไม่ถูกต้อง กรุณาตรวจสอบ';
}
function validateModal(form){
 const invalid=[...form.elements].find(el=>el.willValidate&&el.validity&&!el.validity.valid);
 if(!invalid)return true;
 modalMessage(fieldProblem(invalid));focusInvalid(invalid);return false;
}
function openModal(title,body,handler,label='บันทึก'){
 const d=$('modal');if(d.open)d.close();$('modalBody').classList.remove('saving');modalRevision++;modalSaving=false;modalUncertain=false;d.classList.remove('purchase-modal');$('modalForm').removeAttribute('aria-busy');$('modalTitle').textContent=title;$('modalBody').innerHTML=body;enhancePasswords($('modalBody'));modalMessage();$('modalSave').textContent=label;$('modalSave').hidden=!handler;$('modalSave').disabled=false;$('modalCancel').textContent=handler?'ยกเลิก':'ปิด';$('modalCancel').disabled=false;$('modalClose').disabled=false;submitHandler=handler;d.showModal();$('modalBody').scrollTop=0;
}
// Native validation can block submit before any app feedback. Validate explicitly inside the handler instead.
const modalForm=$('modalForm');modalForm.noValidate=true;
modalForm.addEventListener('input',e=>{const el=e.target;if(el.classList?.contains('field-invalid')){el.classList.remove('field-invalid');el.removeAttribute('aria-invalid');}});
modalForm.addEventListener('submit',async e=>{
 e.preventDefault();if(!submitHandler||modalSaving||modalUncertain)return;
 const handler=submitHandler,revision=modalRevision,form=$('modalForm'),save=$('modalSave'),label=save.textContent;
 let pendingTimer,bodyDisabled=false;
 try{
  modalMessage();form.querySelectorAll('.field-invalid').forEach(el=>{el.classList.remove('field-invalid');el.removeAttribute('aria-invalid');});
  if(!validateModal(form))return;
  const data=Object.fromEntries(new FormData(form));
  modalSaving=true;save.disabled=true;save.textContent='กำลังบันทึก…';$('modalCancel').disabled=true;$('modalClose').disabled=true;form.setAttribute('aria-busy','true');
  modalMessage('กำลังส่งข้อมูล กรุณารอสักครู่',true);
  // Keep all input values intact while the handler reads them; prevent edits during a pending save.
  $('modalBody').classList.add('saving');bodyDisabled=true;
  pendingTimer=setTimeout(()=>{if(modalRevision===revision&&modalSaving)modalMessage('ระบบกำลังประมวลผล กรุณารอและอย่ากดบันทึกซ้ำ',true);},8000);
  const result=await handler(data,form);
  if(modalRevision===revision&&submitHandler===handler&&result!==false&&$('modal').open)$('modal').close();
 }catch(err){
  const message=err?.message||'บันทึกไม่สำเร็จ กรุณาตรวจสอบข้อมูล';
  if(modalRevision===revision&&$('modal').open){
   modalMessage(message);
   if(err?.field)focusInvalid(err.field);
   if(err?.uncertain){modalUncertain=true;$('modalCancel').textContent='ปิดเพื่อตรวจรายการ';}
  }else toast(message,true);
 }finally{
  clearTimeout(pendingTimer);
  if(modalRevision===revision){
   modalSaving=false;
   if(bodyDisabled)$('modalBody').classList.remove('saving');
   form.removeAttribute('aria-busy');
   save.disabled=modalUncertain;save.textContent=label;$('modalCancel').disabled=false;$('modalClose').disabled=false;
   if($('modalError').className==='save-progress')modalMessage();
  }
 }
});
$('modalClose').onclick=$('modalCancel').onclick=()=>{if(!modalSaving)$('modal').close();};$('modal').addEventListener('cancel',e=>{if(modalSaving)e.preventDefault();});
function actionModal(title,body,action,payload={},after=refresh,label='บันทึก'){
 openModal(title,body,async(d)=>{const result=await api(action,{...d,...payload});$('modal').close();toast('ดำเนินการสำเร็จ');await after(result);},label);
}
function confirmAction(title,description,act,p,reason=false){actionModal(title,'<p>'+esc(description)+'</p>'+(reason?area('reason','เหตุผล','',true):''),act,p,refresh,'ยืนยัน');}
function connection(){openModal('ตั้งค่าการเชื่อมต่อ','<p class="sub">สำหรับผู้ดูแลระบบ: ใช้ URL ของ Web app ที่เผยแพร่จาก Apps Script เวอร์ชันนี้</p>'+field('endpoint','Apps Script Web app URL',S.endpoint,'url',true)+'<p><a href="install.html" target="_blank" rel="noopener">คู่มือติดตั้งและคัดลอก Apps Script</a></p>',async(d)=>{const url=d.endpoint.trim();if(!validEndpoint(url))throw Error('URL ต้องเป็น https://script.google.com/macros/s/.../exec');let r;try{r=await (await fetch(url)).json();}catch{throw Error('เปิด Web app ไม่ได้ กรุณาเผยแพร่ให้เข้าถึงได้และใช้ URL /exec');}if(r.system!=='SEMS'||r.version!==V||!r.ready)throw Error('Web app ยังไม่ได้ติดตั้ง SEMS '+V+' หรือยังไม่รัน setupSEMS');S.endpoint=url;localStorage.setItem('sems.endpoint',url);toast('เชื่อมต่อ SEMS สำเร็จ');},'ตรวจสอบและบันทึก');}
$('connectBtn').onclick=connection;
$('loginForm').onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));$('loginError').textContent='';busy(true);try{if(!S.endpoint)throw Error('กรุณากดตั้งค่าการเชื่อมต่อก่อน');const r=await api('login',{username:d.username,password:d.password,remember:!!d.remember});saveSession(r.token,!!d.remember);S.user=r.user;resetLoginPassword();await enter();}catch(e){$('loginError').textContent=e.message;}finally{busy(false);}};
async function enter(){
 if(S.user.must_change_password){passwordModal(true);return;}
 S.boot=await api('bootstrap');S.user=S.boot.user;S.year=S.boot.year;
 $('loginView').hidden=true;$('appView').hidden=false;$('profileName').textContent=S.user.full_name;$('avatar').textContent=S.user.full_name.slice(0,1);const years=Array.from({length:21},(_,i)=>S.year+2-i);$('yearSelect').innerHTML=years.map(y=>'<option '+(y===S.year?'selected':'')+'>'+y+'</option>').join('');
 const deep=new URL(location.href).searchParams.get('request');if(deep){try{await navigate('detail',deep);return;}catch(e){toast(e.message,true);}}await navigate('home');
}
function passwordModal(required=false){openModal(required?'ตั้งรหัสผ่านใหม่ก่อนใช้งาน':'เปลี่ยนรหัสผ่าน','<p class="sub">ใช้รหัสผ่านใหม่อย่างน้อย 12 ตัวอักษร</p>'+field('old_password','รหัสผ่านเดิม','','password',true,'autocomplete="current-password"')+field('new_password','รหัสผ่านใหม่','','password',true,'minlength="12" maxlength="128" autocomplete="new-password"')+field('confirm','ยืนยันรหัสผ่านใหม่','','password',true,'autocomplete="new-password"'),async(d)=>{if(d.new_password!==d.confirm)throw Error('รหัสผ่านใหม่ไม่ตรงกัน');await api('password',d);clearSession();toast('เปลี่ยนรหัสผ่านแล้ว กรุณาเข้าสู่ระบบอีกครั้ง');},'เปลี่ยนรหัสผ่าน');}
$('profileBtn').onclick=()=>openModal('บัญชีผู้ใช้','<p><strong>'+esc(S.user.full_name)+'</strong><br>'+esc(S.user.email)+'</p>'+actions(btn('เปลี่ยนรหัสผ่าน','password'),btn('ออกจากระบบ','logout','','danger')),null);
$('menuBtn').onclick=()=>$('sidebar').classList.toggle('open');
$('yearSelect').onchange=async e=>{S.year=Number(e.target.value);S.offset=0;await refresh();};
const navItems=[['home','⌂','ภาพรวม'],['requests','▤','เสนอขออนุมัติ'],['approval','✓','งานรออนุมัติ','approve'],['accounting','⇥','เอกสารส่งบัญชี','accounting'],['cash','◉','เงินสดย่อย','cash'],['suppliers','▦','ผู้รับเหมา / ผู้ขาย','create'],['admin','⚙','จัดการระบบ','admin']];
function routeAllowed(route){const item=navItems.find(([key])=>key===route);if(!item)return true;const perm=item[3];return !perm||has(perm)||(route==='cash'&&has('accounting'));}
function requestSource(){return ['home','requests','approval','accounting'].includes(S.detailSource)?S.detailSource:'requests';}
function reviewContext(){return ['accounting','approval'].includes(requestSource());}
function renderNav(){const active=['detail','presentation','voucher'].includes(S.route)?requestSource():S.route;$('nav').innerHTML=navItems.filter(([key])=>routeAllowed(key)).map(([key,icon,label])=>'<button data-action="nav" data-id="'+key+'" class="'+(active===key?'active':'')+'"><span class="nav-icon">'+icon+'</span>'+esc(label)+'</button>').join('');}
async function navigate(route,id){
 if(!routeAllowed(route))throw Error('คุณไม่มีสิทธิ์เข้าเมนูนี้');
 if(['detail','voucher'].includes(route)&&['home','requests','approval','accounting'].includes(S.route))S.detailSource=S.route;
 if(route!=='voucher'||(id&&id!==S.requestId))S.voucherDraft=null;
 S.route=route;S.offset=0;S.query='';S.status=route==='accounting'?'HANDED_OFF':'';S.include_open=false;if(['detail','presentation','voucher'].includes(route))S.requestId=id||S.requestId;if(route==='cashDetail')S.fundId=id||S.fundId;$('sidebar').classList.remove('open');await refresh();
}
let refreshSeq=0;
async function refresh(){
 const seq=++refreshSeq;renderNav();$('main').innerHTML='<div class="card empty">กำลังโหลดข้อมูล…</div>';
 try{let html='';if(['home','requests','approval','accounting'].includes(S.route))html=await requestPage();else if(S.route==='detail')html=await detailPage();else if(S.route==='presentation')html=await presentationPage();else if(S.route==='voucher')html=await voucherPage();else if(S.route==='cash'||S.route==='cashDetail')html=await cashPage();else if(S.route==='suppliers')html=await supplierPage();else if(S.route==='admin')html=await adminPage();if(seq===refreshSeq){$('main').innerHTML=html;}}catch(e){if(seq===refreshSeq)$('main').innerHTML=card('เกิดข้อผิดพลาด','<p class="error">'+esc(e.message)+'</p>',btn('ลองอีกครั้ง','refresh'));throw e;}
}
function pager(r){return '<div class="pagination"><span>'+esc(r.total)+' รายการ · '+(r.total?r.offset+1:0)+'–'+Math.min(r.total,r.offset+r.rows.length)+'</span>'+actions(r.offset?btn('ก่อนหน้า','page',String(Math.max(0,r.offset-r.limit))):'',r.offset+r.limit<r.total?btn('ถัดไป','page',String(r.offset+r.limit)):'')+'</div>';}
async function requestPage(){
 const route=S.route,home=route==='home',approval=route==='approval',accounting=route==='accounting';if(!routeAllowed(route))throw Error('คุณไม่มีสิทธิ์เข้าเมนูนี้');
 const data=await api('requests',{year:S.year,query:S.query,status:accounting&&!S.boot.accounting_v2?'HANDED_OFF':S.status,scope:accounting?'accounting':'',mine:approval?'approval':'',include_open:S.include_open||approval||accounting,offset:S.offset,limit:home?8:30});
 const newBtn=route==='requests'&&has('create')&&S.boot.numbering_v2?btn('+ สร้างเอกสาร','newRequest','','primary'):'';
 let html=head(home?'ภาพรวม':approval?'งานรออนุมัติ':accounting?'เอกสารส่งบัญชี':'เสนอขออนุมัติ',home?'ภาพรวมเอกสารปี '+S.year:accounting?'ตรวจรับเอกสารที่ส่งจากผู้เสนอขอ · ปี พ.ศ. '+S.year:approval?'พิจารณาเอกสารที่ได้รับมอบหมาย · ปี พ.ศ. '+S.year:'ปี พ.ศ. '+S.year,actions(newBtn));
 if(route==='requests'&&!S.boot.numbering_v2)html+='<p class="notice">กรุณาอัปเดต Apps Script รุ่น 1.3.0 ก่อนสร้างเอกสารด้วยเลขรูปแบบใหม่ <a href="install.html#upgrade130">วิธีอัปเดต</a></p>';
 if(home){const count=Object.values(data.stats).reduce((a,b)=>a+b,0);html+='<div class="stats">'+[['เอกสารทั้งหมด',count,'all'],['รออนุมัติ',data.stats.PENDING||0,'PENDING'],['อนุมัติ / ตรวจรับ',(data.stats.APPROVED||0)+(data.stats.RECEIVED||0),'APPROVED'],['ปิดงาน',data.stats.CLOSED||0,'CLOSED']].map(([name,n,s])=>'<button class="stat" data-action="stat" data-id="'+s+'"><small>'+name+'</small><b>'+n+'</b><small>รายการ</small></button>').join('')+'</div>';}
 else html+='<div class="tools"><input id="searchInput" placeholder="ค้นหาเลขที่เอกสารหรือชื่อเรื่อง" value="'+esc(S.query)+'">'+(accounting?'<select id="statusFilter" aria-label="สถานะเอกสารบัญชี">'+(S.boot.accounting_v2?'<option value="" '+(!S.status?'selected':'')+'>ทั้งหมด</option>':'')+'<option value="HANDED_OFF" '+(S.status==='HANDED_OFF'?'selected':'')+'>รอรับเอกสาร</option>'+(S.boot.accounting_v2?'<option value="CLOSED" '+(S.status==='CLOSED'?'selected':'')+'>รับเอกสารและปิดงานแล้ว</option>':'')+'</select>':!approval?'<select id="statusFilter"><option value="">ทุกสถานะ</option>'+Object.entries(STATUS).filter(([s])=>['DRAFT','PENDING','APPROVED','RETURNED','REJECTED','RECEIVED','HANDED_OFF','CLOSED','CANCELLED'].includes(s)).map(([s,n])=>'<option value="'+s+'" '+(S.status===s?'selected':'')+'>'+n+'</option>').join('')+'</select>':'')+btn('ค้นหา','search')+'</div>';
 if(!home&&!approval&&!accounting)html+='<label class="check"><input id="crossYear" type="checkbox" '+(S.include_open?'checked':'')+'> รวมงานค้างจากปีอื่น</label>';
 const rows=data.rows.filter(r=>!accounting||['HANDED_OFF','CLOSED'].includes(r.status)).map(r=>['<button class="row-link" data-action="detail" data-id="'+esc(r.request_id)+'">'+esc(r.request_no)+'</button><br><small class="muted">'+dateFormat(r.created_at)+(r.voucher_no?'<br>'+esc(r.voucher_no):'')+'</small>','<strong>'+esc(r.title)+'</strong><br><small class="muted">'+esc(r.expense_type)+' · '+esc(dept(r.department_id))+'</small>',money(r.amount)+' บาท',badge(r.status),actions(btn('เปิด','detail',r.request_id),!home&&!approval&&voucherAvailable(r)?btn('ทำใบสำคัญจ่าย','voucher',r.request_id):'')]);
 return html+card(home?'เอกสารล่าสุด':'รายการเอกสาร',table(['เลขที่เอกสาร','เรื่อง','ยอดเสนอ','สถานะ',''],rows)+(!home?pager(data):''),home?btn('ดูทั้งหมด','nav','requests'):'');
}
function owner(r){return has('admin')||r.requester_id===S.user.user_id;}
function voucherAvailable(r){return ['APPROVED','RECEIVED','HANDED_OFF','CLOSED'].includes(r.status)&&((has('create')&&owner(r))||(has('accounting')&&['HANDED_OFF','CLOSED'].includes(r.status)));}
function canSaveActual(r){return S.boot.purchase_v2&&r.expense_type==='จัดซื้อ'&&['APPROVED','RECEIVED'].includes(r.status)&&has('create')&&owner(r)&&!reviewContext();}
function edit(r){return !reviewContext()&&has('create')&&owner(r)&&['DRAFT','RETURNED','REJECTED'].includes(r.status);}
function docs(d,type,id,editable){const list=d.filter(x=>x.reference_type===type&&x.reference_id===id);return '<div class="docs"><div class="card-title"><h4>เอกสารแนบ'+(list.length?' ('+list.length+')':'')+'</h4>'+(editable?btn('+ แนบไฟล์','upload',type+'|'+id):'')+'</div>'+(list.length?list.map(x=>'<div class="doc-line"><span>📎 '+esc(x.file_name)+'</span>'+btn('เปิด / ดาวน์โหลด','download',x.document_id)+(editable?btn('นำออก','removeDoc',x.document_id,'danger'):'')+'</div>').join(''):'<small class="muted">ไม่มีเอกสารแนบ</small>')+'</div>';}
async function detailPage(){
 const source=requestSource(),review=reviewContext();if(!routeAllowed(source))throw Error('คุณไม่มีสิทธิ์เข้าเมนูนี้');const d=await api('request',{request_id:S.requestId});S.detail=d;const r=d.request,canEdit=edit(r),isOwner=!review&&has('create')&&owner(r),cur=d.approvals.filter(a=>Number(a.approval_round)===Number(r.approval_round)),mine=cur.find(a=>a.approver_id===S.user.user_id&&a.status==='PENDING');const qs=d.quotes;
 if(source==='accounting'&&!['HANDED_OFF','CLOSED'].includes(r.status))throw Error('เอกสารนี้ยังไม่ได้ส่งให้ฝ่ายบัญชี');let controls=[source==='accounting'?'':btn('นำเสนอที่ประชุม','presentation',r.request_id),btn('ดาวน์โหลด PDF','print')];
 if(canEdit)controls.push(btn('แก้ไข','editRequest'),btn('ส่งขออนุมัติ','submit','','primary'));
 if(source!=='accounting'&&has('approve')&&mine&&r.status==='PENDING')controls.push(btn('พิจารณาเอกสาร','decide','','primary'));
 if(!review&&r.status==='PENDING'&&isOwner)controls.push(btn('แชร์ LINE','line'),btn('แจ้งทางอีเมล','email'));
 if(isOwner&&r.status==='APPROVED')controls.push(btn('บันทึกตรวจรับ','receive','','primary'));
 if(isOwner&&['APPROVED','RECEIVED'].includes(r.status)&&(!S.boot.purchase_v2||r.expense_type!=='จัดซื้อ'||d.purchase_actual))controls.push(btn('ส่งเอกสารให้บัญชี','handoff','','primary'));
 if(voucherAvailable(r)&&source!=='approval')controls.push(btn('ทำใบสำคัญจ่าย','voucher',r.request_id,'primary'));
 if(has('accounting')&&r.status==='HANDED_OFF')controls.push(btn('รับเอกสารและปิดงาน','close','','primary'));
 if(isOwner&&['DRAFT','PENDING','RETURNED','REJECTED'].includes(r.status))controls.push(btn('ยกเลิก','cancel','','danger'));
 let html=head(r.request_no,'รายละเอียดเอกสาร · ปี '+r.year,actions(btn('‹ กลับรายการ','nav',source),...controls));
 html+=card(r.title,'<div class="detail-grid">'+kv('สถานะ',STATUS[r.status])+kv('ฝ่าย',dept(r.department_id))+kv('ผู้เสนอ',user(r.requester_id))+kv('ประเภท',r.expense_type)+kv('กำหนดการ',dateFormat(r.due_date))+kv('ยอดเสนอ',money(r.amount)+' บาท')+'</div><hr style="border:0;border-top:1px solid var(--line);margin:20px 0"><h3>รายละเอียด</h3><p class="preline">'+esc(r.description||'–')+'</p><h3>เหตุผล / ความจำเป็น</h3><p class="preline">'+esc(r.reason||'–')+'</p>'+docs(d.documents,'REQUEST',r.request_id,canEdit),badge(r.status));
 html+=card('รายการค่าใช้จ่าย',table(['รายการ','จำนวน','หน่วย','ราคาต่อหน่วย','รวม',''],d.items.map(i=>[esc(i.description),esc(i.quantity),esc(i.unit),money(i.unit_price),money(i.amount),canEdit?actions(btn('แก้ไข','editItem',i.item_id),btn('ลบ','deleteItem',i.item_id,'danger')):''])),canEdit?btn(r.expense_type==='จัดซื้อ'&&S.boot.purchase_v2?'+ เพิ่มหลายรายการ':'+ เพิ่มรายการ',r.expense_type==='จัดซื้อ'&&S.boot.purchase_v2?'purchaseItems':'newItem','','primary'):'');
 if(r.expense_type==='จัดซื้อ'){if(S.boot.purchase_v2&&['APPROVED','RECEIVED','HANDED_OFF','CLOSED'].includes(r.status)){const write=isOwner&&has('create')&&['APPROVED','RECEIVED'].includes(r.status);html+=card('ผลการซื้อจริง',purchaseComparison(d)+(d.purchase_actual?docs(d.documents,'PURCHASE_ACTUAL',r.request_id,write):''),write?btn(d.purchase_actual?'แก้ไขผลซื้อจริง':'บันทึกผลซื้อจริง','purchaseActual','','primary'):'');}else if(!S.boot.purchase_v2&&isOwner)html+=card('บันทึกผลซื้อจริง','<p class="notice">ผู้ดูแลต้องอัปเดต Apps Script รุ่น 1.1.0 เพื่อเปิดใช้รายการหลายบรรทัด ผลซื้อจริง และใบสำคัญจ่าย <a href="install.html#upgrade">วิธีอัปเดต</a></p>');}
 html+=card('ผู้รับเหมา / ใบเสนอราคา',qs.length?qs.map(q=>'<div class="quote-card '+(q.quotation_id===r.selected_quotation_id?'selected':'')+'"><div class="quote-head"><div><h3>'+esc(supplier(q.supplier_id))+'</h3><small class="muted">ใบเสนอราคา '+esc(q.quotation_no||'–')+' · '+dateFormat(q.quotation_date)+'</small></div><div class="total">'+money(q.amount)+' ฿</div></div><div class="detail-grid">'+kv('กำหนดส่งมอบ',q.delivery_days)+kv('รับประกัน',q.warranty)+kv('เงื่อนไข',q.conditions)+'</div><p class="preline">'+esc(q.notes)+'</p>'+(q.quotation_id===r.selected_quotation_id?'<div class="notice">เลือกผู้เสนอราคารายนี้: '+esc(r.selection_reason)+'</div>':'')+(canEdit?actions(btn('เลือกผู้เสนอราคา','chooseQuote',q.quotation_id,'primary'),btn('แก้ไข','editQuote',q.quotation_id),btn('ลบ','deleteQuote',q.quotation_id,'danger')):'')+docs(d.documents,'QUOTATION',q.quotation_id,canEdit)+'</div>').join(''):empty('ยังไม่มีใบเสนอราคา',canEdit?'เพิ่มผู้รับเหมาและแนบใบเสนอราคาของแต่ละราย':'ไม่มีใบเสนอราคาแนบกับเอกสารนี้'),canEdit?actions(btn('+ เพิ่มผู้ขายใหม่','newSupplier'),btn('+ เพิ่มใบเสนอราคา','newQuote','','primary')):'');
 html+=card('เส้นทางอนุมัติ',cur.length?'<div class="timeline">'+cur.sort((a,b)=>a.step_order-b.step_order).map(a=>'<div class="timeline-item"><div class="step">'+a.step_order+'</div><div><strong>'+esc(user(a.approver_id))+'</strong><div class="sub">'+esc(a.comments||'')+' '+dateFormat(a.decision_at)+'</div></div>'+badge(a.status)+'</div>').join('')+'</div>':empty('ยังไม่ได้ส่งอนุมัติ',canEdit?'เลือกผู้อนุมัติได้เองเมื่อกดส่ง':'ยังไม่มีข้อมูลเส้นทางอนุมัติ'),r.approval_round?'<span class="muted">รอบ '+esc(r.approval_round)+' · '+(r.approval_mode==='SEQUENTIAL'?'ตามลำดับ':'พร้อมกัน')+'</span>':'');
 if(['APPROVED','RECEIVED','HANDED_OFF','CLOSED'].includes(r.status))html+=card('การตรวจรับ','<p class="preline">'+esc(r.receiving_note||'ยังไม่บันทึกการตรวจรับ')+'</p><p class="sub">'+dateFormat(r.received_at)+'</p>'+docs(d.documents,'RECEIVING',r.request_id,isOwner&&['APPROVED','RECEIVED'].includes(r.status)));
 if(d.handoffs.length)html+=card('ส่งมอบเอกสารให้บัญชี',d.handoffs.map(h=>'<p>'+badge(h.status)+' · '+dateFormat(h.sent_at)+' · '+esc(user(h.sent_by))+'</p><div class="preline">'+esc(h.notes||'')+'</div>'+docs(d.documents,'HANDOFF',h.handoff_id,isOwner&&h.status==='SENT')).join(''));
 html+=card('ประวัติการดำเนินการ',table(['วันที่','ผู้ดำเนินการ','กิจกรรม'],d.history.map(h=>[dateFormat(h.created_at),esc(user(h.user_id)),esc(ACTIONS[h.action]||h.action)])));
 return html;
}
function requestForm(existing){
 const r=existing||{},enhanced=!existing&&S.boot.purchase_v2;
 const common=gridFields(field('title','ชื่อเรื่อง',r.title,'text',true),(existing&&/^(PO|WO|EX|UR|RC|RB)-/.test(String(r.request_no))?'<label>ประเภท<input value="'+esc(r.expense_type)+'" readonly><input type="hidden" name="expense_type" value="'+esc(r.expense_type)+'"></label>':sel('expense_type','ประเภท',S.boot.types.map(t=>[t,t]),r.expense_type||S.boot.types[0])),sel('department_id','ฝ่าย',options(S.boot.departments.filter(d=>d.status==='ACTIVE'),'department_id','department_name'),r.department_id||S.user.department_id),field('amount','ยอดเสนอเบื้องต้น (บาท)',r.amount||0,'number',true,'min="0" step=".01"'),field('due_date','วันที่ต้องการ',dateInput(r.due_date),'date'),area('description','รายละเอียด',r.description),area('reason','เหตุผล / ความจำเป็น',r.reason));
 if(!enhanced){actionModal(existing?'แก้ไขเอกสาร':'สร้างเอกสารเสนอขอ',common,'saveRequest',{request_id:r.request_id,year:S.year},id=>navigate('detail',id));return;}
 openModal('สร้างเอกสารเสนอขอ',common+'<div id="estimateEditor">'+purchaseEditor()+'</div>',async(d)=>{
  const items=d.expense_type==='จัดซื้อ'?readPurchaseRows(true):[];
  const id=await api('saveRequest',{...d,year:S.year,...(items.length?{purchase_items:items,amount:sumPurchase(items)}:{})});
  $('modal').close();toast('บันทึกเอกสารแล้ว');await navigate('detail',id);
 });
 $('modal').classList.add('purchase-modal');
 const type=$('modalBody').querySelector('[name="expense_type"]'),amount=$('modalBody').querySelector('[name="amount"]');
 let manualAmount=amount.value;
 const sync=(rows,total)=>{const purchase=type.value==='จัดซื้อ';$('estimateEditor').hidden=!purchase;$('estimateEditor').querySelectorAll('input,button').forEach(el=>{el.disabled=!purchase||(el.id==='purchaseAdd'&&$('purchaseRows').children.length>=50);});if(purchase&&rows.length){if(!amount.readOnly)manualAmount=amount.value;amount.readOnly=true;amount.value=total.toFixed(2);}else if(amount.readOnly){amount.readOnly=false;amount.value=manualAmount;}};
 wirePurchaseEditor(sync);type.onchange=()=>{const rows=readPurchaseRows();sync(rows,sumPurchase(rows));};
}
function purchaseRowMarkup(i={},actual=false){
 return '<div class="purchase-row" data-estimate-id="'+esc(i.estimate_item_id||'')+'"><label class="purchase-name">ชื่อสินค้า / รายการ<input data-p="description" value="'+esc(i.description||'')+'" placeholder="ชื่อของที่จะซื้อ" maxlength="300"></label><label>จำนวน<input data-p="quantity" inputmode="decimal" type="number" min=".01" max="10000000" step=".01" value="'+esc(i.quantity??'')+'"></label><label>หน่วย<input data-p="unit" value="'+esc(i.unit||'')+'" placeholder="ชิ้น / กล่อง" maxlength="50"></label><label>ราคาต่อหน่วย (บาท)<input data-p="unit_price" inputmode="decimal" type="number" min="0" max="1000000000" step=".01" value="'+esc(i.unit_price??'')+'"></label><div class="purchase-row-total"><small>รวมเงิน (บาท)</small><strong data-p-total>0.00</strong></div><button type="button" class="danger purchase-remove" aria-label="ลบบรรทัด">ลบ</button></div>';
}
function purchaseEditor(items=[],actual=false){
 return '<section class="purchase-editor" id="purchaseEditor"><div class="card-title"><h3>'+ (actual?'รายการที่ซื้อจริง':'รายการจัดซื้อ (ประมาณการ)')+'</h3><button type="button" id="purchaseAdd">+ เพิ่มบรรทัด</button></div><p class="sub">'+(actual?'แก้จำนวนและราคาตามใบเสร็จ เพิ่มหรือลบรายการที่ซื้อจริงได้':'กรอกได้หลายรายการ หรือไม่กรอกรายการแล้วระบุยอดประมาณการรวม')+'</p><div id="purchaseRows">'+(items.length?items:[{}]).map(i=>purchaseRowMarkup(i,actual)).join('')+'</div><div class="purchase-total"><span>รวมรายการ</span><strong id="purchaseTotal">0.00 บาท</strong></div></section>';
}
const lineAmount=(q,p)=>Math.round(Math.round(Number(q)*100)*Math.round(Number(p)*100)/100)/100;
function readPurchaseRows(validate=false){
 return [...$('purchaseRows').querySelectorAll('.purchase-row')].map((row,index)=>{
  const input=k=>row.querySelector('[data-p="'+k+'"]'),value=k=>input(k).value.trim();
  const description=value('description'),quantity=value('quantity'),unit=value('unit'),unit_price=value('unit_price');
  if(!description&&!quantity&&!unit&&!unit_price)return null;
  if(validate){
   const checks=[['description',!!description,'ชื่อสินค้า'],['quantity',!!quantity&&Number.isFinite(+quantity)&&+quantity>0,'จำนวนมากกว่าศูนย์'],['unit',!!unit,'หน่วย เช่น ชิ้น หรือ กล่อง'],['unit_price',!!unit_price&&Number.isFinite(+unit_price)&&+unit_price>=0,'ราคาต่อหน่วย']];
   for(const [key,valid,label] of checks)if(!valid){const err=Error('รายการที่ '+(index+1)+': กรุณากรอก '+label+' ให้ครบ หรือกดลบบรรทัดที่ไม่ใช้');err.field=input(key);throw err;}
  }
  const amount=lineAmount(quantity||0,unit_price||0);
  return {description,quantity,unit,unit_price,amount,estimate_item_id:row.dataset.estimateId||''};
 }).filter(Boolean);
}
function sumPurchase(items){return items.reduce((n,i)=>n+Math.round(i.amount*100),0)/100;}
function wirePurchaseEditor(onChange=()=>{}){
 const host=$('purchaseRows'),add=$('purchaseAdd');
 const refreshRows=()=>{
  for(const row of host.querySelectorAll('.purchase-row')){
   const q=Number(row.querySelector('[data-p="quantity"]').value||0),p=Number(row.querySelector('[data-p="unit_price"]').value||0);
   row.querySelector('[data-p-total]').textContent=money(lineAmount(q,p));
  }
  add.disabled=host.children.length>=50;
  const rows=readPurchaseRows(),total=sumPurchase(rows);$('purchaseTotal').textContent=money(total)+' บาท';onChange(rows,total);
 };
 host.addEventListener('input',refreshRows);
 host.addEventListener('click',e=>{const b=e.target.closest('.purchase-remove');if(b){b.closest('.purchase-row').remove();refreshRows();}});
 add.onclick=()=>{if(host.children.length<50){host.insertAdjacentHTML('beforeend',purchaseRowMarkup());refreshRows();host.lastElementChild.querySelector('input').focus();}};
 refreshRows();
}
function purchaseItemsForm(){
 if(!S.boot.purchase_v2){itemForm();return;}
 openModal('เพิ่มรายการจัดซื้อ',purchaseEditor(),async()=>{const items=readPurchaseRows(true);if(!items.length)throw Error('กรุณาเพิ่มรายการอย่างน้อยหนึ่งบรรทัด');await api('savePurchaseItems',{request_id:S.requestId,items});$('modal').close();toast('บันทึกรายการเรียบร้อย');await refresh();});
 $('modal').classList.add('purchase-modal');wirePurchaseEditor();
}
function actualForm(){
 const d=S.detail,r=d.request,actual=d.purchase_actual;
 const initial=actual?actual.items:d.items.map(i=>({...i,estimate_item_id:i.item_id}));
 const selected=d.quotes.find(q=>q.quotation_id===r.selected_quotation_id);
 const html='<div class="notice">ยอดที่อนุมัติ '+money(r.amount)+' บาท · เก็บยอดอนุมัติเดิมไว้และเปรียบเทียบกับยอดซื้อจริง</div>'+gridFields(field('purchase_date','วันที่ซื้อจริง',actual?.purchase_date||today(),'date',true),field('payee','ชื่อผู้รับเงิน / ผู้ขาย',actual?.payee||(selected?supplier(selected.supplier_id):''),'text',true,'maxlength="250"'),field('invoice_no','เลขที่ใบเสร็จ / ใบกำกับ (ถ้ามี)',actual?.invoice_no||'','text',false,'maxlength="150"'))+purchaseEditor(initial,true)+'<div id="purchaseDelta" class="notice" role="status"></div>'+area('explanation','คำชี้แจงส่วนต่าง / หมายเหตุ',actual?.explanation||'');
 openModal('บันทึกผลการซื้อจริง',html,async(data)=>{
  const items=readPurchaseRows(true);if(!items.length)throw Error('กรุณากรอกรายการซื้อจริง');
  await api('savePurchaseActual',{request_id:r.request_id,purchase_date:data.purchase_date,payee:data.payee,invoice_no:data.invoice_no,explanation:data.explanation,items,expected_revision:actual?.revision||''});
  $('modal').close();toast('บันทึกยอดซื้อจริงแล้ว');await refresh();
 });
 $('modal').classList.add('purchase-modal');
 wirePurchaseEditor((items,total)=>{const approved=Number(r.amount),c=Math.round(total*100)-Math.round(approved*100),base=Math.round(approved*100),pct=base?c/base*100:0,warning=base>0&&Math.abs(c)*100>20*base;
  $('purchaseDelta').textContent='ยอดซื้อจริง '+money(total)+' บาท · ส่วนต่าง '+(c>0?'+':'')+money(c/100)+' บาท ('+(pct>0?'+':'')+pct.toFixed(2)+'%)'+(warning?' — เกิน 20% ต้องระบุคำชี้แจง':'');
  $('purchaseDelta').classList.toggle('variance-warning',warning);
  $('modalBody').querySelector('[name="explanation"]').required=warning;
 });
}
function purchaseComparison(d){
 const a=d.purchase_actual,r=d.request;
 if(!a)return empty('ยังไม่ได้บันทึกยอดซื้อจริง','เมื่อซื้อของแล้วให้กรอกรายการตามใบเสร็จ');
 const matched=new Map(a.items.filter(i=>i.estimate_item_id).map(i=>[i.estimate_item_id,i]));
 const rows=d.items.map(i=>{const x=matched.get(i.item_id);return [esc(i.description),money(i.amount),x?money(x.amount):'0.00',money(Number(x?.amount||0)-Number(i.amount))];});
 a.items.filter(i=>!i.estimate_item_id).forEach(i=>rows.push([esc(i.description)+' <small class="muted">(รายการซื้อจริงเพิ่มเติม)</small>','—',money(i.amount),d.items.length?money(i.amount):'—']));
 const diff=(a.difference>0?'+':'')+money(a.difference), pct=(a.percentage>0?'+':'')+a.percentage.toFixed(2)+'%';
 return '<div class="purchase-summary">'+kv('ยอดที่อนุมัติ',money(a.approved)+' บาท')+kv('ยอดซื้อจริง',money(a.total)+' บาท')+kv('ส่วนต่าง',diff+' บาท ('+pct+')')+'</div>'+(a.requires_explanation?'<div class="notice variance-warning">ส่วนต่างเกิน 20% · บันทึกคำชี้แจงแล้ว</div>':'')+'<div class="detail-grid">'+kv('วันที่ซื้อจริง',dateFormat(a.purchase_date))+kv('ผู้รับเงิน / ร้านค้า',a.payee)+kv('เลขที่ใบเสร็จ',a.invoice_no)+kv('ผู้บันทึก',user(a.saved_by))+'</div><h3>เปรียบเทียบรายการ</h3>'+table(['รายการ','ประมาณการ (บาท)','ซื้อจริง (บาท)','ส่วนต่าง (บาท)'],rows)+'<h3>รายการตามที่ซื้อจริง</h3>'+table(['รายการ','จำนวน','หน่วย','ราคาต่อหน่วย','รวม (บาท)'],a.items.map(i=>[esc(i.description),esc(i.quantity),esc(i.unit),money(i.unit_price),money(i.amount)]))+(a.explanation?'<h3>คำชี้แจง / หมายเหตุ</h3><p class="preline">'+esc(a.explanation)+'</p>':'');
}
function voucherDraftAllowed(d){const r=d.request;return voucherAvailable(r)&&!d.purchase_actual&&(r.expense_type!=='จัดซื้อ'||['HANDED_OFF','CLOSED'].includes(r.status));}
function voucherDraftForm(){
 const d=S.detail,r=d.request;if(!S.boot.numbering_v2||!voucherDraftAllowed(d))throw Error('เอกสารนี้ยังไม่พร้อมจัดทำใบสำคัญจ่าย');
 const prior=d.voucher,q=d.quotes.find(q=>q.quotation_id===r.selected_quotation_id);
 openModal(prior?'แก้ไขใบสำคัญจ่าย':'จัดทำใบสำคัญจ่าย','<p class="notice">กรอกตามหลักฐานจริง ระบบจะบันทึกเอกสารและเลขที่ PV โดยไม่บันทึกการจ่ายเงินจริง ยอดที่อนุมัติ '+money(r.amount)+' บาท</p>'+gridFields(field('purchase_date','วันที่ตามหลักฐาน',prior?.purchase_date||'','date',true),field('payee','จ่ายให้ / ผู้รับเงิน',prior?.payee||(q?supplier(q.supplier_id):''),'text',true,'maxlength="250"'),field('invoice_no','เลขที่ใบเสร็จ / ใบกำกับ (ถ้ามี)',prior?.invoice_no||'','text',false,'maxlength="150"'),field('amount','ยอดตามหลักฐาน (บาท)',prior?.total??'','number',true,'min=".01" max="10000000000" step=".01"'))+area('description','รายการตามหลักฐาน',prior?.items[0]?.description||r.title,true)+area('explanation','หมายเหตุ / ชี้แจงส่วนต่าง',prior?.explanation||''),async(data)=>{
  await api('saveVoucher',{request_id:r.request_id,details:data});$('modal').close();toast('บันทึกใบสำคัญจ่ายแล้ว');await refresh();
 },'บันทึกใบสำคัญจ่าย');
}
async function voucherPage(){
 const d=await api('request',{request_id:S.requestId});S.detail=d;const r=d.request,a=d.purchase_actual,source=requestSource();
 if(!routeAllowed(source)||source==='approval'||!voucherAvailable(r)||(source==='accounting'&&!['HANDED_OFF','CLOSED'].includes(r.status)))throw Error('เอกสารนี้ยังไม่พร้อมหรือคุณไม่มีสิทธิ์จัดทำใบสำคัญจ่าย');
 const back=btn('‹ กลับเอกสาร','detail',r.request_id);
 if(!S.boot.numbering_v2)return head('จัดทำใบสำคัญจ่าย','เอกสาร '+r.request_no,actions(back))+card('อัปเดตระบบเลขเอกสาร','<p>ต้องอัปเดต Apps Script v1.3.0 และรัน upgradeDocumentNumbersSEMS ก่อนออกเลขใบสำคัญจ่าย <a href="install.html#upgrade130">วิธีอัปเดต</a></p>');
 if(d.voucher)return renderVoucher(r,d.voucher,d);
 if(a&&(!a.requires_explanation||String(a.explanation||'').trim()))return renderVoucher(r,a,d);
 if(a)return head('จัดทำใบสำคัญจ่าย','ต้องระบุคำชี้แจงส่วนต่างก่อนพิมพ์',actions(back))+card('ข้อมูลยังไม่ครบ','<p>ยอดซื้อจริงมีส่วนต่างเกิน 20% กรุณาตรวจสอบคำชี้แจงก่อนจัดทำใบสำคัญจ่าย</p>',canSaveActual(r)?btn('แก้ไขผลซื้อจริง','purchaseActual','','primary'):'');
 if(voucherDraftAllowed(d))return head('จัดทำใบสำคัญจ่าย','เอกสาร '+r.request_no,actions(back))+card('ข้อมูลสำหรับใบสำคัญจ่าย','<p class="sub">กรอกผู้รับเงิน วันที่ และยอดตามหลักฐาน ระบบจะออกเลข PV และเก็บข้อมูลไว้พิมพ์ภายหลังได้</p><div class="detail-grid">'+kv('เรื่อง',r.title)+kv('ยอดอนุมัติ',money(r.amount)+' บาท')+'</div>',btn('กรอกข้อมูลใบสำคัญจ่าย','prepareVoucher','','primary'));
 return head('จัดทำใบสำคัญจ่าย','เอกสาร '+r.request_no,actions(back))+card('ต้องบันทึกยอดซื้อจริงก่อน','<p>กรอกรายการตามใบเสร็จ ผู้รับเงิน และวันที่ซื้อจริง ก่อนจัดทำใบสำคัญจ่าย</p>'+(!S.boot.purchase_v2?'<p><a href="install.html#upgrade130">อัปเดต Apps Script เพื่อเปิดใช้ผลซื้อจริง</a></p>':''),canSaveActual(r)?btn('บันทึกผลซื้อจริงเพื่อทำใบสำคัญจ่าย','purchaseActual','','primary'):'');
}
function renderVoucher(r,a,d){
 const issued=!!a.voucher_no,changed=issued&&d.purchase_actual&&a.source_revision!==d.purchase_actual.revision;
 const controls=actions(btn('‹ กลับเอกสาร','detail',r.request_id),!issued?btn('บันทึกและออกเลขใบสำคัญจ่าย','issueVoucher','','primary'):'',issued&&changed?btn('อัปเดตตามยอดซื้อจริงล่าสุด','issueVoucher'):issued&&!d.purchase_actual?btn('แก้ไขใบสำคัญจ่าย','prepareVoucher'):'',issued?btn('ดาวน์โหลด PDF','print','','primary'):'');
 return head('ใบสำคัญจ่าย',issued?'เลขที่ '+a.voucher_no:'ตรวจสอบข้อมูลก่อนออกเลข PV',controls)+(changed?'<p class="notice">ยอดซื้อจริงมีการแก้ไขหลังออกใบสำคัญจ่าย โปรดอัปเดตใบสำคัญจ่ายก่อนพิมพ์ฉบับล่าสุด</p>':'')+'<section class="voucher"><div class="voucher-head"><img src="images/logo.png" alt="ตราศาลเจ้า"><div><h2>ศาลเจ้าปึงเถ่ากงม่า ขอนแก่น</h2><h1>ใบสำคัญจ่าย</h1><p>เอกสารประกอบการจ่ายเงิน — ไม่ใช่หลักฐานว่าได้จ่ายเงินแล้ว</p></div></div><div class="voucher-info">'+kv('เลขที่ใบสำคัญจ่าย',a.voucher_no||'รอออกเลข')+kv('เลขที่เสนอขออ้างอิง',r.request_no)+kv('วันที่ตามหลักฐาน',dateFormat(a.purchase_date))+kv('จ่ายให้ / ผู้รับเงิน',a.payee)+kv('เลขที่ใบเสร็จ',a.invoice_no)+kv('เรื่อง',r.title)+kv('ฝ่าย',dept(r.department_id))+'</div>'+table(['ลำดับ','รายการ','จำนวน','หน่วย','ราคาต่อหน่วย (บาท)','จำนวนเงิน (บาท)'],a.items.map((i,k)=>[String(k+1),esc(i.description),esc(i.quantity),esc(i.unit),money(i.unit_price),money(i.amount)]))+'<div class="voucher-total">รวมเงินทั้งสิ้น <strong>'+money(a.total)+' บาท</strong></div><p>ยอดอนุมัติ '+money(a.approved)+' บาท · ส่วนต่าง '+money(a.difference)+' บาท ('+a.percentage.toFixed(2)+'%)</p>'+(a.explanation?'<p class="preline"><strong>คำชี้แจง:</strong> '+esc(a.explanation)+'</p>':'')+'<div class="voucher-signatures">'+['ผู้จัดทำ / ผู้ขอเบิก','ผู้ตรวจสอบ','ผู้อนุมัติจ่าย','ผู้รับเงิน'].map(label=>'<div><div class="signature-line"></div><p>'+esc(label)+'</p><p>วันที่ ____ / ____ / ______</p></div>').join('')+'</div></section>';
}

function semsPdfDocument(){
 const d=S.detail,r=d?.request,amount=v=>money(v)+' บาท',itemsTable=items=>({columns:['ลำดับ','รายการ','จำนวน / หน่วย','ราคาต่อหน่วย','รวม (บาท)'],weights:[.6,3.2,1.4,1.5,1.5],rows:items.map((i,k)=>[String(k+1),i.description,String(i.quantity??'')+' '+(i.unit||''),money(i.unit_price),money(i.amount)])});
 const approvalTable=(d,r)=>({columns:['ลำดับ','ผู้อนุมัติ','สถานะ','หมายเหตุ / วันที่'],weights:[.7,2,1.6,3],rows:d.approvals.filter(a=>Number(a.approval_round)===Number(r.approval_round)).sort((a,b)=>a.step_order-b.step_order).map(a=>[a.step_order,user(a.approver_id),STATUS[a.status]||a.status,[a.comments,dateFormat(a.decision_at)].filter(Boolean).join(' | ')])});
 if(S.route==='voucher'){
  const v=d?.voucher;if(!v?.voucher_no)throw Error('กรุณาบันทึกและออกเลขใบสำคัญจ่ายก่อนดาวน์โหลด PDF');
  return {title:'ใบสำคัญจ่าย',number:v.voucher_no,filename:v.voucher_no,blocks:[{text:'เอกสารประกอบการจ่ายเงิน — ไม่ใช่หลักฐานว่าได้จ่ายเงินแล้ว'},{pairs:[['เลขที่ใบสำคัญจ่าย',v.voucher_no],['เลขที่เสนอขออ้างอิง',r.request_no],['วันที่ตามหลักฐาน',dateFormat(v.purchase_date)],['จ่ายให้ / ผู้รับเงิน',v.payee],['เลขที่ใบเสร็จ',v.invoice_no],['เรื่อง',r.title],['ฝ่าย',dept(r.department_id)]]},{heading:'รายการตามหลักฐาน',table:itemsTable(v.items)},{text:'รวมเงินทั้งสิ้น '+amount(v.total),bold:true},{pairs:[['ยอดที่อนุมัติ',amount(v.approved)],['ส่วนต่าง',amount(v.difference)+' ('+Number(v.percentage).toFixed(2)+'%)']]},...(v.explanation?[{heading:'คำชี้แจง / หมายเหตุ',text:v.explanation}]:[]),{signatures:['ผู้จัดทำ / ผู้ขอเบิก','ผู้ตรวจสอบ','ผู้อนุมัติจ่าย','ผู้รับเงิน']}]};
 }
 if(S.route==='cashDetail'){
  const f=S.fund;if(!f)throw Error('ไม่พบข้อมูลกองเงิน');return {title:'ทะเบียนเงินสดย่อย',number:'ปี พ.ศ. '+S.year,filename:'PC-'+S.year+'-'+f.fund.fund_name,blocks:[{pairs:[['กองเงิน',f.fund.fund_name],['ผู้ถือเงิน',user(f.fund.custodian_id)],['ยอดยกมา',amount(f.opening)],['ยอดคงเหลือ ณ สิ้นปีที่เลือก',amount(f.balance)],['รายการที่แสดง',(f.offset+1)+'–'+(f.offset+f.rows.length)+' จาก '+f.total+' รายการ (หน้าปัจจุบัน)']]},{table:{columns:['เลขที่ / วันที่','รายละเอียด','ประเภท','จำนวนเงิน','คงเหลือ'],weights:[2,3,1.3,1.3,1.3],rows:f.rows.map(t=>[[t.transaction_no||'–',dateFormat(t.transaction_date)].join('\n'),t.description,({RECEIVE:'รับเงินสด',SPEND:'ใช้จ่าย',RETURN:'คืนเงิน'})[t.transaction_type],money(t.amount),money(t.balance)])}}]};
 }
 if(!r||!['detail','presentation'].includes(S.route))throw Error('ไม่พบเอกสารที่ต้องการส่งออก');
 const presentation=S.route==='presentation',blocks=[{pairs:[['เลขที่เอกสาร',r.request_no],['ปี พ.ศ.',r.year],['เรื่อง',r.title],['ประเภท',r.expense_type],['ฝ่าย',dept(r.department_id)],['ผู้เสนอ',user(r.requester_id)],['วันที่เสนอ',dateFormat(r.created_at)],['กำหนดการ',dateFormat(r.due_date)],['สถานะ',STATUS[r.status]||r.status],['ยอดเสนอ',amount(r.amount)],...(r.voucher_no?[['เลขที่ใบสำคัญจ่าย',r.voucher_no]]:[])]},{heading:'รายละเอียด',text:r.description||'–'},{heading:'เหตุผล / ความจำเป็น',text:r.reason||'–'}];
 if(d.items.length)blocks.push({heading:'รายการค่าใช้จ่าย',table:itemsTable(d.items)});
 if(d.quotes.length)blocks.push({heading:'เปรียบเทียบใบเสนอราคา',table:{columns:['ผู้เสนอราคา','ยอด (บาท)','ส่งมอบ / รับประกัน','เงื่อนไข / ผลเลือก'],weights:[2,1.5,1.8,3],rows:d.quotes.map(q=>[supplier(q.supplier_id),money(q.amount),[q.delivery_days,q.warranty].filter(Boolean).join(' / '),[q.conditions,q.quotation_id===r.selected_quotation_id?'เลือกผู้เสนอราคารายนี้':''].filter(Boolean).join('\n')])}},...(r.selection_reason?[{heading:'เหตุผลที่เลือก',text:r.selection_reason}]:[]));
 if(d.purchase_actual&&!presentation){const a=d.purchase_actual;blocks.push({heading:'ผลซื้อจริง',pairs:[['วันที่ซื้อ',dateFormat(a.purchase_date)],['ผู้รับเงิน',a.payee],['ยอดซื้อจริง',amount(a.total)],['ส่วนต่าง',amount(a.difference)],['คำชี้แจง',a.explanation]]},{table:itemsTable(a.items)});}
 if(!presentation){if(d.approvals.length)blocks.push({heading:'ผลการอนุมัติ',table:approvalTable(d,r)});if(r.receiving_note)blocks.push({heading:'การตรวจรับ',text:r.receiving_note});if(d.handoffs.length)blocks.push({heading:'ส่งมอบให้บัญชี',table:{columns:['วันที่','ผู้ส่ง','สถานะ','หมายเหตุ'],rows:d.handoffs.map(h=>[dateFormat(h.sent_at),user(h.sent_by),STATUS[h.status]||h.status,h.notes||'–'])}});if(d.documents.length)blocks.push({heading:'รายการเอกสารแนบ (ไฟล์ต้นฉบับอยู่ใน SEMS)',table:{columns:['ชื่อไฟล์','อ้างอิง'],weights:[3,1],rows:d.documents.map(x=>[x.file_name,x.reference_type])}});}
 return {title:presentation?'เอกสารนำเสนอที่ประชุม':'เอกสารเสนอขออนุมัติ',number:r.request_no,filename:r.request_no+(presentation?'-meeting':''),blocks};
}
let exportedPdfUrl='';
async function downloadDocumentPdf(){if(!window.SEMSPDF)throw Error('ตัวสร้าง PDF ยังโหลดไม่สำเร็จ กรุณาเปิดหน้าเว็บไซต์ใหม่');const doc=semsPdfDocument();busy(true);try{if(exportedPdfUrl)URL.revokeObjectURL(exportedPdfUrl);exportedPdfUrl='';const file=await window.SEMSPDF.download(doc);exportedPdfUrl=file.url;openModal('สร้าง PDF เรียบร้อย','<p><strong>'+esc(file.filename)+'</strong></p><p class="sub">หากเบราว์เซอร์ยังไม่ดาวน์โหลด ให้กดลิงก์ด้านล่างเพื่อบันทึกหรือเปิดไฟล์ PDF สำหรับพิมพ์</p><p><a href="'+esc(file.url)+'" download="'+esc(file.filename)+'">ดาวน์โหลดไฟล์ PDF</a></p><p><a href="'+esc(file.url)+'" target="_blank" rel="noopener">เปิด PDF เพื่อพิมพ์</a></p>',null);}finally{busy(false);}}

function itemForm(i={}){actionModal(i.item_id?'แก้ไขรายการ':'เพิ่มรายการ',gridFields(area('description','รายละเอียด',i.description,true),field('quantity','จำนวน',i.quantity||1,'number',true,'min=".01" step=".01"'),field('unit','หน่วย',i.unit),field('unit_price','ราคาต่อหน่วย',i.unit_price||0,'number',true,'min="0" step=".01"')),'saveItem',{request_id:S.requestId,item_id:i.item_id});}
function quoteForm(q={}){const opts=options(S.boot.suppliers.filter(s=>s.status==='ACTIVE'),'supplier_id','supplier_name');if(!opts.length){supplierForm();return;}actionModal(q.quotation_id?'แก้ไขใบเสนอราคา':'เพิ่มใบเสนอราคา',gridFields(sel('supplier_id','ผู้รับเหมา / ผู้ขาย',opts,q.supplier_id),field('quotation_no','เลขที่ใบเสนอราคา',q.quotation_no),field('quotation_date','วันที่',dateInput(q.quotation_date),'date'),field('amount','ราคาเสนอ (บาท)',q.amount||0,'number',true,'min="0" step=".01"'),field('delivery_days','กำหนดส่งมอบ',q.delivery_days),field('warranty','รับประกัน',q.warranty),area('conditions','เงื่อนไข',q.conditions),area('notes','หมายเหตุ',q.notes)),'saveQuote',{request_id:S.requestId,quotation_id:q.quotation_id});}
function supplierForm(s={}){actionModal(s.supplier_id?'แก้ไขผู้ขาย':'เพิ่มผู้รับเหมา / ผู้ขาย',gridFields(field('supplier_name','ชื่อผู้รับเหมา / ผู้ขาย',s.supplier_name,'text',true),field('contact_person','ผู้ติดต่อ',s.contact_person),field('phone','โทรศัพท์',s.phone),field('email','อีเมล',s.email,'email'),area('address','ที่อยู่',s.address),area('notes','หมายเหตุ',s.notes),sel('status','สถานะ',[['ACTIVE','ใช้งาน'],['INACTIVE','ปิดใช้งาน']],s.status||'ACTIVE')),'saveSupplier',{supplier_id:s.supplier_id},async()=>{S.boot=await api('bootstrap');await refresh();});}
async function supplierPage(){S.boot=await api('bootstrap');return head('ผู้รับเหมา / ผู้ขาย','ข้อมูลสำหรับใบเสนอราคา',actions(btn('+ เพิ่มผู้ขาย','newSupplier','','primary')))+card('รายชื่อผู้ขาย',table(['ชื่อ','ผู้ติดต่อ','โทรศัพท์','อีเมล','สถานะ',''],S.boot.suppliers.map(s=>[esc(s.supplier_name),esc(s.contact_person),esc(s.phone),esc(s.email),badge(s.status),has('admin')?btn('แก้ไข','editSupplier',s.supplier_id):''])));}
function eligibleApprovers(request,users){return users.filter(u=>u.status==='ACTIVE'&&u.can_approve&&u.user_id!==request.requester_id);}
function submitForm(){
 const r=S.detail.request,approvers=eligibleApprovers(r,S.boot.users);
 if(!approvers.length){openModal('ยังไม่มีผู้อนุมัติ','<p>ผู้ดูแลระบบต้องเพิ่มผู้ใช้ที่มีสิทธิ์อนุมัติอย่างน้อยหนึ่งคนก่อน</p>'+(has('admin')?btn('ไปจัดการผู้ใช้','nav','admin','primary'):''),null);return;}
 let chosen=[];
 openModal('ส่งขออนุมัติ',sel('approval_mode','รูปแบบ',[['PARALLEL','ส่งพร้อมกัน'],['SEQUENTIAL','ส่งตามลำดับที่เลือก']],'PARALLEL')+'<label>เลือกผู้อนุมัติ<select id="approverSelect"></select></label><div class="actions"><button type="button" id="addApprover" class="primary">+ เพิ่มผู้อนุมัติ</button></div><div id="chosenOrder" aria-live="polite"></div>',async(d)=>{
  if(!chosen.length)throw Error('เลือกผู้อนุมัติอย่างน้อยหนึ่งคน');
  await api('submit',{request_id:r.request_id,approval_mode:d.approval_mode,approver_ids:chosen});
  $('modal').close();toast('ส่งขออนุมัติแล้ว');await refresh();openModal('ส่งเอกสารให้ผู้อนุมัติ','<p>บันทึกเส้นทางอนุมัติเรียบร้อยแล้ว เลือกวิธีส่งลิงก์</p>'+actions(btn('แชร์ทาง LINE','line'),btn('ส่งอีเมล','email','','primary')),null);
 },'ส่งขออนุมัติ');
 const select=$('approverSelect'),add=$('addApprover'),list=$('chosenOrder');
 const draw=()=>{
  const left=approvers.filter(a=>!chosen.includes(a.user_id));
  select.innerHTML='<option value="">เลือกชื่อผู้อนุมัติ</option>'+left.map(a=>'<option value="'+esc(a.user_id)+'">'+esc(a.full_name)+' · '+esc(dept(a.department_id))+'</option>').join('');
  select.disabled=!left.length||chosen.length>=20;add.disabled=true;
  list.innerHTML=chosen.length?'<h4>ผู้อนุมัติที่เลือก ('+chosen.length+')</h4>'+chosen.map((id,i)=>'<div class="doc-line"><span>'+(i+1)+'. '+esc(approvers.find(a=>a.user_id===id).full_name)+'</span><button type="button" class="danger" data-remove-approver="'+esc(id)+'">นำออก</button></div>').join(''):'<p class="notice">ยังไม่ได้เลือกผู้อนุมัติ</p>';
 };
 select.onchange=()=>{add.disabled=!select.value||chosen.length>=20;};
 add.onclick=()=>{if(select.value&&chosen.length<20&&approvers.some(a=>a.user_id===select.value)&&!chosen.includes(select.value)){chosen.push(select.value);draw();}};
 list.onclick=e=>{const b=e.target.closest('[data-remove-approver]');if(b){chosen=chosen.filter(id=>id!==b.dataset.removeApprover);draw();}};
 draw();
}

function approvalLink(){return new URL('?request='+encodeURIComponent(S.requestId),location.origin+location.pathname.replace(/index\.html$/,'')).href;}
function lineShare(){const link=approvalLink(),text='SEMS: มีเอกสารรอพิจารณา '+S.detail.request.request_no+'\n'+link;openModal('แชร์เอกสารทาง LINE','<p>ผู้รับต้องเข้าสู่ระบบเพื่อดูเอกสารและมีสิทธิ์อนุมัติ</p><label>ข้อความสำหรับส่ง<textarea id="shareText" readonly>'+esc(text)+'</textarea></label>'+actions(btn('คัดลอกข้อความ','copyShare'),btn('เปิด LINE','openLine','','primary'),btn('แชร์ผ่านอุปกรณ์','nativeShare')),null);}
function uploadForm(id){const [type,ref]=id.split('|');openModal('แนบเอกสาร','<label>ไฟล์ PDF / JPG / PNG / WEBP<input type="file" id="uploadFile" accept="application/pdf,image/jpeg,image/png,image/webp" required></label><p class="sub">ขนาดไม่เกิน '+S.boot.max_upload_mb+' MB ต่อไฟล์</p>',async()=>{const file=$('uploadFile').files[0];if(!file||!file.size||file.size>S.boot.max_upload_mb*1024*1024)throw Error('เลือกไฟล์ที่มีขนาดตามกำหนด');const content=await new Promise((resolve,reject)=>{const fr=new FileReader();fr.onload=()=>resolve(String(fr.result).split(',')[1]);fr.onerror=()=>reject(Error('อ่านไฟล์ไม่สำเร็จ กรุณาเลือกไฟล์ใหม่'));fr.readAsDataURL(file);});try{await api('upload',{reference_type:type,reference_id:ref,file_name:file.name,mime_type:file.type,content});}catch(e){if(/โฟลเดอร์.*สาธารณะ|ไฟล์เอกสาร.*สาธารณะ/.test(e.message))throw Error('Apps Script ยังเป็นรุ่นเดิมที่ไม่รองรับโฟลเดอร์เอกสารแบบแชร์ลิงก์ กรุณาอัปเดต Services.gs รุ่น 1.1.2 แล้วเผยแพร่ Deployment เดิม');throw e;}$('modal').close();toast('แนบไฟล์เรียบร้อย');await refresh();},'อัปโหลด');}
let fileUrl='';
async function viewDoc(id){busy(true);try{const d=await api('download',{document_id:id});const bytes=Uint8Array.from(atob(d.content),c=>c.charCodeAt(0));if(fileUrl)URL.revokeObjectURL(fileUrl);fileUrl=URL.createObjectURL(new Blob([bytes],{type:d.mime_type}));$('viewerName').textContent=d.file_name;const v=document.createElement(d.mime_type==='application/pdf'?'iframe':'img');v.src=fileUrl;v.title=d.file_name;$('viewerBody').replaceChildren(v);$('viewerDownload').onclick=()=>{const a=document.createElement('a');a.href=fileUrl;a.download=d.file_name;a.click();};$('documentViewer').showModal();}finally{busy(false);}}
$('viewerClose').onclick=()=>$('documentViewer').close();$('documentViewer').onclose=()=>{if(fileUrl)URL.revokeObjectURL(fileUrl);fileUrl='';$('viewerBody').replaceChildren();};
async function presentationPage(){const d=await api('request',{request_id:S.requestId});S.detail=d;const r=d.request;return head('นำเสนอที่ประชุม','เอกสารสรุปสำหรับที่ประชุม',actions(btn('‹ กลับเอกสาร','detail',r.request_id),btn('ดาวน์โหลด PDF','print','','primary')))+'<section class="presentation"><div class="slide-head"><img src="images/logo.png" alt=""><div><small>ศาลเจ้าปึงเถ่ากงม่า ขอนแก่น · '+esc(r.request_no)+'</small><h1>'+esc(r.title)+'</h1></div></div><div class="gold-line"></div><div class="detail-grid">'+kv('ฝ่าย',dept(r.department_id))+kv('ผู้เสนอ',user(r.requester_id))+kv('ยอดเสนอ',money(r.amount)+' บาท')+'</div><h3>ที่มาและความจำเป็น</h3><p class="preline">'+esc([r.description,r.reason].filter(Boolean).join('\n')||'–')+'</p><h3>เปรียบเทียบผู้เสนอราคา</h3>'+table(['ผู้รับเหมา / ผู้ขาย','ราคา (บาท)','ส่งมอบ','รับประกัน','เงื่อนไข','ผลเลือก'],d.quotes.map(q=>[esc(supplier(q.supplier_id)),money(q.amount),esc(q.delivery_days),esc(q.warranty),esc(q.conditions),q.quotation_id===r.selected_quotation_id?'✓ เลือก':'–']))+(d.items.length?'<h3>รายการประมาณการ</h3>'+table(['รายการ','จำนวน','หน่วย','ราคาต่อหน่วย','รวม (บาท)'],d.items.map(i=>[esc(i.description),esc(i.quantity),esc(i.unit),money(i.unit_price),money(i.amount)])):'')+'<h3 style="margin-top:20px">ข้อเสนอเพื่อพิจารณา</h3><p class="preline">'+esc(r.selected_quotation_id?'เลือก '+supplier(d.quotes.find(q=>q.quotation_id===r.selected_quotation_id)?.supplier_id)+' — '+r.selection_reason:'พิจารณาเอกสารตามรายละเอียดข้างต้น')+'</p><p>ยอดเสนอ <strong>'+money(r.amount)+' บาท</strong> · '+esc(STATUS[r.status])+'</p></section>';}
async function cashPage(){
 if(S.route==='cash'){S.boot=await api('bootstrap');return head('เงินสดย่อย','บันทึกเงินสดในมือและเอกสารค่าใช้จ่าย',has('admin')?btn('+ เพิ่มกองเงิน','newFund','','primary'):'')+card('กองเงินสดย่อย',S.boot.funds.length?'<div class="fund-list">'+S.boot.funds.map(f=>'<button class="fund-card" data-action="cashDetail" data-id="'+esc(f.fund_id)+'"><strong>'+esc(f.fund_name)+'</strong><p class="sub">'+esc(user(f.custodian_id))+' · '+esc(dept(f.department_id))+'</p>'+badge(f.status)+'<p class="sub">วงเงินที่กำหนด '+money(f.authorized_amount)+' บาท</p>เปิดรายการเงินสด →</button>').join('')+'</div>':empty('ยังไม่มีกองเงินสดย่อย','ผู้ดูแลสามารถกดเพิ่มกองเงินและกำหนดผู้ถือเงิน'));}
 const d=await api('cash',{fund_id:S.fundId,year:S.year,offset:S.offset,limit:30});S.fund=d;const f=d.fund,write=f.status==='ACTIVE'&&(has('admin')||(has('cash')&&f.custodian_id===S.user.user_id));
 return head(f.fund_name,'ผู้ถือเงิน: '+user(f.custodian_id)+' · ปี '+S.year,actions(btn('‹ กองเงิน','nav','cash'),btn('ดาวน์โหลด PDF','print'),write&&S.boot.numbering_v2?btn('+ บันทึกรายการ','newCash','','primary'):''))+'<div class="cash-summary">'+[['ยอดยกมาจากปีก่อน',d.opening],['ยอดคงเหลือ ณ สิ้นปีที่เลือก',d.balance],['วงเงินอ้างอิง',f.authorized_amount]].map(([t,n])=>'<div class="card"><div class="sub">'+t+'</div><div class="total">'+money(n)+' ฿</div></div>').join('')+'</div>'+card('ประวัติรายการเงินสด',d.rows.length?d.rows.map(t=>{const h=d.handoffs.find(h=>h.reference_id===t.transaction_id);return '<div class="quote-card"><div class="quote-head"><div><h3>'+esc(t.description)+'</h3><small class="muted">'+esc(t.transaction_no||'–')+' · '+dateFormat(t.transaction_date)+' · '+esc(user(t.recorded_by))+'</small></div><div class="total" style="color:'+(t.transaction_type==='RECEIVE'?'#176a43':'#a02d3b')+'">'+(t.transaction_type==='RECEIVE'?'+':'−')+money(t.amount)+' ฿</div></div><div class="detail-grid">'+kv('ประเภท',({RECEIVE:'รับเงินสด',SPEND:'ใช้จ่าย',RETURN:'คืนเงิน'})[t.transaction_type])+kv('คงเหลือหลังรายการ',money(t.balance)+' บาท')+kv('เอกสารบัญชี',h?STATUS[h.status]:'ยังไม่ส่ง')+'</div>'+actions(write&&!h?btn('ส่งเอกสารให้บัญชี','cashSend',t.transaction_id):'',h?.status==='SENT'&&has('accounting')?btn('รับเอกสาร','cashConfirm',t.transaction_id,'primary'):'',write&&!h?btn('ยกเลิกรายการ','voidCash',t.transaction_id,'danger'):'')+docs(d.documents,'CASH',t.transaction_id,write&&!h)+'</div>';}).join('')+pager(d):empty('ยังไม่มีรายการในปีนี้','กดบันทึกรายการเพื่อเพิ่มเงินรับหรือรายจ่าย'));
}
function fundForm(f={}){const opts=options(S.boot.users.filter(a=>a.status==='ACTIVE'&&a.can_cash!==false),'user_id','full_name');actionModal(f.fund_id?'แก้ไขกองเงิน':'เพิ่มกองเงินสดย่อย',gridFields(field('fund_name','ชื่อกองเงิน',f.fund_name,'text',true),sel('department_id','ฝ่าย',options(S.boot.departments.filter(d=>d.status==='ACTIVE'),'department_id','department_name'),f.department_id),sel('custodian_id','ผู้ถือเงิน',opts,f.custodian_id),field('authorized_amount','วงเงินอ้างอิง (บาท)',f.authorized_amount||0,'number',true,'min="0" step=".01"'),sel('status','สถานะ',[['ACTIVE','ใช้งาน'],['INACTIVE','ปิดใช้งาน']],f.status||'ACTIVE')),'saveFund',{fund_id:f.fund_id},async()=>{S.boot=await api('bootstrap');await refresh();});}
function cashForm(){actionModal('บันทึกรายการเงินสด',gridFields(sel('transaction_type','ประเภท',[['RECEIVE','รับเงินสด'],['SPEND','ใช้จ่าย'],['RETURN','คืนเงิน']],'SPEND'),field('transaction_date','วันที่',today(),'date',true),field('amount','จำนวนเงิน (บาท)','','number',true,'min=".01" step=".01"'),area('description','รายละเอียด','',true)),'saveCash',{fund_id:S.fundId},async(id)=>{await refresh();openModal('บันทึกรายการสำเร็จ','<p>แนบใบเสร็จหรือหลักฐานการรับเงินกับรายการนี้ได้เลย</p>'+actions(btn('แนบเอกสาร','upload','CASH|'+id,'primary')),null);});}
async function adminPage(){if(!has('admin'))throw Error('ไม่มีสิทธิ์');S.boot=await api('bootstrap');const d=await api('admin',{offset:S.offset,limit:30});S.admin=d;const tab=S.adminTab==='roles'?'users':S.adminTab,tabs=[['users','ผู้ใช้งาน'],['departments','ฝ่าย'],['funds','กองเงินสดย่อย'],['settings','ตั้งค่า'],['activity','ประวัติระบบ']];let html=head('จัดการระบบ','ตั้งค่าการทำงานและผู้ใช้งาน')+'<div class="tabs">'+tabs.map(([id,n])=>btn(n,'adminTab',id,tab===id?'active':'')).join('')+'</div>';
 if(tab==='users'){
  const direct=d.permission_mode==='direct';
  html+=card('ผู้ใช้งาน',(direct?'':'<p class="notice">กรุณาอัปเดต Auth.gs และ Utilities.gs รุ่น 1.2.0 ก่อนกำหนดสิทธิ์รายบุคคล <a href="install.html#upgrade120">วิธีอัปเดต</a></p>')+table(['ชื่อ','ชื่อผู้ใช้ / อีเมล','ฝ่าย','สิทธิ์เพิ่มเติม','สถานะ',''],d.users.map(u=>[esc(u.full_name),esc(u.username)+'<br><small>'+esc(u.email)+'</small>',esc(dept(u.department_id)),esc(permissionSummary(u)),badge(u.status),actions(direct?btn('แก้ไขสิทธิ์ / ข้อมูล','editUser',u.user_id):'',btn('ตั้งรหัสใหม่','resetPassword',u.user_id))])),direct?btn('+ เพิ่มผู้ใช้','newUser','','primary'):'');
 }
 if(tab==='departments')html+=card('ฝ่าย',table(['ชื่อฝ่าย','สถานะ',''],d.departments.map(r=>[esc(r.department_name),badge(r.status),btn('แก้ไข','editDept',r.department_id)])),btn('+ เพิ่มฝ่าย','newDept','','primary'));
 if(tab==='funds')html+=card('กองเงินสดย่อย',table(['กองเงิน','ผู้ถือเงิน','วงเงิน','สถานะ',''],d.funds.map(f=>[esc(f.fund_name),esc(user(f.custodian_id)),money(f.authorized_amount),badge(f.status),actions(btn('เปิด','cashDetail',f.fund_id),btn('แก้ไข','editFund',f.fund_id))])),btn('+ เพิ่มกองเงิน','newFund','','primary'));
 if(tab==='settings')html+=card('ตั้งค่าทั่วไป',table(['รายการ','ค่า',''],d.settings.filter(s=>!String(s.key).startsWith('number_seq:')).map(s=>[esc(s.description),esc(s.value),s.key==='max_upload_mb'?btn('แก้ไข','editSetting',s.key):''])))+card('เริ่มเลขเอกสารใหม่','<p class="sub">สำหรับหลังล้างข้อมูลทดสอบเท่านั้น ระบบจะไม่ลบข้อมูลและไม่เริ่มเลขใหม่หากยังมีเอกสารหรือรายการเงินสดย่อยในปีที่เลือก (รวมยกเลิก)</p>',S.boot.numbering_v2?btn('เริ่มเลขใหม่ ปี '+S.year,'resetNumbering','','danger'):'<a href="install.html#upgrade130">อัปเดต Apps Script</a>');
 if(tab==='activity')html+=card('ประวัติระบบ',table(['เวลา','ผู้ดำเนินการ','กิจกรรม','ตาราง','อ้างอิง'],d.activity.rows.map(a=>[dateFormat(a.created_at),esc(user(a.user_id)),esc(ACTIONS[a.action]||a.action),esc(a.module),esc(a.reference_id)]))+pager(d.activity));return html;
}
function temporaryPass(p){openModal('รหัสผ่านชั่วคราว','<p class="notice">ส่งรหัสผ่านนี้ให้ผู้ใช้งานโดยตรงเท่านั้น ผู้ใช้ต้องเปลี่ยนรหัสผ่านเมื่อเข้าสู่ระบบครั้งแรก</p><label>รหัสผ่านชั่วคราว<input id="generatedPass" type="password" value="'+esc(p)+'" readonly></label>'+btn('คัดลอกรหัสผ่าน','copyPass','','primary'),null);}
function permissionSummary(u){const extra=EXTRA_PERMS.filter(k=>(u.permissions||[]).includes(k));return extra.includes('admin')?'Admin (ทุกสิทธิ์)':extra.map(k=>PERMS[k]).join(' / ')||'เสนอขออนุมัติเท่านั้น';}
function userForm(u={}){
 if(S.admin?.permission_mode!=='direct')throw Error('กรุณาอัปเดต Apps Script รุ่น 1.2.0 ก่อน');
 const selected=u.permissions||[];
 openModal(u.user_id?'แก้ไขข้อมูลและสิทธิ์ผู้ใช้':'เพิ่มผู้ใช้',gridFields(field('full_name','ชื่อ-นามสกุล',u.full_name,'text',true),field('username','ชื่อผู้ใช้',u.username,'text',true),field('email','อีเมล',u.email,'email',true),sel('department_id','ฝ่าย',options(S.admin.departments.filter(r=>r.status==='ACTIVE'),'department_id','department_name'),u.department_id),sel('status','สถานะ',[['ACTIVE','ใช้งาน'],['INACTIVE','ปิดใช้งาน']],u.status||'ACTIVE'))+'<h3>สิทธิ์ผู้ใช้งาน</h3><label class="check"><input type="checkbox" checked disabled> สร้างและเสนอขออนุมัติ (ทุกบัญชีที่ใช้งาน)</label>'+EXTRA_PERMS.map(k=>'<label class="check"><input type="checkbox" name="permissions" value="'+k+'" '+(selected.includes(k)?'checked':'')+'> '+esc(PERMS[k])+'</label>').join('')+'<p class="sub">Admin มีสิทธิ์ทั้งหมดโดยอัตโนมัติ</p>',async(data,form)=>{
  const result=await api('saveUser',{...data,user_id:u.user_id,permissions:new FormData(form).getAll('permissions')});
  $('modal').close();toast('บันทึกผู้ใช้งานเรียบร้อย');await refresh();if(result.temporary_password)temporaryPass(result.temporary_password);
 });
}

function deptForm(d={}){actionModal(d.department_id?'แก้ไขฝ่าย':'เพิ่มฝ่าย',field('department_name','ชื่อฝ่าย',d.department_name,'text',true)+sel('status','สถานะ',[['ACTIVE','ใช้งาน'],['INACTIVE','ปิดใช้งาน']],d.status||'ACTIVE'),'saveDepartment',{department_id:d.department_id});}
async function copyText(s){if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(s);}else{const a=document.createElement('textarea');a.value=s;$('modalBody').append(a);a.select();if(!document.execCommand('copy'))throw Error('คัดลอกไม่สำเร็จ');a.remove();}toast('คัดลอกแล้ว');}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-action]');if(!el)return;const a=el.dataset.action,id=el.dataset.id,r=S.detail?.request;
 try{
 switch(a){
 case 'nav':if($('modal').open)$('modal').close();await navigate(id);break;
 case 'detail':await navigate('detail',id);break;
 case 'presentation':await navigate('presentation',id);break;
 case 'voucher':await navigate('voucher',id);break;
 case 'purchaseItems':purchaseItemsForm();break;
 case 'purchaseActual':if(!r||!canSaveActual(r))throw Error('ไม่สามารถบันทึกผลซื้อจริงในหน้านี้');actualForm();break;
 case 'prepareVoucher':voucherDraftForm();break;
 case 'issueVoucher':actionModal('บันทึกใบสำคัญจ่าย','<p>ระบบจะบันทึกใบสำคัญจ่ายและออกเลข PV ถาวร หากมีเลขแล้วจะใช้เลขเดิม ไม่ใช่การจ่ายเงินจริง</p>','saveVoucher',{request_id:r.request_id},refresh,'บันทึกใบสำคัญจ่าย');break;
 case 'resetNumbering':if(!has('admin'))throw Error('เฉพาะผู้ดูแลระบบ');actionModal('เริ่มเลขเอกสารใหม่ ปี '+S.year,'<p class="notice">ใช้เฉพาะเมื่อสำรองและล้างข้อมูลทดสอบของปีนี้แล้ว ระบบไม่ลบข้อมูลและจะปฏิเสธหากยังมีเอกสาร</p>'+field('confirm','พิมพ์ RESET '+S.year+' เพื่อยืนยัน','','text',true),'resetNumbering',{year:S.year},refresh,'ยืนยันเริ่มเลขใหม่');break;
 case 'cashDetail':await navigate('cashDetail',id);break;
 case 'refresh':await refresh();break;
 case 'page':S.offset=Number(id);await refresh();break;
 case 'stat':S.route='requests';S.status=id==='all'?'':id;S.offset=0;await refresh();break;
 case 'search':S.query=$('searchInput').value;S.status=$('statusFilter')?.value||'';S.offset=0;await refresh();break;
 case 'newRequest':if(S.route!=='requests'||!has('create'))throw Error('สร้างเอกสารได้จากเมนูเสนอขออนุมัติเท่านั้น');requestForm();break;
 case 'editRequest':requestForm(r);break;
 case 'newItem':itemForm();break;
 case 'editItem':itemForm(S.detail.items.find(x=>x.item_id===id));break;
 case 'deleteItem':confirmAction('ลบรายการ','ต้องการลบรายการค่าใช้จ่ายนี้หรือไม่','deleteItem',{item_id:id});break;
 case 'newSupplier':supplierForm();break;
 case 'editSupplier':supplierForm(S.boot.suppliers.find(x=>x.supplier_id===id));break;
 case 'newQuote':quoteForm();break;
 case 'editQuote':quoteForm(S.detail.quotes.find(x=>x.quotation_id===id));break;
 case 'deleteQuote':confirmAction('ลบใบเสนอราคา','ต้องการลบใบเสนอราคานี้หรือไม่','deleteQuote',{quotation_id:id});break;
 case 'chooseQuote':actionModal('เลือกใบเสนอราคา',area('selection_reason','เหตุผลที่เลือก','',true),'chooseQuote',{request_id:r.request_id,quotation_id:id});break;
 case 'submit':S.boot=await api('bootstrap');submitForm();break;
 case 'decide':actionModal('พิจารณาเอกสาร',sel('decision','ผลพิจารณา',[['APPROVED','อนุมัติ'],['RETURNED','ส่งกลับแก้ไข'],['REJECTED','ไม่อนุมัติ']])+area('comments','หมายเหตุ / เหตุผล (จำเป็นหากไม่อนุมัติหรือส่งกลับ)'),'decide',{request_id:r.request_id},refresh,'ยืนยันผล');break;
 case 'receive':actionModal('บันทึกตรวจรับ',field('received_at','วันที่ตรวจรับ',today(),'date',true)+area('receiving_note','รายละเอียดการตรวจรับ','',true),'receive',{request_id:r.request_id});break;
 case 'handoff':actionModal('ส่งเอกสารให้ฝ่ายบัญชี','<p>ส่งเอกสารเท่านั้น ไม่มีการจ่ายเงินจริงผ่านระบบ</p>'+area('notes','หมายเหตุ'),'handoff',{request_id:r.request_id},refresh,'ส่งเอกสาร');break;
 case 'close':if(!has('accounting'))throw Error('เฉพาะผู้มีสิทธิ์บัญชีหรือผู้ดูแลระบบ');actionModal('รับเอกสารและปิดงาน',area('notes','หมายเหตุ'),'close',{request_id:r.request_id},refresh,'ยืนยันรับเอกสาร');break;
 case 'cancel':confirmAction('ยกเลิกเอกสาร','ยืนยันยกเลิกเอกสารนี้','cancel',{request_id:r.request_id},true);break;
 case 'email':openModal('แจ้งผู้อนุมัติทางอีเมล','<p>ส่งอีเมลไปยังผู้ที่กำลังรอพิจารณาในระบบ</p>',async()=>{const list=await api('email',{request_id:r.request_id});$('modal').close();openModal('ผลการส่งอีเมล',list.map(x=>'<p>'+esc(x.name)+' '+badge(x.status)+'</p>').join('')||'ไม่มีผู้รับที่กำลังรออนุมัติ',null);},'ส่งอีเมล');break;
 case 'line':lineShare();break;
 case 'copyShare':await copyText($('shareText').value);break;
 case 'openLine':window.open('https://line.me/R/msg/text/?'+encodeURIComponent($('shareText').value),'_blank','noopener,noreferrer');break;
 case 'nativeShare':if(navigator.share)await navigator.share({text:$('shareText').value});else await copyText($('shareText').value);break;
 case 'upload':uploadForm(id);break;
 case 'download':await viewDoc(id);break;
 case 'removeDoc':confirmAction('นำเอกสารแนบออก','ไฟล์จะไม่แสดงในเอกสารนี้อีก','removeDoc',{document_id:id});break;
 case 'newFund':fundForm();break;
 case 'editFund':fundForm(S.admin.funds.find(x=>x.fund_id===id));break;
 case 'newCash':cashForm();break;
 case 'voidCash':confirmAction('ยกเลิกรายการเงินสด','ระบบจะคำนวณยอดคงเหลือใหม่','voidCash',{transaction_id:id},true);break;
 case 'cashSend':actionModal('ส่งหลักฐานให้บัญชี',area('notes','หมายเหตุ'),'cashHandoff',{transaction_id:id},refresh,'ส่ง');break;
 case 'cashConfirm':confirmAction('รับเอกสาร','ยืนยันได้รับเอกสารแล้ว','cashHandoff',{transaction_id:id,confirm:true});break;
 case 'adminTab':S.adminTab=id;S.offset=0;await refresh();break;
 case 'newUser':userForm();break;
 case 'editUser':userForm(S.admin.users.find(x=>x.user_id===id));break;
 case 'resetPassword':openModal('ตั้งรหัสผ่านใหม่','<p>รหัสผ่านเดิมและการเข้าสู่ระบบทั้งหมดของผู้ใช้จะถูกยกเลิก</p>',async()=>{const r=await api('resetPassword',{user_id:id});temporaryPass(r.temporary_password);},'ยืนยัน');break;
 case 'copyPass':await copyText($('generatedPass').value);break;
 case 'newDept':deptForm();break;
 case 'editDept':deptForm(S.admin.departments.find(x=>x.department_id===id));break;
 case 'editSetting':actionModal('ขนาดไฟล์สูงสุด',field('value','MB',S.admin.settings.find(s=>s.key===id).value,'number',true,'min="1" max="8"'),'saveSetting',{key:id});break;
 case 'password':passwordModal();break;
 case 'logout':try{await api('logout');}finally{clearSession();}break;
 case 'print':await downloadDocumentPdf();break;
 }
 }catch(err){toast(err.message||'ดำเนินการไม่สำเร็จ',true);}
});
document.addEventListener('change',e=>{if(e.target.id==='crossYear'){S.include_open=e.target.checked;S.offset=0;refresh().catch(x=>toast(x.message,true));}if(e.target.id==='statusFilter'){S.status=e.target.value;S.query=$('searchInput').value;S.offset=0;refresh().catch(x=>toast(x.message,true));}});
document.addEventListener('keydown',e=>{if(e.target.id==='searchInput'&&e.key==='Enter'){e.preventDefault();S.query=e.target.value;S.offset=0;refresh().catch(x=>toast(x.message,true));}});
(async()=>{S.token=localStorage.getItem('sems.token')||sessionStorage.getItem('sems.token')||'';if(S.token&&S.endpoint){busy(true);try{S.user=await api('me');await enter();}catch(e){clearSession();$('loginError').textContent=e.message;}finally{busy(false);}}})();



