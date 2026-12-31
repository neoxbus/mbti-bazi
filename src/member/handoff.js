// ของที่ฝากไว้ในแท็บระหว่างเปลี่ยนหน้า อ่านครั้งเดียวแล้วลบ ไม่ใส่ใน URL

export const CARRY = 'bzCarry'; // วันเกิดของดวงที่แสดงอยู่ (form.js เป็นคนฝากและรับ)
const SAVE = 'dcSave'; // { path, draft } ไป Google เพราะกดเก็บดวง ให้เปิดกล่องต่อที่หน้านั้น
const REFILL = 'dc_refill';

// ฝากวันเกิดไม่ได้ก็ฝากอย่างอื่นไม่ได้ จึงใช้ cookie อายุสั้นบอกว่าต้องกรอกใหม่ (ไม่มีข้อมูลผู้ใช้)
const setRefill = (value, age) => { document.cookie = `${REFILL}=${value}; Max-Age=${age}; Path=/; SameSite=Lax`; };
export const markRefill = () => setRefill('1', 600);

function takeRefill() {
  const refill = document.cookie.includes(`${REFILL}=1`);
  if (refill) setRefill('', 0);
  return refill;
}

// draft: สิ่งที่พิมพ์ไว้ในกล่อง (ถ้ามี) · โยน error ถ้าที่เก็บถูกปิด
export const keepSave = (draft) => sessionStorage.setItem(SAVE, JSON.stringify({ path: window.location.pathname, draft }));

export function takeSave() {
  const refill = takeRefill();
  let kept = null;
  try {
    const raw = sessionStorage.getItem(SAVE);
    sessionStorage.removeItem(SAVE);
    kept = JSON.parse(raw);
  } catch { /* ที่เก็บถูกปิดหรือข้อมูลเสีย */ }
  return { refill, save: kept?.path === window.location.pathname, draft: kept?.draft };
}

export function clearHandoff() {
  takeRefill();
  try { for (const key of [CARRY, SAVE]) sessionStorage.removeItem(key); } catch { /* ที่เก็บถูกปิด */ }
}

/* ---------- วันเกิดในปฏิทิน (/calendar/ อยู่ที่อยู่เดียวกัน จึงใช้ localStorage ร่วมกัน) ---------- */

const BIRTHDAY = 'birthday'; // ช่องที่ปฏิทินอ่านและเขียนเอง
const OURS = 'dcCal'; // สำเนาของค่าที่เราฝาก ถ้าไม่ตรงกับ birthday แปลว่าผู้ใช้กรอกเอง

// ที่เก็บถูกปิด: คืน false ปฏิทินยังเปิดได้แต่ต้องกรอกเอง
export function putCalendar(value) {
  try {
    if (localStorage.getItem(BIRTHDAY) === value) return true; // อาจเป็นค่าที่ผู้ใช้กรอกเอง ไม่จดว่าเป็นของเรา
    localStorage.setItem(OURS, value);
    localStorage.setItem(BIRTHDAY, value);
    return true;
  } catch { return false; }
}

// วันเกิดที่ผู้ใช้กรอกเองในปฏิทินและต่างจาก value คืนวันที่ หรือ null ถ้าไม่มี
export function otherCalendar(value) {
  try {
    const now = localStorage.getItem(BIRTHDAY);
    return !now || now === value || now === localStorage.getItem(OURS) ? null : JSON.parse(now).date || null;
  } catch { return null; }
}

// ลบวันเกิดที่เราฝากไว้ เว้นแต่ยังเป็นค่า keep (true = ค่าไหนก็ได้) · ไม่แตะค่าที่ผู้ใช้กรอกเอง
// ผู้ใช้แก้หรือลบในปฏิทินไปแล้ว: สำเนาของเราไม่มีประโยชน์ ลบเสมอ
export function clearCalendar(keep) {
  try {
    const ours = localStorage.getItem(OURS);
    if (ours === null) return;
    const inPlace = localStorage.getItem(BIRTHDAY) === ours;
    if (inPlace && (keep === true || keep === ours)) return;
    if (inPlace) localStorage.removeItem(BIRTHDAY);
    localStorage.removeItem(OURS);
  } catch { /* ที่เก็บถูกปิด */ }
}
