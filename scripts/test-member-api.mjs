// ทดสอบระบบสมาชิกฝั่ง API ใน Node (เพิ่มหัวข้อใหม่ต่อท้าย ก่อนสรุปผล)
// ใช้: node scripts/test-member-api.mjs
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { generateKeyPair } from 'jose';
import { toSaved, fromSaved, RELATIONS, NICK_MAX } from '../src/member/birth.js';
import { cleanPerson, cleanEdit, isId } from '../server/validate.js';
import { readCookies, safeNext } from '../server/http.js';
import { GOOGLE, createGoogle } from '../server/google.js';
import { createSessions } from '../server/session.js';
import { createApp } from '../server/app.js';
import { startDev } from './member-dev.mjs';
import { chartOf } from '../src/bazi/engine.js';
import { PLACES, OTHER } from '../src/bazi/places.js';

let failed = 0;
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`  ${ok ? 'OK  ' : 'FAIL'} ${name}${ok ? '' : ` ได้ ${JSON.stringify(got)} ควรเป็น ${JSON.stringify(want)}`}`);
};

/* ---------- ตรวจข้อมูลและแปลงวันเกิด ---------- */

// ค่าฟอร์มแบบที่ form.js ฝาก ช่องที่ไม่ได้ใช้เป็นค่าว่าง (ลำดับช่องตาม FIELDS)
const BANGKOK = {
  bzCountry: 'ไทย', bzCity: '0', bzLon: '', bzZone: '', bzDay: '15', bzMonth: '8', bzYear: '1990',
  bzHour: '14', bzMinute: '30', bzNoTime: false, bzSolar: true, bzLate: true, gender: 'female',
};
const NO_TIME = { ...BANGKOK, bzHour: '', bzMinute: '', bzNoTime: true, gender: 'male' };
const NEW_YORK = { ...BANGKOK, bzCountry: 'สหรัฐอเมริกา', bzCity: '0', bzDay: '3', bzMonth: '2', bzHour: '0', bzMinute: '0' };
const OTHER_PLACE = { ...BANGKOK, bzCountry: OTHER, bzCity: '', bzLon: '151.5', bzZone: '10' };
// ลำดับเมืองไม่ใช่ 0 และคนละเขตเวลากับเมืองลำดับ 0 (ชิคาโก กับ นิวยอร์ก)
const CHICAGO = { ...NEW_YORK, bzCity: '3' };
const LATE_SAME_DAY = { ...BANGKOK, bzHour: '23', bzMinute: '45', bzLate: false };

// เสาที่หน้าเว็บคำนวณจากค่าฟอร์ม (ขั้นตอนเดียวกับ readForm และ toBirth ใน form.js ซึ่ง import ใน Node ไม่ได้)
const pillarsOf = (s) => {
  const place = s.bzCountry === OTHER
    ? { longitude: Number(s.bzLon), zone: Number(s.bzZone) * 60 }
    : PLACES[s.bzCountry][Number(s.bzCity)];
  const knowTime = !s.bzNoTime;
  return chartOf({
    day: Number(s.bzDay), month: Number(s.bzMonth), year: Number(s.bzYear),
    hour: knowTime ? Number(s.bzHour) : 12, minute: knowTime ? Number(s.bzMinute) : 0,
    knowTime, gender: s.gender, solar: s.bzSolar, lateZi: s.bzLate ? 'next' : 'same',
    longitude: place.longitude, zone: place.zone,
  }).pillars;
};

const person = (birth) => ({ self: false, nickname: 'แม่', relation: 'family', mbti: null, birth });
const P = person(toSaved(BANGKOK));

for (const [name, snap] of Object.entries({
  กรุงเทพ: BANGKOK, ไม่รู้เวลา: NO_TIME, นิวยอร์ก: NEW_YORK, ชิคาโก: CHICAGO,
  พิกัดศูนย์: { ...OTHER_PLACE, bzLon: '0', bzZone: '0' }, พิกัดติดลบ: { ...OTHER_PLACE, bzLon: '-74.01', bzZone: '-5' },
  หลังห้าทุ่มนับวันเดิม: LATE_SAME_DAY,
})) {
  check(`ไปกลับ ${name}`, fromSaved(toSaved(snap)), snap);
  // ผ่านการตรวจของเซิร์ฟเวอร์แล้วเปิดกลับมาต้องได้เสาเดิมทุกต้น
  const cleaned = cleanPerson(person(toSaved(snap))).value;
  check(`เสาเท่าเดิม ${name}`, cleaned && pillarsOf(fromSaved(cleaned.birth)), pillarsOf(snap));
}

check('รูปที่เก็บ', toSaved(BANGKOK), { day: 15, month: 8, year: 1990, hour: 14, minute: 30, gender: 'female', country: 'ไทย', city: 'กรุงเทพมหานคร', longitude: null, zone: null, solar: true, lateZi: 'next' });
check('ไม่รู้เวลา', [toSaved(NO_TIME).hour, toSaved(NO_TIME).minute], [null, null]);
check('เวลาที่ค้างในช่องไม่ถูกเก็บ', toSaved({ ...NO_TIME, bzHour: '9', bzMinute: '5' }), toSaved(NO_TIME));
check('พิกัดที่ค้างในช่องไม่ถูกเก็บ', toSaved({ ...BANGKOK, bzLon: '-74.01', bzZone: '-5' }), toSaved(BANGKOK));
check('เมืองที่ค้างในช่องไม่ถูกเก็บ', toSaved({ ...OTHER_PLACE, bzCity: '3' }), toSaved(OTHER_PLACE));
check('ช่องพิกัดว่างไม่กลายเป็นศูนย์', [toSaved({ ...OTHER_PLACE, bzLon: '', bzZone: '' }).longitude, toSaved({ ...OTHER_PLACE, bzLon: '', bzZone: '' }).zone], [null, null]);
check('ไม่มีเมืองนี้', fromSaved({ ...toSaved(BANGKOK), city: 'ไม่มีจริง' }), null);
check('ไม่มีประเทศนี้', fromSaved({ ...toSaved(BANGKOK), country: 'ไม่มีจริง' }), null);
check('ความสัมพันธ์', RELATIONS.map((r) => r[0]), ['partner', 'family', 'friend', 'work', 'other']);
check('ความยาวชื่อสูงสุด', NICK_MAX, 30);

// ชื่อเล่น
check('ชื่อเล่นตัดช่องว่าง', cleanPerson({ ...P, nickname: '  แม่ ' }).value.nickname, 'แม่');
check('ชื่อมีแท็กเก็บตรงตัว', cleanPerson({ ...P, nickname: '<b>x</b>' }).value.nickname, '<b>x</b>');
const nickOk = (nickname) => cleanPerson({ ...P, nickname }).value?.nickname === nickname;
check('สระวรรณยุกต์ซ้อนนับเป็นตัวเดียว', [nickOk('ที่'.repeat(30)), nickOk('ที่'.repeat(31))], [true, false]);
check('emoji นับเป็นตัวเดียว', [nickOk('😀'.repeat(30)), nickOk('😀'.repeat(31))], [true, false]);
check('จำกัด 200 code unit', [nickOk('a' + '\u0301'.repeat(199)), nickOk('a' + '\u0301'.repeat(200))], [true, false]);

check('ชื่อที่มีตัวมองเห็นรับได้', ['👨\u200D👩\u200D👧', '🏳\uFE0F\u200D🌈', '❤\uFE0F', 'น้ำ', 'ปู่', 'a\u200Db'].map(nickOk), [true, true, true, true, true, true]);

// คืนเฉพาะช่องที่รู้จัก ตัวเองไม่มีความสัมพันธ์
check('ตัดช่องที่ไม่รู้จัก', cleanPerson({ ...P, id: 'x', user_id: 'y', birth: { ...P.birth, extra: 1 } }), { value: P });
check('ตัวเองไม่มีความสัมพันธ์', cleanPerson({ ...P, self: true, relation: 'boss' }).value.relation, null);
check('MBTI ถูกต้อง', cleanPerson({ ...P, mbti: 'INTJ' }).value.mbti, 'INTJ');
check('เมืองรู้จักทิ้งพิกัดที่ส่งมา', cleanPerson(person({ ...P.birth, longitude: 500, zone: 99 })).value.birth, P.birth);
check('ระบุเองทิ้งชื่อเมืองที่ส่งมา', cleanPerson(person({ ...toSaved(OTHER_PLACE), city: 'x' })).value.birth, toSaved(OTHER_PLACE));

// วันเกิดอย่างน้อยพรุ่งนี้ยังรับ (เขตเวลาต่างกัน)
const NOW = Date.UTC(2026, 5, 15, 12);
const on = (year, month, day) => cleanPerson(person({ ...P.birth, year, month, day }), NOW).field ?? 'ok';
check('วันที่ตามนาฬิกา', [on(2026, 6, 15), on(2026, 6, 16), on(2026, 6, 17), on(1900, 1, 1)], ['ok', 'ok', 'birth', 'ok']);

const birth = (more) => ({ birth: { ...P.birth, ...more } });
const abroad = (more) => ({ birth: { ...toSaved(OTHER_PLACE), ...more } });
const soon = new Date(Date.now() + 2 * 86400000);
const BAD = [
  ['ชื่อว่าง', { nickname: '   ' }, 'nickname'],
  ['ชื่อไม่ใช่ข้อความ', { nickname: 5 }, 'nickname'],
  ['ชื่อ 31 ตัวอักษร', { nickname: 'ก'.repeat(31) }, 'nickname'],
  ['ชื่อมีขึ้นบรรทัดใหม่', { nickname: 'แม่\nพ่อ' }, 'nickname'],
  ['ชื่อเป็น zero width space', { nickname: '\u200B' }, 'nickname'],
  ['ชื่อมีแต่ตัวเชื่อม', { nickname: '\u200D\u200D' }, 'nickname'],
  ['ชื่อเป็นตัวเติมฮันกึล', { nickname: '\u3164' }, 'nickname'],
  ['ชื่อเป็นช่องอักษรเบรลล์ว่าง', { nickname: '\u2800' }, 'nickname'],
  ['ชื่อมีตัวกลับทิศข้อความ', { nickname: 'a\u202Eb' }, 'nickname'],
  ['ชื่อมีตัวแยกทิศข้อความ', { nickname: '\u2066a\u2069' }, 'nickname'],
  ['ชื่อมี surrogate ครึ่งหน้า', { nickname: 'a\uD800' }, 'nickname'],
  ['ชื่อมี surrogate ครึ่งหลัง', { nickname: '\uDC00a' }, 'nickname'],
  ['ความสัมพันธ์ไม่รู้จัก', { relation: 'boss' }, 'relation'],
  ['คนอื่นไม่มีความสัมพันธ์', { relation: null }, 'relation'],
  ['MBTI ไม่มีจริง', { mbti: 'ABCD' }, 'mbti'],
  ['ไม่มีวันเกิด', { birth: null }, 'birth'],
  ['31 ก.พ.', birth({ day: 31, month: 2 }), 'birth'],
  ['ปี 1899', birth({ year: 1899 }), 'birth'],
  ['พรุ่งนี้+2', birth({ year: soon.getUTCFullYear(), month: soon.getUTCMonth() + 1, day: soon.getUTCDate() }), 'birth'],
  ['วันเป็นข้อความ', birth({ day: '15' }), 'birth'],
  ['ชั่วโมง 24', birth({ hour: 24 }), 'birth'],
  ['นาที 60', birth({ minute: 60 }), 'birth'],
  ['มีชั่วโมงไม่มีนาที', birth({ minute: null }), 'birth'],
  ['มีนาทีไม่มีชั่วโมง', birth({ hour: null }), 'birth'],
  ['ประเทศนอกรายการ', birth({ country: 'ดาวอังคาร' }), 'birth'],
  ['ประเทศเป็นชื่อ property', birth({ country: 'constructor' }), 'birth'],
  ['ประเทศเป็น array', birth({ country: ['ไทย'] }), 'birth'],
  ['ประเทศเป็น object ที่แปลงเป็นข้อความไม่ได้', birth({ country: { toString: null } }), 'birth'],
  ['เมืองเป็น array', birth({ city: [P.birth.city] }), 'birth'],
  ['เมืองนอกรายการ', birth({ city: 'ไม่มีจริง' }), 'birth'],
  ['ลองจิจูด 181', abroad({ longitude: 181 }), 'birth'],
  ['ไม่มีลองจิจูด', abroad({ longitude: null }), 'birth'],
  ['เขตเวลา 15', abroad({ zone: 15 }), 'birth'],
  ['เขตเวลา -13', abroad({ zone: -13 }), 'birth'],
  ['เพศไม่รู้จัก', birth({ gender: 'x' }), 'birth'],
  ['solar ไม่ใช่ boolean', birth({ solar: 'true' }), 'birth'],
  ['lateZi ไม่รู้จัก', birth({ lateZi: 'x' }), 'birth'],
];
for (const [name, more, field] of BAD) check(name, cleanPerson({ ...P, ...more }), { field });
check('body ว่าง', cleanPerson(null), { field: 'nickname' });

// แก้ไขและ id
const ID = '3f2b8c1e-9d4a-4e7b-a1c2-5f6e7d8c9b0a';
const E = { id: ID, nickname: ' พ่อ ', relation: 'family', mbti: 'ISFP' };
check('แก้ไข', cleanEdit({ ...E, birth: {}, self: true }), { value: { ...E, nickname: 'พ่อ' } });
check('แก้ตัวเองไม่ส่งความสัมพันธ์', cleanEdit({ id: ID, nickname: 'ฉัน', mbti: null }), { value: { id: ID, nickname: 'ฉัน', relation: null, mbti: null } });
// ไม่ส่ง mbti ต้องไม่กลายเป็นการลบของเดิม
check('แก้ไข: ไม่มีช่อง mbti', cleanEdit({ id: ID, nickname: 'ฉัน' }), { field: 'mbti' });
for (const [name, more, field] of [
  ['id ไม่ใช่ uuid', { id: '1' }, 'id'], ['ชื่อว่าง', { nickname: '' }, 'nickname'],
  ['ความสัมพันธ์ไม่รู้จัก', { relation: 'boss' }, 'relation'], ['MBTI ไม่มีจริง', { mbti: 'ABCD' }, 'mbti'],
]) check(`แก้ไข: ${name}`, cleanEdit({ ...E, ...more }), { field });
check('isId', [isId(ID), isId(ID.toUpperCase()), isId(`${ID}x`), isId([ID]), isId(undefined)], [true, true, false, false, false]);

/* ---------- เข้าสู่ระบบ ---------- */

const ORIGIN = 'http://localhost:4999'; // ไม่มีเซิร์ฟเวอร์จริง ทุกอย่างอยู่ในโปรเซสนี้
const SESSION = '__Host-dc_session', OAUTH = '__Host-dc_oauth';
const DAY = 86400000;
const sha = (text, encoding = 'hex') => createHash('sha256').update(text).digest(encoding);

// ข้อทดสอบต้องไม่ออกเน็ต และเก็บทุกอย่างที่ถูก log ไว้ตรวจ
const netFetch = globalThis.fetch; // ใช้กับเซิร์ฟเวอร์ในเครื่องที่ข้อทดสอบเปิดเองเท่านั้น
globalThis.fetch = async () => { throw new Error('ห้ามออกเน็ตระหว่างทดสอบ'); };
const logs = [], allLogs = [], secrets = new Set();
console.error = (...args) => { logs.push(args); allLogs.push(args); };
const logged = () => logs.splice(0).map((args) => args.join(' '));

const dev = await startDev({ origin: ORIGIN });
const count = async (table) => (await dev.query(`select count(*)::int as n from ${table}`, []))[0].n;

const cookiesOf = (res) => Object.fromEntries(res.headers.getSetCookie().map((line) => {
  const [pair, ...attrs] = line.split('; ');
  const at = pair.indexOf('=');
  return [pair.slice(0, at), { value: pair.slice(at + 1), attrs: attrs.sort().join('; ') }];
}));
const attrs = (maxAge, http = true) => [...(http ? ['HttpOnly'] : []), `Max-Age=${maxAge}`, 'Path=/', 'SameSite=Lax', 'Secure'].join('; ');
const CLEARED = { [SESSION]: { value: '', attrs: attrs(0) }, dc_in: { value: '', attrs: attrs(0, false) } };
const where = (res) => [res.status, res.headers.get('location')];

const answers = [];
async function send(url, { method = 'GET', cookie, headers = {}, body, handle = dev.handle } = {}) {
  const duplex = body instanceof ReadableStream ? 'half' : undefined; // fetch บังคับเมื่อ body เป็น stream
  const res = await handle(new Request(new URL(url, ORIGIN), { method, body, duplex, headers: { ...headers, ...(cookie && { cookie }) } }));
  if (!new URL(url, ORIGIN).pathname.startsWith('/fake-google/')) answers.push(res.headers.get('cache-control'));
  return res;
}
// ไป Google แล้วได้ลิงก์ขากลับพร้อม cookie ของความพยายามนี้
async function begin(next, handle) {
  const start = await send(`/api/auth/login/${next === undefined ? '' : `?next=${encodeURIComponent(next)}`}`, { handle });
  const oauth = cookiesOf(start)[OAUTH];
  const back = (await send(start.headers.get('location'))).headers.get('location');
  secrets.add(new URL(back).searchParams.get('code')).add(oauth.value);
  for (const part of oauth.value.split('.')) secrets.add(part);
  return { start, oauth, back, cookie: `${OAUTH}=${oauth.value}` };
}
async function login(next, handle) {
  const step = await begin(next, handle);
  const res = await send(step.back, { cookie: step.cookie, handle });
  const token = cookiesOf(res)[SESSION]?.value;
  if (token) secrets.add(token);
  return { ...step, res, token };
}

// ขาไป
{
  const { start, oauth } = await begin('/full-bazi-chart/');
  const to = new URL(start.headers.get('location')), q = Object.fromEntries(to.searchParams);
  check('login ไป Google', [start.status, to.origin + to.pathname], [302, `${ORIGIN}/fake-google/authorize`]);
  check('login ส่งเฉพาะค่าที่ต้องใช้', Object.keys(q).sort(), ['client_id', 'code_challenge', 'code_challenge_method', 'nonce', 'prompt', 'redirect_uri', 'response_type', 'scope', 'state']);
  check('login ค่าคงที่', [q.scope, q.response_type, q.code_challenge_method, q.redirect_uri], ['openid email', 'code', 'S256', `${ORIGIN}/api/auth/callback/`]);
  const [state, nonce, verifier] = oauth.value.split('.');
  check('login ค่าตรงกับ cookie', [q.state, q.nonce, q.code_challenge], [state, nonce, sha(verifier, 'base64url')]);
  check('login ค่าสุ่มยาวพอและไม่ซ้ำกัน', [[state, nonce, verifier].every((v) => /^[\w-]{43}$/.test(v)), new Set([state, nonce, verifier]).size], [true, 3]);
  check('cookie ระหว่างเข้าสู่ระบบ', oauth.attrs, attrs(600));
  check('login แต่ละครั้งได้ค่าใหม่', (await begin()).oauth.value === oauth.value, false);
  // คนละโฮสต์กับ origin: cookie จะตั้งผิดโฮสต์ จึงพาไป origin ก่อนหนึ่งครั้ง
  const canon = (next) => `${ORIGIN}/api/auth/login/?next=${encodeURIComponent(next)}&canonical=1`;
  const odd = await send('https://evil.test/api/auth/login?next=%2Fmatrix%2F%3Fa%3D1');
  check('โฮสต์อื่นพาไป origin', [where(odd), odd.headers.getSetCookie()], [[302, canon('/matrix/?a=1')], []]);
  check('next ที่พาออกนอกเว็บไม่ติดไปด้วย', where(await send('https://evil.test/api/auth/login/?next=//evil.test')), [302, canon('/me/')]);
  check('เทียบ Host header ด้วย', where(await send('/api/auth/login/', { headers: { host: '127.0.0.1:4999' } })), [302, canon('/me/')]);
  // พร็อกซีที่ไม่เคยบอกโฮสต์จริงต้องไม่วนซ้ำ และลิงก์ยังสร้างจาก origin
  const again = await send(canon('/me/').replace(ORIGIN, 'https://evil.test'));
  check('ไม่วนซ้ำและไม่ใช้โฮสต์จากคำขอ', [again.status, new URL(again.headers.get('location')).searchParams.get('redirect_uri'), !!cookiesOf(again)[OAUTH]], [302, `${ORIGIN}/api/auth/callback/`, true]);
}

// ไปกลับครบ
{
  const { res, token } = await login('/full-bazi-chart/?a=1&b=ก');
  const set = cookiesOf(res);
  check('กลับหน้าเดิม', where(res), [302, `${ORIGIN}/full-bazi-chart/?a=1&b=%E0%B8%81`]);
  check('token สุ่ม 32 ไบต์', /^[\w-]{43}$/.test(token), true);
  check('cookie หลังเข้าสู่ระบบ', set, {
    [SESSION]: { value: token, attrs: attrs(7776000) },
    dc_in: { value: '1', attrs: attrs(7776000, false) },
    [OAUTH]: { value: '', attrs: attrs(0) },
  });
  const rows = await dev.query('select * from sessions', []);
  check('ฐานข้อมูลมีแค่ค่าแฮช', [rows.length, rows[0].hash, JSON.stringify(rows).includes(token)], [1, sha(token), false]);
  check('session อายุ 90 วัน', Math.abs(rows[0].expires_at - Date.now() - 90 * DAY) < 60000, true);
  check('เก็บบัญชีจาก Google', await dev.query('select provider, subject, email from identities', []), [{ provider: 'google', subject: dev.google.subject, email: dev.google.email }]);

  // บัญชีเดิมเปลี่ยนอีเมล และอีกบัญชี
  dev.google.email = 'changed@x.test';
  await login();
  dev.google.subject = 'someone-else';
  await login();
  check('จำคนด้วย sub ไม่ใช่อีเมล', [await count('users'), await count('sessions')], [2, 3]);
  dev.google.email = undefined;
  check('ไม่มีอีเมลก็เข้าได้', !!(await login()).token, true);
  await dev.reset();
  check('reset ล้างทุกอย่าง', [await count('users'), await count('sessions'), dev.google.subject !== 'someone-else'], [0, 0, true]);
}

// หน้าที่จะพากลับ
for (const [next, want] of [
  [undefined, '/me/'], ['', '/me/'], ['/', '/'], ['/me/?a=1', '/me/?a=1'], ['/me/#x', '/me/'], ['/assets/x.js', '/assets/x.js'],
  ['//evil.test', '/me/'], ['/\\evil.test', '/me/'], ['\\\\evil.test', '/me/'], ['https://evil.test', '/me/'], ['javascript:alert(1)', '/me/'], ['evil.test', '/me/'],
  ['/\t/evil.test', '/me/'], ['/\n/evil.test', '/me/'], [' //evil.test', '/me/'], ['/me/\r\nSet-Cookie: a=b', '/me/'], ['/me/\u0000', '/me/'],
  ['/.//evil.test', '/me/'], ['/%2e//evil.test', '/me/'], ['/x/..//evil.test', '/me/'], ['/%2Fevil.test', '/me/'], ['/%5Cevil.test', '/me/'], ['/%252Fevil.test', '/me/'], ['//', '/me/'],
  ['/api/me/', '/me/'], ['/api', '/me/'], ['/API/me/', '/me/'], ['/x/../Api/me/', '/me/'], ['/%61pi/me/', '/me/'], ['/api?x=1', '/me/'],
  ['/apis/', '/apis/'], ['/me/?to=//evil.test', '/me/?to=//evil.test'], [`/me/?a=${'x'.repeat(3000)}`, '/me/'],
  // กลับมาจากหน้าที่ขึ้นข้อผิดพลาดอยู่ ต้องไม่ขึ้นซ้ำ
  ['/me/?login=error', '/me/'], ['/me/?a=1&login=error', '/me/?a=1'],
]) check(`พากลับ ${JSON.stringify(next)?.slice(0, 40)}`, safeNext(next), want);
for (const next of ['//evil.test', '/\\evil.test', 'https://evil.test', '/api/me/']) {
  check(`เข้าแล้วไป /me/ แทน ${next}`, where((await login(next)).res), [302, `${ORIGIN}/me/`]);
}
{
  // next ใน cookie ก็ต้องตรวจ เพราะ cookie แก้ได้
  const { oauth, back } = await begin();
  const forged = [...oauth.value.split('.').slice(0, 3), Buffer.from('//evil.test').toString('base64url')].join('.');
  check('next ใน cookie ถูกแก้', where(await send(back, { cookie: `${OAUTH}=${forged}` })), [302, `${ORIGIN}/me/`]);
}

// token ที่ต้องไม่รับ
await dev.reset();
logged();
const wrong = await generateKeyPair('RS256'), rs512 = await generateKeyPair('RS512');
const past = Math.floor(Date.now() / 1000) - 60;
for (const [name, bad, code] of [
  ['ผิดกุญแจ', { key: wrong.privateKey }, 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED'],
  ['ผิดวิธีเซ็น', { key: rs512.privateKey, alg: 'RS512' }, 'ERR_JOSE_ALG_NOT_ALLOWED'],
  ['ผิด iss', { claims: { iss: 'https://evil.test' } }, 'ERR_JWT_CLAIM_VALIDATION_FAILED'],
  ['ผิด aud', { claims: { aud: 'other-client' } }, 'ERR_JWT_CLAIM_VALIDATION_FAILED'],
  ['หมดอายุ', { claims: { exp: past } }, 'ERR_JWT_EXPIRED'],
  ['ไม่มีวันหมดอายุ', { claims: { exp: undefined } }, 'ERR_JWT_CLAIM_VALIDATION_FAILED'],
  ['ผิด nonce', { claims: { nonce: 'other' } }, 'google_nonce'],
  ['ไม่มี nonce', { claims: { nonce: undefined } }, 'google_nonce'],
  ['ไม่มี sub', { claims: { sub: undefined } }, 'ERR_JWT_CLAIM_VALIDATION_FAILED'],
]) {
  Object.assign(dev.google, bad);
  const { res } = await login('/me/?a=1');
  check(`token ${name}`, [where(res), Object.keys(cookiesOf(res)), await count('sessions'), logged()],
    [[302, `${ORIGIN}/me/?a=1&login=error`], [OAUTH], 0, [`api /api/auth/callback ${code}`]]);
  await dev.reset();
}

// ขากลับที่ไม่ปกติ
{
  const { back, cookie, res } = await login('/me/');
  check('login=error ใช้ ? เมื่อไม่มี query', where(await send(back, { cookie })), [302, `${ORIGIN}/me/?login=error`]); // code ใช้ซ้ำ
  check('code ใช้ซ้ำ log แค่สถานะ', logged(), ['api /api/auth/callback google_token_400']);
  check('ครั้งแรกสำเร็จ', where(res), [302, `${ORIGIN}/me/`]);

  // cookie ของความพยายามหายหรือไม่ตรง: บอกว่าไม่สำเร็จที่หน้าแรก ไม่มี session ไม่มีรายละเอียด
  const lost = async (name, url, cookie, to = '/?login=error') => {
    const r = await send(url, { cookie });
    check(name, [where(r), Object.keys(cookiesOf(r)), logged()], [[302, ORIGIN + to], [], []]);
  };
  await dev.reset();
  await lost('กลับมาช้าจน cookie หาย', back);
  await lost('ย้อนกลับมาทั้งที่เข้าสู่ระบบอยู่แล้ว: ไม่บอกว่าไม่สำเร็จ', back, 'dc_in=1', '/');
  await lost('callback เปล่า', '/api/auth/callback/');
  await lost('cookie เสียและไม่มี state', '/api/auth/callback/?code=x', `${OAUTH}=`);
  await lost('ยกเลิกแต่ state ไม่ตรง', '/api/auth/callback/?error=access_denied&state=x', cookie);

  // แท็บเก่าค้างอยู่ แล้วเริ่มใหม่ในอีกแท็บ: แท็บเก่ากลับมาต้องไม่ล้างของใหม่
  const old = await begin('/matrix/'), fresh = await begin('/mbti/');
  await lost('state ของแท็บเก่า', old.back, fresh.cookie);
  check('ไม่มี session จากขากลับที่ไม่ตรง', await count('sessions'), 0);
  check('แท็บใหม่ยังเข้าได้', where(await send(fresh.back, { cookie: fresh.cookie })), [302, `${ORIGIN}/mbti/`]);

  // verifier ไม่ตรงกับ challenge
  const pkce = await begin();
  const [state, nonce, , next] = pkce.oauth.value.split('.');
  check('PKCE ผิด', where(await send(pkce.back, { cookie: `${OAUTH}=${[state, nonce, 'x'.repeat(43), next].join('.')}` })), [302, `${ORIGIN}/me/?login=error`]);
  logged();

  const cancel = async (error) => {
    const { oauth, cookie } = await begin('/matrix/');
    const r = await send(`/api/auth/callback/?error=${error}&state=${oauth.value.split('.')[0]}`, { cookie });
    return [where(r), cookiesOf(r)[OAUTH].attrs, logged()];
  };
  check('กดยกเลิกที่ Google', await cancel('access_denied'), [[302, `${ORIGIN}/matrix/`], attrs(0), []]);
  check('Google ตอบ error อื่น', await cancel('a@x.test'), [[302, `${ORIGIN}/matrix/?login=error`], attrs(0), ['api /api/auth/callback google_callback']]);
}

// ออกจากระบบ
{
  await dev.reset();
  const { token } = await login(), other = await login();
  const cookie = `a=b; ${SESSION}=${token}; dc_in=1`;
  const out = (headers, more) => send('/api/auth/logout/', { method: 'POST', cookie, headers, ...more });
  for (const [name, headers] of [['Origin อื่น', { origin: 'https://evil.test' }], ['Origin null', { origin: 'null' }], ['ไม่มี Origin', {}]]) {
    const r = await out(headers);
    check(`logout ${name}`, [r.status, await r.json(), cookiesOf(r)], [403, { error: 'origin' }, {}]);
  }
  check('ยังอยู่ในระบบ', await count('sessions'), 2);
  const r = await out({ origin: ORIGIN });
  check('logout', [r.status, await r.text(), cookiesOf(r)], [204, '', CLEARED]);
  check('session ใช้ต่อไม่ได้', [await dev.store.getSession(sha(token), Date.now()), !!await dev.store.getSession(sha(other.token), Date.now())], [null, true]);
  check('logout โดยไม่มี session', (await send('/api/auth/logout', { method: 'POST', headers: { origin: ORIGIN } })).status, 204);
}

// ตรวจและต่ออายุ session (Task 4 ใช้กับทุกเส้นทางที่ต้องเข้าสู่ระบบ)
{
  let now = Date.now();
  const sessions = createSessions({ store: dev.store, now: () => now });
  const { token } = await login();
  const ask = async (value) => {
    const { userId, cookies } = await sessions.check(new Request(ORIGIN, { headers: value ? { cookie: `${SESSION}=${value}` } : {} }));
    return [!!userId, cookiesOf(new Response(null, { headers: cookies.map((c) => ['set-cookie', c]) }))];
  };
  const RENEWED = { [SESSION]: { value: token, attrs: attrs(7776000) }, dc_in: { value: '1', attrs: attrs(7776000, false) } };
  check('session ใหม่ยังไม่ต่ออายุ', await ask(token), [true, {}]);
  now += DAY + 60000;
  check('ผ่านไปหนึ่งวันต่ออายุ', await ask(token), [true, RENEWED]);
  check('ฐานข้อมูลเลื่อนวันหมดอายุ', (await dev.store.getSession(sha(token), now)).expires, now + 90 * DAY);
  check('วันเดียวกันไม่ต่อซ้ำ', await ask(token), [true, {}]);
  now += 90 * DAY;
  check('หมดอายุแล้วลบ cookie', await ask(token), [false, CLEARED]);
  check('token มั่ว', await ask('nope'), [false, CLEARED]);
  check('ไม่มี cookie', await ask(), [false, CLEARED]);
  check('cookie ไม่มีเครื่องหมายเท่ากับถูกข้าม', readCookies(new Request(ORIGIN, { headers: { cookie: 'abc; a=1=2;b=; ' } })), { a: '1=2', b: '' });
}

// เส้นทาง ข้อผิดพลาด และสวิตช์
{
  const status = async (url, options) => { const r = await send(url, options); return [r.status, await r.json()]; };
  // เส้นทางที่คนเปิดเป็นหน้า: ต้องได้หน้าภาษาไทย ไม่ใช่ JSON และไม่มีอะไรจากคำขอ
  const PRIVATE = '/leak-next/', LEAK = `?next=${PRIVATE}&state=leak-state&code=leak-code`;
  const pageOf = async (path, handle) => {
    const r = await send(path + LEAK, { handle, cookie: `${OAUTH}=leak-cookie` });
    const html = await r.text();
    return [r.status, r.headers.get('content-type'), /^<!doctype html>\n<html lang="th">/.test(html), html.includes('ยังเข้าสู่ระบบไม่ได้'), html.includes('href="/"'), /leak|{"error|src=|<script|<link/.test(html), cookiesOf(r)];
  };
  const PAGE = [503, 'text/html; charset=utf-8', true, true, true, false, {}];
  check('ไม่มีเส้นทางนี้', [await status('/api/nope/'), await status('/api/constructor')], [[404, { error: 'missing' }], [404, { error: 'missing' }]]);
  check('method ไม่ตรง', [await status('/api/auth/logout/'), await status('/api/auth/login/', { method: 'POST' })], [[405, { error: 'method' }], [405, { error: 'method' }]]);

  logged();
  const pg = Object.assign(new Error('Key (email)=(leak@x.test)'), { code: '23514', detail: 'Failing row contains (leak@x.test)' });
  const broken = new Proxy({}, { get: () => async () => { throw pg; } });
  const make = (more) => createApp({ store: broken, google: dev.googleClient, origin: ORIGIN, mode: 'on', ...more });
  const { res } = await login('/me/', make());
  check('ฐานข้อมูลล่มตอนเข้าสู่ระบบ', [where(res), Object.keys(cookiesOf(res)), logged()], [[302, `${ORIGIN}/me/?login=error`], [OAUTH], ['api /api/auth/callback 23514']]);
  const out = { method: 'POST', cookie: `${SESSION}=x`, headers: { origin: ORIGIN }, handle: make() };
  check('ฐานข้อมูลล่มตอนออก', [await status('/api/auth/logout/', out), logged()], [[503, { error: 'unavailable' }], ['api /api/auth/logout 23514']]);

  for (const mode of ['off', undefined, 'typo']) {
    const handle = make({ mode });
    const all = [];
    for (const [url, method] of [['/api/auth/login/', 'POST'], ['/api/auth/logout/', 'POST'], ['/api/nope/', 'GET']]) all.push(await status(url, { method, handle }));
    check(`mode ${mode} ปิดทุกเส้นทาง`, all, Array(3).fill([503, { error: 'off' }]));
    check(`mode ${mode} หน้าเข้าสู่ระบบเป็นหน้าภาษาไทย`, [await pageOf('/api/auth/login/', handle), await pageOf('/api/auth/callback', handle)], [PAGE, PAGE]);
  }
  logged();
  const noGoogle = make({ google: { authUrl() { throw new TypeError('leak'); } } });
  check('พังก่อนพาไป Google: ได้หน้าภาษาไทย', [await pageOf('/api/auth/login/', noGoogle), logged()], [PAGE, ['api /api/auth/login TypeError']]);
  check('mode hidden ทำงาน', (await send('/api/auth/login/', { handle: make({ mode: 'hidden' }) })).status, 302);
}

// createGoogle ตัวจริงคุยกับปลายทางที่กำหนดเท่านั้น และไม่พา client secret ตาม redirect
{
  const calls = [];
  const google = createGoogle({ clientId: 'id', clientSecret: 'shh', redirectUri: `${ORIGIN}/api/auth/callback/`, fetch: async (url, init) => { calls.push([String(url), init]); return Response.json({}); } });
  check('ปลายทางจริงของ Google', google.authUrl({ state: 's', nonce: 'n', challenge: 'c' }).startsWith(`${GOOGLE.authorize}?`), true);
  check('ไม่มี id_token', await google.exchange({ code: 'c', verifier: 'v', nonce: 'n' }).then(() => 'ok', (e) => e.code), 'google_no_token');
  const [[url, init]] = calls;
  check('แลก code', [url, init.method, init.redirect, init.signal instanceof AbortSignal, Object.fromEntries(init.body)],
    [GOOGLE.token, 'POST', 'error', true, { grant_type: 'authorization_code', code: 'c', code_verifier: 'v', client_id: 'id', client_secret: 'shh', redirect_uri: `${ORIGIN}/api/auth/callback/` }]);
}

/* ---------- เก็บ แก้ ลบดวง ---------- */

// เข้าสู่ระบบซ้ำในเบราว์เซอร์เดิม: session เก่าใน cookie ต้องถูกทิ้ง
{
  await dev.reset();
  logged();
  const first = await login(), elsewhere = await login();
  const again = async (old, handle) => {
    const step = await begin('/me/', handle);
    const res = await send(step.back, { cookie: `${step.cookie}; ${SESSION}=${old}`, handle });
    return { res, token: cookiesOf(res)[SESSION]?.value };
  };
  const alive = async (token) => !!await dev.store.getSession(sha(token), Date.now());
  const next = await again(first.token);
  secrets.add(next.token);
  check('เข้าใหม่ทิ้ง session เดิมในเบราว์เซอร์', [await alive(first.token), await alive(elsewhere.token), await alive(next.token), await count('sessions')], [false, true, true, 2]);

  const stuck = createApp({ store: { ...dev.store, dropSession: async () => { throw Object.assign(new Error('leak@x.test'), { code: '08006' }); } }, google: dev.googleClient, origin: ORIGIN, mode: 'on' });
  const kept = await again(next.token, stuck);
  secrets.add(kept.token);
  check('ทิ้ง session เดิมไม่ได้ก็ยังเข้าได้', [where(kept.res), await alive(kept.token), logged()], [[302, `${ORIGIN}/me/`], true, ['api /api/auth/callback 08006']]);

  dev.google.claims = { aud: 'other-client' };
  await again(kept.token);
  check('เข้าไม่สำเร็จไม่ทิ้ง session เดิม', await alive(kept.token), true);
  logged();
}

// ค่าจาก Google ที่ชนิดผิด
for (const [name, sub] of [['ว่าง', ''], ['เป็นตัวเลข', 5], ['เป็น object', { a: 1 }], ['เป็น null', null]]) {
  await dev.reset();
  dev.google.claims = { sub };
  const { res } = await login('/me/');
  check(`sub ${name}`, [where(res), await count('users'), logged()], [[302, `${ORIGIN}/me/?login=error`], 0, ['api /api/auth/callback google_sub']]);
}
for (const [name, email] of [['ตัวเลข', 5], ['object', { a: 1 }], ['true', true]]) {
  await dev.reset();
  dev.google.claims = { email };
  await login();
  check(`email เป็น${name}เก็บเป็น null`, await dev.query('select email from identities', []), [{ email: null }]);
}

// เครื่องมือของส่วนนี้
const call = async (method, url, { token, body, type = 'application/json', from = ORIGIN, headers, ...more } = {}) => {
  const res = await send(url, {
    method, ...more,
    cookie: token && `${SESSION}=${token}`,
    body: body === undefined || typeof body === 'string' || body instanceof ReadableStream || body instanceof Uint8Array ? body : JSON.stringify(body),
    headers: { ...(from && { origin: from }), ...(type && { 'content-type': type }), ...headers },
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null, cookies: cookiesOf(res) };
};
const brief = (r) => [r.status, r.data];
const meOf = async (token) => (await call('GET', '/api/me/', { token })).data;
const birthOf = toSaved(BANGKOK);
const SELF = { self: true, nickname: 'ฉัน', mbti: 'INTJ', birth: birthOf };
const friend = (nickname) => ({ self: false, nickname, relation: 'friend', mbti: null, birth: birthOf });
const UNKNOWN = '3f2b8c1e-9d4a-4e7b-a1c2-5f6e7d8c9b0a';
const signIn = async (subject) => {
  dev.google.subject = subject;
  dev.google.email = `${subject}@x.test`;
  return (await login()).token;
};

await dev.reset();
logged();
const A = await signIn('a'), B = await signIn('b');

// ดู เก็บ แก้ ลบ
{
  const empty = await call('GET', '/api/me/', { token: A, from: null, type: null });
  check('me ก่อนเก็บ', [...brief(empty), empty.cookies], [200, { email: 'a@x.test', limit: 5, consented: false, self: null, others: [] }, {}]);
  for (const [name, token] of [['ไม่มี cookie', undefined], ['token มั่ว', 'nope']]) {
    const r = await call('GET', '/api/me', { token });
    check(`me ${name}`, [...brief(r), r.cookies], [401, { error: 'login' }, CLEARED]);
  }

  // body ใส่ user_id ของคนอื่นหรือ id เองไม่มีผล
  const userB = (await dev.query("select user_id from identities where subject = 'b'", []))[0].user_id;
  const made = await call('POST', '/api/people/', { token: A, body: { ...SELF, user_id: userB, id: UNKNOWN, slot: 3 } });
  const selfId = made.data.person?.id;
  check('เก็บดวงตัวเอง', brief(made), [201, { person: { id: selfId, self: true, nickname: 'ฉัน', relation: null, mbti: 'INTJ', birth: birthOf } }]);
  check('user_id และ id ใน body ไม่มีผล', [selfId === UNKNOWN, (await meOf(B)).self, (await meOf(B)).others], [false, null, []]);
  check('consented หลังเก็บ', (await meOf(A)).consented, true);
  check('มีตัวเองแล้ว', brief(await call('POST', '/api/people/', { token: A, body: SELF })), [409, { error: 'has_self' }]);
  check('replace ต้องเป็น true เท่านั้น', brief(await call('POST', '/api/people/', { token: A, body: { ...SELF, replace: 'true' } })), [409, { error: 'has_self' }]);

  const replaced = await call('POST', '/api/people', { token: A, body: { ...SELF, nickname: 'ฉันใหม่', mbti: null, replace: true } });
  check('แทนที่ดวงตัวเอง', [replaced.status, replaced.data.person?.id, replaced.data.person?.nickname, (await meOf(A)).self.nickname], [201, selfId, 'ฉันใหม่', 'ฉันใหม่']);
  const fresh = await call('POST', '/api/people/', { token: B, body: { ...SELF, replace: true } });
  check('ยังไม่มีตัวเองก็แทนที่ได้', [fresh.status, (await meOf(B)).self?.id === fresh.data.person?.id], [201, true]);

  const others = [];
  for (const n of [1, 2, 3, 4, 5]) others.push(await call('POST', '/api/people/', { token: A, body: friend(`คนที่ ${n}`) }));
  check('เก็บคนอื่นได้ 5', others.map((r) => r.status), Array(5).fill(201));
  check('คนที่หก', brief(await call('POST', '/api/people/', { token: A, body: friend('เกิน') })), [409, { error: 'full' }]);
  check('replace กับคนอื่นไม่มีผล', brief(await call('POST', '/api/people/', { token: A, body: { ...friend('เกิน'), replace: true } })), [409, { error: 'full' }]);
  const me = await meOf(A);
  check('me แยกตัวเองกับคนอื่น', [me.self.id, me.others.map((p) => p.nickname), me.others.some((p) => p.self)], [selfId, [1, 2, 3, 4, 5].map((n) => `คนที่ ${n}`), false]);
  check('POST ข้อมูลผิด', brief(await call('POST', '/api/people/', { token: A, body: { ...friend('x'), relation: 'boss' } })), [400, { error: 'invalid', field: 'relation' }]);
  for (const body of ['null', '[]', '5', '"x"']) {
    check(`POST body ${body}`, brief(await call('POST', '/api/people/', { token: A, body })), [400, { error: 'invalid', field: 'nickname' }]);
  }

  // แก้
  const id = me.others[0].id, old = me.others[0];
  const edit = { id, nickname: 'แม่', relation: 'family', mbti: 'ENFP' };
  check('แก้', brief(await call('PATCH', '/api/people/', { token: A, body: edit })), [200, { person: { ...old, nickname: 'แม่', relation: 'family', mbti: 'ENFP' } }]);
  const kept = await call('PATCH', '/api/people/', { token: A, body: { id, nickname: 'แม่จ๋า', relation: null, mbti: 'ENFP' } });
  check('relation null คงของเดิม', [kept.status, kept.data.person.relation, (await meOf(A)).others[0].relation], [200, 'family', 'family']);
  const mine = await call('PATCH', '/api/people/', { token: A, body: { ...edit, id: selfId } });
  check('ตัวเองไม่มีความสัมพันธ์', [mine.status, mine.data.person.relation], [200, null]);
  check('ไม่ส่ง mbti ของเดิมยังอยู่', (await meOf(A)).others[0].mbti, 'ENFP');
  const blank = await call('PATCH', '/api/people/', { token: A, body: { ...edit, mbti: null } });
  check('mbti null คือลบ', [blank.status, blank.data.person.mbti, (await meOf(A)).others[0].mbti], [200, null, null]);
  check('แก้ id ที่ไม่มี', brief(await call('PATCH', '/api/people/', { token: A, body: { ...edit, id: UNKNOWN } })), [404, { error: 'missing' }]);
  for (const [name, body, field] of [
    ['id ผิดรูป', { ...edit, id: "1' or 1=1" }, 'id'], ['ไม่มี id', { nickname: 'x' }, 'id'], ['body null', 'null', 'id'], ['ชื่อว่าง', { ...edit, nickname: ' ' }, 'nickname'],
    ['ไม่มีช่อง mbti', { id, nickname: 'x' }, 'mbti'],
  ]) check(`PATCH ${name}`, brief(await call('PATCH', '/api/people/', { token: A, body })), [400, { error: 'invalid', field }]);
  const before = await meOf(A);
  check('B แก้ดวงของ A ไม่ได้', brief(await call('PATCH', '/api/people/', { token: B, body: { ...edit, nickname: 'แฮก', user_id: 'x' } })), [404, { error: 'missing' }]);

  // ลบ
  const gone = await call('DELETE', '/api/people/', { token: B, body: { id } });
  check('B ลบดวงของ A แล้วดวงยังอยู่', [...brief(gone), await meOf(A)], [204, null, before]);
  check('ลบ', [...brief(await call('DELETE', '/api/people/', { token: A, body: { id } })), (await meOf(A)).others.length], [204, null, 4]);
  check('ลบซ้ำ', brief(await call('DELETE', '/api/people/', { token: A, body: { id } })), [204, null]);
  for (const body of [{ id: 'x' }, {}, 'null', { id: [UNKNOWN] }]) {
    check(`ลบ id ผิด ${JSON.stringify(body)}`, brief(await call('DELETE', '/api/people/', { token: A, body })), [400, { error: 'invalid', field: 'id' }]);
  }
}

// ด่านก่อนถึงข้อมูล
{
  const before = await meOf(A);
  const routes = [['DELETE', '/api/me/'], ['POST', '/api/people/'], ['PATCH', '/api/people/'], ['DELETE', '/api/people/']];
  const every = async (options) => Promise.all(routes.map(async ([method, url]) => {
    const r = await call(method, url, { token: A, body: { confirm: true, id: UNKNOWN }, ...options });
    return brief(r);
  }));
  const all = (status, error) => Array(routes.length).fill([status, { error }]);
  check('Origin อื่น', await every({ from: 'https://evil.test' }), all(403, 'origin'));
  check('ไม่มี Origin', await every({ from: null }), all(403, 'origin'));
  check('Content-Type text/plain', await every({ type: 'text/plain' }), all(415, 'type'));
  check('Content-Type คล้าย json', await every({ type: 'application/jsonp' }), all(415, 'type'));
  check('ไม่มี Content-Type', await every({ type: null, body: undefined }), all(415, 'type'));
  check('body เกิน 4096 ไบต์', await every({ body: JSON.stringify({ a: 'x'.repeat(4089) }) }), all(413, 'size'));
  check('JSON พัง', await every({ body: '{"confirm":' }), all(400, 'json'));
  check('UTF-8 เสีย', await every({ body: new Uint8Array([...Buffer.from('{"confirm":true,"a":"'), 0xff, ...Buffer.from('"}')]) }), all(400, 'json'));
  const cut = () => new ReadableStream({ pull(c) { c.error(new Error('leak@x.test')); } });
  check('stream ของ body พัง', brief(await call('POST', '/api/people/', { token: A, body: cut() })), [400, { error: 'json' }]);
  check('ไม่มี body', await every({ body: undefined }), all(400, 'json'));
  check('ไม่ได้เข้าสู่ระบบ', await every({ token: 'nope' }), all(401, 'login'));

  // ลำดับด่าน
  const post = (options) => call('POST', '/api/people/', options).then(brief);
  check('Origin ก่อนชนิด', await post({ from: 'https://evil.test', type: 'text/plain', body: 'x' }), [403, { error: 'origin' }]);
  check('ชนิดก่อนขนาด', await post({ type: 'text/plain', body: 'x'.repeat(5000) }), [415, { error: 'type' }]);
  check('ขนาดก่อน JSON', await post({ body: 'x'.repeat(5000) }), [413, { error: 'size' }]);
  check('JSON ก่อน session', await post({ body: '{' }), [400, { error: 'json' }]);
  check('session ก่อนตรวจข้อมูล', await post({ body: {} }), [401, { error: 'login' }]);

  // ขนาดนับจากไบต์ที่อ่านจริง
  const pad = (bytes) => { const head = '{"id":"x","a":"', tail = '"}'; return head + 'x'.repeat(bytes - head.length - tail.length) + tail; };
  const del = (options) => call('DELETE', '/api/people/', { token: A, ...options }).then((r) => r.status);
  check('4096 ไบต์ผ่าน 4097 ไม่ผ่าน', [await del({ body: pad(4096) }), await del({ body: pad(4097) })], [400, 413]);
  check('นับเป็นไบต์ไม่ใช่ตัวอักษร', await del({ body: { id: 'ก'.repeat(1400) } }), 413);
  let sent = 0;
  const endless = new ReadableStream({ pull(c) { sent++; c.enqueue(new Uint8Array(1024).fill(32)); if (sent > 100) c.close(); } });
  check('Content-Length หลอกและ stream ยาว', [await del({ body: endless, headers: { 'content-length': '2' } }), sent < 10], [413, true]);
  check('json พร้อม charset', await del({ body: { id: UNKNOWN }, type: 'Application/JSON; charset=utf-8' }), 204);

  for (const [method, url] of [['PUT', '/api/me/'], ['POST', '/api/me/'], ['GET', '/api/people/'], ['PUT', '/api/people/']]) {
    check(`${method} ${url}`, brief(await call(method, url, { token: A, from: null })), [405, { error: 'method' }]);
  }
  check('ด่านทั้งหมดไม่เปลี่ยนข้อมูล', await meOf(A), before);
  check('ไม่มีอะไรถูก log', logged(), []);
}

// ต่ออายุ session, ฐานข้อมูลล่ม, ผู้ใช้หายไป และสวิตช์
{
  const app = (more) => createApp({ store: dev.store, google: dev.googleClient, origin: ORIGIN, mode: 'on', ...more });
  const later = app({ now: () => Date.now() + 2 * DAY });
  const RENEWED = { [SESSION]: { value: A, attrs: attrs(7776000) }, dc_in: { value: '1', attrs: attrs(7776000, false) } };
  const ren = async (method, url, body) => { const r = await call(method, url, { token: A, body, handle: later }); await dev.query('update sessions set expires_at = now() + interval \'80 days\'', []); return [r.status, r.cookies]; };
  await dev.query('update sessions set expires_at = now() + interval \'80 days\'', []);
  check('คำตอบแนบ cookie ต่ออายุ', [await ren('GET', '/api/me/'), await ren('POST', '/api/people/', {}), await ren('PATCH', '/api/people/', { id: UNKNOWN, nickname: 'x', mbti: null }), await ren('DELETE', '/api/people/', { id: UNKNOWN })],
    [[200, RENEWED], [400, RENEWED], [404, RENEWED], [204, RENEWED]]);

  const pg = Object.assign(new Error('Failing row contains (leak@x.test)'), { code: '23514', detail: 'leak@x.test' });
  const fail = async () => { throw pg; };
  const down = app({ now: () => Date.now() + 2 * DAY, store: { ...dev.store, getMe: fail, addPerson: fail, replaceSelf: fail, editPerson: fail, dropPerson: fail, dropUser: fail } });
  logged();
  const got = [];
  for (const [method, url, body] of [
    ['GET', '/api/me/'], ['DELETE', '/api/me/', { confirm: true }], ['POST', '/api/people/', friend('x')], ['POST', '/api/people/', { ...SELF, replace: true }],
    ['PATCH', '/api/people/', { id: UNKNOWN, nickname: 'x', mbti: null }], ['DELETE', '/api/people/', { id: UNKNOWN }],
  ]) {
    const r = await call(method, url, { token: A, body, handle: down });
    got.push([...brief(r), r.cookies]);
    await dev.query('update sessions set expires_at = now() + interval \'80 days\'', []);
  }
  check('store ล่มได้ 503 ไม่มีรายละเอียด และยังแนบ cookie', got, Array(6).fill([503, { error: 'unavailable' }, RENEWED]));
  check('log แค่เส้นทางกับ code', logged(), ['/api/me', '/api/me', '/api/people', '/api/people', '/api/people', '/api/people'].map((p) => `api ${p} 23514`));

  const thrown = [];
  for (const value of ['leak@x.test', null, undefined, { code: 'leak@x.test', name: 'leak@x.test' }]) {
    const r = await call('GET', '/api/me/', { token: A, handle: app({ store: { ...dev.store, getMe: () => Promise.reject(value) } }) });
    thrown.push(r.status, ...logged());
  }
  check('โยนค่าที่ไม่ใช่ Error', thrown, Array(4).fill([503, 'api /api/me unknown']).flat());
  const named = await call('GET', '/api/me/', { token: A, handle: app({ store: { ...dev.store, getMe: async () => { throw new TypeError('leak@x.test'); } } }) });
  check('Error ไม่มี code ใช้ชื่อ', [named.status, logged()], [503, ['api /api/me TypeError']]);

  for (const mode of ['off', undefined]) {
    const handle = app({ mode });
    const all = [];
    for (const [method, url] of [['GET', '/api/me/'], ['DELETE', '/api/me/'], ['POST', '/api/people/'], ['PATCH', '/api/people/'], ['DELETE', '/api/people/'], ['PUT', '/api/me/']]) all.push(brief(await call(method, url, { token: A, handle, from: null })));
    check(`mode ${mode} ปิดเส้นทางสมาชิก`, all, Array(6).fill([503, { error: 'off' }]));
  }

  // session ยังอยู่แต่ผู้ใช้หายไปแล้ว
  const orphan = await call('GET', '/api/me/', { token: A, handle: app({ now: () => Date.now() + 2 * DAY, store: { ...dev.store, getMe: async () => null } }) });
  check('ผู้ใช้ไม่มีแล้ว', [...brief(orphan), orphan.cookies], [401, { error: 'login' }, CLEARED]);
}

// เก็บพร้อมกันหลายคำขอ ต้องไม่เกิน 5 คน
{
  const C = await signIn('c');
  const got = await Promise.all(Array.from({ length: 9 }, (_, i) => call('POST', '/api/people/', { token: C, body: friend(`พร้อมกัน ${i}`) })));
  check('เก็บพร้อมกันได้ 5 ที่เหลือเต็ม', [got.map((r) => r.status).sort(), (await meOf(C)).others.length], [[201, 201, 201, 201, 201, 409, 409, 409, 409], 5]);
  await dev.query("delete from users where id = (select user_id from identities where subject = 'c')", []);
}

// ลบบัญชี
{
  for (const [name, body] of [['ไม่มี confirm', {}], ['confirm เป็นข้อความ', { confirm: 'true' }], ['body null', 'null']]) {
    check(`ลบบัญชี ${name}`, brief(await call('DELETE', '/api/me/', { token: A, body })), [400, { error: 'invalid', field: 'confirm' }]);
  }
  check('ยังอยู่ครบ', await count('users'), 2);
  // session ถึงรอบต่ออายุพอดี คำตอบต้องลบ cookie ไม่ใช่ต่ออายุ
  await dev.query('update sessions set expires_at = now() + interval \'80 days\'', []);
  const r = await call('DELETE', '/api/me/', { token: A, body: { confirm: true } });
  check('ลบบัญชี', [...brief(r), r.cookies], [204, null, { ...CLEARED, [OAUTH]: { value: '', attrs: attrs(0) } }]);
  check('ข้อมูลหายหมด คนอื่นไม่โดน', [await count('users'), await count('sessions'), (await meOf(B)).self?.nickname], [1, 1, 'ฉัน']);
  check('session เดิมใช้ไม่ได้', (await call('GET', '/api/me/', { token: A })).status, 401);
  logged();
}

check('ทุกคำตอบห้ามเก็บในแคช', [answers.length > 50, [...new Set(answers)]], [true, ['private, no-store']]);
// ดูทุกบรรทัดตั้งแต่ต้น รวมบรรทัดที่ข้อข้างบนไม่ได้เทียบ
check('log เป็นข้อความล้วน', [allLogs.length > 10, allLogs.flat().every((a) => typeof a === 'string')], [true, true]);
const logText = JSON.stringify(allLogs);
check('log ไม่มีอีเมล code หรือ token', [secrets.size > 50, [...secrets, '@'].filter((s) => s && logText.includes(s))], [true, []]);

/* ---------- ต่อกับ env, Vercel และเซิร์ฟเวอร์ในเครื่อง ---------- */

// ค่าจาก env ต้องไม่ติดมาจากเครื่องที่รันทดสอบ
const bare = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(MEMBER_|DATABASE_URL|GOOGLE_|SITE_URL|VERCEL|HOST$|PORT$)/i.test(k)));
for (const k of Object.keys(process.env)) if (!(k in bare) && !/^(HOST|PORT)$/i.test(k)) delete process.env[k];
logged();

// server/deps.js
{
  const { handle, fromEnv } = await import('../server/deps.js');
  const ask = async (h, path = '/api/auth/login/', base = 'https://site.test') => {
    const r = await h(new Request(base + path));
    if (r.status === 302) return [302, r.headers.get('location')];
    return [r.status, r.headers.get('content-type').includes('html') ? 'หน้า' : await r.json()];
  };
  const OFF = [503, 'หน้า'], OFF_JSON = [503, { error: 'off' }];
  check('import โดยไม่มี env แล้วตอบ off', await ask(handle), OFF);

  const ENV = { MEMBER_MODE: 'on', DATABASE_URL: 'postgresql://u:dbsecret@db.invalid/x', GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'gsecret', SITE_URL: 'https://site.test' };
  const redirectOf = async (env, base) => {
    const [status, to] = await ask(fromEnv(env), '/api/auth/login/', base);
    if (status !== 302) return status;
    const url = new URL(to);
    return [url.origin + url.pathname, url.searchParams.get('client_id'), url.searchParams.get('redirect_uri')];
  };
  const real = [GOOGLE.authorize, 'cid', 'https://site.test/api/auth/callback/'];
  check('env ครบใช้ปลายทางจริง', await redirectOf(ENV), real);
  check('hidden ทำงาน', await redirectOf({ ...ENV, MEMBER_MODE: 'hidden' }), real);
  check('SITE_URL เหลือแค่ origin', await redirectOf({ ...ENV, SITE_URL: ' https://SITE.test/me/?a=1 ' }), real);
  const { SITE_URL, ...noSite } = ENV;
  check('ไม่มี SITE_URL ใช้โดเมนของ Vercel', await redirectOf({ ...noSite, VERCEL_PROJECT_PRODUCTION_URL: 'site.test' }), real);
  check('env เปลี่ยนปลายทาง Google ไม่ได้', await redirectOf({ ...ENV, GOOGLE_AUTHORIZE: 'https://evil.test', GOOGLE_ISSUER: 'x' }), real);
  for (const [name, env] of [
    ['mode off', { ...ENV, MEMBER_MODE: 'off' }], ['mode แปลก', { ...ENV, MEMBER_MODE: 'ON' }], ['ไม่ตั้ง mode', { ...ENV, MEMBER_MODE: undefined }],
    ...['DATABASE_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'SITE_URL'].map((k) => [`ขาด ${k}`, { ...ENV, [k]: undefined }]),
    ['ค่าเป็นช่องว่าง', { ...ENV, GOOGLE_CLIENT_SECRET: '  ' }],
    ['SITE_URL ไม่มี https', { ...ENV, SITE_URL: 'site.test' }], ['SITE_URL ไม่ใช่เว็บ', { ...ENV, SITE_URL: 'localhost:4173' }],
    ['SITE_URL ผิด ไม่ถอยไปใช้ของ Vercel', { ...ENV, SITE_URL: 'x y', VERCEL_PROJECT_PRODUCTION_URL: 'site.test' }],
  ]) check(`deps ${name}`, await ask(fromEnv(env)), OFF);
  // ค่าผิดรูปแบบถือว่าปิด ทั้งเส้นทางเข้าสู่ระบบและเส้นทางสมาชิก
  logged();
  for (const [name, env] of [
    ...['x', 'http://dbsecret.invalid', 'postgresql://', 'postgres:dbsecret', '"postgresql://u:dbsecret@db.invalid/x"', "psql 'postgresql://u:dbsecret@db.invalid/x'"]
      .map((v) => [`DATABASE_URL ${v}`, { ...ENV, DATABASE_URL: v }]),
    ['SITE_URL http บนโดเมนจริง', { ...ENV, SITE_URL: 'http://site.test' }],
    ['SITE_URL http ที่แค่ขึ้นต้นด้วย localhost', { ...ENV, SITE_URL: 'http://localhost.site.test' }],
  ]) check(`deps ${name}`, [await ask(fromEnv(env)), await ask(fromEnv(env), '/api/me/')], [OFF, OFF_JSON]);
  check('ค่าผิดไม่ถูกพิมพ์ออกมา', logged(), []);
  check('postgres: ก็ใช้ได้', await redirectOf({ ...ENV, DATABASE_URL: 'postgres://u:dbsecret@db.invalid/x' }), real);
  for (const site of ['http://localhost:4173', 'http://127.0.0.1:4173']) {
    check(`SITE_URL ${site} ใช้ได้`, (await redirectOf({ ...ENV, SITE_URL: site }, site))[2], `${site}/api/auth/callback/`);
  }
}

// api/ และ vercel.json
{
  const root = new URL('../', import.meta.url);
  const read = (url) => readFileSync(url, 'utf8');
  const files = readdirSync(new URL('api/', root), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => f.replaceAll('\\', '/')).sort();
  check('ไฟล์ใน api/', files, ['auth/callback.js', 'auth/login.js', 'auth/logout.js', 'me.js', 'people.js']);
  const { handle } = await import('../server/deps.js');
  for (const f of files) check(`api/${f} ส่งต่อให้ handle`, (await import(new URL(`api/${f}`, root))).default.fetch === handle, true);

  const seen = new Set();
  const walk = (url) => {
    if (seen.has(url.href)) return;
    seen.add(url.href);
    for (const [, spec] of read(url).matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"](\.[^'"]+)['"]/g)) walk(new URL(spec, url));
  };
  for (const f of files) walk(new URL(`api/${f}`, root));
  const reached = [...seen].map((h) => h.slice(root.href.length));
  check('ไล่ import ถึงตัวระบบ', ['server/app.js', 'server/store.js', 'src/member/birth.js'].every((f) => reached.includes(f)), true);
  check('api/ ไม่ import ไปถึง scripts/', reached.filter((f) => f.startsWith('scripts/')), []);

  const vercel = JSON.parse(read(new URL('vercel.json', root)));
  check('vercel.json', [vercel.regions, vercel.functions, vercel.trailingSlash], [['sin1'], { 'api/**/*.js': { maxDuration: 30 } }, true]);
}

// serve.mjs จริง บนพอร์ตว่างของตัวเอง
const freePort = () => new Promise((ok) => {
  const probe = createServer().listen(0, '127.0.0.1', () => { const { port } = probe.address(); probe.close(() => ok(port)); });
});
async function withServer(env, run) {
  const port = await freePort();
  const child = spawn(process.execPath, [fileURLToPath(new URL('serve.mjs', import.meta.url))], { env: { ...bare, ...env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  const gone = new Promise((ok) => child.once('exit', ok));
  let out = '';
  try {
    await new Promise((ok, no) => {
      const timer = setTimeout(() => no(new Error('serve.mjs ไม่พร้อม')), 20000);
      const take = (d) => { out += d; if (out.includes(`http://localhost:${port}`)) { clearTimeout(timer); ok(); } };
      child.stdout.on('data', take);
      child.stderr.on('data', (d) => { out += d; });
      child.once('exit', () => { clearTimeout(timer); no(new Error(`serve.mjs ปิดเอง ${out}`)); });
    });
    await run({ port, base: `http://localhost:${port}`, output: () => out, alive: () => child.exitCode === null });
  } catch (e) {
    check('เซิร์ฟเวอร์ในเครื่อง', String(e.cause?.code ?? e.message), 'ไม่มี error');
  } finally {
    child.kill();
    await gone;
  }
}
// ตัวเก็บ cookie ของข้อทดสอบ (cookie เป็น Secure แต่ที่นี่เป็น http)
function browser() {
  const jar = new Map();
  return {
    jar,
    async get(url, { headers = {}, ...init } = {}) {
      const cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
      const res = await netFetch(url, { redirect: 'manual', ...init, headers: { ...headers, ...(cookie && { cookie }) } });
      for (const line of res.headers.getSetCookie()) {
        const [pair] = line.split('; ');
        const at = pair.indexOf('=');
        if (line.includes('Max-Age=0;')) jar.delete(pair.slice(0, at)); else jar.set(pair.slice(0, at), pair.slice(at + 1));
      }
      return res;
    },
  };
}
// ส่งคำขอดิบที่ fetch ไม่ยอมส่ง คืนบรรทัดแรกของคำตอบ
const raw = (port, text, { hangUp = false } = {}) => new Promise((ok) => {
  let got = '';
  const socket = connect(port, '127.0.0.1', () => { socket.write(text); if (hangUp) setTimeout(() => socket.destroy(), 100); });
  socket.on('data', (d) => { got += d; if (got.includes('\r\n')) socket.destroy(); });
  socket.on('error', () => {});
  socket.on('close', () => ok(got.split('\r\n')[0]));
  socket.setTimeout(5000, () => socket.destroy());
});

await withServer({ MEMBER_FAKE: '1', HOST: '0.0.0.0' }, async ({ port, base, output, alive }) => {
  const me = browser();
  const start = await me.get(`${base}/api/auth/login/?next=%2Fme%2F`);
  check('เครื่องจำลอง: ไป Google จำลอง', [start.status, start.headers.get('location').startsWith(`${base}/fake-google/authorize?`)], [302, true]);
  const back = await me.get(start.headers.get('location'));
  const done = await me.get(back.headers.get('location'));
  check('เครื่องจำลอง: Set-Cookie มาครบทุกตัว', [where(done), done.headers.getSetCookie().map((c) => c.split('=')[0]).sort()], [[302, `${base}/me/`], ['__Host-dc_oauth', SESSION, 'dc_in']]);
  const mine = await me.get(`${base}/api/me/`);
  check('เครื่องจำลอง: เข้าแล้วได้ 200', [mine.status, (await mine.json()).email, mine.headers.get('cache-control')], [200, 'fake@example.test', 'private, no-store']);

  const post = (body, method = 'POST') => me.get(`${base}/api/people/`, { method, headers: { origin: base, 'content-type': 'application/json' }, body });
  const saved = await post(JSON.stringify(SELF));
  check('เครื่องจำลอง: POST ส่ง body ครบ ภาษาไทยไม่เพี้ยน', [saved.status, (await saved.json()).person?.nickname], [201, 'ฉัน']);
  const big = await post('x'.repeat(5000)), huge = await post('x'.repeat(3_000_000));
  check('เครื่องจำลอง: body ใหญ่ได้ 413', [big.status, huge.status, await huge.json()], [413, 413, { error: 'size' }]);
  const head = await me.get(`${base}/api/me/`, { method: 'HEAD' });
  check('เครื่องจำลอง: HEAD', head.status, 405);

  const other = await me.get(`http://127.0.0.1:${port}/api/auth/login/`);
  check('เครื่องจำลอง: เปิดด้วย 127.0.0.1 พาไป localhost', where(other), [302, `${base}/api/auth/login/?next=%2Fme%2F&canonical=1`]);

  check('คำขอที่สร้าง Request ไม่ได้', await raw(port, 'TRACE /api/me/ HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n'), 'HTTP/1.1 500 Internal Server Error');
  await raw(port, 'POST /api/people/ HTTP/1.1\r\nHost: x\r\nContent-Length: 100\r\nContent-Type: application/json\r\n\r\n{', { hangUp: true });
  for (const target of ['*', 'http://evil.test/api/me/', '//[', '/api/%']) await raw(port, `OPTIONS ${target} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`);
  check('หลังคำขอแปลก ๆ เซิร์ฟเวอร์ยังอยู่', [alive(), (await me.get(`${base}/api/me/`)).status], [true, 200]);

  const page = await me.get(`${base}/apiary`);
  check('หน้าอื่นยังเป็นไฟล์คงที่', [page.status, page.headers.get('content-type')], [404, 'text/html; charset=utf-8']);
  // โหมดจำลองเปิดเฉพาะเครื่องนี้ ไม่ว่า HOST จะเป็นอะไร
  const outside = Object.values(networkInterfaces()).flat().filter((n) => n.family === 'IPv4' && !n.internal);
  const open = await Promise.all(outside.map((n) => new Promise((ok) => {
    const s = connect(port, n.address, () => { s.destroy(); ok(n.address); });
    s.on('error', () => ok(null));
    s.setTimeout(1000, () => { s.destroy(); ok(null); });
  })));
  check('เครื่องจำลอง: ที่อยู่ในเครือข่ายต่อไม่ได้', [open.filter(Boolean), output().includes('เครือข่าย')], [[], false]);
  check('ไม่มีข้อความ error จากเซิร์ฟเวอร์ที่มีข้อมูลผู้ใช้', output().includes('@'), false);
});

await withServer({ HOST: '127.0.0.1' }, async ({ base }) => {
  const off = async (path, init) => { const r = await netFetch(base + path, init); return [r.status, await r.json()]; };
  check('ไม่มี env ได้ 503', [await off('/api/me/'), await off('/api/people/', { method: 'POST', body: '{}' })], Array(2).fill([503, { error: 'off' }]));
  const page = await netFetch(`${base}/api/auth/login/`);
  check('ไม่มี env หน้าเข้าสู่ระบบเป็นหน้าเว็บ', [page.status, page.headers.get('content-type'), page.headers.get('cache-control')], [503, 'text/html; charset=utf-8', 'private, no-store']);
  check('ไม่มี env ไม่มี Google จำลอง', (await netFetch(`${base}/fake-google/certs`)).status, 404);
});

console.log(failed ? `ไม่ผ่าน ${failed} ข้อ` : 'ผ่านทั้งหมด');
process.exit(failed ? 1 : 0);
