// เสิร์ฟไฟล์คงที่เพื่อดูผลบนเครื่อง — ปิดเมื่อได้รับ Ctrl+C
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { networkInterfaces } from 'node:os';
import { createApi } from './serve-api.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dist = join(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 4173);
// MEMBER_FAKE=1 ใช้ฐานข้อมูลและ Google จำลอง ใครต่อถึงก็เข้าสู่ระบบได้ จึงเปิดเฉพาะเครื่องนี้
const FAKE = process.env.MEMBER_FAKE === '1';
// HOST=127.0.0.1 ถ้าต้องการให้เปิดได้เฉพาะเครื่องนี้ — ค่าเริ่มต้นเปิดให้ทั้งเครือข่ายภายในเข้าดูได้
const HOST = FAKE ? '127.0.0.1' : process.env.HOST || '0.0.0.0';
const api = createApi({ origin: `http://localhost:${PORT}`, fake: FAKE });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg',
  '.txt': 'text/plain; charset=utf-8',
};

createServer(async (req, res) => {
  if (await api(req, res)) return;
  // บนเว็บจริง vercel.json ดึงปฏิทินมาจากอีกเว็บ ในเครื่องแสดงหน้าแทนที่บอกค่าที่ปฏิทินจะได้
  if (/^\/calendar\/(\?|$)/.test(req.url)) {
    res.writeHead(200, { 'Content-Type': MIME['.html'] });
    res.end('<!doctype html><html lang="th"><meta charset="utf-8"><title>ปฏิทิน (จำลอง)</title><h1>ปฏิทิน (จำลองในเครื่อง)</h1><p id="birthday"></p><script>document.getElementById("birthday").textContent = localStorage.getItem("birthday") || "ไม่มีวันเกิด"</script>');
    return;
  }
  try {
    const url = new URL(req.url, 'http://localhost');
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const safe = normalize(rel).replace(/^([/\\])+/, '');
    let file = join(dist, safe);

    try {
      const s = await stat(file);
      if (s.isDirectory()) file = join(file, 'index.html');
    } catch {
      // ไม่พบไฟล์ — ส่งหน้า 404 (ถ้าหน้า 404 เองยังไม่พร้อม เช่นกำลัง build ครั้งใหม่ ให้ตอบ 404 เปล่าแทน)
      let body = '<h1>404</h1>';
      let status = 404;
      try {
        body = await readFile(join(dist, '404.html'));
      } catch {
        body = '<!doctype html><meta charset="utf-8"><h1>404 — ไม่พบหน้านี้</h1>';
      }
      res.writeHead(status, { 'Content-Type': MIME['.html'] });
      res.end(body);
      return;
    }

    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch (err) {
    // ถ้าตอบไปแล้ว (เช่น 404 ที่ส่งครึ่งทางแล้วค้าง) ห้ามเขียน header ซ้ำ — แค่จบการตอบ
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(String(err));
    } else {
      res.end();
    }
  }
}).listen(PORT, HOST, () => {
  console.log(`เปิดดูบนเครื่องนี้:        http://localhost:${PORT}`);
  if (HOST !== '0.0.0.0') return;
  // ที่อยู่สำหรับเครื่องอื่นในเครือข่ายเดียวกัน (มือถือ / เครื่องเพื่อนร่วมงาน)
  for (const list of Object.values(networkInterfaces())) {
    for (const ni of list || []) {
      if (ni.family === 'IPv4' && !ni.internal) console.log(`เปิดจากเครื่องอื่นในเครือข่าย: http://${ni.address}:${PORT}`);
    }
  }
  console.log('กด Ctrl+C เพื่อปิด');
});
