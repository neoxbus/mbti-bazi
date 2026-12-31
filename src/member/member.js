// ปุ่มบัญชีในทุกหน้า และกล่องกับข้อความที่ส่วนอื่นของระบบสมาชิกใช้ร่วมกัน
import { inApp, loginUrl, signedIn, visible } from './api.js';
import { clearCalendar, clearHandoff } from './handoff.js';

/* ---------- กล่องและข้อความ ---------- */

// เบราว์เซอร์เก่าไม่มีกล่องแบบนี้: บอกผู้ใช้แล้วคืน true
export function noDialog(text = 'เบราว์เซอร์นี้เก่าเกินไปสำหรับส่วนนี้ อัปเดตเบราว์เซอร์หรือใช้เบราว์เซอร์อื่นนะ') {
  if (document.createElement('dialog').showModal) return false;
  notice(text);
  return true;
}

// html ต้องเป็นข้อความคงที่ของเว็บและมีหัวข้อ id="dcTitle" ค่าจากผู้ใช้ให้ใส่ทีหลังเป็นข้อความ · ถาม noDialog() ก่อนเรียก
export function openDialog(html) {
  const dialog = document.createElement('dialog');
  dialog.className = 'dc-dialog';
  dialog.setAttribute('aria-labelledby', 'dcTitle');
  dialog.innerHTML = html;
  // ปุ่มลัดของช่องค้นหา (/) ต้องไม่ทำงานหลังกล่อง
  dialog.addEventListener('keydown', (e) => e.stopPropagation());
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

export function notice(text) {
  document.querySelector('.dc-notice')?.remove();
  const box = document.createElement('div');
  box.className = 'dc-notice';
  box.setAttribute('role', 'alert');
  box.innerHTML = '<p></p><button type="button" class="btn">ปิด</button>';
  box.querySelector('p').textContent = text;
  box.querySelector('button').addEventListener('click', () => box.remove());
  document.body.append(box);
}

/* ---------- เข้าสู่ระบบ ---------- */

function openElsewhere(app) {
  if (noDialog('Google ไม่ให้เข้าสู่ระบบจากในแอปนี้ เปิดหน้านี้ใน Safari หรือ Chrome แทนนะ')) return;
  const page = window.location.origin + window.location.pathname;
  const dialog = openDialog(`<h2 id="dcTitle">เปิดใน Safari หรือ Chrome ก่อน</h2>
    <p>Google ไม่ให้เข้าสู่ระบบจากในแอปนี้ ถ้ากรอกวันเกิดไว้แล้ว ต้องกรอกใหม่หลังเปิดเบราว์เซอร์</p>
    ${app === 'line' ? '' : '<label class="birth-field"><span>ลิงก์หน้านี้</span><input type="text" readonly></label><p role="status"></p>'}
    <div class="dc-actions">
      ${app === 'line' ? '<a class="btn btn-primary">เปิดเบราว์เซอร์</a>' : '<button type="button" class="btn btn-primary" data-copy>คัดลอกลิงก์</button>'}
      <button type="button" class="btn" data-close>ปิด</button>
    </div>`);
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  if (app === 'line') {
    // ช่วงทดลอง เบราว์เซอร์ที่เปิดใหม่ยังไม่รู้ว่าเป็นผู้ทดสอบ
    const preview = document.documentElement.dataset.member === 'hidden' ? '&preview=1' : '';
    dialog.querySelector('a').href = `${page}?openExternalBrowser=1${preview}`;
    return;
  }
  const input = dialog.querySelector('input');
  input.value = page;
  dialog.querySelector('[data-copy]').addEventListener('click', async () => {
    let said = 'คัดลอกแล้ว นำไปวางใน Safari หรือ Chrome ได้เลย';
    try { await navigator.clipboard.writeText(page); } catch {
      input.select();
      said = 'คัดลอกให้ไม่ได้ กดค้างที่ลิงก์ด้านบนเพื่อคัดลอก';
    }
    dialog.querySelector('[role="status"]').textContent = said;
  });
}

// เข้าสู่ระบบจากเบราว์เซอร์นี้ไม่ได้: บอกเหตุผลแล้วคืน true
function cannotSignIn() {
  const app = inApp(navigator.userAgent);
  if (app) openElsewhere(app);
  else if (!navigator.cookieEnabled) notice('เบราว์เซอร์นี้ปิดคุกกี้อยู่ จึงเข้าสู่ระบบไม่ได้ เปิดคุกกี้แล้วลองใหม่นะ');
  else return false;
  return true;
}

// ไป Google แล้วกลับมาหน้าเดิม · before: สิ่งที่ต้องฝากไว้ก่อนออกจากหน้า
export function signIn(before) {
  if (cannotSignIn()) return;
  before?.();
  window.location.assign(loginUrl(window.location.pathname));
}

/* ---------- ทุกหน้า ---------- */

// ค่าที่มากับ URL ใช้ครั้งเดียวแล้วลบออก
const url = new URL(window.location.href);
export const LOGIN_FAILED = 'เข้าสู่ระบบยังไม่สำเร็จ ลองใหม่อีกครั้งนะ';
export const loginFailed = url.searchParams.get('login') === 'error';
const preview = url.searchParams.get('preview') === '1';
if (preview) {
  try { localStorage.setItem('dcMember', '1'); } catch { /* ที่เก็บถูกปิด: ทดลองในเครื่องนี้ไม่ได้ */ }
}
if (preview || loginFailed) {
  url.searchParams.delete('preview');
  url.searchParams.delete('login');
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
}

export function drawAccount() {
  const member = signedIn();
  clearCalendar(member); // ออกจากระบบแล้ว รวมถึงจากแท็บอื่น: ลบวันเกิดที่ฝากไว้
  for (const a of document.querySelectorAll('[data-account]')) {
    a.hidden = !visible();
    a.href = member ? '/me/' : loginUrl(window.location.pathname);
    a.querySelector('[data-account-label]').textContent = member ? 'ดวงของฉัน' : 'เข้าสู่ระบบ';
  }
}
for (const a of document.querySelectorAll('[data-account]')) {
  a.addEventListener('click', (e) => {
    if (!signedIn() && cannotSignIn()) e.preventDefault();
  });
}
drawAccount();
// กดย้อนกลับมาเจอหน้าเดิมที่เบราว์เซอร์จำไว้: สถานะอาจเปลี่ยนไปแล้ว และของที่ฝากไว้ไม่มีใครรับแล้ว
window.addEventListener('pageshow', (e) => {
  drawAccount();
  if (e.persisted) clearHandoff();
});
// กลับจาก Google มาลงหน้าที่ไม่มีฟอร์มวันเกิด วันเกิดต้องไม่ค้างอยู่ในแท็บ
// ส่วน /me/ (#me) รับของที่ฝากเองใน me.js
if (!document.querySelector('#bzForm, #me')) clearHandoff();

if (loginFailed && visible()) notice(LOGIN_FAILED);
