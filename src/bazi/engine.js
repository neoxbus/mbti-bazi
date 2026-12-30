// ตัวคำนวณดวงปาจื้อสี่เสา — ไม่มีข้อความแสดงผลและไม่แตะหน้าเว็บ จึงทดสอบใน Node ได้ตรง ๆ
// เสาปีและเสาเดือนตัดตามเวลาจริงของดวงอาทิตย์ (節) ส่วนเสาวันและเสาเวลาใช้เวลาสุริยะของที่เกิด
import { TERMS, TERM_Y0, TERM_Y1 } from './terms.js';

export const STEMS = '甲乙丙丁戊己庚辛壬癸'.split('');
export const BRANCHES = '子丑寅卯辰巳午未申酉戌亥'.split('');
export const STEM_KEYS = ['jia', 'yi', 'bing', 'ding', 'wu', 'ji', 'geng', 'xin', 'ren', 'gui'];
export const ELEMENTS = ['wood', 'fire', 'earth', 'metal', 'water']; // เรียงตามวงจรหล่อเลี้ยง
const BRANCH_ELEMENT = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
// ราศีบนที่ซ่อนอยู่ในราศีล่าง (藏干) ตัวแรกคือพลังหลัก
const HIDDEN = ['癸', '己癸辛', '甲丙戊', '乙', '戊乙癸', '丙庚戊', '丁己', '己丁乙', '庚壬戊', '辛', '戊辛丁', '壬甲']
  .map((s) => [...s].map((c) => STEMS.indexOf(c)));
const HIDDEN_SHARE = { 1: [1], 2: [0.7, 0.3], 3: [0.6, 0.3, 0.1] };

const MIN = 60000;
const DAY = 86400000;
const mod = (n, m) => ((n % m) + m) % m;
export const stemElement = (s) => Math.floor(s / 2);
export const branchElement = (b) => BRANCH_ELEMENT[b];
export const isYang = (i) => i % 2 === 0; // ใช้ได้ทั้งราศีบนและราศีล่าง
export const hiddenStems = (b) => HIDDEN[b];
const pillar = (n) => ({ stem: mod(n, 10), branch: mod(n, 12), index: mod(n, 60) });
// หาลำดับใน 60 จากราศีบนและล่าง
const pillarOf = (stem, branch) => {
  for (let i = stem; i < 60; i += 10) if (i % 12 === branch) return pillar(i);
  throw new Error('ราศีบนและล่างคนละขั้ว');
};

/* ---------- เวลา ---------- */

// เวลาเริ่ม 節 ลำดับ k (0 = 小寒 ในเดือนมกราคม … 11 = 大雪) เป็นมิลลิวินาที UTC
export function termTime(year, k) {
  if (year < TERM_Y0 || year > TERM_Y1) throw new Error('ปีอยู่นอกช่วงที่คำนวณได้');
  const at = ((year - TERM_Y0) * 12 + k) * 4;
  return Date.UTC(year, 0, 1) + parseInt(TERMS.slice(at, at + 4), 36) * MIN;
}

// เวลาต่างจาก UTC (นาที) ของเขตเวลาหนึ่ง ณ เวลาท้องถิ่นนั้น รวมเวลาออมแสงและการเปลี่ยนเขตเวลาในอดีต
export function zoneOffset(zone, localMs) {
  if (typeof zone === 'number') return zone;
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  });
  const offsetAt = (utc) => {
    const p = {};
    for (const part of fmt.formatToParts(new Date(utc))) p[part.type] = Number(part.value);
    return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - utc) / MIN;
  };
  const first = offsetAt(localMs - offsetAt(localMs) * MIN);
  return offsetAt(localMs - first * MIN);
}

// สมการเวลา (นาที) — ดวงอาทิตย์จริงเร็วหรือช้ากว่านาฬิกาเท่าไรในวันนั้น
export function equationOfTime(utcMs) {
  const T = (utcMs / DAY + 2440587.5 - 2451545) / 36525;
  const rad = Math.PI / 180;
  const L = mod(280.46646 + 36000.76983 * T, 360) * rad;
  const M = (357.52911 + 35999.05029 * T) * rad;
  const e = 0.016708634 - 0.000042037 * T;
  const y = Math.tan(((23.439291 - 0.0130042 * T) / 2) * rad) ** 2;
  return (4 / rad) * (y * Math.sin(2 * L) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(2 * L)
    - 0.5 * y * y * Math.sin(4 * L) - 1.25 * e * e * Math.sin(2 * M));
}

/* ---------- สิบเทพ ---------- */

// คืน [กลุ่ม, ขั้วเดียวกันไหม] — ใช้ชื่อกลุ่มเดียวกับ src/data/tengods.js
const FAMILIES = ['peer', 'output', 'wealth', 'authority', 'resource'];
export const familyOf = (dm, element) => FAMILIES[mod(element - stemElement(dm), 5)];
export const godOf = (dm, stem) => `${familyOf(dm, stemElement(stem))}.${isYang(dm) === isYang(stem) ? 'same' : 'opposite'}`;

/* ---------- ความเข้มแข็งและธาตุที่ช่วยปรับสมดุล ---------- */

export const familyElement = (dm, family) => mod(stemElement(dm) + FAMILIES.indexOf(family), 5);

// หลัก 扶抑: ชั่งพลังที่หนุนธาตุประจำตัวเทียบกับทั้งหมด เดือนเกิดหนัก 3 เท่าเพราะเป็นฤดูของดวง
const STEP = [0, 20, 38, 46, 70, 100];
export function strengthOf(p) {
  const dm = p.day.stem;
  const weight = { peer: 0, output: 0, wealth: 0, authority: 0, resource: 0 };
  let total = 0;
  const add = (stem, w) => { weight[familyOf(dm, stemElement(stem))] += w; total += w; };
  for (const k of ['year', 'month', 'hour']) if (p[k]) add(p[k].stem, 1);
  for (const k of ['year', 'month', 'day', 'hour']) {
    if (!p[k]) continue;
    const list = HIDDEN[p[k].branch];
    list.forEach((s, i) => add(s, HIDDEN_SHARE[list.length][i] * (k === 'month' ? 3 : 1)));
  }
  const support = ((weight.peer + weight.resource) / total) * 100;
  let level = 0;
  while (level < 4 && support >= STEP[level + 1]) level++;
  const position = (level + (support - STEP[level]) / (STEP[level + 1] - STEP[level])) * 20;

  // อ่อน: เติมด้วยธาตุที่หล่อเลี้ยง เว้นแต่ถูกทรัพย์ดึงมากที่สุด ให้หาพวกก่อน
  // แข็ง: ระบายด้วยผลงาน แต่ถ้าแข็งเพราะถูกหล่อเลี้ยงมาก ให้ใช้ทรัพย์มาคุม
  const strong = support >= 42;
  let use;
  if (strong) use = weight.resource >= weight.peer ? 'wealth' : 'output';
  else use = weight.wealth > weight.output + weight.authority ? 'peer' : 'resource';
  const useful = familyElement(dm, use);
  return {
    support, level, position, strong, weight,
    borderline: level === 2,
    useful: ELEMENTS[useful],
    helper: ELEMENTS[mod(useful - 1, 5)],  // ธาตุที่หล่อเลี้ยงธาตุที่ช่วย
    watch: ELEMENTS[mod(useful - 2, 5)],   // ธาตุที่ควบคุมธาตุที่ช่วย
  };
}

// โครงสร้างหลักของดวง (格局) จากราศีล่างของเดือน — เฉพาะโครงสร้างปกติ ไม่ตัดสินโครงสร้างพิเศษ
export function patternOf(p) {
  const dm = p.day.stem;
  const list = HIDDEN[p.month.branch];
  if (stemElement(list[0]) === stemElement(dm)) {
    if (isYang(list[0]) === isYang(dm)) return 'lu';
    return isYang(dm) ? 'blade' : 'moonrob';
  }
  const shown = ['year', 'month', 'hour'].filter((k) => p[k]).map((k) => p[k].stem);
  const pick = list.find((s) => shown.includes(s) && stemElement(s) !== stemElement(dm));
  return godOf(dm, pick === undefined ? list[0] : pick);
}

/* ---------- ดาวพิเศษ (神煞) ---------- */

const B = (s) => [...s].map((c) => BRANCHES.indexOf(c));
const byStem = (table) => table.split(' ').map(B);
export const NOBLE = byStem('丑未 子申 亥酉 亥酉 丑未 子申 丑未 寅午 卯巳 卯巳');
// แยกผู้อุปถัมภ์กลางวัน (阳贵) กับกลางคืน (阴贵) ตาม 通书 ที่ 御定星历考原 และ 协纪辨方书 รับรอง
export const DAY_NOBLE = byStem('未 申 酉 亥 丑 子 丑 寅 卯 巳');
export const NIGHT_NOBLE = byStem('丑 子 亥 酉 未 申 未 午 巳 卯');
export const SCHOLAR = byStem('巳 午 申 酉 申 酉 亥 子 寅 卯');
const TAIJI = byStem('子午 子午 卯酉 卯酉 辰戌丑未 辰戌丑未 寅亥 寅亥 巳申 巳申');
export const LU = byStem('寅 卯 巳 午 巳 午 申 酉 亥 子');
export const STUDY = byStem('亥 午 寅 酉 寅 酉 巳 子 申 卯');
const CARRIAGE = byStem('辰 巳 未 申 未 申 戌 亥 丑 寅');
export const RED = byStem('午 申 寅 未 辰 辰 戌 酉 子 申');
export const BLADE = { 0: B('卯'), 2: B('午'), 4: B('午'), 6: B('酉'), 8: B('子') };
// ตามกลุ่มสามประสาน: 申子辰 · 巳酉丑 · 寅午戌 · 亥卯未
export const trine = (b) => b % 4;
export const PEACH = B('酉午卯子');
export const HORSE = B('寅亥申巳');
export const CANOPY = B('辰丑戌未');
export const GENERAL = B('子酉午卯');
export const ROBBERY = B('巳寅亥申');
const CALAMITY = B('午卯子酉');
export const LOST = B('亥申巳寅');
const LONELY = B('寅寅巳巳巳申申申亥亥亥寅');
const WIDOW = B('戌戌丑丑丑辰辰辰未未未戌');
// 天德 นับตามเดือน 子…亥 บางเดือนเป็นราศีบน บางเดือนเป็นราศีล่าง · 月德 เป็นราศีบนเสมอ
export const HEAVEN_VIRTUE = [...'巳庚丁申壬辛亥甲癸寅丙乙'];
export const MONTH_VIRTUE = [...'壬庚丙甲'].map((c) => STEMS.indexOf(c));
const DAYS = (s) => s.split(' ').map((x) => pillarOf(STEMS.indexOf(x[0]), BRANCHES.indexOf(x[1])).index);
const KUIGANG = DAYS('庚辰 庚戌 壬辰 戊戌');
const SOLITARY = DAYS('乙巳 丁巳 辛亥 戊申 甲寅 丙午 戊午 壬子');
const TENBAD = DAYS('甲辰 乙巳 丙申 丁亥 戊戌 己丑 庚辰 辛巳 壬申 癸亥');

export function voidBranches(index) {
  const start = index - (index % 10);
  return [mod(start + 10, 12), mod(start + 11, 12)];
}

// คืนรายการชื่อดาวของแต่ละเสา: { year: ['noble', …], … }
export function starsOf(p) {
  const out = {};
  const dm = p.day.stem;
  const yb = p.year.branch;
  const db = p.day.branch;
  const mb = p.month.branch;
  const empty = voidBranches(p.day.index);
  for (const k of ['year', 'month', 'day', 'hour']) {
    if (!p[k]) continue;
    const { stem, branch } = p[k];
    const list = [];
    const put = (name, hit) => { if (hit) list.push(name); };
    // ดาวกลุ่มสามประสานดูจากทั้งปีเกิดและวันเกิด
    const either = (table) => table[trine(yb)] === branch || table[trine(db)] === branch;
    put('noble', NOBLE[dm].includes(branch));
    put('taiji', TAIJI[dm].includes(branch));
    put('scholar', SCHOLAR[dm].includes(branch));
    const hv = HEAVEN_VIRTUE[mb];
    put('heavenVirtue', STEMS[stem] === hv || BRANCHES[branch] === hv);
    put('monthVirtue', MONTH_VIRTUE[trine(mb)] === stem);
    put('lu', LU[dm].includes(branch));
    put('study', STUDY[dm].includes(branch));
    put('carriage', CARRIAGE[dm].includes(branch));
    put('doctor', k !== 'month' && branch === mod(mb - 1, 12));
    put('joy', k !== 'year' && branch === mod(9 - yb, 12));
    put('romance', k !== 'year' && branch === mod(3 - yb, 12));
    put('general', either(GENERAL));
    put('horse', either(HORSE));
    put('canopy', either(CANOPY));
    put('peach', either(PEACH));
    put('red', RED[dm].includes(branch));
    put('blade', !!BLADE[dm] && BLADE[dm].includes(branch));
    put('kuigang', k === 'day' && KUIGANG.includes(p.day.index));
    put('robbery', either(ROBBERY));
    put('calamity', either(CALAMITY));
    put('lost', either(LOST));
    put('lonely', k !== 'year' && LONELY[yb] === branch);
    put('widow', k !== 'year' && WIDOW[yb] === branch);
    put('solitary', k === 'day' && SOLITARY.includes(p.day.index));
    put('tenbad', k === 'day' && TENBAD.includes(p.day.index));
    put('void', k !== 'day' && empty.includes(branch));
    out[k] = list;
  }
  return out;
}

/* ---------- ปฏิกิริยาระหว่างเสา (刑冲合害破) ---------- */

const pairTable = (s) => s.split(' ').map(B);
const SIX = [['子丑', 2], ['寅亥', 0], ['卯戌', 1], ['辰酉', 3], ['巳申', 4], ['午未', 2]].map(([x, e]) => [...B(x), e]);
const HARM = pairTable('子未 丑午 寅巳 卯辰 申亥 酉戌');
const DARK = pairTable('寅丑 卯申 午亥'); // ราศีแฝงข้างในรวมกัน (暗合) ใช้สามคู่ที่ตำราส่วนใหญ่เห็นตรงกัน
const BREAK = pairTable('子酉 丑辰 寅亥 卯午 巳申 未戌');
const TRINES = [['申子辰', 4], ['亥卯未', 0], ['寅午戌', 1], ['巳酉丑', 3]].map(([x, e]) => ({ set: B(x), mid: B(x)[1], e }));
const SEASONS = [['寅卯辰', 0], ['巳午未', 1], ['申酉戌', 3], ['亥子丑', 4]].map(([x, e]) => ({ set: B(x), e }));
const PUNISH = [B('寅巳申'), B('丑戌未')];
const SELF = B('辰午酉亥');
const hit = (table, a, b) => table.find((t) => (t[0] === a && t[1] === b) || (t[0] === b && t[1] === a));

// list: [{ at: 'year', stem, branch }, …] — ใส่วัยจรและปีจรต่อท้ายได้
export function interactionsOf(list, only = () => true) {
  const out = [];
  const push = (type, kind, items, element) => {
    if (!only(items.map((i) => i.at))) return;
    out.push({
      type, kind, element: element === undefined ? null : ELEMENTS[element],
      parts: items.map((i) => ({ at: i.at, char: kind === 'stem' ? STEMS[i.stem] : BRANCHES[i.branch], element: ELEMENTS[kind === 'stem' ? stemElement(i.stem) : branchElement(i.branch)] })),
    });
  };
  const full = new Set();
  // สามประสานครบและสามทิศครบ มาก่อนแบบครึ่ง
  for (const [type, groups] of [['trine', TRINES], ['season', SEASONS]]) {
    for (const g of groups) {
      const found = g.set.map((b) => list.filter((x) => x.branch === b));
      if (found.every((f) => f.length)) { push(type, 'branch', found.flat(), g.e); if (type === 'trine') full.add(g); }
    }
  }
  for (const set of PUNISH) {
    const found = set.map((b) => list.filter((x) => x.branch === b));
    if (found.every((f) => f.length)) { push('punish3', 'branch', found.flat()); full.add(set); }
  }
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      const pair = [a, b];
      const gap = mod(b.stem - a.stem, 10);
      if (gap === 5) push('stemCombine', 'stem', pair, mod(Math.min(a.stem, b.stem) + 2, 5));
      const ea = stemElement(a.stem);
      const eb = stemElement(b.stem);
      if (gap !== 5) {
        // 甲庚 乙辛 丙壬 丁癸 อยู่ทิศตรงข้ามและคุมกัน จึงนับเป็นปะทะแทนควบคุม
        const type = Math.abs(a.stem - b.stem) === 6 && ea !== 2 && eb !== 2 ? 'stemClash' : 'stemControl';
        if (mod(eb - ea, 5) === 2) push(type, 'stem', pair);
        else if (mod(ea - eb, 5) === 2) push(type, 'stem', [b, a]);
      }
      const six = hit(SIX, a.branch, b.branch);
      if (six) push('six', 'branch', pair, six[2]);
      const g = TRINES.find((t) => a.branch !== b.branch && t.set.includes(a.branch) && t.set.includes(b.branch));
      if (g && !full.has(g) && (a.branch === g.mid || b.branch === g.mid)) push('half', 'branch', pair, g.e);
      if (mod(a.branch - b.branch, 12) === 6) push('clash', 'branch', pair);
      const ps = PUNISH.find((s) => a.branch !== b.branch && s.includes(a.branch) && s.includes(b.branch));
      if (ps && !full.has(ps)) push('punish', 'branch', pair);
      if (hit([[0, 3]], a.branch, b.branch)) push('punish', 'branch', pair);
      if (a.branch === b.branch && SELF.includes(a.branch)) push('selfPunish', 'branch', pair);
      if (hit(DARK, a.branch, b.branch)) push('darkCombine', 'branch', pair);
      if (hit(HARM, a.branch, b.branch)) push('harm', 'branch', pair);
      if (hit(BREAK, a.branch, b.branch)) push('break', 'branch', pair);
    }
  }
  return out;
}

/* ---------- ดวงทั้งดวง ---------- */

export const yearPillarOf = (year) => pillar(year - 4);

/**
 * @param {object} b วันเกิด { year, month, day, hour, minute, knowTime, gender: 'male'|'female', zone, longitude, solar, lateZi }
 *   zone = ชื่อเขตเวลา IANA หรือจำนวนนาทีจาก UTC · solar = ปรับเป็นเวลาสุริยะจริง
 *   lateZi = 'next' นับ 23:00 เป็นวันใหม่ (ค่าเริ่มต้นของเว็บนี้) หรือ 'same' นับวันใหม่ตอนเที่ยงคืน
 */
export function chartOf(b) {
  const know = b.knowTime !== false;
  const local = Date.UTC(b.year, b.month - 1, b.day, know ? b.hour : 12, know ? b.minute : 0);
  const check = new Date(local);
  if (check.getUTCMonth() !== b.month - 1 || check.getUTCDate() !== b.day) throw new Error('ไม่มีวันที่นี้');
  const offset = zoneOffset(b.zone, local);
  const utc = local - offset * MIN;

  const longitudeFix = 4 * b.longitude - offset;
  const eot = equationOfTime(utc);
  const useSolar = know && b.solar !== false;
  const solar = local + (useSolar ? Math.round((longitudeFix + eot) * 60) * 1000 : 0);

  // ปีและเดือน: ใช้ชั่วขณะจริงเทียบกับเวลาเปลี่ยนฤดูของดวงอาทิตย์
  let y = new Date(local).getUTCFullYear();
  const baziYear = utc >= termTime(y, 1) ? y : y - 1;
  let k = 11;
  while (k >= 0 && utc < termTime(y, k)) k--;
  if (k < 0) { k = 11; y -= 1; }
  const year = yearPillarOf(baziYear);
  // k = 1 (立春) คือเดือน 寅 · ราศีบนของเดือน 寅 ขึ้นกับราศีบนของปี (五虎遁)
  const order = mod(k - 1, 12);
  const month = pillarOf(mod((year.stem % 5) * 2 + 2 + order, 10), mod(2 + order, 12));

  // วันและเวลา: ใช้เวลาสุริยะ
  const solarHour = new Date(solar).getUTCHours();
  const late = know && solarHour === 23;
  const dayNumber = Math.floor(solar / DAY) + (late && b.lateZi !== 'same' ? 1 : 0);
  const day = pillar(dayNumber + 17); // 1 ม.ค. 1970 คือ 辛巳 (ลำดับที่ 17)
  let hour = null;
  if (know) {
    const hb = Math.floor(((solarHour + 1) % 24) / 2);
    // เกิดหลัง 23:00 ใช้ราศีบนของวันถัดไปเสมอ ไม่ว่าจะนับวันแบบไหน
    const base = late && b.lateZi === 'same' ? mod(day.stem + 1, 10) : day.stem;
    hour = pillarOf(mod((base % 5) * 2 + hb, 10), hb);
  }
  const pillars = { year, month, day, hour };
  const dm = day.stem;

  // ใกล้รอยต่อเดือนไม่เกิน 1 ชั่วโมง เวลาเกิดคลาดนิดเดียวเสาเดือนอาจเปลี่ยน
  const at = (yy, kk) => (kk > 11 ? termTime(yy + 1, kk - 12) : kk < 0 ? termTime(yy - 1, kk + 12) : termTime(yy, kk));
  const prev = at(y, k);
  const next = at(y, k + 1);
  const nearTerm = know ? Math.min(utc - prev, next - utc) < 60 * MIN : Math.min(utc - prev, next - utc) < 12 * 60 * MIN;

  // นับธาตุ: ราศีบน + ธาตุของราศีล่าง + ราศีบนที่ซ่อนทั้งหมด
  const elements = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  const gods = {};
  for (const key of ['year', 'month', 'day', 'hour']) {
    const p = pillars[key];
    if (!p) continue;
    elements[ELEMENTS[stemElement(p.stem)]]++;
    elements[ELEMENTS[branchElement(p.branch)]]++;
    if (key !== 'day') gods[godOf(dm, p.stem)] = (gods[godOf(dm, p.stem)] || 0) + 1;
    for (const s of HIDDEN[p.branch]) {
      elements[ELEMENTS[stemElement(s)]]++;
      gods[godOf(dm, s)] = (gods[godOf(dm, s)] || 0) + 1;
    }
  }

  // วัยจร (大運): 3 วันถึงรอยต่อเดือน = 1 ปี · ชายปีหยาง/หญิงปีหยิน นับไปข้างหน้า
  const forward = isYang(year.stem) === (b.gender === 'male');
  const days = (forward ? next - utc : utc - prev) / DAY;
  const startMonths = Math.round(days * 4);
  const startAge = Math.round(days / 3);
  const luck = Array.from({ length: 8 }, (_, i) => {
    const p = pillar(month.index + (forward ? i + 1 : -(i + 1)));
    const from = b.year + startAge + i * 10;
    return { ...p, age: startAge + i * 10, from, to: from + 9 };
  });

  return {
    pillars, dayMaster: dm, strength: strengthOf(pillars), pattern: patternOf(pillars), elements, gods,
    stars: starsOf(pillars), interactions: interactionsOf(['year', 'month', 'day', 'hour'].filter((x) => pillars[x]).map((x) => ({ at: x, ...pillars[x] }))),
    luck, luckForward: forward, startMonths, nearTerm, late,
    time: { local, solar, offset, longitudeFix, eot, used: useSolar, total: longitudeFix + eot },
  };
}
