// อ่าน env แล้วประกอบของจริง ค่าไม่ครบหรือผิดถือว่าปิด (off) ห้ามพิมพ์ค่า env ลง log
import { neon } from '@neondatabase/serverless';
import { createApp } from './app.js';
import { createGoogle } from './google.js';
import { createStore } from './store.js';

const urlOf = (value) => (value && URL.canParse(value) ? new URL(value) : null);
const LOCAL = ['localhost', '127.0.0.1'];

// โดเมนของเว็บ คืนแค่ origin ถ้าไม่มีหรือผิดคืน null (http ใช้ได้เฉพาะเครื่องตัวเอง)
function originOf({ SITE_URL, VERCEL_PROJECT_PRODUCTION_URL: host }) {
  const url = urlOf(SITE_URL?.trim() || (host && `https://${host}`));
  if (!url) return null;
  return url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL.includes(url.hostname)) ? url.origin : null;
}

// neon() ไม่ตรวจค่าจนกว่าจะมีคำสั่ง จึงตรวจรูปแบบเอง
function isDatabase(value) {
  const url = urlOf(value);
  return !!url && ['postgres:', 'postgresql:'].includes(url.protocol) && !!url.hostname;
}

const off = () => createApp({ mode: 'off' });

export function fromEnv(env) {
  const mode = env.MEMBER_MODE?.trim();
  if (mode !== 'on' && mode !== 'hidden') return off();
  const [database, clientId, clientSecret] = ['DATABASE_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'].map((k) => env[k]?.trim());
  const origin = originOf(env);
  if (!isDatabase(database) || !clientId || !clientSecret || !origin) return off();
  const sql = neon(database); // ยังไม่ต่อจนกว่าจะมีคำสั่ง
  return createApp({
    mode,
    origin,
    store: createStore((text, params) => sql.query(text, params)),
    google: createGoogle({ clientId, clientSecret, redirectUri: `${origin}/api/auth/callback/` }),
  });
}

export const handle = fromEnv(process.env);
