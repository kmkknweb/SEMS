'use strict';
const $=id=>document.getElementById(id), V=window.SEMS_CONFIG.version;
const S={token:'',user:null,boot:null,year:new Date().getFullYear()+543,route:'home',offset:0,query:'',status:'',include_open:false,detail:null,fund:null,adminTab:'users',endpoint:localStorage.getItem('sems.endpoint')||window.SEMS_CONFIG.endpoint};
const STATUS={DRAFT:'ฉบับร่าง',PENDING:'รออนุมัติ',WAITING:'รอลำดับ',APPROVED:'อนุมัติแล้ว',RETURNED:'ส่งกลับแก้ไข',REJECTED:'ไม่อนุมัติ',RECEIVED:'รับเอกสารแล้ว',HANDED_OFF:'ส่งให้บัญชีแล้ว',CLOSED:'ปิดงาน',CANCELLED:'ยกเลิก',ACTIVE:'ใช้งาน',INACTIVE:'ปิดใช้งาน',SENT:'ส่งแล้ว',FAILED:'ส่งไม่สำเร็จ',VOID:'ยกเลิก'};
const ACTIONS={CREATE:'สร้างเอกสาร',EDIT:'แก้ไข',SUBMIT:'ส่งขออนุมัติ',DECIDE:'พิจารณา',RECEIVE:'ตรวจรับ',HANDOFF:'ส่งให้บัญชี',CLOSE:'ปิดงาน',CANCEL:'ยกเลิก',SAVE_QUOTE:'บันทึกใบเสนอราคา',DELETE_QUOTE:'ลบใบเสนอราคา'};
const PERMS={create:'สร้างเอกสาร',approve:'อนุมัติเอกสาร',accounting:'รับเอกสารจากระบบ',cash:'บันทึกเงินสดย่อย',view_all:'ดูเอกสารทั้งหมด',admin:'ผู้ดูแลระบบ'};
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
async function api(action,p={}){
 if(!validEndpoint(S.endpoint))throw Error('ยังไม่ได้ตั้งค่าการเชื่อมต่อ Apps Script');
 let resp;try{resp=await fetch(S.endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...p,action,version:V,token:S.token})});}catch(e){throw Error('เชื่อมต่อไม่สำเร็จ กรุณาตรวจสอบ URL และการเผยแพร่ Apps Script (Web app)');}
 let r;try{r=await resp.json();}catch(e){throw Error('Apps Script ไม่ตอบกลับในรูปแบบที่รองรับ กรุณาตรวจสอบการเผยแพร่เวอร์ชันใหม่');}
 if(r.version!==V)throw Error('Apps Script ยังไม่ใช่ SEMS v'+V);
 if(!r.ok){if(/หมดอายุการเข้าสู่ระบบ|กรุณาเข้าสู่ระบบใหม่/.test(r.error)){clearSession();}throw Error(r.error||'ดำเนินการไม่สำเร็จ');}return r.data;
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
function clearSession(){S.token='';S.user=null;S.boot=null;S.detail=null;localStorage.removeItem('sems.token');sessionStorage.removeItem('sems.token');$('appView').hidden=true;$('loginView').hidden=false;resetLoginPassword();if($('modal').open)$('modal').close();}
let submitHandler;
function openModal(title,body,handler,label='บันทึก'){
 const d=$('modal');if(d.open)d.close();$('modalTitle').textContent=title;$('modalBody').innerHTML=body;enhancePasswords($('modalBody'));$('modalError').textContent='';$('modalSave').textContent=label;$('modalSave').hidden=!handler;$('modalCancel').textContent=handler?'ยกเลิก':'ปิด';submitHandler=handler;d.showModal();$('modalBody').scrollTop=0;
}
$('modalForm').addEventListener('submit',async e=>{e.preventDefault();if(!submitHandler)return;const handler=submitHandler,form=$('modalForm'),data=Object.fromEntries(new FormData(form));$('modalError').textContent='';$('modalSave').disabled=true;$('modalCancel').disabled=true;$('modalClose').disabled=true;try{const result=await handler(data,form);if(result!==false&&submitHandler===handler)$('modal').close();}catch(e){$('modalError').textContent=e.message;}finally{$('modalSave').disabled=false;$('modalCancel').disabled=false;$('modalClose').disabled=false;}});
$('modalClose').onclick=$('modalCancel').onclick=()=>$('modal').close();$('modal').addEventListener('cancel',e=>{if($('modalSave').disabled)e.preventDefault();});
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
function renderNav(){$('nav').innerHTML=navItems.filter(([key,icon,label,perm])=>!perm||has(perm)||(key==='cash'&&has('accounting'))).map(([key,icon,label])=>'<button data-action="nav" data-id="'+key+'" class="'+(S.route===key||((S.route==='detail'||S.route==='presentation')&&key==='requests')?'active':'')+'"><span class="nav-icon">'+icon+'</span>'+esc(label)+'</button>').join('');}
async function navigate(route,id){S.route=route;S.offset=0;S.query='';S.status='';S.include_open=false;if(route==='detail'||route==='presentation')S.requestId=id||S.requestId;if(route==='cashDetail')S.fundId=id||S.fundId;$('sidebar').classList.remove('open');await refresh();}
let refreshSeq=0;
async function refresh(){
 const seq=++refreshSeq;renderNav();$('main').innerHTML='<div class="card empty">กำลังโหลดข้อมูล…</div>';
 try{let html='';if(['home','requests','approval','accounting'].includes(S.route))html=await requestPage();else if(S.route==='detail')html=await detailPage();else if(S.route==='presentation')html=await presentationPage();else if(S.route==='cash'||S.route==='cashDetail')html=await cashPage();else if(S.route==='suppliers')html=await supplierPage();else if(S.route==='admin')html=await adminPage();if(seq===refreshSeq){$('main').innerHTML=html;}}catch(e){if(seq===refreshSeq)$('main').innerHTML=card('เกิดข้อผิดพลาด','<p class="error">'+esc(e.message)+'</p>',btn('ลองอีกครั้ง','refresh'));throw e;}
}
function pager(r){return '<div class="pagination"><span>'+esc(r.total)+' รายการ · '+(r.total?r.offset+1:0)+'–'+Math.min(r.total,r.offset+r.rows.length)+'</span>'+actions(r.offset?btn('ก่อนหน้า','page',String(Math.max(0,r.offset-r.limit))):'',r.offset+r.limit<r.total?btn('ถัดไป','page',String(r.offset+r.limit)):'')+'</div>';}
async function requestPage(){
 const route=S.route,home=route==='home',approval=route==='approval',accounting=route==='accounting';
 const data=await api('requests',{year:S.year,query:S.query,status:accounting?'HANDED_OFF':S.status,mine:approval?'approval':'',include_open:S.include_open||approval||accounting,offset:S.offset,limit:home?8:30});
 const newBtn=has('create')?btn('+ สร้างเอกสาร','newRequest','','primary'):'';
 let html=head(home?'ภาพรวม':approval?'งานรออนุมัติ':accounting?'เอกสารส่งบัญชี':'เสนอขออนุมัติ',home?'ภาพรวมเอกสารปี '+S.year:'ปี พ.ศ. '+S.year,actions(newBtn));
 if(home){const count=Object.values(data.stats).reduce((a,b)=>a+b,0);html+='<div class="stats">'+[['เอกสารทั้งหมด',count,'all'],['รออนุมัติ',data.stats.PENDING||0,'PENDING'],['อนุมัติ / ตรวจรับ',(data.stats.APPROVED||0)+(data.stats.RECEIVED||0),'APPROVED'],['ปิดงาน',data.stats.CLOSED||0,'CLOSED']].map(([name,n,s])=>'<button class="stat" data-action="stat" data-id="'+s+'"><small>'+name+'</small><b>'+n+'</b><small>รายการ</small></button>').join('')+'</div>';}
 else html+='<div class="tools"><input id="searchInput" placeholder="ค้นหาเลขที่เอกสารหรือชื่อเรื่อง" value="'+esc(S.query)+'">'+(!approval&&!accounting?'<select id="statusFilter"><option value="">ทุกสถานะ</option>'+Object.entries(STATUS).filter(([s])=>['DRAFT','PENDING','APPROVED','RETURNED','REJECTED','RECEIVED','HANDED_OFF','CLOSED','CANCELLED'].includes(s)).map(([s,n])=>'<option value="'+s+'" '+(S.status===s?'selected':'')+'>'+n+'</option>').join('')+'</select>':'')+btn('ค้นหา','search')+'</div>';
 if(!home&&!approval&&!accounting)html+='<label class="check"><input id="crossYear" type="checkbox" '+(S.include_open?'checked':'')+'> รวมงานค้างจากปีอื่น</label>';
 const rows=data.rows.map(r=>['<button class="row-link" data-action="detail" data-id="'+esc(r.request_id)+'">'+esc(r.request_no)+'</button><br><small class="muted">'+dateFormat(r.created_at)+'</small>','<strong>'+esc(r.title)+'</strong><br><small class="muted">'+esc(r.expense_type)+' · '+esc(dept(r.department_id))+'</small>',money(r.amount)+' บาท',badge(r.status),btn('เปิด','detail',r.request_id)]);
 return html+card(home?'เอกสารล่าสุด':'รายการเอกสาร',table(['เลขที่เอกสาร','เรื่อง','ยอดเสนอ','สถานะ',''],rows)+(!home?pager(data):''),home?btn('ดูทั้งหมด','nav','requests'):'');
}
function owner(r){return has('admin')||r.requester_id===S.user.user_id;}
function edit(r){return owner(r)&&['DRAFT','RETURNED','REJECTED'].includes(r.status);}
function docs(d,type,id,editable){const list=d.filter(x=>x.reference_type===type&&x.reference_id===id);return '<div class="docs"><div class="card-title"><h4>เอกสารแนบ'+(list.length?' ('+list.length+')':'')+'</h4>'+(editable?btn('+ แนบไฟล์','upload',type+'|'+id):'')+'</div>'+(list.length?list.map(x=>'<div class="doc-line"><span>📎 '+esc(x.file_name)+'</span>'+btn('เปิด / ดาวน์โหลด','download',x.document_id)+(editable?btn('นำออก','removeDoc',x.document_id,'danger'):'')+'</div>').join(''):'<small class="muted">ไม่มีเอกสารแนบ</small>')+'</div>';}
async function detailPage(){
 const d=await api('request',{request_id:S.requestId});S.detail=d;const r=d.request,canEdit=edit(r),isOwner=owner(r),cur=d.approvals.filter(a=>Number(a.approval_round)===Number(r.approval_round)),mine=cur.find(a=>a.approver_id===S.user.user_id&&a.status==='PENDING');const qs=d.quotes;
 let controls=[btn('นำเสนอที่ประชุม','presentation',r.request_id),btn('พิมพ์ / PDF','print')];
 if(canEdit)controls.push(btn('แก้ไข','editRequest'),btn('ส่งขออนุมัติ','submit','','primary'));
 if(mine&&r.status==='PENDING')controls.push(btn('พิจารณาเอกสาร','decide','','primary'));
 if(r.status==='PENDING')controls.push(btn('แชร์ LINE','line'),btn('แจ้งทางอีเมล','email'));
 if(isOwner&&r.status==='APPROVED')controls.push(btn('บันทึกตรวจรับ','receive','','primary'));
 if(isOwner&&['APPROVED','RECEIVED'].includes(r.status))controls.push(btn('ส่งเอกสารให้บัญชี','handoff','','primary'));
 if(has('accounting')&&r.status==='HANDED_OFF')controls.push(btn('รับเอกสารและปิดงาน','close','','primary'));
 if(isOwner&&['DRAFT','PENDING','RETURNED','REJECTED'].includes(r.status))controls.push(btn('ยกเลิก','cancel','','danger'));
 let html=head(r.request_no,'รายละเอียดเอกสาร · ปี '+r.year,actions(btn('‹ กลับรายการ','nav','requests'),...controls));
 html+=card(r.title,'<div class="detail-grid">'+kv('สถานะ',STATUS[r.status])+kv('ฝ่าย',dept(r.department_id))+kv('ผู้เสนอ',user(r.requester_id))+kv('ประเภท',r.expense_type)+kv('กำหนดการ',dateFormat(r.due_date))+kv('ยอดเสนอ',money(r.amount)+' บาท')+'</div><hr style="border:0;border-top:1px solid var(--line);margin:20px 0"><h3>รายละเอียด</h3><p class="preline">'+esc(r.description||'–')+'</p><h3>เหตุผล / ความจำเป็น</h3><p class="preline">'+esc(r.reason||'–')+'</p>'+docs(d.documents,'REQUEST',r.request_id,canEdit),badge(r.status));
 html+=card('รายการค่าใช้จ่าย',table(['รายการ','จำนวน','หน่วย','ราคาต่อหน่วย','รวม',''],d.items.map(i=>[esc(i.description),esc(i.quantity),esc(i.unit),money(i.unit_price),money(i.amount),canEdit?actions(btn('แก้ไข','editItem',i.item_id),btn('ลบ','deleteItem',i.item_id,'danger')):''])),canEdit?btn('+ เพิ่มรายการ','newItem','','primary'):'');
 html+=card('ผู้รับเหมา / ใบเสนอราคา',qs.length?qs.map(q=>'<div class="quote-card '+(q.quotation_id===r.selected_quotation_id?'selected':'')+'"><div class="quote-head"><div><h3>'+esc(supplier(q.supplier_id))+'</h3><small class="muted">ใบเสนอราคา '+esc(q.quotation_no||'–')+' · '+dateFormat(q.quotation_date)+'</small></div><div class="total">'+money(q.amount)+' ฿</div></div><div class="detail-grid">'+kv('กำหนดส่งมอบ',q.delivery_days)+kv('รับประกัน',q.warranty)+kv('เงื่อนไข',q.conditions)+'</div><p class="preline">'+esc(q.notes)+'</p>'+(q.quotation_id===r.selected_quotation_id?'<div class="notice">เลือกผู้เสนอราคารายนี้: '+esc(r.selection_reason)+'</div>':'')+(canEdit?actions(btn('เลือกผู้เสนอราคา','chooseQuote',q.quotation_id,'primary'),btn('แก้ไข','editQuote',q.quotation_id),btn('ลบ','deleteQuote',q.quotation_id,'danger')):'')+docs(d.documents,'QUOTATION',q.quotation_id,canEdit)+'</div>').join(''):empty('ยังไม่มีใบเสนอราคา','เพิ่มผู้รับเหมาและแนบใบเสนอราคาของแต่ละราย'),canEdit?actions(btn('+ เพิ่มผู้ขายใหม่','newSupplier'),btn('+ เพิ่มใบเสนอราคา','newQuote','','primary')):'');
 html+=card('เส้นทางอนุมัติ',cur.length?'<div class="timeline">'+cur.sort((a,b)=>a.step_order-b.step_order).map(a=>'<div class="timeline-item"><div class="step">'+a.step_order+'</div><div><strong>'+esc(user(a.approver_id))+'</strong><div class="sub">'+esc(a.comments||'')+' '+dateFormat(a.decision_at)+'</div></div>'+badge(a.status)+'</div>').join('')+'</div>':empty('ยังไม่ได้ส่งอนุมัติ','เลือกผู้อนุมัติได้เองเมื่อกดส่ง'),r.approval_round?'<span class="muted">รอบ '+esc(r.approval_round)+' · '+(r.approval_mode==='SEQUENTIAL'?'ตามลำดับ':'พร้อมกัน')+'</span>':'');
 if(['APPROVED','RECEIVED','HANDED_OFF','CLOSED'].includes(r.status))html+=card('การตรวจรับ','<p class="preline">'+esc(r.receiving_note||'ยังไม่บันทึกการตรวจรับ')+'</p><p class="sub">'+dateFormat(r.received_at)+'</p>'+docs(d.documents,'RECEIVING',r.request_id,isOwner&&['APPROVED','RECEIVED'].includes(r.status)));
 if(d.handoffs.length)html+=card('ส่งมอบเอกสารให้บัญชี',d.handoffs.map(h=>'<p>'+badge(h.status)+' · '+dateFormat(h.sent_at)+' · '+esc(user(h.sent_by))+'</p><div class="preline">'+esc(h.notes||'')+'</div>'+docs(d.documents,'HANDOFF',h.handoff_id,isOwner&&h.status==='SENT')).join(''));
 html+=card('ประวัติการดำเนินการ',table(['วันที่','ผู้ดำเนินการ','กิจกรรม'],d.history.map(h=>[dateFormat(h.created_at),esc(user(h.user_id)),esc(ACTIONS[h.action]||h.action)])));
 return html;
}
function requestForm(existing){const r=existing||{};actionModal(existing?'แก้ไขเอกสาร':'สร้างเอกสารเสนอขอ',gridFields(field('title','ชื่อเรื่อง',r.title,'text',true),sel('expense_type','ประเภท',S.boot.types.map(t=>[t,t]),r.expense_type||S.boot.types[0]),sel('department_id','ฝ่าย',options(S.boot.departments.filter(d=>d.status==='ACTIVE'),'department_id','department_name'),r.department_id||S.user.department_id),field('amount','ยอดเสนอเบื้องต้น (บาท)',r.amount||0,'number',true,'min="0" step=".01"'),field('due_date','วันที่ต้องการ',dateInput(r.due_date),'date'),area('description','รายละเอียด',r.description),area('reason','เหตุผล / ความจำเป็น',r.reason)),'saveRequest',{request_id:r.request_id,year:S.year},id=>navigate('detail',id));}
function itemForm(i={}){actionModal(i.item_id?'แก้ไขรายการ':'เพิ่มรายการ',gridFields(area('description','รายละเอียด',i.description,true),field('quantity','จำนวน',i.quantity||1,'number',true,'min=".01" step=".01"'),field('unit','หน่วย',i.unit),field('unit_price','ราคาต่อหน่วย',i.unit_price||0,'number',true,'min="0" step=".01"')),'saveItem',{request_id:S.requestId,item_id:i.item_id});}
function quoteForm(q={}){const opts=options(S.boot.suppliers.filter(s=>s.status==='ACTIVE'),'supplier_id','supplier_name');if(!opts.length){supplierForm();return;}actionModal(q.quotation_id?'แก้ไขใบเสนอราคา':'เพิ่มใบเสนอราคา',gridFields(sel('supplier_id','ผู้รับเหมา / ผู้ขาย',opts,q.supplier_id),field('quotation_no','เลขที่ใบเสนอราคา',q.quotation_no),field('quotation_date','วันที่',dateInput(q.quotation_date),'date'),field('amount','ราคาเสนอ (บาท)',q.amount||0,'number',true,'min="0" step=".01"'),field('delivery_days','กำหนดส่งมอบ',q.delivery_days),field('warranty','รับประกัน',q.warranty),area('conditions','เงื่อนไข',q.conditions),area('notes','หมายเหตุ',q.notes)),'saveQuote',{request_id:S.requestId,quotation_id:q.quotation_id});}
function supplierForm(s={}){actionModal(s.supplier_id?'แก้ไขผู้ขาย':'เพิ่มผู้รับเหมา / ผู้ขาย',gridFields(field('supplier_name','ชื่อผู้รับเหมา / ผู้ขาย',s.supplier_name,'text',true),field('contact_person','ผู้ติดต่อ',s.contact_person),field('phone','โทรศัพท์',s.phone),field('email','อีเมล',s.email,'email'),area('address','ที่อยู่',s.address),area('notes','หมายเหตุ',s.notes),sel('status','สถานะ',[['ACTIVE','ใช้งาน'],['INACTIVE','ปิดใช้งาน']],s.status||'ACTIVE')),'saveSupplier',{supplier_id:s.supplier_id},async()=>{S.boot=await api('bootstrap');await refresh();});}
async function supplierPage(){S.boot=await api('bootstrap');return head('ผู้รับเหมา / ผู้ขาย','ข้อมูลสำหรับใบเสนอราคา',actions(btn('+ เพิ่มผู้ขาย','newSupplier','','primary')))+card('รายชื่อผู้ขาย',table(['ชื่อ','ผู้ติดต่อ','โทรศัพท์','อีเมล','สถานะ',''],S.boot.suppliers.map(s=>[esc(s.supplier_name),esc(s.contact_person),esc(s.phone),esc(s.email),badge(s.status),has('admin')?btn('แก้ไข','editSupplier',s.supplier_id):''])));}
function submitForm(){const r=S.detail.request,approvers=S.boot.users.filter(u=>u.status==='ACTIVE'&&u.can_approve&&u.user_id!==r.requester_id);if(!approvers.length){openModal('ยังไม่มีผู้อนุมัติ','<p>ผู้ดูแลระบบต้องเพิ่มผู้ใช้ที่มีสิทธิ์อนุมัติอย่างน้อยหนึ่งคนก่อน</p>'+(has('admin')?btn('ไปจัดการผู้ใช้','nav','admin','primary'):''),null);return;}let chosen=[];openModal('ส่งขออนุมัติ','<p class="sub">เลือกผู้อนุมัติเองตามลำดับที่ต้องการ ไม่ต้องกำหนดตำแหน่งตายตัว</p>'+sel('approval_mode','รูปแบบ',[['PARALLEL','ส่งพร้อมกัน'],['SEQUENTIAL','ส่งตามลำดับที่เลือก']],'PARALLEL')+'<div id="approverList">'+approvers.map(a=>'<label class="check"><input type="checkbox" name="approver" value="'+esc(a.user_id)+'"> '+esc(a.full_name)+' · '+esc(dept(a.department_id))+'</label>').join('')+'</div><p id="chosenOrder" class="notice">ยังไม่ได้เลือกผู้อนุมัติ</p>',async(d)=>{if(!chosen.length)throw Error('เลือกผู้อนุมัติอย่างน้อยหนึ่งคน');await api('submit',{request_id:r.request_id,approval_mode:d.approval_mode,approver_ids:chosen});$('modal').close();toast('ส่งขออนุมัติแล้ว');await refresh();openModal('ส่งเอกสารให้ผู้อนุมัติ','<p>บันทึกเส้นทางอนุมัติเรียบร้อยแล้ว เลือกวิธีส่งลิงก์</p>'+actions(btn('แชร์ทาง LINE','line'),btn('ส่งอีเมล','email','','primary')),null);},'ส่งขออนุมัติ');$('approverList').onchange=e=>{const id=e.target.value;chosen=e.target.checked?[...chosen,id]:chosen.filter(i=>i!==id);$('chosenOrder').textContent=chosen.length?'ลำดับ: '+chosen.map(user).join(' → '):'ยังไม่ได้เลือกผู้อนุมัติ';};}
function approvalLink(){return new URL('?request='+encodeURIComponent(S.requestId),location.origin+location.pathname.replace(/index\.html$/,'')).href;}
function lineShare(){const link=approvalLink(),text='SEMS: มีเอกสารรอพิจารณา '+S.detail.request.request_no+'\n'+link;openModal('แชร์เอกสารทาง LINE','<p>ผู้รับต้องเข้าสู่ระบบเพื่อดูเอกสารและมีสิทธิ์อนุมัติ</p><label>ข้อความสำหรับส่ง<textarea id="shareText" readonly>'+esc(text)+'</textarea></label>'+actions(btn('คัดลอกข้อความ','copyShare'),btn('เปิด LINE','openLine','','primary'),btn('แชร์ผ่านอุปกรณ์','nativeShare')),null);}
function uploadForm(id){const [type,ref]=id.split('|');openModal('แนบเอกสาร','<label>ไฟล์ PDF / JPG / PNG / WEBP<input type="file" id="uploadFile" accept="application/pdf,image/jpeg,image/png,image/webp" required></label><p class="sub">ขนาดไม่เกิน '+S.boot.max_upload_mb+' MB ต่อไฟล์</p>',async()=>{const file=$('uploadFile').files[0];if(!file||file.size>S.boot.max_upload_mb*1024*1024)throw Error('เลือกไฟล์ที่มีขนาดตามกำหนด');const content=await new Promise((resolve,reject)=>{const fr=new FileReader();fr.onload=()=>resolve(String(fr.result).split(',')[1]);fr.onerror=reject;fr.readAsDataURL(file);});await api('upload',{reference_type:type,reference_id:ref,file_name:file.name,mime_type:file.type,content});$('modal').close();toast('แนบไฟล์เรียบร้อย');await refresh();},'อัปโหลด');}
let fileUrl='';
async function viewDoc(id){busy(true);try{const d=await api('download',{document_id:id});const bytes=Uint8Array.from(atob(d.content),c=>c.charCodeAt(0));if(fileUrl)URL.revokeObjectURL(fileUrl);fileUrl=URL.createObjectURL(new Blob([bytes],{type:d.mime_type}));$('viewerName').textContent=d.file_name;const v=document.createElement(d.mime_type==='application/pdf'?'iframe':'img');v.src=fileUrl;v.title=d.file_name;$('viewerBody').replaceChildren(v);$('viewerDownload').onclick=()=>{const a=document.createElement('a');a.href=fileUrl;a.download=d.file_name;a.click();};$('documentViewer').showModal();}finally{busy(false);}}
$('viewerClose').onclick=()=>$('documentViewer').close();$('documentViewer').onclose=()=>{if(fileUrl)URL.revokeObjectURL(fileUrl);fileUrl='';$('viewerBody').replaceChildren();};
async function presentationPage(){const d=await api('request',{request_id:S.requestId});S.detail=d;const r=d.request;return head('นำเสนอที่ประชุม','เอกสารสรุปสำหรับที่ประชุม',actions(btn('‹ กลับเอกสาร','detail',r.request_id),btn('พิมพ์ / บันทึก PDF','print','','primary')))+'<section class="presentation"><div class="slide-head"><img src="images/logo.png" alt=""><div><small>ศาลเจ้าปึงเถ่ากงม่า ขอนแก่น · '+esc(r.request_no)+'</small><h1>'+esc(r.title)+'</h1></div></div><div class="gold-line"></div><div class="detail-grid">'+kv('ฝ่าย',dept(r.department_id))+kv('ผู้เสนอ',user(r.requester_id))+kv('ยอดเสนอ',money(r.amount)+' บาท')+'</div><h3>ที่มาและความจำเป็น</h3><p class="preline">'+esc([r.description,r.reason].filter(Boolean).join('\n')||'–')+'</p><h3>เปรียบเทียบผู้เสนอราคา</h3>'+table(['ผู้รับเหมา / ผู้ขาย','ราคา (บาท)','ส่งมอบ','รับประกัน','เงื่อนไข','ผลเลือก'],d.quotes.map(q=>[esc(supplier(q.supplier_id)),money(q.amount),esc(q.delivery_days),esc(q.warranty),esc(q.conditions),q.quotation_id===r.selected_quotation_id?'✓ เลือก':'–']))+'<h3 style="margin-top:20px">ข้อเสนอเพื่อพิจารณา</h3><p class="preline">'+esc(r.selected_quotation_id?'เลือก '+supplier(d.quotes.find(q=>q.quotation_id===r.selected_quotation_id)?.supplier_id)+' — '+r.selection_reason:'พิจารณาเอกสารตามรายละเอียดข้างต้น')+'</p><p>ยอดเสนอ <strong>'+money(r.amount)+' บาท</strong> · '+esc(STATUS[r.status])+'</p></section>';}
async function cashPage(){
 if(S.route==='cash'){S.boot=await api('bootstrap');return head('เงินสดย่อย','บันทึกเงินสดในมือและเอกสารค่าใช้จ่าย',has('admin')?btn('+ เพิ่มกองเงิน','newFund','','primary'):'')+card('กองเงินสดย่อย',S.boot.funds.length?'<div class="fund-list">'+S.boot.funds.map(f=>'<button class="fund-card" data-action="cashDetail" data-id="'+esc(f.fund_id)+'"><strong>'+esc(f.fund_name)+'</strong><p class="sub">'+esc(user(f.custodian_id))+' · '+esc(dept(f.department_id))+'</p>'+badge(f.status)+'<p class="sub">วงเงินที่กำหนด '+money(f.authorized_amount)+' บาท</p>เปิดรายการเงินสด →</button>').join('')+'</div>':empty('ยังไม่มีกองเงินสดย่อย','ผู้ดูแลสามารถกดเพิ่มกองเงินและกำหนดผู้ถือเงิน'));}
 const d=await api('cash',{fund_id:S.fundId,year:S.year,offset:S.offset,limit:30});S.fund=d;const f=d.fund,write=f.status==='ACTIVE'&&(has('admin')||(has('cash')&&f.custodian_id===S.user.user_id));
 return head(f.fund_name,'ผู้ถือเงิน: '+user(f.custodian_id)+' · ปี '+S.year,actions(btn('‹ กองเงิน','nav','cash'),btn('พิมพ์ / PDF','print'),write?btn('+ บันทึกรายการ','newCash','','primary'):''))+'<div class="cash-summary">'+[['ยอดยกมาจากปีก่อน',d.opening],['ยอดคงเหลือ ณ สิ้นปีที่เลือก',d.balance],['วงเงินอ้างอิง',f.authorized_amount]].map(([t,n])=>'<div class="card"><div class="sub">'+t+'</div><div class="total">'+money(n)+' ฿</div></div>').join('')+'</div>'+card('ประวัติรายการเงินสด',d.rows.length?d.rows.map(t=>{const h=d.handoffs.find(h=>h.reference_id===t.transaction_id);return '<div class="quote-card"><div class="quote-head"><div><h3>'+esc(t.description)+'</h3><small class="muted">'+dateFormat(t.transaction_date)+' · '+esc(user(t.recorded_by))+'</small></div><div class="total" style="color:'+(t.transaction_type==='RECEIVE'?'#176a43':'#a02d3b')+'">'+(t.transaction_type==='RECEIVE'?'+':'−')+money(t.amount)+' ฿</div></div><div class="detail-grid">'+kv('ประเภท',({RECEIVE:'รับเงินสด',SPEND:'ใช้จ่าย',RETURN:'คืนเงิน'})[t.transaction_type])+kv('คงเหลือหลังรายการ',money(t.balance)+' บาท')+kv('เอกสารบัญชี',h?STATUS[h.status]:'ยังไม่ส่ง')+'</div>'+actions(write&&!h?btn('ส่งเอกสารให้บัญชี','cashSend',t.transaction_id):'',h?.status==='SENT'&&has('accounting')?btn('รับเอกสาร','cashConfirm',t.transaction_id,'primary'):'',write&&!h?btn('ยกเลิกรายการ','voidCash',t.transaction_id,'danger'):'')+docs(d.documents,'CASH',t.transaction_id,write&&!h)+'</div>';}).join('')+pager(d):empty('ยังไม่มีรายการในปีนี้','กดบันทึกรายการเพื่อเพิ่มเงินรับหรือรายจ่าย'));
}
function fundForm(f={}){const opts=options(S.boot.users.filter(a=>a.status==='ACTIVE'),'user_id','full_name');actionModal(f.fund_id?'แก้ไขกองเงิน':'เพิ่มกองเงินสดย่อย',gridFields(field('fund_name','ชื่อกองเงิน',f.fund_name,'text',true),sel('department_id','ฝ่าย',options(S.boot.departments.filter(d=>d.status==='ACTIVE'),'department_id','department_name'),f.department_id),sel('custodian_id','ผู้ถือเงิน',opts,f.custodian_id),field('authorized_amount','วงเงินอ้างอิง (บาท)',f.authorized_amount||0,'number',true,'min="0" step=".01"'),sel('status','สถานะ',[['ACTIVE','ใช้งาน'],['INACTIVE','ปิดใช้งาน']],f.status||'ACTIVE')),'saveFund',{fund_id:f.fund_id},async()=>{S.boot=await api('bootstrap');await refresh();});}
function cashForm(){actionModal('บันทึกรายการเงินสด',gridFields(sel('transaction_type','ประเภท',[['RECEIVE','รับเงินสด'],['SPEND','ใช้จ่าย'],['RETURN','คืนเงิน']],'SPEND'),field('transaction_date','วันที่',today(),'date',true),field('amount','จำนวนเงิน (บาท)','','number',true,'min=".01" step=".01"'),area('description','รายละเอียด','',true)),'saveCash',{fund_id:S.fundId},async(id)=>{await refresh();openModal('บันทึกรายการสำเร็จ','<p>แนบใบเสร็จหรือหลักฐานการรับเงินกับรายการนี้ได้เลย</p>'+actions(btn('แนบเอกสาร','upload','CASH|'+id,'primary')),null);});}
async function adminPage(){if(!has('admin'))throw Error('ไม่มีสิทธิ์');S.boot=await api('bootstrap');const d=await api('admin',{offset:S.offset,limit:30});S.admin=d;const tab=S.adminTab,tabs=[['users','ผู้ใช้งาน'],['roles','บทบาทและสิทธิ์'],['departments','ฝ่าย'],['funds','กองเงินสดย่อย'],['settings','ตั้งค่า'],['activity','ประวัติระบบ']];let html=head('จัดการระบบ','ตั้งค่าการทำงานและผู้ใช้งาน')+'<div class="tabs">'+tabs.map(([id,n])=>btn(n,'adminTab',id,tab===id?'active':'')).join('')+'</div>';
 if(tab==='users')html+=card('ผู้ใช้งาน',table(['ชื่อ','ชื่อผู้ใช้ / อีเมล','ฝ่าย','บทบาท','สถานะ',''],d.users.map(u=>[esc(u.full_name),esc(u.username)+'<br><small>'+esc(u.email)+'</small>',esc(dept(u.department_id)),esc(d.roles.find(r=>r.role_id===u.role_id)?.role_name||u.role_id),badge(u.status),actions(btn('แก้ไข','editUser',u.user_id),btn('ตั้งรหัสใหม่','resetPassword',u.user_id))])),btn('+ เพิ่มผู้ใช้','newUser','','primary'));
 if(tab==='roles')html+=card('บทบาทและสิทธิ์',table(['บทบาท','สิทธิ์','สถานะ',''],d.roles.map(r=>[esc(r.role_name),esc(String(r.permissions).split(',').map(p=>PERMS[p]||p).join(' / ')),badge(r.status),r.role_id==='ADMIN'?'–':btn('แก้ไข','editRole',r.role_id)])),btn('+ เพิ่มบทบาท','newRole','','primary'));
 if(tab==='departments')html+=card('ฝ่าย',table(['ชื่อฝ่าย','สถานะ',''],d.departments.map(r=>[esc(r.department_name),badge(r.status),btn('แก้ไข','editDept',r.department_id)])),btn('+ เพิ่มฝ่าย','newDept','','primary'));
 if(tab==='funds')html+=card('กองเงินสดย่อย',table(['กองเงิน','ผู้ถือเงิน','วงเงิน','สถานะ',''],d.funds.map(f=>[esc(f.fund_name),esc(user(f.custodian_id)),money(f.authorized_amount),badge(f.status),actions(btn('เปิด','cashDetail',f.fund_id),btn('แก้ไข','editFund',f.fund_id))])),btn('+ เพิ่มกองเงิน','newFund','','primary'));
 if(tab==='settings')html+=card('ตั้งค่าทั่วไป',table(['รายการ','ค่า',''],d.settings.map(s=>[esc(s.description),esc(s.value),s.key==='max_upload_mb'?btn('แก้ไข','editSetting',s.key):''])));
 if(tab==='activity')html+=card('ประวัติระบบ',table(['เวลา','ผู้ดำเนินการ','กิจกรรม','ตาราง','อ้างอิง'],d.activity.rows.map(a=>[dateFormat(a.created_at),esc(user(a.user_id)),esc(ACTIONS[a.action]||a.action),esc(a.module),esc(a.reference_id)]))+pager(d.activity));return html;
}
function temporaryPass(p){openModal('รหัสผ่านชั่วคราว','<p class="notice">ส่งรหัสผ่านนี้ให้ผู้ใช้งานโดยตรงเท่านั้น ผู้ใช้ต้องเปลี่ยนรหัสผ่านเมื่อเข้าสู่ระบบครั้งแรก</p><label>รหัสผ่านชั่วคราว<input id="generatedPass" type="password" value="'+esc(p)+'" readonly></label>'+btn('คัดลอกรหัสผ่าน','copyPass','','primary'),null);}
function userForm(u={}){actionModal(u.user_id?'แก้ไขผู้ใช้':'เพิ่มผู้ใช้',gridFields(field('full_name','ชื่อ-นามสกุล',u.full_name,'text',true),field('username','ชื่อผู้ใช้',u.username,'text',true),field('email','อีเมล',u.email,'email',true),sel('department_id','ฝ่าย',options(S.admin.departments.filter(r=>r.status==='ACTIVE'),'department_id','department_name'),u.department_id),sel('role_id','บทบาท',options(S.admin.roles.filter(r=>r.status==='ACTIVE'),'role_id','role_name'),u.role_id),sel('status','สถานะ',[['ACTIVE','ใช้งาน'],['INACTIVE','ปิดใช้งาน']],u.status||'ACTIVE')),'saveUser',{user_id:u.user_id},async r=>{await refresh();if(r.temporary_password)temporaryPass(r.temporary_password);});}
function roleForm(r={}){openModal(r.role_id?'แก้ไขบทบาท':'เพิ่มบทบาท',field('role_name','ชื่อบทบาท',r.role_name,'text',true)+Object.entries(PERMS).filter(([id])=>id!=='admin').map(([id,n])=>'<label class="check"><input type="checkbox" name="permissions" value="'+id+'" '+(String(r.permissions||'').split(',').includes(id)?'checked':'')+'> '+esc(n)+'</label>').join('')+sel('status','สถานะ',[['ACTIVE','ใช้งาน'],['INACTIVE','ปิดใช้งาน']],r.status||'ACTIVE'),async(d,f)=>{await api('saveRole',{...d,role_id:r.role_id,permissions:new FormData(f).getAll('permissions')});$('modal').close();toast('บันทึกบทบาทแล้ว');await refresh();});}
function deptForm(d={}){actionModal(d.department_id?'แก้ไขฝ่าย':'เพิ่มฝ่าย',field('department_name','ชื่อฝ่าย',d.department_name,'text',true)+sel('status','สถานะ',[['ACTIVE','ใช้งาน'],['INACTIVE','ปิดใช้งาน']],d.status||'ACTIVE'),'saveDepartment',{department_id:d.department_id});}
async function copyText(s){if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(s);}else{const a=document.createElement('textarea');a.value=s;$('modalBody').append(a);a.select();if(!document.execCommand('copy'))throw Error('คัดลอกไม่สำเร็จ');a.remove();}toast('คัดลอกแล้ว');}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-action]');if(!el)return;const a=el.dataset.action,id=el.dataset.id,r=S.detail?.request;
 try{
 switch(a){
 case 'nav':if($('modal').open)$('modal').close();await navigate(id);break;
 case 'detail':await navigate('detail',id);break;
 case 'presentation':await navigate('presentation',id);break;
 case 'cashDetail':await navigate('cashDetail',id);break;
 case 'refresh':await refresh();break;
 case 'page':S.offset=Number(id);await refresh();break;
 case 'stat':S.route='requests';S.status=id==='all'?'':id;S.offset=0;await refresh();break;
 case 'search':S.query=$('searchInput').value;S.status=$('statusFilter')?.value||'';S.offset=0;await refresh();break;
 case 'newRequest':requestForm();break;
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
 case 'close':actionModal('รับเอกสารและปิดงาน',area('notes','หมายเหตุ'),'close',{request_id:r.request_id},refresh,'ยืนยันรับเอกสาร');break;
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
 case 'newRole':roleForm();break;
 case 'editRole':roleForm(S.admin.roles.find(x=>x.role_id===id));break;
 case 'newDept':deptForm();break;
 case 'editDept':deptForm(S.admin.departments.find(x=>x.department_id===id));break;
 case 'editSetting':actionModal('ขนาดไฟล์สูงสุด',field('value','MB',S.admin.settings.find(s=>s.key===id).value,'number',true,'min="1" max="8"'),'saveSetting',{key:id});break;
 case 'password':passwordModal();break;
 case 'logout':try{await api('logout');}finally{clearSession();}break;
 case 'print':window.print();break;
 }
 }catch(err){toast(err.message||'ดำเนินการไม่สำเร็จ',true);}
});
document.addEventListener('change',e=>{if(e.target.id==='crossYear'){S.include_open=e.target.checked;S.offset=0;refresh().catch(x=>toast(x.message,true));}if(e.target.id==='statusFilter'){S.status=e.target.value;S.query=$('searchInput').value;S.offset=0;refresh().catch(x=>toast(x.message,true));}});
document.addEventListener('keydown',e=>{if(e.target.id==='searchInput'&&e.key==='Enter'){e.preventDefault();S.query=e.target.value;S.offset=0;refresh().catch(x=>toast(x.message,true));}});
(async()=>{S.token=localStorage.getItem('sems.token')||sessionStorage.getItem('sems.token')||'';if(S.token&&S.endpoint){busy(true);try{S.user=await api('me');await enter();}catch(e){clearSession();$('loginError').textContent=e.message;}finally{busy(false);}}})();
