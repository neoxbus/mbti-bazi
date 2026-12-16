// รวมคำอ่านแบบโค้ชทั้ง 160 คู่ — เขียนแยกทีละคู่ ไม่ได้ประกอบจากประโยคสำเร็จรูป
// แก้ข้อความได้ที่ไฟล์ nt.js / nf.js / sj.js / sp.js ตามกลุ่ม MBTI
import NT from './nt.js';
import NF from './nf.js';
import SJ from './sj.js';
import SP from './sp.js';

const ALL = { ...NT, ...NF, ...SJ, ...SP };

export function coachFor(typeCode, stemKey) {
  const c = ALL[typeCode]?.[stemKey];
  if (!c || c.length !== 4 || c.some((x) => !x)) throw new Error(`คำอ่านแบบโค้ชไม่ครบ: ${typeCode}-${stemKey}`);
  const [open, together, tryThis, ask] = c;
  return { open, together, tryThis, ask };
}
export { TYPE_SIDE, STEM_SIDE } from './sides.js';
