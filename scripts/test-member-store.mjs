// ทดสอบฐานข้อมูลสมาชิกและ server/store.js
// ใช้: node scripts/test-member-store.mjs (PGlite ในเครื่อง) หรือตั้ง TEST_DATABASE_URL เพื่อตรวจกับ Neon
import { existsSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createStore, MAX_OTHERS } from '../server/store.js';
import { applySchema } from './db-apply.mjs';
import { withTestSchema } from './neon-test-schema.mjs';

let failed = 0;
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`  ${ok ? 'OK  ' : 'FAIL'} ${name}${ok ? '' : ` ได้ ${JSON.stringify(got)} ควรเป็น ${JSON.stringify(want)}`}`);
};

/* ---------- ตัวต่อ Neon ของชุดนี้ ทดสอบด้วย sql ปลอม ---------- */
{
  // stop(text, params): คืน error เพื่อให้คำสั่งนั้นพัง · ยังไม่ await ต้องยังไม่ถูกส่ง เหมือนของจริง
  const fake = ({ stop = () => null, now = (schema) => schema } = {}) => {
    const sent = [];
    let schema;
    const answer = (q) => {
      const e = stop(q.text, q.params);
      if (e) throw e;
      if (/^set local/.test(q.text)) { schema = q.text.split(' ').at(-1); return []; }
      return /current_schema/.test(q.text) ? [{ now: now(schema) }] : [{ from: q.text }];
    };
    const sql = {
      query: (text, params) => ({ text, params, then: (ok, no) => { sent.push([text]); return Promise.resolve().then(() => answer({ text, params })).then(ok, no); } }),
      transaction: async (list) => { sent.push(list.map((q) => q.text)); return list.map(answer); },
    };
    return { sql, sent };
  };
  const NAME = /test_[0-9a-f]{32}/g;
  const same = (sent) => sent.map((t) => t.join(' | ').replace(NAME, 'S'));
  const START = ['create schema S', 'set local search_path to S | select current_schema() as now'], END = 'drop schema if exists S cascade';
  const outcome = (p) => p.then(() => 'ok', (e) => e.code ?? e.message);

  const good = fake();
  let rows;
  await withTestSchema(good.sql, async (query) => { rows = await query('select $1', [1]); });
  check('Neon: ลำดับคำสั่ง ทุกคำสั่งตั้ง search_path ในทรานแซกชันเดียวกัน', same(good.sent), [...START, 'set local search_path to S | select $1', END]);
  check('Neon: คืนผลของคำสั่งที่สอง', rows, [{ from: 'select $1' }]);
  check('Neon: ชื่อ schema เดียวกันทุกคำสั่ง', new Set(good.sent.flat().join().match(NAME)).size, 1);

  const wrong = fake({ now: () => 'public' });
  let ran = false;
  check('Neon: ไม่ได้อยู่ใน schema ชั่วคราว ไม่เริ่มทดสอบ', [await outcome(withTestSchema(wrong.sql, async () => { ran = true; })), ran, same(wrong.sent)], ['ตั้ง search_path ของ schema ทดสอบไม่ได้', false, [...START, END]]);

  const err = (code) => Object.assign(new Error('พัง'), { code });
  const early = fake({ stop: (text) => (/current_schema/.test(text) ? err('08006') : null) });
  check('Neon: เริ่มไม่สำเร็จก็ลบ schema', [await outcome(withTestSchema(early.sql, async () => {})), same(early.sent).at(-1)], ['08006', END]);
  const broken = fake({ stop: (text) => (/^(create|drop) schema/.test(text) ? err(text.split(' ')[0]) : null) });
  check('Neon: ลบไม่ได้ ยังได้ error ตัวแรก', await outcome(withTestSchema(broken.sql, async () => {}, () => {})), 'create');
  const stuck = fake({ stop: (text) => (/^drop/.test(text) ? err('55006') : null) });
  const told = [];
  await withTestSchema(stuck.sql, async () => {}, (line) => told.push(line.replace(NAME, 'S')));
  check('Neon: ลบไม่ได้ บอกชื่อ schema ที่ค้าง', told, ['ลบ S ไม่ได้ (55006) ลบเองได้ใน Neon']);

  // error จากในทรานแซกชันต้องมี code ติดมา ไม่งั้น store ไม่ลองใหม่
  let clash = 1;
  const busy = fake({ stop: (text) => (/insert into identities/.test(text) && clash-- > 0 ? err('23505') : null) });
  await withTestSchema(busy.sql, async (query) => {
    const tries = await outcome(createStore(query).loginUser({ provider: 'google', subject: 'x', email: null }));
    check('Neon: ชนกัน (23505) แล้ว store ลองใหม่เอง', [tries, busy.sent.flat().filter((t) => /insert into identities/.test(t)).length], ['ok', 2]);
  });
}

/* ---------- ฐานข้อมูลจริงหรือ PGlite ---------- */

// ข้อทดสอบทั้งหมดรับ query จากตรงนี้
async function connect(url, run) {
  console.log(`ฐานข้อมูล: ${url ? 'Neon' : 'PGlite'}`);
  if (url) {
    const { neon } = await import('@neondatabase/serverless');
    await withTestSchema(neon(url), run);
    return;
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const db = new PGlite();
  try { await run(async (text, params) => (await db.query(text, params)).rows); } finally { await db.close(); }
}

const BIRTH = { day: 15, month: 8, year: 1990, hour: 14, minute: 30, gender: 'female', country: 'ไทย', city: 'กรุงเทพมหานคร', longitude: null, zone: null, solar: true, lateZi: 'next' };
// ค่าที่ชวนพลาด: เที่ยงคืน, ไม่รู้เวลา, พิกัดติดลบหรือเป็นศูนย์
const MIDNIGHT = { ...BIRTH, hour: 0, minute: 0 };
const NO_TIME = { ...BIRTH, hour: null, minute: null, city: null, longitude: -74.006, zone: -5, solar: false, lateZi: 'same' };
const ZERO = { ...BIRTH, city: null, longitude: 0, zone: 0 };
const input = (self, nickname, more = {}) => ({ self, nickname, relation: self ? null : 'friend', mbti: null, birth: BIRTH, ...more });
const other = (n, more) => input(false, `คนที่ ${n}`, more);
const me = input(true, 'ฉัน', { mbti: 'INTJ' });
const G = { provider: 'google', subject: 'sub-a', email: 'a@x.test' };
const uid = async (subject) => s.loginUser({ provider: 'google', subject, email: `${subject}@x.test` });
let query, s;
const count = async (text, params) => (await query(`select count(*)::int as n from ${text}`, params))[0].n;
const code = (p) => p.then(() => 'ok', (e) => e.code);

await connect(process.env.TEST_DATABASE_URL, async (run) => {
  query = run;
  await applySchema(query);
  await applySchema(query);
  s = createStore(query);

  const indexes = await query('select indexname from pg_indexes where schemaname = current_schema()', []);
  check('มีดัชนีสำหรับลบตามผู้ใช้', ['identities', 'sessions'].filter((t) => indexes.some((r) => r.indexname === `${t}_user_id_idx`)), ['identities', 'sessions']);

  // ผู้ใช้
  const a = await s.loginUser(G);
  check('เข้าซ้ำได้คนเดิม', a === await s.loginUser({ ...G, email: 'new@x.test' }), true);
  check('อัปเดตอีเมล', (await s.getMe(a)).email, 'new@x.test');
  const NEW = { provider: 'google', subject: 'sub-new', email: null };
  check('เข้าครั้งแรกพร้อมกันได้คนเดียว', new Set(await Promise.all([1, 2, 3].map(() => s.loginUser(NEW)))).size, 1);
  check('ไม่มีอีเมลก็เข้าได้', (await s.getMe(await s.loginUser(NEW))).email, null);
  check('ไม่พบผู้ใช้', await s.getMe(randomUUID()), null);
  const b = await uid('sub-b');
  check('คนละบัญชีคนละผู้ใช้', a === b, false);
  check('ยังไม่ยินยอม ยังไม่มีคน', await s.getMe(b), { email: 'sub-b@x.test', consented: false, people: [] });

  // เก็บคน
  const many = await Promise.all([1, 2, 3, 4, 5, 6, 7].map((n) => s.addPerson(a, other(n))));
  check('ส่งพร้อมกันเก็บได้แค่ 5', [many.filter((r) => r.person).length, many.filter((r) => r.error === 'full').length], [5, 2]);
  check('เก็บแล้วถือว่ายินยอม', (await s.getMe(a)).consented, true);
  const first = await s.addPerson(a, me);
  check('ตัวเองมีได้ 1', [!!first.person, (await s.addPerson(a, me)).error], [true, 'has_self']);
  const selfId = first.person.id;
  const full = await s.getMe(a);
  check('ตัวเองอยู่แรก', [full.people.length, full.people[0]], [6, { id: selfId, ...me }]);
  const thirdId = full.people[3].id;
  await s.dropPerson(a, thirdId);
  check('ลบแล้วเพิ่มใหม่ได้', !!(await s.addPerson(a, other(8))).person, true);

  // แทนที่และแก้
  const me2 = input(true, 'ฉันใหม่', { birth: NO_TIME });
  const replaced = await s.replaceSelf(a, me2);
  check('แทนที่ดวงตัวเอง id เดิม', replaced.person.id, selfId);
  check('แทนที่แล้วข้อมูลใหม่ MBTI ที่ไม่ใส่หายไป', (await s.getMe(a)).people[0], { id: selfId, ...me2 });
  check('ยังไม่มีดวงตัวเองก็แทนที่ได้', (await s.replaceSelf(b, me)).person, (await s.getMe(b)).people[0]);
  check('แทนที่นับเป็นการยินยอม', (await s.getMe(b)).consented, true);
  await s.dropPerson(b, (await s.getMe(b)).people[0].id);

  const idOfA = (await s.getMe(a)).people[1].id;
  const before = (await s.getMe(a)).people[1];
  const edit = { nickname: 'แม่', relation: 'family', mbti: 'ENFP' };
  check('แก้คนของคนอื่นไม่ได้', await s.editPerson(b, idOfA, edit), null);
  check('ไม่มีอะไรเปลี่ยน', (await s.getMe(a)).people[1], before);
  check('แก้คนของตัวเอง', await s.editPerson(a, idOfA, edit), { ...before, ...edit });
  check('แก้แล้วเปิดใหม่ยังอยู่', (await s.getMe(a)).people[1], { ...before, ...edit });
  check('เปลี่ยน MBTI', (await s.editPerson(a, idOfA, { ...edit, mbti: 'ISTP' })).mbti, 'ISTP');
  await s.editPerson(a, idOfA, { ...edit, mbti: null });
  check('เอา MBTI ออก', (await s.getMe(a)).people[1].mbti, null);
  check('ดวงตัวเองไม่มีความสัมพันธ์', (await s.editPerson(a, selfId, edit)).relation, null);
  const unsaid = { ...edit, relation: null };
  check('ไม่ส่งความสัมพันธ์คงของเดิม', [(await s.editPerson(a, idOfA, unsaid)).relation, (await s.getMe(a)).people[1].relation], ['family', 'family']);
  check('ดวงตัวเองยังเป็น null', (await s.editPerson(a, selfId, unsaid)).relation, null);
  await s.dropPerson(b, idOfA);
  check('ลบคนของคนอื่นไม่มีผล', (await s.getMe(a)).people.length, 6);

  // ชนิดข้อมูลกลับมาเหมือนที่เก็บ
  const c = await uid('sub-c');
  for (const [name, birth] of [['เที่ยงคืน', MIDNIGHT], ['ไม่รู้เวลา พิกัดติดลบ', NO_TIME], ['พิกัดศูนย์', ZERO]]) {
    const { person } = await s.addPerson(c, input(false, name, { mbti: 'ESFJ', birth }));
    const saved = (await s.getMe(c)).people.find((p) => p.id === person.id);
    check(`${name}: เก็บแล้วเปิดกลับมาเหมือนเดิม`, [person.birth, saved.birth, saved.mbti], [birth, birth, 'ESFJ']);
  }

  // session
  const expires = Date.now() + 90 * 86400000, hash = 'hash-1';
  await s.addSession({ hash, userId: a, expires });
  check('อ่าน session ได้', await s.getSession(hash, Date.now()), { userId: a, expires });
  check('session หมดอายุ', await s.getSession(hash, expires + 1), null);
  check('ไม่มี session นี้', await s.getSession('no-such', Date.now()), null);
  await s.extendSession(hash, expires + 86400000);
  check('ต่ออายุ session', await s.getSession(hash, expires + 1), { userId: a, expires: expires + 86400000 });
  await s.addSession({ hash: 'hash-2', userId: a, expires });
  await s.dropSession('hash-2');
  check('ออกจากระบบลบเฉพาะ session นั้น', [await s.getSession('hash-2', Date.now()), !!await s.getSession(hash, Date.now())], [null, true]);
  await s.addSession({ hash: 'old', userId: b, expires: Date.now() - 1000 });
  await s.loginUser(G);
  check('เข้าสู่ระบบแล้วลบ session ที่หมดอายุ', [await count("sessions where hash = 'old'"), await count('sessions where hash = $1', [hash])], [0, 1]);

  // ชนกันกลางทาง: โยน 23505 หนึ่งครั้งแบบที่คำขอคู่แข่งทำ ต้องลองใหม่เอง
  const collide = (times, error = '23505') => createStore(async (text, params) => {
    if (times > 0 && /insert into (identities|people)/.test(text)) { times--; throw Object.assign(new Error('ชน'), { code: error }); }
    return query(text, params);
  });
  check('เข้าสู่ระบบชนกันแล้วลองใหม่', await collide(1).loginUser(G), a);
  const d = await uid('sub-d');
  check('เก็บคนชนกันแล้วลองใหม่', !!(await collide(MAX_OTHERS).addPerson(d, other(1))).person, true);
  check('error อื่นไม่ลองใหม่', await code(collide(1, '08006').addPerson(d, other(2))), '08006');

  // ลบบัญชี
  const ids = (await s.getMe(a)).people.map((p) => p.id);
  await s.editPerson(a, ids[1], edit);
  const rowsLeft = async (userId) => await count('users where id = $1', [userId])
    + await count('identities where user_id = $1', [userId])
    + await count('sessions where user_id = $1', [userId])
    + await count('people where user_id = $1', [userId])
    + await count(`person_tests where person_id in (${ids.map((_, i) => `$${i + 1}`).join()})`, ids);
  check('ก่อนลบมีข้อมูลอยู่', await rowsLeft(a) > 8, true);
  await s.dropUser(a);
  check('ลบบัญชีแล้วไม่เหลือ', await rowsLeft(a), 0);
  check('บัญชีอื่นไม่โดน', (await s.getMe(c)).people.length, 3);

  // คำสั่งที่เจ้าของคัดลอกจากคู่มือไปรันเองเมื่อมีคนขอให้ลบ (โค้ดที่เผยแพร่ไม่มีโฟลเดอร์ docs จึงข้าม)
  const GUIDE = new URL('../docs/setup/membership-setup.md', import.meta.url);
  if (existsSync(GUIDE)) {
    const guide = readFileSync(GUIDE, 'utf8');
    const steps = [...guide.matchAll(/^(\d+)\. /gm)].map((m) => Number(m[1]));
    check('คู่มือ: เลขข้อเรียงต่อกัน', steps, steps.map((_, i) => i + 1));
    const refs = [...guide.matchAll(/ข้อ (\d+)(?: (?:ถึง|และ) (\d+))?/g)].flatMap((m) => m.slice(1).filter(Boolean).map(Number));
    check('คู่มือ: ข้อที่อ้างถึงมีจริง', [refs.length > 20, refs.filter((n) => n < 1 || n > steps.length)], [true, []]);

    const blocks = [...guide.matchAll(/```sql\n([\s\S]*?)```/g)].map((m) => m[1].trim());
    check('คู่มือ: หาบัญชี ลบบัญชี หาดวง ลบดวง', blocks.map((t) => t.split(/\s/)[0]), ['select', 'delete', 'select', 'delete']);
    const [findAccount, dropAccount, findChart, dropChart] = blocks;
    // แก้แบบที่คู่มือบอก: เปลี่ยนเฉพาะข้อความระหว่าง ' ' ตามลำดับ
    const put = (text, ...with_) => { const list = [...with_]; return query(text.replace(/'[^']*'/g, () => `'${list.shift()}'`), []); };
    const size = async () => [await count('users'), await count('people')];

    const e = await uid('sub-e'), f = await uid('sub-f');
    const born = (more) => ({ mbti: 'INTJ', birth: { ...BIRTH, ...more } });
    await s.addPerson(e, input(true, 'เมย์', born()));
    const target = (await s.addPerson(e, input(false, 'Nan', born()))).person;
    await s.addPerson(e, input(false, 'คนละชื่อ', born()));
    await s.addPerson(e, input(false, 'Nan', born({ day: 16 })));
    await s.addPerson(f, input(true, 'nan', born())); // ดวงของเจ้าของบัญชีเอง ไม่ใช่ดวงที่คนอื่นเก็บ
    await s.addSession({ hash: 'e-1', userId: e, expires });
    await s.addSession({ hash: 'f-1', userId: f, expires });

    const start = await size();
    const raw = [];
    for (const text of blocks) raw.push(await code(query(text, [])));
    check('คู่มือ: วางโดยไม่แก้ ลบอะไรไม่ได้', [raw, await size()], [['ok', '22P02', '22P02', '22P02'], start]);
    const drops = blocks.filter((t) => /delete/i.test(t));
    check('คู่มือ: คำสั่งลบใช้รหัสของแถวเท่านั้น', drops.map((t) => [/^delete from (users|people)\s+where id = '[^']+'( and slot > 0)?\s+returning id;$/.test(t), /\b(day|month|year|nickname|email)\b/.test(t)]), [[true, false], [true, false]]);

    const charts = await put(findChart, 15, 8, 2533, ' nan ');
    check('คู่มือ: หาดวงด้วยวันเกิดกับชื่อเล่น ได้แถวเดียว', charts.map((r) => [r.chart_id, r.nickname]), [[target.id, 'Nan']]);
    check('คู่มือ: ผลที่เห็นไม่บอกว่าใครเก็บ', Object.keys(charts[0]).filter((k) => /user|email|account/.test(k)), []);
    check('คู่มือ: ชื่อเล่นไม่ตรง ไม่พบ', (await put(findChart, 15, 8, 2533, 'ไม่มี')).length, 0);
    const selfE = (await s.getMe(e)).people[0].id;
    check('คู่มือ: คำสั่งลบดวงไม่ลบดวงของเจ้าของบัญชี', [await put(dropChart, selfE), await size()], [[], start]);
    const kept = (await s.getMe(e)).people.filter((p) => p.id !== target.id);
    check('คู่มือ: ลบดวงได้เฉพาะดวงนั้น', [await put(dropChart, target.id), (await s.getMe(e)).people, await size(), await count('person_tests where person_id = $1', [target.id])],
      [[{ id: target.id }], kept, [start[0], start[1] - 1], 0]);

    const accounts = await put(findAccount, ' SUB-E@x.test ');
    check('คู่มือ: หาบัญชีจากอีเมล', accounts.map((r) => [r.account_id, r.email, Number(r.charts)]), [[e, 'sub-e@x.test', 3]]);
    const gone = kept.map((p) => p.id), others = await s.getMe(f);
    const left = async () => [await count('users where id = $1', [e]), await count('identities where user_id = $1', [e]), await count('sessions where user_id = $1', [e]),
      await count('people where user_id = $1', [e]), await count('person_tests where person_id in ($1, $2, $3)', gone)];
    check('คู่มือ: ก่อนลบบัญชีมีข้อมูลทุกตาราง', await left(), [1, 1, 1, 3, 3]);
    check('คู่มือ: ลบบัญชีแล้วไม่เหลือสักตาราง บัญชีอื่นอยู่ครบ', [await put(dropAccount, e), await left(), await s.getMe(f), await count("sessions where hash = 'f-1'"), (await put(findAccount, 'sub-e@x.test')).length],
      [[{ id: e }], [0, 0, 0, 0, 0], others, 1, 0]);
  }

  // ฐานข้อมูลบังคับจำนวนเอง
  const rawInsert = (userId, slot) => code(query(
    `insert into people (id, user_id, slot, nickname, day, month, year, gender, country, solar, late_zi)
     values ($1, $2, $3, 'x', 1, 1, 2000, 'male', 'ไทย', true, 'next')`, [randomUUID(), userId, slot]));
  check('MAX_OTHERS ตรงกับ schema', [await rawInsert(b, MAX_OTHERS), await rawInsert(b, MAX_OTHERS + 1)], ['ok', '23514']); // rawInsert คืนรหัส error ของ Postgres
  check('ช่องเดียวกันใส่ซ้ำไม่ได้', await rawInsert(b, MAX_OTHERS), '23505');
});
console.log(failed ? `ไม่ผ่าน ${failed} ข้อ` : 'ผ่านทั้งหมด');
process.exit(failed ? 1 : 0);
