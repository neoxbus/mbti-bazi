// เครื่องมือ HTTP ของ /api: cookie, คำตอบ, Origin และ path ที่พากลับได้

export function readCookies(request) {
  return Object.fromEntries((request.headers.get('cookie') ?? '').split(';').filter((part) => part.includes('=')).map((part) => {
    const at = part.indexOf('=');
    return [part.slice(0, at).trim(), part.slice(at + 1).trim()];
  }));
}

// ลบ cookie ด้วยค่าว่างและ maxAge 0 ชื่อที่ขึ้นต้น __Host- บังคับ Secure, Path=/ และห้ามมี Domain
export const cookie = (name, value, maxAge, { script = false } = {}) =>
  `${name}=${value}; Max-Age=${maxAge}; Path=/; Secure; SameSite=Lax${script ? '' : '; HttpOnly'}`;

function reply(status, body, headers, cookies = []) {
  const all = new Headers({ 'Cache-Control': 'private, no-store', ...headers });
  for (const line of cookies) all.append('Set-Cookie', line);
  return new Response(body, { status, headers: all });
}
export const json = (status, data, cookies) => reply(status, JSON.stringify(data), { 'Content-Type': 'application/json; charset=utf-8' }, cookies);
export const page = (status, html) => reply(status, html, { 'Content-Type': 'text/html; charset=utf-8' });
export const empty = (cookies) => reply(204, null, {}, cookies);
export const redirect = (url, cookies) => reply(302, null, { Location: url }, cookies);

export const sameOrigin = (request, origin) => request.headers.get('origin') === origin;

const BODY_MAX = 4096;
// อ่าน body แบบ JSON คืน { body } หรือ { status, error } ขนาดนับจากไบต์ที่อ่านจริง ไม่เชื่อ Content-Length
export async function readJson(request) {
  const type = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') return { status: 415, error: 'type' };
  const chunks = [];
  let size = 0;
  // stream ขาดกลางทางหรือ UTF-8 เสีย เป็นความผิดของคำขอ ไม่ใช่ระบบล่ม
  try {
    for await (const chunk of request.body ?? []) {
      size += chunk.length;
      if (size > BODY_MAX) return { status: 413, error: 'size' };
      chunks.push(chunk);
    }
    return { body: JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))) };
  } catch {
    return { status: 400, error: 'json' };
  }
}

// รับเฉพาะหน้าในเว็บ นอกนั้นไป /me/
// path ของเว็บนี้เป็นอังกฤษล้วน จึงไม่รับ % เลย การเข้ารหัสซ้อนทุกแบบตกหมด
const PAGE = /^\/(?:[\w-]+\/)*[\w.-]*$/;
export function safeNext(value) {
  const home = '/me/';
  if (typeof value !== 'string' || !/^\/[^\\\x00-\x1f\x7f]*$/.test(value) || !URL.canParse(value, 'http://site.invalid')) return home;
  const url = new URL(value, 'http://site.invalid');
  // ตรวจหลัง URL ยุบ . กับ .. แล้ว เพราะ /.//evil.test กลายเป็น //evil.test
  if (url.host !== 'site.invalid' || !PAGE.test(url.pathname) || /^\/api(\/|$)/i.test(url.pathname)) return home;
  // กลับมาจากหน้าที่ขึ้นข้อผิดพลาดอยู่ ต้องไม่ขึ้นซ้ำ
  if (url.searchParams.has('login')) url.searchParams.delete('login');
  const next = url.pathname + url.search;
  return next.length > 1000 ? home : next; // ต้องใส่ใน cookie ได้
}
