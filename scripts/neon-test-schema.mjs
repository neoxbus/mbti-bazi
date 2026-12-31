// schema ชั่วคราวใน Neon สำหรับชุดทดสอบ ลบทิ้งเมื่อจบแม้เริ่มไม่สำเร็จ
import { randomUUID } from 'node:crypto';

// Neon แบบ HTTP ไม่รับ search_path จากลิงก์เชื่อมต่อ และแต่ละคำขอเป็นคนละ session
// จึงตั้ง search_path ในทรานแซกชันเดียวกับทุกคำสั่ง · sql: จาก neon() · run(query): ข้อทดสอบ
export async function withTestSchema(sql, run, warn = console.error) {
  const schema = `test_${randomUUID().replaceAll('-', '')}`; // สุ่มเองเสมอ จึงต่อใน SQL ได้
  const query = async (text, params) => {
    const [, rows] = await sql.transaction([sql.query(`set local search_path to ${schema}`), sql.query(text, params)]);
    return rows;
  };
  try {
    await sql.query(`create schema ${schema}`);
    // ถ้าไม่ได้อยู่ใน schema ชั่วคราว ห้ามแตะตารางจริง
    const [{ now }] = await query('select current_schema() as now');
    if (now !== schema) throw new Error('ตั้ง search_path ของ schema ทดสอบไม่ได้');
    await run(query);
  } finally {
    // ลบไม่ได้ต้องไม่บัง error ตัวแรก และข้อความ error อาจมีรหัส จึงพิมพ์แค่ชนิด
    try { await sql.query(`drop schema if exists ${schema} cascade`); } catch (e) { warn(`ลบ ${schema} ไม่ได้ (${e.code ?? e.name}) ลบเองได้ใน Neon`); }
  }
}
