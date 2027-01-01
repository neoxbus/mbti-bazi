// ข้อคิดของวันนี้ ใช้กติกาเดียวกันทั้ง "ธาตุวันนี้กับคุณ" ที่หน้าแรกและ "วันนี้ของคุณ" ที่ /me/
// pages.js ฝังฟังก์ชันในไฟล์นี้เป็นข้อความในหน้าแรก จึงห้ามอ้างถึงสิ่งที่อยู่นอกฟังก์ชัน

// ปาจื้อเริ่มวันใหม่ตอน 23:00 น. ตามเวลาในเครื่องของผู้ใช้
// data: จาก buildDaily() · stemOfDay('2026-12-31') คืนคีย์ราศีบนของวันนั้น · ไม่มี meStem ได้เฉพาะเรื่องของวัน
export function thoughtOf({ meStem, now, data, stemOfDay }) {
  const DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  const late = now.getHours() >= 23;
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (late ? 1 : 0));
  const pad = (x) => (x < 10 ? '0' : '') + x;
  const iso = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const dayStem = stemOfDay(iso);
  const day = { late, iso, dayStem, dateLabel: 'วัน' + DAYS[d.getDay()] + 'ที่ ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + (d.getFullYear() + 543) };
  if (!meStem) return day;
  const god = data.gods[data.map[meStem][dayStem]];
  // วันธาตุเดิมวนมาทุก 10 วัน รอบถัดไปจึงเลื่อนไปข้อคิดชุดถัดไป
  const round = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5 / 10) % 3;
  const [title, text, tryThis] = god.items[round];
  return { ...day, title, text, tryThis, theme: god.theme };
}

// เรียก check เมื่อข้อความของวันเปลี่ยน คือ 23:00 (วันใหม่ของปาจื้อ) และเที่ยงคืน
// ตัวจับเวลาหยุดเมื่อเครื่องหลับ จึงดูนาฬิกาอย่างน้อยนาทีละครั้ง check ต้องเทียบเองว่าเปลี่ยนจริงไหม
export function watchDay(check) {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() >= 23 ? 24 : 23);
  setTimeout(() => { check(); watchDay(check); }, Math.min(next - now, 60000));
}
