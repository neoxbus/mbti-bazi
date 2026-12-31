// เรียก /api จากหน้าเว็บ และสถานะที่รู้ได้โดยไม่ต้องถามเซิร์ฟเวอร์

const WAIT = 15000;

// ที่เก็บของเบราว์เซอร์อาจถูกปิด
function tester() {
  try { return localStorage.getItem('dcMember') === '1'; } catch { return false; }
}

// data-member ที่ <html> มาจาก MEMBER_MODE ตอน build
export function visible() {
  const mode = document.documentElement.dataset.member;
  return mode === 'on' || (mode === 'hidden' && tester());
}

export const signedIn = () => /(?:^|;\s*)dc_in=1/.test(document.cookie);

// status 0 = เน็ตหลุดหรือรอนานเกินไป
export async function call(method, path, body) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), WAIT);
  try {
    const res = await fetch(path, {
      method, signal: stop.signal,
      ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch { /* 204 หรือหน้า error ที่ไม่ใช่ JSON */ }
    return { status: res.status, data };
  } catch {
    return { status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

export const LOGIN = '/api/auth/login/';
export const loginUrl = (next) => `${LOGIN}?next=${encodeURIComponent(next)}`;

// Google ไม่ให้เข้าสู่ระบบจากเบราว์เซอร์ที่อยู่ในแอป · LINE บน Android มี wv ด้วย จึงตรวจ LINE ก่อน
export function inApp(ua) {
  if (/\bLine\//i.test(ua)) return 'line';
  return /FBAN|FBAV|FB_IAB|Instagram|; wv\)/.test(ua) ? 'other' : null;
}
