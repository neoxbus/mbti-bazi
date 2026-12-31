// เส้นทาง /api ทั้งหมด รับ Request คืน Response
import { createHash } from 'node:crypto';
import { cookie, empty, json, page, readCookies, redirect, safeNext, sameOrigin } from './http.js';
import { googleError } from './google.js';
import { peopleRoutes } from './people.js';
import { OAUTH, createSessions, oauthCleared, randomToken } from './session.js';

const OAUTH_SECONDS = 600;

// คนเปิดสองเส้นทางนี้เป็นหน้าเว็บ ตอนระบบปิดหรือพังจึงตอบเป็นหน้า ไม่ใช่ JSON ห้ามใส่อะไรจากคำขอ
const PAGES = ['/api/auth/login', '/api/auth/callback'];
const DOWN = `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>ยังเข้าสู่ระบบไม่ได้ · Destiny Code</title>
<style>
:root { color-scheme: light dark; }
body { max-width: 32rem; margin: 18vh auto 0; padding: 0 1.5rem; font: 1.05rem/1.7 system-ui, sans-serif; }
h1 { font-size: 1.5rem; line-height: 1.4; }
a { display: inline-block; padding: .6rem 0; }
</style>
</head>
<body>
<h1>ตอนนี้ยังเข้าสู่ระบบไม่ได้</h1>
<p>ลองใหม่อีกครั้งภายหลังนะ ส่วนหน้าถอดรหัสปาจื้อยังใช้ได้ตามปกติ</p>
<p><a href="/">กลับหน้าแรก</a></p>
</body>
</html>
`;

// log ได้แค่ชื่อเส้นทางกับชนิด error เพราะข้อความและ detail อาจมีข้อมูลผู้ใช้
const log = (route, e) => {
  const kind = !(e instanceof Error) ? 'unknown' : typeof e.code === 'string' ? e.code : e.name;
  console.error(`api ${route} ${kind}`);
};

// ลิงก์เต็มสร้างจาก origin เสมอ ห้ามใช้โฮสต์จากคำขอ
export function createApp({ store, google, origin, mode, now = Date.now }) {
  const sessions = createSessions({ store, now });

  function login(request) {
    const url = new URL(request.url);
    const next = safeNext(url.searchParams.get('next'));
    // เข้าจากโฮสต์อื่น cookie จะตั้งผิดโฮสต์ จึงย้ายไป origin ก่อน โฮสต์จากคำขอใช้เทียบเท่านั้น
    // canonical=1 กันวนซ้ำเมื่อพร็อกซีไม่เคยบอกโฮสต์จริง
    const host = (request.headers.get('host') ?? url.host).toLowerCase();
    if (host !== new URL(origin).host && !url.searchParams.has('canonical')) {
      return redirect(`${origin}/api/auth/login/?next=${encodeURIComponent(next)}&canonical=1`);
    }
    const [state, nonce, verifier] = [randomToken(), randomToken(), randomToken()];
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const saved = [state, nonce, verifier, Buffer.from(next).toString('base64url')].join('.');
    return redirect(google.authUrl({ state, nonce, challenge }), [cookie(OAUTH, saved, OAUTH_SECONDS)]);
  }

  async function callback(request) {
    const query = new URL(request.url).searchParams;
    const sent = readCookies(request);
    const [state, nonce, verifier, from] = (sent[OAUTH] ?? '').split('.');
    // ช้าเกิน 10 นาที ย้อนกลับ หรือแท็บเก่า: ไม่ลบ cookie เพราะอาจเป็นของแท็บที่กำลังเข้าสู่ระบบอยู่
    // ถ้าเข้าสู่ระบบอยู่แล้ว (เช่น กดย้อนกลับหลังเข้าสำเร็จ) ห้ามบอกว่าไม่สำเร็จ
    if (!state || state !== query.get('state')) return redirect(`${origin}/${sent.dc_in === '1' ? '' : '?login=error'}`);

    const next = safeNext(Buffer.from(from ?? '', 'base64url').toString());
    const done = oauthCleared();
    if (query.get('error') === 'access_denied') return redirect(origin + next, [done]);
    try {
      const code = query.get('code');
      if (!code || !nonce || !verifier) throw googleError('google_callback');
      const { subject, email } = await google.exchange({ code, verifier, nonce });
      const userId = await store.loginUser({ provider: 'google', subject, email });
      const cookies = await sessions.start(userId);
      // ทิ้ง session เดิมของเบราว์เซอร์นี้ ทิ้งไม่ได้ก็ยังเข้าสู่ระบบสำเร็จ
      await sessions.end(request).catch((e) => log('/api/auth/callback', e));
      return redirect(origin + next, [...cookies, done]);
    } catch (e) {
      log('/api/auth/callback', e);
      return redirect(`${origin}${next}${next.includes('?') ? '&' : '?'}login=error`, [done]);
    }
  }

  async function logout(request) {
    if (!sameOrigin(request, origin)) return json(403, { error: 'origin' });
    return empty(await sessions.end(request));
  }

  const routes = new Map([
    ['/api/auth/login', { GET: login }],
    ['/api/auth/callback', { GET: callback }],
    ['/api/auth/logout', { POST: logout }],
    ...peopleRoutes({ store, sessions, origin, now, log }),
  ]);

  return async function handle(request) {
    const path = new URL(request.url).pathname.replace(/\/$/, '');
    const down = (error) => (request.method === 'GET' && PAGES.includes(path) ? page(503, DOWN) : json(503, { error }));
    if (mode !== 'on' && mode !== 'hidden') return down('off');
    const route = routes.get(path);
    if (!route) return json(404, { error: 'missing' });
    if (!Object.hasOwn(route, request.method)) return json(405, { error: 'method' });
    try {
      return await route[request.method](request, path);
    } catch (e) {
      log(path, e);
      return down('unavailable');
    }
  };
}
