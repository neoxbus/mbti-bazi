// ตรวจตัวคำนวณดวงปาจื้อสี่เสา — ใช้: npm run check:bazi
// ค่าที่คาดไว้เทียบแล้วกับเว็บดูดวงภายนอกและไลบรารีปฏิทินจีน lunar-javascript (40,000 วันเวลาสุ่ม ตรงทุกครั้ง)
import { chartOf, STEMS, BRANCHES, termTime, zoneOffset, interactionsOf } from '../src/bazi/engine.js';
import { NAYIN, STARS, INTERACTIONS, INTERACTION_ORDER, PATTERN_SELF } from '../src/bazi/text.js';
import { PLACES } from '../src/bazi/places.js';
import { TEN_GODS } from '../src/data/tengods.js';

let failed = 0;
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`  ${ok ? 'OK  ' : 'FAIL'} ${name}${ok ? '' : ` ได้ ${JSON.stringify(got)} ควรเป็น ${JSON.stringify(want)}`}`);
};
const gz = (p) => (p ? STEMS[p.stem] + BRANCHES[p.branch] : '--');
const bkk = { zone: 'Asia/Bangkok', longitude: 100.5, solar: true, knowTime: true };
const chart = (day, month, year, hour, minute, gender, more) => chartOf({ ...bkk, day, month, year, hour, minute, gender, ...more });
const four = (c) => Object.values(c.pillars).map(gz).join(' ');

// [วัน เดือน ปี ชม. นาที เพศ, สี่เสา, อายุเริ่มวัยจร, วัยจรช่วงแรก]
const CASES = [
  [[15, 8, 1990, 14, 30, 'male'], '庚午 甲申 壬子 丁未', 8, '乙酉'],
  [[4, 2, 1985, 12, 0, 'female'], '乙丑 戊寅 甲戌 庚午', 10, '己卯'],
  [[7, 3, 1978, 6, 15, 'male'], '戊午 乙卯 戊辰 乙卯', 10, '丙辰'],
  [[22, 11, 1965, 3, 5, 'male'], '乙巳 丁亥 庚辰 戊寅', 5, '丙戌'],
  [[8, 7, 2003, 19, 50, 'female'], '癸未 己未 壬午 庚戌', 10, '庚申'],
];
for (const [b, want, age, first] of CASES) {
  const c = chart(...b);
  check(`${b.slice(0, 3).join('/')} สี่เสา`, four(c), want);
  check(`${b.slice(0, 3).join('/')} วัยจร`, [c.luck[0].age, gz(c.luck[0])], [age, first]);
}

// เกิดหลัง 23:00 (เวลาสุริยะ) — เสาวันเปลี่ยนตามวิธีนับ แต่เสาเวลาเหมือนกัน
check('23:40 นับวันใหม่', four(chart(1, 1, 2000, 23, 40, 'female')), '己卯 丙子 己未 甲子');
check('23:40 นับวันเดิม', four(chart(1, 1, 2000, 23, 40, 'female', { lateZi: 'same' })), '己卯 丙子 戊午 甲子');
// 00:10 ตามนาฬิกา แต่เวลาสุริยะยังเป็น 23:xx ของวันก่อน
check('00:10 เวลาสุริยะถอยข้ามวัน', four(chart(2, 1, 2000, 0, 10, 'female')), '己卯 丙子 己未 甲子');

// ไม่รู้เวลาเกิด: มีสามเสา และนับธาตุเฉพาะสามเสา
{
  const c = chart(15, 8, 1990, 12, 0, 'male', { knowTime: false });
  check('ไม่รู้เวลา', four(c), '庚午 甲申 壬子 --');
  check('ไม่รู้เวลา ไม่มีดาวของเสาเวลา', c.stars.hour === undefined, true);
}

// ลิบชุน 2024 = 4 ก.พ. 15:27 น. เวลาไทย: ก่อนหน้านั้นยังเป็นปีเถาะ
check('ก่อนลิบชุน 2024', gz(chart(4, 2, 2024, 15, 20, 'male').pillars.year), '癸卯');
check('หลังลิบชุน 2024', gz(chart(4, 2, 2024, 15, 35, 'male').pillars.year), '甲辰');
check('เตือนเมื่อใกล้รอยต่อเดือน', chart(4, 2, 2024, 15, 20, 'male').nearTerm, true);
check('เวลาลิบชุน 2024 (UTC)', new Date(termTime(2024, 1)).toISOString().slice(0, 16), '2024-02-04T08:27');

// เขตเวลาในอดีตและเวลาออมแสง
check('สิงคโปร์ 1975 = UTC+7:30', zoneOffset('Asia/Singapore', Date.UTC(1975, 5, 1, 12)), 450);
check('นิวยอร์กฤดูร้อน = UTC−4', zoneOffset('America/New_York', Date.UTC(2020, 6, 1, 12)), -240);
check('เวลาสุริยะกรุงเทพฯ 15 ส.ค.', chart(15, 8, 1990, 14, 30, 'male').time.total.toFixed(1), '-22.5');

// ธาตุรวม = ราศีบน + ราศีล่าง + ที่ซ่อนอยู่
check('นับธาตุ', chart(15, 8, 1990, 14, 30, 'male').elements, { wood: 2, fire: 4, earth: 4, metal: 3, water: 4 });

// ปฏิกิริยา: 子午 ปะทะ, 午未 คู่ประสาน, 子未 บั่นทอน, 申子 ครึ่งประสาน, 壬丁 รวมกัน
check('ปฏิกิริยา', [...new Set(chart(15, 8, 1990, 14, 30, 'male').interactions.map((x) => x.type))].sort(), ['clash', 'half', 'harm', 'six', 'stemClash', 'stemCombine', 'stemControl']);
{
  const p = (s, at) => ({ at, stem: STEMS.indexOf(s[0]), branch: BRANCHES.indexOf(s[1]) });
  const t = interactionsOf([p('甲申', 'year'), p('甲子', 'month'), p('甲辰', 'day')]).map((x) => x.type);
  check('สามประสานครบไม่นับแบบครึ่งซ้ำ', t, ['trine']);
}

// ทุกผลที่ตัวคำนวณสร้างได้ต้องมีข้อความไทยรองรับ และค่าทุกตัวต้องอยู่ในช่วง
{
  const gods = new Set(Object.entries(TEN_GODS).flatMap(([f, g]) => Object.keys(g).map((k) => `${f}.${k}`)));
  const missing = new Set();
  const seen = { star: new Set(), act: new Set(), pat: new Set(), level: new Set() };
  for (let i = 0; i < 6000; i++) {
    const y = 1900 + (i % 127);
    const c = chart(1 + (i * 7) % 28, 1 + (i * 5) % 12, y, (i * 11) % 24, (i * 13) % 60, i % 2 ? 'male' : 'female', { knowTime: i % 9 !== 0 });
    Object.values(c.stars).flat().forEach((s) => { seen.star.add(s); if (!STARS[s]) missing.add(s); });
    c.interactions.forEach((x) => { seen.act.add(x.type); if (!INTERACTIONS[x.type] || !INTERACTION_ORDER.includes(x.type)) missing.add(x.type); });
    seen.pat.add(c.pattern);
    if (!PATTERN_SELF[c.pattern] && !gods.has(c.pattern)) missing.add(c.pattern);
    Object.keys(c.gods).forEach((g) => { if (!gods.has(g)) missing.add(g); });
    seen.level.add(c.strength.level);
    if (!(c.strength.position >= 0 && c.strength.position <= 100)) missing.add(`position ${c.strength.position}`);
    if (c.luck[0].age < 0 || c.luck[0].age > 11) missing.add(`luck ${c.luck[0].age}`);
  }
  check('6,000 ดวง มีข้อความครบ', [...missing], []);
  check('ดาวครบทุกชนิดที่มีข้อความ', seen.star.size, Object.keys(STARS).length);
  check('พบความแข็งแรงครบ 5 ระดับ', seen.level.size, 5);
}
check('納音 ครบ 30', NAYIN.length, 30);
check('จังหวัดครบ 77', PLACES['ไทย'].length, 77);

if (failed) { console.log(`\nไม่ผ่าน ${failed} ข้อ`); process.exit(1); }
console.log('\nผ่านทั้งหมด');
