// ทดสอบเรื่องของวันจากสี่เสา: กติกาเลือกเรื่อง การหมุนข้อความ และข้อความ 48 ชุด
// ใช้: node scripts/test-daily.mjs
import { BRANCHES, STEMS, chartOf } from '../src/bazi/engine.js';
import { AREAS, READINGS } from '../src/data/daily-pillars.js';
import { nextDay, readingOf, touchOf } from '../src/member/touch.js';

let failed = 0;
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`  ${ok ? 'OK  ' : 'FAIL'} ${name}${ok ? '' : ` ได้ ${JSON.stringify(got)} ควรเป็น ${JSON.stringify(want)}`}`);
};

// ตารางเขียนแยกจากโค้ดของเว็บ
const PAIRS = {
  clash: '子午 丑未 寅申 卯酉 辰戌 巳亥', six: '子丑 寅亥 卯戌 辰酉 巳申 午未', same: [...BRANCHES].map((x) => x + x).join(' '), stem: '甲己 乙庚 丙辛 丁壬 戊癸',
};
const meets = (kind, day, p) => { const list = kind === 'stem' ? STEMS : BRANCHES, key = kind === 'stem' ? 'stem' : 'branch';
  const x = list[day[key]], y = list[p[key]]; return PAIRS[kind].split(' ').some((c) => c === x + y || c === y + x); };
const KINDS = ['clash', 'six', 'same', 'stem'], ORDER = ['day', 'month', 'hour', 'year'];
const expect = (pillars, day) => { for (const kind of KINDS) for (const at of ORDER) if (pillars[at] && meets(kind, day, pillars[at])) return { at, kind }; return null; };
const sixty = Array.from({ length: 60 }, (_, i) => ({ stem: i % 10, branch: i % 12 }));

const lone = [];
for (const at of ORDER) for (const p of sixty) for (const day of sixty) {
  const pillars = { year: null, month: null, day: null, hour: null, [at]: p };
  if (JSON.stringify(touchOf(pillars, day)) !== JSON.stringify(expect(pillars, day))) lone.push([at, p, day]);
}
check('เสาเดียว: ครบ 60 เสา × 60 วัน × 4 เสา', lone, []);

const start = Date.UTC(2026, 11, 1) / 864e5, isoAt = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
const dayAt = (n) => ({ stem: (n + 7) % 10, branch: (n + 5) % 12 }); // 1 ม.ค. 1970 = 辛巳
let seed = 5; const r = (n) => (seed = (seed * 48271) % 2147483647) % n;
const wrong = [], near = [], used = new Set();
for (let i = 0; i < 400; i++) {
  const { pillars } = chartOf({ year: 1940 + r(75), month: 1 + r(12), day: 1 + r(28), hour: r(24), minute: r(60), knowTime: i % 4 > 0, zone: 420, longitude: 100.5, solar: true, lateZi: 'next' });
  const last = {};
  for (let n = start; n < start + 730; n++) {
    const touch = touchOf(pillars, dayAt(n));
    if (JSON.stringify(touch) !== JSON.stringify(expect(pillars, dayAt(n)))) wrong.push([i, isoAt(n)]);
    if (!touch) continue;
    const { title } = readingOf(touch, isoAt(n), READINGS);
    if (title in last && n - last[title] < 30) near.push([title, n - last[title]]);
    last[title] = n; used.add(title);
  }
}
check('400 ดวง 2 ปี: เลือกเรื่องตามลำดับ รวมดวงที่ไม่รู้เวลาเกิด', wrong, []);
check('ข้อความเดิมไม่กลับมาภายใน 30 วัน', near, []);
check('ได้ใช้ครบทุกข้อความ', used.size, 48);
check('เสาของวันตรงกับตัวคำนวณดวง ข้ามปีและ 29 ก.พ.', ['2026-12-31', '2027-01-01', '2028-02-29', '2028-03-01'].map((iso) => { const [year, month, day] = iso.split('-').map(Number); const { stem, branch } = chartOf({ year, month, day, knowTime: false, zone: 0, longitude: 0 }).pillars.day, w = dayAt(Date.parse(iso) / 864e5); return stem === w.stem && branch === w.branch; }), [true, true, true, true]);
check('วันถัดไป ข้ามปีและ 29 ก.พ.', ['2026-12-31', '2028-02-28', '2028-02-29'].map(nextDay), ['2027-01-01', '2028-02-29', '2028-03-01']);

const all = ORDER.flatMap((at) => KINDS.flatMap((kind) => READINGS[at][kind].map((set) => [at, kind, set])));
check('ครบ 4 เรื่อง × 4 จังหวะ × 3 ชุด และครบ 3 ส่วน', [all.length, all.filter(([, , s]) => s.length !== 3 || s.some((t) => !t || t !== t.trim())).length, Object.keys(AREAS).sort()], [48, 0, ['day', 'hour', 'month', 'year']]);
const lines = all.flatMap(([, , s]) => s);
check('ไม่มีข้อความซ้ำ', new Set(lines).size, lines.length);
const BANNED = /ดวงตก|โชคร้าย|เคราะห์|อันตราย|ระวัง|อุบัติเหตุ|ลงทุน|หุ้น|หวย|กู้|โรค|ป่วย|สามี|ภรรยา|แฟน|ลูกของคุณ|พ่อแม่|หัวหน้า|เจ้านาย|ชง/;
check('ไม่มีคำทำนาย คำขู่ หรือคำที่สมมติชีวิตผู้อ่าน', lines.filter((t) => BANNED.test(t)), []);
check('ความยาวพออ่านบนโทรศัพท์', all.filter(([, , [a, x, y]]) => a.length > 60 || x.length > 160 || y.length > 130).map(([, , [a]]) => a), []);

console.log(failed ? `\nไม่ผ่าน ${failed} ข้อ` : '\nผ่านทั้งหมด');
process.exit(failed ? 1 : 0);
