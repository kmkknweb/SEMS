// ===== START api.js =====

async function api(action, data = {}) {
  const url = String(SEMS_CONFIG.url || '').trim();

  if (!url.startsWith('https://')) {
    throw new Error('Web App URL ไม่ถูกต้อง');
  }

  let response;

  try {
    response = await fetch(url, {
      method: 'POST',
      mode: 'cors',
      redirect: 'follow',
      credentials: 'omit',
      headers: {
        'Content-Type': 'text/plain'
      },
      body: JSON.stringify({
        action: action,
        data: data,
        token: sessionStorage.getItem('token') || ''
      })
    });
  } catch (error) {
    throw new Error(
      'เชื่อมต่อ Apps Script ไม่สำเร็จ: ' +
      error.message
    );
  }

  if (!response.ok) {
    throw new Error(
      'Server Error: ' + response.status
    );
  }

  const raw = await response.text();

  let result;

  try {
    result = JSON.parse(raw);
  } catch (error) {
    throw new Error(
      'Backend ไม่ได้ส่งข้อมูล JSON กลับมา'
    );
  }

  if (!result.success) {
    throw new Error(
      result.message || 'เกิดข้อผิดพลาด'
    );
  }

  return result.data;
}

// ===== END api.js =====
