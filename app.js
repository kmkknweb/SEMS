'use strict';
const link=document.getElementById('enter'), notice=document.getElementById('notice');
try {const u=new URL(window.SEMS_CONFIG.webAppUrl);if(u.protocol!=='https:'||u.hostname!=='script.google.com'||!/^\/macros\/s\/[\w-]+\/exec$/.test(u.pathname))throw Error();link.href=u.href;link.hidden=false;notice.textContent='ใช้บัญชี Google ที่ได้รับสิทธิ์จากผู้ดูแลระบบ';}catch(e){notice.textContent='ยังไม่ได้เชื่อมต่อระบบ: กรุณาตั้งค่า URL ใน config.js';}
