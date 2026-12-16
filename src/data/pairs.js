// คำนวณคู่ MBTI × เสา bazi (16 × 10 = 160 คู่)
// หลักการ: ใช้ "สิบเทพ" (十神) ของระบบ bazi จริง — ทุกเสามีบทบาทต่อเสาวัน (Day Master)
// แล้วเทียบบทบาทนั้นกับสิ่งที่ MBTI ต้องการ เพื่อให้คะแนนและคำอ่านมีที่มา
import { TYPES } from './mbti.js';
import { STEMS } from './stems.js';
import { ELEMENTS } from './elements.js';
import { tenGod } from './tengods.js';
import { coachFor } from './coach/index.js';

// วงจรหล่อเลี้ยง (相生) — key หล่อเลี้ยง value
const GENERATES = { wood: 'fire', fire: 'earth', earth: 'metal', metal: 'water', water: 'wood' };
// วงจรควบคุม (相克) — key ควบคุม value
const OVERCOMES = { wood: 'earth', earth: 'water', water: 'fire', fire: 'metal', metal: 'wood' };
// ธาตุที่กินธาตุนี้
const OVERCOME_BY = Object.fromEntries(Object.entries(OVERCOMES).map(([k, v]) => [v, k]));

// อคติของกลุ่มบุคลิกภาพต่อธาตุ — ปรับเล็กน้อยเพื่อให้คะแนนกระจาย ไม่ให้ติดเพดาน
const GROUP_ELEMENT_BIAS = {
  NT: { wood: 3, fire: -3, earth: -2, metal: 4, water: 4 },
  NF: { wood: 4, fire: 2, earth: 1, metal: -4, water: 2 },
  SJ: { wood: -3, fire: -1, earth: 4, metal: 2, water: -4 },
  SP: { wood: 1, fire: 4, earth: -1, metal: 1, water: -1 },
};

// น้ำหนักของแต่ละบทบาทสิบเทพต่อความสัมพันธ์
// 正 = แบบตรงไปตรงมา ดูแลและพิสูจน์ได้ / 偏 = แบบอ้อน เปลี่ยนแปลงได้
// 七杀 กับ 伤官 = แรงมาก แต่ขัดกัน
const GOD_WEIGHT = {
  '正印': 10, '偏印': 4,
  '食神': 8, '伤官': -3,
  '正财': 8, '偏财': 3,
  '正官': 7, '七杀': -4,
  '比肩': 5, '劫财': -2,
};

// ช่วงของน้ำหนักบทบาทสิบเทพ ใช้ทำสเกลให้เทียบกับช่วงของค่าความสัมพันธ์ธาตุ
const GOD_MIN = -4;
const GOD_MAX = 10;
// ช่วงของค่าความสัมพันธ์ธาตุในตาราง MBTI
const AFF_MIN = 44;
const AFF_MAX = 95;

// น้ำหนักขององค์ประกอบทั้งสองในการผสมคะแนน
// ความสัมพันธ์ธาตุเป็นพื้นฐาน ส่วนบทบาทสิบเทพคือสิ่งที่ทำให้เสาแต่ละเสาต่างกัน
const AFF_WEIGHT = 0.6;
const GOD_WEIGHT_RATIO = 0.35;
// ช่วงคะแนนสุดท้าย
const SCORE_BASE = 39;
const SCORE_SPAN = 56;

const clamp = (n) => Math.max(38, Math.min(97, Math.round(n)));

// เสาวันของแต่ละ MBTI (ธาตุประจำตัวของบุคลิกภาพนั้น)
for (const t of TYPES) {
  t.affinityOrderBest = Object.entries(t.affinity).sort((a, b) => b[1] - a[1])[0][0];
  t.dayMasterStem = STEMS.find((s) => s.key === t.dayMaster);
}

export function scorePair(type, stem) {
  const base = type.affinity[stem.element];
  const bias = GROUP_ELEMENT_BIAS[type.group][stem.element];

  // น้ำหนักจากบทบาทสิบเทพ — นี่คือหัวใจของระบบ bazi
  const god = tenGod(type.dayMasterStem, stem, GENERATES, OVERCOMES);
  const godWeight = GOD_WEIGHT[god.hanzi] ?? 0;

  // ทั้งสององค์ประกอบถูกทำให้เป็นสัดส่วน 0..1 ก่อนผสมกัน
  // เพื่อให้คะแนนกระจายเต็มช่วง ไม่ไปติดเพดานบนหรือล่างจนแยกกันไม่ออก
  const affFit = (base - AFF_MIN) / (AFF_MAX - AFF_MIN);
  const godFit = (godWeight - GOD_MIN) / (GOD_MAX - GOD_MIN);
  let score = SCORE_BASE + SCORE_SPAN * (AFF_WEIGHT * affFit + GOD_WEIGHT_RATIO * godFit);

  // เสาหยาง (阳) เพิ่มพลัง/ความเด็ดขาด เสาหยิน (阴) เพิ่มความละเอียด/ความนุ่ม
  if (stem.polarity === 'yang') score += type.group === 'SP' ? 2 : type.group === 'SJ' ? 1 : 0;
  else score += type.group === 'NF' ? 2 : type.group === 'NT' ? 1 : 0;

  // อคติของกลุ่มบุคลิกภาพต่อธาตุ
  score += bias * 1.4;

  // เสาไม้ (การเติบโต) ให้กับคนที่ต้องการพัฒนา
  if (stem.element === 'wood' && ['NF', 'NT'].includes(type.group)) score += 1;
  // เสาน้ำ (ความยืดหยุ่น) ให้กับคนที่ตรึงแน่น
  if (stem.element === 'water' && type.group === 'SJ') score -= 2;
  // เสาโลหะ (ความชัดเจน) ให้กับคนที่ใจไม่นิ่ง
  if (stem.element === 'metal' && ['SP', 'NF'].includes(type.group)) score -= 2;

  return clamp(score);
}

// ระดับคะแนน — ใช้ทั้งในการคำนวณและในการอธิบายให้ผู้ใช้ จึงต้องตรงกันเสมอ
export const SCORE_BANDS = [
  { min: 88, max: 97, key: 'peak', label: 'เหมาะกันมาก', tone: 'peak', note: 'สองด้านในตัวคุณเสริมกันแทบทุกเรื่อง' },
  { min: 78, max: 87, key: 'high', label: 'ไหลลื่น', tone: 'high', note: 'ไปด้วยกันได้ลื่น และช่วยหนุนกัน' },
  { min: 66, max: 77, key: 'good', label: 'เข้ากันได้', tone: 'good', note: 'ไปด้วยกันได้ มีบางเรื่องที่ต้องปรับจังหวะ' },
  { min: 54, max: 65, key: 'mixed', label: 'ต้องปรับตัว', tone: 'mixed', note: 'ต่างกันพอสมควร เลือกใช้ทีละด้านให้ถูกเวลา' },
  { min: 38, max: 53, key: 'hard', label: 'คนละจังหวะ', tone: 'hard', note: 'เดินคนละจังหวะ แต่ถ้ารู้ทัน จะมองเรื่องเดียวกันได้หลายมุม' },
];

export function bandOf(score) {
  const b = SCORE_BANDS.find((x) => score >= x.min) || SCORE_BANDS[SCORE_BANDS.length - 1];
  return { key: b.key, label: b.label, tone: b.tone };
}

export function buildPairs() {
  const pairs = [];
  for (const type of TYPES) {
    for (const stem of STEMS) {
      const score = scorePair(type, stem);
      const band = bandOf(score);
      const el = ELEMENTS[stem.element];
      const god = tenGod(type.dayMasterStem, stem, GENERATES, OVERCOMES);
      const relation = relationBetween(stem.element, type.affinityOrderBest, type.code);
      const coach = coachFor(type.code, stem.key);
      pairs.push({
        type: type.code,
        stem: stem.key,
        score,
        band,
        relation,
        god,
        element: stem.element,
        polarity: stem.polarity,
        title: `${type.code} × ${stem.thai}`,
        summary: `${type.code} กับ${stem.inline} ${stem.hanzi} ได้ ${score} จาก 100 — ${coach.open}`,
        coach,
        theme: type.theme[stem.element],
      });
    }
  }
  return pairs;
}

// กรอบการเล่าเรื่องของทุกคู่: MBTI กับธาตุประจำตัวคือ "สองด้านในตัวคนคนเดียว"
// ไม่ใช่คนสองคน และไม่ใช่เครื่องมือที่หยิบมาใช้

// ความสัมพันธ์ระหว่างธาตุของเสา กับธาตุที่ MBTI นั้นถนัดที่สุด
// บอกแค่ว่าธาตุสัมพันธ์กันอย่างไร ไม่ตัดสินดี–ไม่ดี เพราะส่วนนี้ไม่ได้ใช้คิดคะแนน
function relationBetween(stemEl, bestEl, code) {
  const a = ELEMENTS[stemEl].thai;
  const b = ELEMENTS[bestEl].thai;
  if (stemEl === bestEl) {
    return { key: 'same', label: `ธาตุ${a}เหมือนกัน`, note: `${code} ถนัดธาตุ${b}อยู่แล้ว สองด้านนี้จึงพูดภาษาเดียวกัน` };
  }
  const lead = `${code} ถนัดธาตุ${b} ส่วนธาตุประจำตัวนี้คือ${a}`;
  if (GENERATES[stemEl] === bestEl) {
    return { key: 'nourish', label: `${a}หล่อเลี้ยง${b}`, note: `${lead} ซึ่งหล่อเลี้ยง${b} ด้านนี้จึงคอยเติมแรงให้คุณ` };
  }
  if (GENERATES[bestEl] === stemEl) {
    return { key: 'feed', label: `${b}หล่อเลี้ยง${a}`, note: `${lead} ซึ่งเติบโตจาก${b} สิ่งที่คุณถนัดจึงช่วยให้ด้านนี้แข็งแรงขึ้น` };
  }
  if (OVERCOMES[stemEl] === bestEl) {
    return { key: 'drain', label: `${a}คอยคุม${b}`, note: `${lead} ซึ่งคอยคุม${b} ด้านนี้จึงเหมือนเบรกที่กันไม่ให้คุณไปสุดทางเกินไป` };
  }
  return { key: 'control', label: `${b}คอยคุม${a}`, note: `${lead} ซึ่งถูก${b}คุมไว้ คุณจึงมักเป็นฝ่ายกำหนดจังหวะให้ด้านนี้` };
}

export const ALL_PAIRS = buildPairs();
export const PAIR_INDEX = Object.fromEntries(ALL_PAIRS.map((p) => [`${p.type}-${p.stem}`, p]));

export { GENERATES, OVERCOMES, OVERCOME_BY, GOD_WEIGHT };
