// สร้างตารางจาก db/schema.sql
// ใช้: npm run db:apply (อ่าน DATABASE_URL จาก .env.local)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Neon แบบ HTTP รับครั้งละคำสั่ง จึงตัดที่ ; หลังลบหมายเหตุ
export async function applySchema(query) {
  const sql = readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8').replace(/--.*$/gm, '');
  for (const text of sql.split(';')) if (text.trim()) await query(text, []);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('ไม่มี DATABASE_URL ใน .env.local');
  const { neon } = await import('@neondatabase/serverless');
  const db = neon(url);
  await applySchema((text, params) => db.query(text, params));
  console.log('สร้างตารางเรียบร้อย');
}
