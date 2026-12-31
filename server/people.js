// เส้นทางของสมาชิก: ดู เก็บ แก้ ลบดวง และลบบัญชี
import { empty, json, readJson, sameOrigin } from './http.js';
import { oauthCleared, signedOut } from './session.js';
import { MAX_OTHERS } from './store.js';
import { cleanEdit, cleanPerson, isId } from './validate.js';

const invalid = (field) => json(400, { error: 'invalid', field });

export function peopleRoutes({ store, sessions, origin, now, log }) {
  // ด่านตามลำดับ: Origin, ชนิด, ขนาด, JSON, session แล้วจึงส่งให้ run ตรวจข้อมูล
  const member = (run) => async (request, path) => {
    let body;
    if (request.method !== 'GET') {
      if (!sameOrigin(request, origin)) return json(403, { error: 'origin' });
      const read = await readJson(request);
      if (read.error) return json(read.status, { error: read.error });
      body = read.body;
    }
    const { userId, cookies } = await sessions.check(request);
    if (!userId) return json(401, { error: 'login' }, cookies);
    // จับ error ตรงนี้ เพราะ session อาจต่ออายุไปแล้ว คำตอบ 503 ก็ต้องแนบ cookie
    const res = await run(userId, body).catch((e) => {
      log(path, e);
      return json(503, { error: 'unavailable' });
    });
    // คำตอบที่ตั้ง cookie เอง (ออกจากระบบ) ห้ามถูก cookie ต่ออายุทับ
    if (!res.headers.has('set-cookie')) for (const line of cookies) res.headers.append('Set-Cookie', line);
    return res;
  };

  async function getMe(userId) {
    const me = await store.getMe(userId);
    if (!me) return json(401, { error: 'login' }, signedOut());
    const { email, consented, people } = me;
    return json(200, { email, limit: MAX_OTHERS, consented, self: people.find((p) => p.self) ?? null, others: people.filter((p) => !p.self) });
  }

  async function dropMe(userId, body) {
    if (body?.confirm !== true) return invalid('confirm');
    await store.dropUser(userId); // session ถูกลบตามผู้ใช้
    return empty([...signedOut(), oauthCleared()]);
  }

  async function addPerson(userId, body) {
    const { value, field } = cleanPerson(body, now());
    if (field) return invalid(field);
    const saved = value.self && body.replace === true ? await store.replaceSelf(userId, value) : await store.addPerson(userId, value);
    return saved.error ? json(409, { error: saved.error }) : json(201, { person: saved.person });
  }

  async function editPerson(userId, body) {
    const { value, field } = cleanEdit(body);
    if (field) return invalid(field);
    const person = await store.editPerson(userId, value.id, value);
    return person ? json(200, { person }) : json(404, { error: 'missing' });
  }

  async function dropPerson(userId, body) {
    if (!isId(body?.id)) return invalid('id');
    await store.dropPerson(userId, body.id);
    return empty();
  }

  return [
    ['/api/me', { GET: member(getMe), DELETE: member(dropMe) }],
    ['/api/people', { POST: member(addPerson), PATCH: member(editPerson), DELETE: member(dropPerson) }],
  ];
}
