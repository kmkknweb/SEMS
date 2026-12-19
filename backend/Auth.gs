// ===== START Auth.gs =====
// PBKDF2-HMAC-SHA256 with a server-only pepper. No password or session token stored in plaintext.
const SHA_K_=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function bytes_(s){return Uint8Array.from(Utilities.newBlob(String(s)).getBytes(),x=>x&255);}
function hex_(b){return Array.from(b,x=>(x&255).toString(16).padStart(2,'0')).join('');}
function sha_(input){
 const len=input.length, size=((len+9+63)>>6)<<6, b=new Uint8Array(size);
 b.set(input);b[len]=128;const view=new DataView(b.buffer);view.setUint32(size-4,len*8);
 const h=new Int32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]),w=new Int32Array(64);
 const rr=(a,n)=>(a>>>n)|(a<<(32-n));
 for(let i=0;i<size;i+=64){
  for(let j=0;j<16;j++)w[j]=view.getInt32(i+j*4);
  for(let j=16;j<64;j++){const a=w[j-15],z=w[j-2];w[j]=(w[j-16]+(rr(a,7)^rr(a,18)^(a>>>3))+w[j-7]+(rr(z,17)^rr(z,19)^(z>>>10)))|0;}
  let [a,c,d,e,f,g,k,m]=h;
  for(let j=0;j<64;j++){const t=(m+(rr(f,6)^rr(f,11)^rr(f,25))+((f&g)^(~f&k))+SHA_K_[j]+w[j])|0;const t2=((rr(a,2)^rr(a,13)^rr(a,22))+((a&c)^(a&d)^(c&d)))|0;m=k;k=g;g=f;f=(e+t)|0;e=d;d=c;c=a;a=(t+t2)|0;}
  h[0]+=a;h[1]+=c;h[2]+=d;h[3]+=e;h[4]+=f;h[5]+=g;h[6]+=k;h[7]+=m;
 }
 const out=new Uint8Array(32),v=new DataView(out.buffer);for(let j=0;j<8;j++)v.setInt32(j*4,h[j]);return out;
}
function hmacFactory_(key){
 if(key.length>64)key=sha_(key);
 const inner=new Uint8Array(96),outer=new Uint8Array(96);for(let i=0;i<64;i++){inner[i]=(key[i]||0)^0x36;outer[i]=(key[i]||0)^0x5c;}
 return data=>{let a=inner;if(data.length!==32){a=new Uint8Array(64+data.length);a.set(inner.subarray(0,64));}a.set(data,64);outer.set(sha_(a),64);return sha_(outer);};
}
function pbkdf_(key,salt,iterations){const h=hmacFactory_(key),s=new Uint8Array(salt.length+4);s.set(salt);s[s.length-1]=1;let u=h(s),out=u.slice();for(let i=1;i<iterations;i++){u=h(u);for(let j=0;j<32;j++)out[j]^=u[j];}return out;}
function passwordHash_(password,salt){
 const pepper=props_().getProperty('SEMS_PEPPER');need_(!!pepper,'ระบบยังไม่ตั้งค่าความปลอดภัย');
 return hex_(pbkdf_(bytes_(String(password)+'\u0000'+pepper),bytes_(salt),210000));
}
function hashToken_(t){return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(t),Utilities.Charset.UTF_8));}
function eq_(a,b){a=String(a);b=String(b);let d=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)d|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return d===0;}
function checkPassword_(p){need_(typeof p==='string'&&p.length>=12&&p.length<=128,'รหัสผ่านต้องมี 12–128 ตัวอักษร');}
function login_(p){
 const name=txt_(p.username,100).toLowerCase(),pass=p.password;
 need_(name&&typeof pass==='string'&&pass.length<=128,'กรุณาระบุชื่อผู้ใช้และรหัสผ่าน');
 const cache=CacheService.getScriptCache(),key='fail_'+hashToken_(name),fails=Number(cache.get(key)||0),globalFails=Number(cache.get('login_fail')||0);
 need_(fails<6&&globalFails<50,'ลองเข้าสู่ระบบหลายครั้งเกินไป กรุณารอ 15 นาที');
 const r=rows_('USERS').find(x=>String(x.username).toLowerCase()===name||String(x.email).toLowerCase()===name);
 const valid=r&&active_(r)&&rolePermissions_(r.role_id).length&&eq_(passwordHash_(pass,r.password_salt),r.password_hash);
 if(!valid){cache.put(key,String(fails+1),900);cache.put('login_fail',String(globalFails+1),900);need_(false,'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');}
 cache.remove(key);
 const token=random_(),expires=new Date(Date.now()+(p.remember?30:1)*86400000).toISOString();
 add_('SESSIONS',{session_id:id_(),token_hash:hashToken_(token),user_id:r.user_id,created_at:now_(),expires_at:expires});
 return {token,expires,user:publicUser_(r)};
}
function authenticate_(token){need_(typeof token==='string'&&/^[a-f0-9]{64}$/.test(token),'กรุณาเข้าสู่ระบบใหม่');const digest=hashToken_(token);const s=rows_('SESSIONS').find(x=>!x.revoked_at&&Date.parse(x.expires_at)>Date.now()&&eq_(x.token_hash,digest));need_(!!s,'หมดอายุการเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่');const r=get_('USERS',s.user_id);need_(active_(r),'บัญชีถูกระงับ');const u=publicUser_(r);need_(u.permissions.length,'บัญชีไม่มีสิทธิ์');u.session_id=s.session_id;return u;}
function revoke_(uid){rows_('SESSIONS').filter(s=>same_(s.user_id,uid)&&!s.revoked_at).forEach(s=>update_('SESSIONS',s.session_id,{revoked_at:now_()}));}
function logout_(p,u){update_('SESSIONS',u.session_id,{revoked_at:now_()});return true;}
function changePassword_(p,u){checkPassword_(p.new_password);const r=get_('USERS',u.user_id);need_(typeof p.old_password==='string'&&p.old_password.length<=128&&eq_(passwordHash_(p.old_password,r.password_salt),r.password_hash),'รหัสผ่านเดิมไม่ถูกต้อง');const salt=random_();update_('USERS',u.user_id,{password_hash:passwordHash_(p.new_password,salt),password_salt:salt,must_change_password:false,updated_at:now_()});revoke_(u.user_id);return true;}
function admin_(p,u){requirePerm_(u,'admin');return {users:rows_('USERS').map(publicUser_),roles:list_('ROLES'),departments:list_('DEPARTMENTS'),funds:list_('PETTY_CASH_FUNDS'),settings:list_('SETTINGS'),activity:page_(list_('ACTIVITY_LOG').reverse(),p)};}
function roleValid_(id){need_(active_(get_('ROLES',id)),'บทบาทถูกปิด');}
function deptValid_(id){need_(active_(get_('DEPARTMENTS',id)),'ฝ่ายถูกปิด');}
function saveUser_(p,u){
 requirePerm_(u,'admin');const old=p.user_id?get_('USERS',p.user_id):null,uid=old?old.user_id:id_();
 const name=required_(p.username,'ชื่อผู้ใช้',100).toLowerCase(),email=required_(p.email,'อีเมล',200).toLowerCase();
 need_(/^[a-z0-9._-]{3,100}$/.test(name),'ชื่อผู้ใช้ใช้ a-z, 0-9, . _ - เท่านั้น');need_(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'อีเมลไม่ถูกต้อง');
 need_(!rows_('USERS').some(r=>r.user_id!==uid&&[String(r.username).toLowerCase(),String(r.email).toLowerCase()].some(x=>x===name||x===email)),'ชื่อผู้ใช้หรืออีเมลซ้ำ');
 roleValid_(p.role_id);deptValid_(p.department_id);const status=p.status==='INACTIVE'?'INACTIVE':'ACTIVE';
 need_(!(uid===u.user_id&&(status!=='ACTIVE'||!rolePermissions_(p.role_id).includes('admin'))),'ไม่สามารถปิดหรือถอดสิทธิ์ผู้ดูแลของตัวเอง');
 const patch={username:name,email,full_name:required_(p.full_name,'ชื่อ',200),department_id:p.department_id,role_id:p.role_id,status,updated_at:now_()};
 let temporary_password=null;
 if(old){update_('USERS',uid,patch);if(old.role_id!==p.role_id||status!=='ACTIVE')revoke_(uid);}
 else {temporary_password=random_().slice(0,18)+'!9a';const salt=random_();add_('USERS',{user_id:uid,...patch,password_salt:salt,password_hash:passwordHash_(temporary_password,salt),must_change_password:true,created_at:now_()});}
 log_(u,'SAVE_USER','USERS',uid,'',patch);return {user_id:uid,temporary_password};
}
function resetPassword_(p,u){requirePerm_(u,'admin');const r=get_('USERS',p.user_id),password=random_().slice(0,18)+'!9a',salt=random_();update_('USERS',r.user_id,{password_salt:salt,password_hash:passwordHash_(password,salt),must_change_password:true,updated_at:now_()});revoke_(r.user_id);log_(u,'RESET_PASSWORD','USERS',r.user_id);return {temporary_password:password};}
function saveRole_(p,u){requirePerm_(u,'admin');const id=p.role_id||id_();need_(id!=='ADMIN','ไม่สามารถแก้บทบาทผู้ดูแลหลัก');const valid=['create','approve','accounting','cash','view_all'];const permissions=Array.from(new Set(Array.isArray(p.permissions)?p.permissions:[])).filter(x=>valid.includes(x));need_(permissions.length,'เลือกสิทธิ์อย่างน้อยหนึ่งรายการ');const patch={role_name:required_(p.role_name,'ชื่อบทบาท',100),permissions:permissions.join(','),status:p.status==='INACTIVE'?'INACTIVE':'ACTIVE'};if(maybe_('ROLES',id))update_('ROLES',id,patch);else add_('ROLES',{role_id:id,...patch});log_(u,'SAVE_ROLE','ROLES',id,'',patch);return id;}
function saveDepartment_(p,u){requirePerm_(u,'admin');const id=p.department_id||id_(),patch={department_name:required_(p.department_name,'ชื่อฝ่าย',100),status:p.status==='INACTIVE'?'INACTIVE':'ACTIVE'};if(maybe_('DEPARTMENTS',id))update_('DEPARTMENTS',id,patch);else add_('DEPARTMENTS',{department_id:id,...patch});log_(u,'SAVE_DEPARTMENT','DEPARTMENTS',id,'',patch);return id;}
function saveSetting_(p,u){requirePerm_(u,'admin');need_(p.key==='max_upload_mb','ไม่รองรับการตั้งค่านี้');const v=number_(p.value,'ขนาดไฟล์',1,8);update_('SETTINGS',p.key,{value:v});return true;}
// ===== END Auth.gs =====
