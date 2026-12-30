// ตรวจการคำนวณผังดวงฉบับเต็ม — ใช้: npm run check:fullchart
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { chartOf, STEMS, BRANCHES, NOBLE, DAY_NOBLE, NIGHT_NOBLE, interactionsOf, termTime } from '../src/bazi/engine.js';
import { TEN_GODS } from '../src/data/tengods.js';
import { zodiacArt, BADGE_COLORS } from '../src/fullchart/zodiac-art.js';
import { STAGES, TERMS, TABLE_STARS } from '../src/fullchart/text.js';
import { fullChartOf, annualOf, monthsOf, yearsAround, monthsAround, pickCycle, currentSelection, phaseInteractions, annualLifeOf, lifePalaceOf } from '../src/fullchart/chart.js';

const { Solar, Lunar } = createRequire(import.meta.url)('../src/vendor/lunar-javascript/lunar.js');
let failed = 0;
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`  ${ok ? 'OK  ' : 'FAIL'} ${name}${ok ? '' : ` ได้ ${JSON.stringify(got)} ควรเป็น ${JSON.stringify(want)}`}`);
};
const STAGE = [...'长沐冠临帝衰病死墓绝胎养']; // ตัวแรกของชื่อ 12 ช่วงชีวิต ตามลำดับของ Cell.stage
const gz = (p) => (p ? STEMS[p.stem] + BRANCHES[p.branch] : null);
const b = (i) => BRANCHES[i];
const bkk = { zone: 'Asia/Bangkok', longitude: 100.5, solar: true, knowTime: true, lateZi: 'next' };
const birth = (year, month, day, hour, minute, gender, more) => ({ ...bkk, year, month, day, hour, minute, gender, ...more });
const full = (...a) => fullChartOf(birth(...a), Solar);
const four = (c) => ['year', 'month', 'day', 'hour'].map((k) => gz(c.pillars[k])).join(' ');
const targets = (list) => list.map((x) => x.targets.join(''));

// ตรวจดวงสุ่มหนึ่งชุด (รันในเธรดแยก)
const HAN_GOD = Object.fromEntries(Object.entries(TEN_GODS).flatMap(([f, g]) => ['same', 'opposite'].map((k) => [g[k].hanzi, `${f}.${k}`])));
function verify(cases) {
  const bad = { pillars: [], palaces: [], gods: [], stages: [], luck: [] };
  let edge = 0;
  for (const x of cases) {
    const tag = `${x.year}-${x.month}-${x.day} ${x.hour}:${x.minute} ${x.lateZi}`;
    const c = fullChartOf(x, Solar);
    const e = chartOf(x);
    if (four(c) !== four(e)) {
      const utc = e.time.local - e.time.offset * 60000;
      const y = new Date(utc).getUTCFullYear();
      let gap = Infinity;
      for (const yy of [y - 1, y, y + 1]) for (let k = 0; k < 12; k++) { try { gap = Math.min(gap, Math.abs(termTime(yy, k) - utc)); } catch { /* นอกช่วง */ } }
      if (gap <= 60000) edge++; else bad.pillars.push(`${tag}: ${four(c)} / ${four(e)}`);
    }
    if (!(c.luck.cycles[0].from >= x.year && c.luck.cycles[0].from <= x.year + 11 && c.luck.before.length === c.luck.cycles[0].from - x.year)) bad.luck.push(tag);
    // เวลาเดียวกันทั้งดวง: ที่ปักกิ่งแบบไม่ปรับเวลาสุริยะ ทุกค่าต้องเท่ากับที่ไลบรารีให้มาตรง ๆ
    const z = { ...x, zone: 480, solar: false };
    const same = fullChartOf(z, Solar);
    const lib = Solar.fromYmdHms(x.year, x.month, x.day, x.hour, x.minute, 0).getLunar().getEightChar();
    lib.setSect(x.lateZi === 'next' ? 1 : 2);
    // ลัคนา: ก่อนสารทกลางเดือนเท่ากับไลบรารี หลังจากนั้นถอยหนึ่งราศี (ตำรา 命理探源 นับเป็นเดือนถัดไป)
    const past = Solar.fromYmdHms(x.year, x.month, x.day, x.hour, x.minute, 0).getLunar().getPrevJieQi(false).isQi();
    const libLife = BRANCHES.indexOf(lib.getMingGong()[1]);
    if (same.palaces.life.branch !== (past ? (libLife + 11) % 12 : libLife) || (!past && gz(same.palaces.life) !== lib.getMingGong()) || gz(same.palaces.body) !== lib.getShenGong() || gz(same.palaces.conception) !== lib.getTaiYuan()) bad.palaces.push(tag);
    for (const [k, n] of [['year', 'Year'], ['month', 'Month'], ['day', 'Day'], ['hour', 'Time']]) {
      const p = same.pillars[k];
      if (gz(p) !== lib[`get${n}`]()) bad.pillars.push(`${tag} ${n}`);
      if (k !== 'day' && p.god !== HAN_GOD[lib[`get${n}ShiShenGan`]()]) bad.gods.push(`${tag} ${n}`);
      if (p.hidden.map((h) => STEMS[h.stem]).sort().join('') !== [...lib[`get${n}HideGan`]()].sort().join('')) bad.gods.push(`${tag} hidden ${n}`);
      if (STAGE[p.stage] !== lib[`get${n}DiShi`]()[0]) bad.stages.push(`${tag} ${n}`);
    }
  }
  return { bad, edge };
}
if (!isMainThread) {
  parentPort.postMessage(verify(workerData));
  process.exit(0);
}

// ---------- ดวงในภาพอ้างอิง ----------
const S = full(2026, 12, 26, 11, 28, 'male');
check('สี่เสา', four(S), '丙午 庚子 甲戌 庚午');
check('เรือน', [gz(S.palaces.life), gz(S.palaces.body), gz(S.palaces.conception)], ['戊戌', '乙未', '辛卯']);
// ตัวอย่างในตำรา 命理探源: 道光二十六年十二月十九日申时 หลัง大寒 ได้ 乙未
{
  const d = Lunar.fromYmd(1846, 12, 19).getSolar();
  const m = Solar.fromYmdHms(d.getYear(), d.getMonth(), d.getDay(), 15, 30, 0).getLunar();
  check('ลัคนาตามตัวอย่างในตำรา', gz(lifePalaceOf({ stem: 2 }, { branch: 1 }, { branch: 8 }, m.getPrevJieQi(false).isQi())), '乙未');
}
check('ลัคนาจรรายปีตรงภาพ 2569–2573', [2026, 2027, 2028, 2029, 2030].map((y) => gz(annualLifeOf(S, y))), ['戊戌', '丁酉', '丙申', '乙未', '甲午']);
check('ลัคนาจร เกิดก่อนเริ่มฤดูใบไม้ผลิ นับจากปีปาจื้อ', (() => { const j = full(2027, 1, 10, 9, 0, 'male'); return [gz(j.pillars.year), gz(annualLifeOf(j, 2026)) === gz(j.palaces.life), (j.palaces.life.index - annualLifeOf(j, 2027).index + 60) % 60]; })(), ['丙午', true, 1]);
check('สารทที่เกิด', [S.birthTerm.name, TERMS.findIndex((t) => t[0] === S.birthTerm.name) + 1, new Date(S.birthTerm.start).toISOString().slice(0, 10), S.birthTerm.approx], ['冬至', 22, '2026-12-22', false]);
check('สารทที่เกิด ไม่รู้เวลาในวันเปลี่ยนสารท', full(2026, 12, 22, 0, 0, 'male', { knowTime: false }).birthTerm.approx, true);
{
  const names = new Set();
  for (let m = 1; m <= 12; m++) for (const d of [1, 12, 27]) names.add(full(2025, m, d, 12, 0, 'male').birthTerm.name);
  check('ชื่อสารทครบ 24 ตรงกับไลบรารี', [names.size, TERMS.length, [...names].filter((n) => !TERMS.some((t) => t[0] === n))], [24, 24, []]);
}
check('ผู้อุปถัมภ์กลางวันกับกลางคืนรวมกันได้ชุดเดิม', [...STEMS].filter((_, i) => [DAY_NOBLE[i][0], NIGHT_NOBLE[i][0]].sort().join() !== [...NOBLE[i]].sort().join()), []);
{
  const p = (s, at) => ({ at, stem: STEMS.indexOf(s[0]), branch: BRANCHES.indexOf(s[1]) });
  const types = (a, z) => interactionsOf([p(a, 'year'), p(z, 'day')]).map((x) => [x.type, x.parts.map((q) => q.char).join('')]);
  check('ราศีบนปะทะสี่คู่ ไม่ซ้ำกับควบคุม', [['甲子', '庚子'], ['辛丑', '乙丑'], ['丙寅', '壬寅'], ['癸卯', '丁卯']].map(([a, z]) => types(a, z)), [[['stemClash', '庚甲']], [['stemClash', '辛乙']], [['stemClash', '壬丙']], [['stemClash', '癸丁']]]);
  check('ราศีบนที่ควบคุมแต่ไม่ปะทะ', types('甲子', '戊子'), [['stemControl', '甲戊']]);
  check('ประสานแฝงสามคู่', [['甲寅', '甲寅', '丑'], ['甲寅', '甲申', '卯'], ['甲寅', '甲午', '亥']].map(([, z, o]) => interactionsOf([p(z, 'year'), { at: 'day', stem: 0, branch: BRANCHES.indexOf(o) }]).filter((x) => x.type === 'darkCombine').length), [1, 1, 1]);
}
check('คงบ๊วง ขุมคลัง ราศีลูก', [S.voids.map(b), b(S.treasury), S.child], [['申', '酉'], '辰', 'metal']);
check('ราศีลูกของหญิง', full(2026, 12, 26, 11, 28, 'female').child, 'fire');
check('วันจีน', [S.lunarDate.month, S.lunarDate.day, S.lunarDate.leap], [11, 18, false]);
check('12 ช่วงชีวิต', ['hour', 'day', 'month', 'year'].map((k) => STAGE[S.pillars[k].stage]), ['死', '养', '沐', '死']);
check('สิบเทพ', ['hour', 'day', 'month', 'year'].map((k) => S.pillars[k].god), ['authority.same', null, 'authority.same', 'output.same']);
check('ราศีแฝงของวัน', S.pillars.day.hidden.map((h) => STEMS[h.stem]).sort(), ['戊', '辛', '丁'].sort());
check('สมดุล', [S.balance.self, S.balance.others, S.balance.chars], [9, 11, 8]);
check('กำลัง', S.balance.rows.map((r) => [r.family, r.power, r.count]),
  [['resource', 5, 1], ['peer', 4, 1], ['output', 1, 3], ['wealth', 2, 1], ['authority', 3, 2]]);
check('เริ่มวัยจร', [S.luck.startYears, S.luck.startMonths, S.luck.startYear, S.luck.approx], [3, 5, 2030, false]);
check('วัยจร', S.luck.cycles.slice(0, 3).map((c) => [gz(c), c.age, c.from, c.to]), [['辛丑', 5, 2030, 2039], ['壬寅', 15, 2040, 2049], ['癸卯', 25, 2050, 2059]]);
check('วัยจร 10 ช่วง', S.luck.cycles.length, 10);
check('ก่อนวัยจร', S.luck.before, [2026, 2027, 2028, 2029]);
check('ปีจร', [2026, 2030, 2041].map((y) => gz(annualOf(y, 0, Solar))), ['丙午', '庚戌', '辛酉']);
check('เดือนจร 2026', monthsOf(2026, 0, Solar).map(gz).join(' '), '己丑 庚寅 辛卯 壬辰 癸巳 甲午 乙未 丙申 丁酉 戊戌 己亥 庚子');
check('ดาวเดือน', targets(S.starTable.month), ['巳', '壬']);
check('ดาวปี 桃花将星亡神华盖驿马劫煞', targets(S.starTable.year), ['卯', '午', '巳', '戌', '申', '亥']);
check('ดาวดิถี 阳贵阴贵文昌禄学堂天财十灵胞胎红艳羊刃', targets(S.starTable.day), ['未', '丑', '巳', '寅', '亥', '戊', '辰', '申', '午', '卯']);
check('ดาวในตารางมีชื่อครบ', Object.values(S.starTable).flat().filter((x) => !TABLE_STARS[x.key]).map((x) => x.key), []);
check('十灵 นับเฉพาะเสาวัน', [full(2026, 12, 26, 11, 28, 'male'), full(2027, 1, 25, 11, 28, 'male')].map((c) => [gz(c.pillars.day), c.starTable.day.find((x) => x.key === 'spirit').present]), [['甲戌', false], ['甲辰', true]]);
check('ดาวที่มีในดวง', Object.values(S.starTable).flat().filter((x) => x.present).map((x) => x.key), ['general', 'canopy', 'red']);
const acts = phaseInteractions(S, S.luck.cycles[0], annualOf(2030, 0, Solar));
check('ปฏิกิริยา ดวงเกิดและวัยจร', [acts.natal.length, acts.luck.length], [9, 6]);
check('ปฏิกิริยา ปีจรแต่ละคู่ต้องมีปีจร', acts.annual.length > 0 && acts.annual.every((x) => x.parts.some((p) => p.at === 'annual')), true);
check('ปฏิกิริยา ก่อนวัยจร', phaseInteractions(S, null, annualOf(2027, 0, Solar)).luck, []);

// ---------- ศัพท์และฟอนต์ ----------
check('ชื่อ 12 ช่วงชีวิตเรียงตามลำดับ', STAGES.map((s) => s[0][0]), STAGE);
check('ชื่อไทยของ 12 ช่วงชีวิตไม่ซ้ำ', new Set(STAGES.map((s) => s[1])).size, 12);
{
  const at = (f) => new URL(`../${f}`, import.meta.url);
  const files = [...readdirSync(at('src/fullchart')).filter((f) => f.endsWith('.js')).map((f) => `src/fullchart/${f}`),
    'src/lib/full-chart-page.js', 'src/bazi/text.js', 'src/data/tengods.js'].filter((f) => existsSync(at(f)));
  const used = new Set(files.flatMap((f) => readFileSync(at(f), 'utf8').replace(/^\s*\/\/.*$|\s\/\/ .*$/gm, '').match(/\p{Script=Han}/gu) || []));
  const font = readFileSync(at('src/styles/fonts.css'), 'utf8').split('@font-face').find((x) => x.includes('Noto Sans SC'));
  const ranges = [...font.matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/gi)].map((m) => [parseInt(m[1], 16), parseInt(m[2] || m[1], 16)]);
  check('ฟอนต์มีอักษรจีนครบ', [...used].filter((c) => !ranges.some(([a, z]) => c.codePointAt(0) >= a && c.codePointAt(0) <= z)).join(''), '');
}

// ---------- ภาพ 12 นักษัตร ----------
const ART = BRANCHES.map((_, i) => zodiacArt(i));
check('ภาพนักษัตรครบ 12 ไม่ซ้ำ', new Set(ART.map((a) => a.slice(a.lastIndexOf('<path')))).size, 12);
check('ภาพนักษัตรไม่ดึงไฟล์ ไม่มีตัวหนังสือ ไม่มีค่าเสีย', ART.filter((a) => /<image|href|<text|url\((?!#zodiac-)|NaN|undefined/.test(a)).length, 0);
check('สีวงกลมตามธาตุของนักษัตร', ART.map((a) => Object.keys(BADGE_COLORS).find((e) => BADGE_COLORS[e].every((c) => a.includes(`stop-color="${c}"`)) && a.includes(`fill="url(#zodiac-${e})"`))),
  ['water', 'earth', 'wood', 'wood', 'earth', 'fire', 'fire', 'earth', 'metal', 'metal', 'earth', 'water']);
const lum = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, k) => s + v * [0.2126, 0.7152, 0.0722][k], 0);
const middle = ([a, z]) => `#${[1, 3, 5].map((k) => Math.round((parseInt(a.slice(k, k + 2), 16) + parseInt(z.slice(k, k + 2), 16)) / 2).toString(16).padStart(2, '0')).join('')}`;
check('ภาพขาวตัดกับสีกลางวงกลมอย่างน้อย 3:1', Object.entries(BADGE_COLORS).filter(([, c]) => 1.05 / (lum(middle(c)) + 0.05) < 3).map(([e]) => e), []);

// ---------- กรณีขอบ ----------
const A = full(2000, 1, 1, 22, 30, 'male');
check('ดิถีคนละตัวกับเวลาปักกิ่ง', [gz(A.pillars.day), A.pillars.year.god], ['戊午', 'peer.opposite']);
const N = full(1999, 12, 31, 23, 30, 'male');
check('31 ธ.ค. นับอายุจากปีท้องถิ่น', [N.luck.cycles[0].from, N.luck.cycles[0].age, N.luck.before[0]], [2008, 10, 1999]);
check('เลือกช่วงปัจจุบัน', currentSelection(S, 2045), { cycle: 1, year: 2045, center: 2045 });
check('ก่อนวัยจรแรก', currentSelection(S, 2027), { cycle: 'before', year: 2027, center: 2027 });
const adult = full(1990, 8, 15, 14, 30, 'female');
const span = (l) => [l[0], l[5], l[l.length - 1], l.length];
const ym = (l) => l.map((m) => `${m.year}-${m.month}`);
check('ปีจร 11 แท่ง ปีปัจจุบันตรงกลาง', span(yearsAround(adult, 2026)), [2021, 2026, 2031, 11]);
check('ปีจรไม่ย้อนก่อนปีเกิด', yearsAround(S, 2027), [2026, 2027, 2028, 2029, 2030, 2031, 2032]);
check('กดวัยจรอื่น ปีจรครอบทั้งช่วง', [pickCycle(S, 1, 2026), span(yearsAround(S, 2045))], [{ cycle: 1, year: 2045, center: 2045 }, [2040, 2045, 2050, 11]]);
check('กดกลับมาวัยจรปัจจุบัน ได้ปีปัจจุบัน', pickCycle(adult, currentSelection(adult, 2026).cycle, 2026).year, 2026);
check('กดก่อนเข้าวัยจร เริ่มที่ปีเกิด', [pickCycle(S, 'before', 2045).year, yearsAround(S, pickCycle(S, 'before', 2045).center)[0]], [2026, 2026]);
for (const [at, year, want] of [['2026-12-29T12:00', 2026, ['2026-7', '2026-12', '2027-5']], ['2026-12-03T12:00', 2026, ['2026-6', '2026-11', '2027-4']], ['2027-01-02T12:00', 2027, ['2026-7', '2026-12', '2027-5']], ['2026-12-29T12:00', 2030, ['2030-2', '2030-7', '2030-12']]]) {
  const l = monthsAround(year, 0, Solar, new Date(at));
  check(`เดือนจร 11 แท่ง วันที่ ${at.slice(0, 10)} ปี ${year}`, [ym(l)[0], ym(l)[5], ym(l)[10], l.length, ym(l.filter((m) => m.now))], [...want, 11, year === 2030 ? [] : [want[1]]]);
}
check('เดือนจรข้ามปีใช้เสาของปีนั้น', monthsAround(2026, 0, Solar, new Date('2026-12-29T12:00')).map(gz).join(' '), [...monthsOf(2026, 0, Solar).slice(6), ...monthsOf(2027, 0, Solar).slice(0, 5)].map(gz).join(' '));
const old = full(1900, 1, 1, 12, 0, 'male');
check('เกินช่วงที่ 10', [currentSelection(old, 2026).cycle, currentSelection(old, 2026).year], [9, old.luck.cycles[9].to]);
const U = full(2026, 12, 26, 11, 28, 'male', { knowTime: false });
check('ไม่รู้เวลา', [U.pillars.hour, U.palaces.life, U.palaces.body, U.balance.chars, U.luck.approx], [null, null, null, 6, true]);
check('ไม่รู้เวลา ปฏิกิริยาไม่มีเสาเวลา', phaseInteractions(U, U.luck.cycles[0], annualOf(2030, 0, Solar)).natal.some((x) => x.parts.some((p) => p.at === 'hour')), false);

// ---------- ดวงสุ่ม ----------
let seed = 7;
const rnd = (k) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % k; };
const cases = [];
for (let i = 0; i < 4000; i++) cases.push(birth(1900 + rnd(127), 1 + rnd(12), 1 + rnd(28), rnd(24), rnd(60), rnd(2) ? 'male' : 'female', { lateZi: rnd(2) ? 'next' : 'same' }));
for (let i = 0; i < 600; i++) cases.push(birth(1900 + rnd(127), 1 + rnd(12), 1 + rnd(28), 23, rnd(60), 'male', { lateZi: rnd(2) ? 'next' : 'same' }));
const UTC7 = { zone: 420 };
for (let i = 0; i < 600; i++) {
  const d = new Date(termTime(1901 + rnd(125), rnd(12)) + (rnd(25) - 12) * 60000 + 420 * 60000);
  cases.push(birth(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), 'female', UTC7));
}
const JOBS = 4;
const results = await Promise.all(Array.from({ length: JOBS }, (_, j) => new Promise((ok, no) => {
  const w = new Worker(new URL(import.meta.url), { workerData: cases.filter((_, i) => i % JOBS === j) });
  w.once('message', ok);
  w.once('error', no);
})));
const edge = results.reduce((n, r) => n + r.edge, 0);
const bad = Object.fromEntries(Object.keys(results[0].bad).map((k) => [k, results.flatMap((r) => r.bad[k])]));
for (const [k, list] of Object.entries(bad)) check(`สุ่ม ${cases.length} ดวง: ${k}`, list.slice(0, 3), []);
console.log(`  (ต่างกันเพราะเวลาสารทปัดเศษไม่เกิน 1 นาที ${edge} ดวง)`);

console.log(failed ? `\nไม่ผ่าน ${failed} ข้อ` : '\nผ่านทั้งหมด');
process.exit(failed ? 1 : 0);
