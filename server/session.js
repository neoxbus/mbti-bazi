// session ของสมาชิก: token อยู่ใน cookie ฐานข้อมูลมีแค่ค่าแฮช
import { createHash, randomBytes } from 'node:crypto';
import { cookie, readCookies } from './http.js';

const NAME = '__Host-dc_session';
const DAY = 86400000;
const LIFE = 90 * DAY;

export const randomToken = () => randomBytes(32).toString('base64url');
const hashOf = (token) => createHash('sha256').update(token).digest('hex');

// dc_in บอกสคริปต์ในหน้าเว็บว่าเข้าสู่ระบบอยู่ ต้องอยู่และหายไปพร้อมกัน
const pair = (token, flag, maxAge) => [cookie(NAME, token, maxAge), cookie('dc_in', flag, maxAge, { script: true })];
const signedIn = (token) => pair(token, '1', LIFE / 1000);
export const signedOut = () => pair('', '', 0);

// cookie ของความพยายามเข้าสู่ระบบที่ยังค้างอยู่
export const OAUTH = '__Host-dc_oauth';
export const oauthCleared = () => cookie(OAUTH, '', 0);

export function createSessions({ store, now = Date.now }) {
  return {
    // คืน cookie ที่ต้องส่งกลับ
    async start(userId) {
      const token = randomToken();
      await store.addSession({ hash: hashOf(token), userId, expires: now() + LIFE });
      return signedIn(token);
    },

    // คืน { userId, cookies } ถ้าไม่ได้อยู่ในระบบ userId เป็น null คำตอบต้องแนบ cookies เสมอ
    async check(request) {
      const token = readCookies(request)[NAME];
      const found = token ? await store.getSession(hashOf(token), now()) : null;
      if (!found) return { userId: null, cookies: signedOut() };
      // ต่ออายุไม่เกินวันละครั้ง
      if (found.expires > now() + LIFE - DAY) return { userId: found.userId, cookies: [] };
      await store.extendSession(hashOf(token), now() + LIFE);
      return { userId: found.userId, cookies: signedIn(token) };
    },

    async end(request) {
      const token = readCookies(request)[NAME];
      if (token) await store.dropSession(hashOf(token));
      return signedOut();
    },
  };
}
