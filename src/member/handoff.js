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
