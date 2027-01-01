// วันนี้แตะเสาไหนของสมาชิก: เลือกเรื่องเดียว ดูจังหวะก่อนแล้วค่อยดูเสา
import { interactionsOf } from '../bazi/engine.js';

const KINDS = ['clash', 'six', 'same', 'stem'];
const PILLARS = ['day', 'month', 'hour', 'year'];
const TYPE = { clash: 'clash', six: 'six', stemCombine: 'stem' };
// จังหวะเดิมของเสาเดิมกลับมาทุกกี่วัน: ราศีล่าง 12 ราศีบน 10
const CYCLE = { clash: 12, six: 12, same: 12, stem: 10 };

function kindsOf(day, pillar) {
  const kinds = interactionsOf([{ at: 'today', ...day }, { at: 'mine', ...pillar }]).map((x) => TYPE[x.type]).filter(Boolean);
  return day.branch === pillar.branch ? [...kinds, 'same'] : kinds;
}

// pillars: จาก chartOf (hour เป็น null ถ้าไม่รู้เวลาเกิด) · day: เสาของวัน · คืน { at, kind } หรือ null
export function touchOf(pillars, day) {
  const found = PILLARS.filter((at) => pillars[at]).map((at) => ({ at, kinds: kindsOf(day, pillars[at]) }));
  for (const kind of KINDS) {
    const hit = found.find((f) => f.kinds.includes(kind));
    if (hit) return { at: hit.at, kind };
  }
  return null;
}

// หมุนชุดข้อความทุกครั้งที่จังหวะเดิมกลับมา ชุดเดิมจึงห่างกันอย่างน้อย 30 วัน
export function readingOf({ at, kind }, iso, readings) {
  const sets = readings[at][kind];
  const round = Math.floor(Date.parse(iso) / 864e5 / CYCLE[kind]) % sets.length;
  const [title, text, tryThis] = sets[round];
  return { title, text, tryThis };
}

export function nextDay(iso) {
  return new Date(Date.parse(iso) + 864e5).toISOString().slice(0, 10);
}
