// คำนวณผังดวงฉบับเต็ม — ไม่มีข้อความแสดงผลและไม่แตะหน้าเว็บ จึงทดสอบใน Node ได้ตรง ๆ
// เสา วัยจร ปีจร เดือนจร และวันจีนมาจาก lunar-javascript (รับ Solar เข้ามา) ส่วนที่ไลบรารีไม่มีคำนวณเพิ่มที่นี่
import {
  chartOf, STEMS, BRANCHES, ELEMENTS, stemElement, branchElement, isYang, hiddenStems, godOf, familyOf,
  starsOf, strengthOf, voidBranches, interactionsOf, trine,
  DAY_NOBLE, NIGHT_NOBLE, SCHOLAR, LU, STUDY, RED, BLADE, PEACH, HORSE, CANOPY, GENERAL, ROBBERY, LOST, HEAVEN_VIRTUE, MONTH_VIRTUE,
} from '../bazi/engine.js';

const HOUR = 3600000;
const mod = (n, m) => ((n % m) + m) % m;
const KEYS = ['year', 'month', 'day', 'hour'];
const FAMILIES = ['resource', 'peer', 'output', 'wealth', 'authority'];

function parse(ganzhi) {
  const stem = STEMS.indexOf(ganzhi[0]);
  const branch = BRANCHES.indexOf(ganzhi[1]);
  return pillarOf(stem, branch);
}
function pillarOf(stem, branch) {
  for (let index = stem; index < 60; index += 10) if (index % 12 === branch) return { stem, branch, index };
  throw new Error('ราศีบนและล่างคนละขั้ว');
}

// 12 ช่วงชีวิต (0 = 长生) — ราศีบนหยางนับเดินหน้า หยินนับถอยหลัง จากราศีที่กำเนิด (ตาราง 学堂 คือราศีเดียวกัน)
const stageOf = (dm, branch) => mod((branch - STUDY[dm][0]) * (isYang(dm) ? 1 : -1), 12);

// เติมสิบเทพและช่วงชีวิตให้เสา โดยเทียบกับดิถีของผังนี้เสมอ
const cell = (p, dm) => ({ ...p, god: godOf(dm, p.stem), branchGod: godOf(dm, hiddenStems(p.branch)[0]), stage: stageOf(dm, p.branch) });

const eightChar = (Solar, ms, lateZi) => {
  const d = new Date(ms);
  const e = Solar.fromYmdHms(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()).getLunar().getEightChar();
  e.setSect(lateZi === 'same' ? 2 : 1); // 1 = หลัง 23:00 นับเป็นวันใหม่
  return e;
};

// 命宫 และ 身宫 — รับราศีเดือนและยามที่มาจากเวลาคนละแบบได้
// 命宫 เลยสารทกลางเดือน (中气) แล้วนับเป็นเดือนถัดไป ตามตำรา 命理探源 · 身宫 ใช้สูตรของไลบรารี
function palace(yearStem, position) {
  return pillarOf(mod((yearStem % 5) * 2 + 1 + position, 10), mod(position + 1, 12));
}
export function lifePalaceOf(year, month, hour, afterMid) {
  const sum = mod(month.branch - 2 + (afterMid ? 1 : 0), 12) + mod(hour.branch - 2, 12) + 2; // 寅 = 1
  return palace(year.stem, (sum >= 14 ? 26 : 14) - sum);
}
function bodyPalaceOf(year, month, hour) {
  const body = mod(month.branch - 2, 12) + hour.branch + 2; // เดือนนับ 寅 = 1 ยามนับ 子 = 1
  return palace(year.stem, body > 12 ? body - 12 : body);
}

// กำลังธาตุตามฤดู: เจ้าฤดู 5 · ลูกของเจ้าฤดู 4 · แม่ของเจ้าฤดู 3 · ผู้คุมเจ้าฤดู 2 · ผู้ถูกเจ้าฤดูคุม 1
const POWER = [5, 4, 1, 2, 3]; // เรียงตามระยะห่างจากธาตุเจ้าฤดูในวงจรหล่อเลี้ยง
function balanceOf(pillars) {
  const dm = pillars.day.stem;
  const season = branchElement(pillars.month.branch);
  const counts = [0, 0, 0, 0, 0];
  let chars = 0;
  for (const k of KEYS) {
    if (!pillars[k]) continue;
    counts[stemElement(pillars[k].stem)]++;
    counts[branchElement(pillars[k].branch)]++;
    chars += 2;
  }
  const rows = FAMILIES.map((family) => {
    const e = [0, 1, 2, 3, 4].find((x) => familyOf(dm, x) === family);
    const power = POWER[mod(e - season, 5)];
    return { family, element: ELEMENTS[e], power, count: counts[e], total: power * counts[e] };
  });
  return { rows, self: rows[0].total + rows[1].total, others: rows[2].total + rows[3].total + rows[4].total, chars };
}

const TREASURY = [7, 10, 4, 1, 4]; // คลังของธาตุ ไม้未 ไฟ戌 ดิน辰 โลหะ丑 น้ำ辰

// 十灵日: 甲辰 乙亥 丙辰 丁酉 戊午 庚戌 庚寅 辛亥 壬寅 癸未 (己 ไม่มี)
const SPIRIT = ['辰', '亥', '辰', '酉', '午', '', '戌寅', '亥', '寅', '未'].map((s) => [...s].map((c) => BRANCHES.indexOf(c)));
// 胞 คืออีกชื่อของช่วงชีวิต 绝
const EMBRYO = STEMS.map((_, dm) => BRANCHES.findIndex((_b, branch) => stageOf(dm, branch) === 9));

function starTableOf(p) {
  const dm = p.day.stem;
  const group = trine(p.year.branch);
  const list = KEYS.filter((k) => p[k]);
  const branch = (key, set) => ({ key, targets: set.map((b) => BRANCHES[b]), present: list.some((k) => set.includes(p[k].branch)) });
  const char = (key, c) => ({ key, targets: [c], present: list.some((k) => STEMS[p[k].stem] === c || BRANCHES[p[k].branch] === c) });
  return {
    month: [char('heavenVirtue', HEAVEN_VIRTUE[p.month.branch]), char('monthVirtue', STEMS[MONTH_VIRTUE[trine(p.month.branch)]])],
    year: [['peach', PEACH], ['general', GENERAL], ['lost', LOST], ['canopy', CANOPY], ['horse', HORSE], ['robbery', ROBBERY]]
      .map(([key, table]) => branch(key, [table[group]])),
    day: [
      ...[['dayNoble', DAY_NOBLE[dm]], ['nightNoble', NIGHT_NOBLE[dm]], ['scholar', SCHOLAR[dm]], ['lu', LU[dm]], ['study', STUDY[dm]]].map(([key, set]) => branch(key, set)),
      char('wealth', STEMS[mod(dm + 4, 10)]), // 天财 = ธาตุที่ดิถีคุม ขั้วเดียวกัน
      { ...branch('spirit', SPIRIT[dm]), present: SPIRIT[dm].includes(p.day.branch) }, // 十灵 นับที่เสาวันเท่านั้น
      branch('embryo', [EMBRYO[dm]]),
      ...[['red', RED[dm]], ['blade', BLADE[dm] || []]].map(([key, set]) => branch(key, set)),
    ],
  };
}

// สารทที่เกิดและเวลาเริ่มตามนาฬิกาของที่เกิด · ไม่รู้เวลาและวันนั้นมีการเปลี่ยนสารท = โดยประมาณ
function birthTermOf(lunar, term, local, offset, know) {
  const at = (jq) => { const s = jq.getSolar(); return Date.UTC(s.getYear(), s.getMonth() - 1, s.getDay(), s.getHour(), s.getMinute(), s.getSecond()) - 8 * HOUR + offset * 60000; };
  const day = (ms) => Math.floor(ms / (24 * HOUR));
  const start = at(term);
  return { name: term.getName(), start, approx: !know && [start, at(lunar.getNextJieQi(false))].some((t) => day(t) === day(local)) };
}

export function fullChartOf(birth, Solar) {
  const base = chartOf(birth); // ใช้เฉพาะการแปลงเวลาและคำเตือนใกล้รอยต่อ
  const know = birth.knowTime !== false;
  const { local, solar, offset } = base.time;
  // ไลบรารีเก็บเวลาสารทเป็น UTC+8 คงที่ ปี เดือน และวัยจรจึงใช้เวลานั้น ส่วนวันและยามใช้เวลาของที่เกิด
  const moment = eightChar(Solar, local - offset * 60000 + 8 * HOUR, birth.lateZi);
  const place = eightChar(Solar, solar, birth.lateZi);
  const raw = { year: parse(moment.getYear()), month: parse(moment.getMonth()), day: parse(place.getDay()), hour: know ? parse(place.getTime()) : null };
  const dm = raw.day.stem;
  const stars = starsOf(raw);
  const pillars = {};
  for (const k of ['hour', 'day', 'month', 'year']) {
    pillars[k] = raw[k] && {
      ...cell(raw[k], dm), ...(k === 'day' ? { god: null } : {}),
      hidden: hiddenStems(raw[k].branch).map((stem) => ({ stem, god: godOf(dm, stem) })), stars: stars[k],
    };
  }
  const term = moment.getLunar().getPrevJieQi(false);
  const life = know ? lifePalaceOf(raw.year, raw.month, raw.hour, term.isQi()) : null;
  const body = know ? bodyPalaceOf(raw.year, raw.month, raw.hour) : null;

  const lunar = Solar.fromYmd(birth.year, birth.month, birth.day).getLunar();
  const yun = moment.getYun(birth.gender === 'male' ? 1 : 0, 1);
  const startYear = yun.getStartSolar().getYear();
  const cycles = yun.getDaYun(11).slice(1).map((d, i) => {
    const from = startYear + i * 10;
    return { ...cell(parse(d.getGanZhi()), dm), from, to: from + 9, age: from - birth.year + 1 };
  });
  const el = stemElement(dm);
  return {
    pillars, dayMaster: dm,
    palaces: { body: body && cell(body, dm), conception: cell(parse(moment.getTaiYuan()), dm), life: life && cell(life, dm) },
    baziYear: birth.year - (mod(birth.year - 4, 60) === raw.year.index ? 0 : 1),
    voids: voidBranches(raw.day.index),
    lunarDate: { year: lunar.getYear(), month: Math.abs(lunar.getMonth()), day: lunar.getDay(), leap: lunar.getMonth() < 0 },
    birthTerm: birthTermOf(moment.getLunar(), term, local, offset, know),
    time: base.time, nearTerm: base.nearTerm,
    strength: strengthOf(raw), balance: balanceOf(raw), starTable: starTableOf(raw),
    treasury: TREASURY[mod(el + 2, 5)],
    child: ELEMENTS[mod(el + (birth.gender === 'male' ? 3 : 1), 5)],
    luck: {
      startYears: yun.getStartYear(), startMonths: yun.getStartMonth(), startYear, approx: !know, forward: yun.isForward(),
      before: Array.from({ length: startYear - birth.year }, (_, i) => birth.year + i), cycles,
    },
  };
}

// กลางปีและกลางเดือนอยู่หลังรอยต่อสารทเสมอ จึงได้เสาของปีและเดือนนั้นพอดี
export const annualOf = (year, dm, Solar) => ({ ...cell(parse(Solar.fromYmd(year, 7, 1).getLunar().getYearInGanZhiExact()), dm), year });
export const monthsOf = (year, dm, Solar) => Array.from({ length: 12 }, (_, i) => (
  { ...cell(parse(Solar.fromYmd(year, i + 1, 15).getLunar().getMonthInGanZhiExact()), dm), month: i + 1 }));

// ลัคนาจรรายปี (小限): ปีเกิดอยู่ที่ลัคนา แล้วถอยปีละหนึ่งเสา · ปีปาจื้อของคนเกิดก่อน 立春 คือปีก่อนหน้า
export function annualLifeOf(chart, year) {
  const { life } = chart.palaces;
  if (!life) return null;
  const index = mod(life.index - (year - chart.baziYear), 60);
  return { ...cell(pillarOf(index % 10, index % 12), chart.dayMaster), year };
}

const SIDE = 5; // จำนวนแท่งแต่ละข้างของแท่งกลาง

export function currentSelection(chart, year) {
  const { cycles } = chart.luck;
  if (year < cycles[0].from) return { cycle: 'before', year, center: year };
  const i = cycles.findIndex((c) => year <= c.to);
  const last = cycles.length - 1;
  return i < 0 ? { cycle: last, year: cycles[last].to, center: cycles[last].from + SIDE } : { cycle: i, year, center: year };
}

// กดเลือกวัยจร: ช่วงปัจจุบันกลับมาที่ปีปัจจุบัน ช่วงอื่นตั้งกลางช่วงเพื่อให้ปีจรครอบทั้งสิบปี
export function pickCycle(chart, cycle, thisYear) {
  const now = currentSelection(chart, thisYear);
  if (now.cycle === cycle) return now;
  const { before, cycles } = chart.luck;
  if (cycle === 'before') return { cycle, year: before[0], center: before[0] + SIDE };
  const center = cycles[cycle].from + SIDE;
  return { cycle, year: center, center };
}

// ปีจร 11 ปี มี center อยู่กลาง ตัดปีก่อนเกิดและปีหลังวัยจรสุดท้ายออก
export function yearsAround(chart, center) {
  const { before, cycles } = chart.luck;
  const first = before.length ? before[0] : cycles[0].from;
  return Array.from({ length: SIDE * 2 + 1 }, (_, i) => center - SIDE + i).filter((y) => y >= first && y <= cycles[cycles.length - 1].to);
}

// เดือนจร 11 เดือน: ปีนี้ให้เดือนปาจื้อปัจจุบัน (นับตามสารท) อยู่กลาง ปีอื่นให้เดือน 7 อยู่กลาง จึงเห็นเดือน 2–12 ของปีนั้น
export function monthsAround(year, dm, Solar, today = new Date()) {
  const cache = {};
  const at = (n) => { const y = Math.floor(n / 12); cache[y] = cache[y] || monthsOf(y, dm, Solar); return { ...cache[y][n - y * 12], year: y }; };
  const same = (m) => STEMS[m.stem] + BRANCHES[m.branch] === Solar.fromDate(today).getLunar().getMonthInGanZhiExact();
  let now = today.getFullYear() * 12 + today.getMonth();
  if (!same(at(now))) now -= 1; // ต้นเดือนก่อนถึงสารท ยังเป็นเดือนปาจื้อของเดือนก่อน
  const center = year === today.getFullYear() ? now : year * 12 + 6;
  return Array.from({ length: SIDE * 2 + 1 }, (_, i) => center - SIDE + i).map((n) => ({ ...at(n), now: n === now }));
}

export function phaseInteractions(chart, cycle, annual) {
  const natal = KEYS.filter((k) => chart.pillars[k]).map((at) => ({ at, ...chart.pillars[at] }));
  const luck = cycle ? [{ ...cycle, at: 'luck' }] : [];
  return {
    natal: interactionsOf(natal),
    luck: cycle ? interactionsOf([...natal, ...luck], (ats) => ats.includes('luck')) : [],
    annual: interactionsOf([...natal, ...luck, { ...annual, at: 'annual' }], (ats) => ats.includes('annual')),
  };
}
