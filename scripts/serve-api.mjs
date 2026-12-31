// ต่อ /api ของ serve.mjs: แปลง request/response ของ Node เป็นแบบเว็บ (และ /fake-google ในโหมดจำลอง)

const API = /^\/api(\/|$|\?)/;
const FAKE_GOOGLE = /^\/fake-google\//;
const KEEP = 8192; // เกินขนาดที่แอปรับ (4096) พอให้แอปตอบ 413 เอง

// อ่านจนหมดแต่เก็บแค่ต้น ๆ ถ้าหยุดอ่านกลางทาง การเชื่อมต่อจะถูกตัดก่อนได้คำตอบ
async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    if (size > KEEP) continue;
    chunks.push(chunk);
    size += chunk.length;
  }
  return Buffer.concat(chunks);
}

export function createApi({ origin, fake }) {
  let handle;
  // โหลดเมื่อมีคำขอแรก การดูไฟล์คงที่จึงไม่พึ่งแพ็กเกจของระบบสมาชิก และ member-dev ถูกโหลดเฉพาะโหมดจำลอง
  const load = () => (handle ??= fake
    ? import('./member-dev.mjs').then((m) => m.startDev({ origin })).then((dev) => dev.handle)
    : import('../server/deps.js').then((m) => m.handle));

  // คืน false ถ้าไม่ใช่เส้นทางของส่วนนี้
  return async (req, res) => {
    if (!API.test(req.url) && !(fake && FAKE_GOOGLE.test(req.url))) return false;
    try {
      const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
      // ต่อ path ท้าย origin ของเรา ไม่ใช้ Host header สร้าง URL
      const request = new Request(new URL(origin + req.url), {
        method: req.method, headers: req.headers, body: hasBody ? await readBody(req) : undefined,
      });
      const response = await (await load())(request);
      const headers = Object.fromEntries(response.headers);
      const cookies = response.headers.getSetCookie();
      if (cookies.length) headers['set-cookie'] = cookies; // ต้องส่งทีละบรรทัด
      const body = Buffer.from(await response.arrayBuffer());
      res.writeHead(response.status, headers);
      res.end(body);
    } catch (e) {
      // ข้อความของ error อาจมีข้อมูลผู้ใช้ พิมพ์แค่ชนิด
      console.error(`serve api ${e?.code ?? e?.name}`);
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('api error');
    }
    return true;
  };
}
