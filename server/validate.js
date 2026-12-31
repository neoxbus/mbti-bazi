// ตรวจข้อมูลจากผู้ใช้ คืนเฉพาะช่องที่รู้จัก หรือชื่อช่องที่ผิด (ไม่ใส่ค่าที่ส่งมาใน error)
import { RELATIONS, NICK_MAX } from '../src/member/birth.js';
import { PLACES, OTHER } from '../src/bazi/places.js';

const DAY = 86400000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const letters = new Intl.Segmenter('th', { granularity: 'grapheme' });

// ตัวที่มองเห็น: ไม่ใช่ช่องว่าง ตัวล่องหน สระวรรณยุกต์ลอย ๆ หรือช่องเบรลล์ว่าง
const VISIBLE = /[^\p{Default_Ignorable_Code_Point}\p{White_Space}\p{M}\p{C}\u2800]/u;
// ตัวควบคุม ขึ้นบรรทัดใหม่ และตัวกลับทิศข้อความ (ตัวเชื่อม emoji ไม่อยู่ในนี้)
const FORBIDDEN = /[\p{Cc}\p{Bidi_Control}\u2028\u2029]/u;

export const isId = (x) => typeof x === 'string' && UUID.test(x);

const int = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const within = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
const isRelation = (v) => RELATIONS.some(([key]) => key === v);

function cleanNickname(v) {
  if (typeof v !== 'string') return null;
  const name = v.trim();
  // isWellFormed กัน surrogate ครึ่งเดียว
  if (name.length > 200 || !name.isWellFormed() || FORBIDDEN.test(name) || !VISIBLE.test(name)) return null;
  return [...letters.segment(name)].length <= NICK_MAX ? name : null;
}

// ไม่ระบุ = null ค่าที่ไม่รู้จัก = undefined
function cleanMbti(v) {
  if (v === null || v === undefined) return null;
  return typeof v === 'string' && /^[EI][SN][TF][JP]$/.test(v) ? v : undefined;
}

function cleanBirth(b, now) {
  if (!b) return null;
  const { day, month, year, hour, minute, gender, country, solar, lateZi } = b;
  if (!int(day, 1, 31) || !int(month, 1, 12) || !int(year, 1900, 9999)) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  // เผื่อหนึ่งวันแบบ problem() ใน form.js
  if (date.getUTCMonth() !== month - 1 || date.getTime() > now + DAY) return null;
  if (!(hour === null && minute === null) && !(int(hour, 0, 23) && int(minute, 0, 59))) return null;
  if (!['male', 'female'].includes(gender) || typeof solar !== 'boolean' || !['next', 'same'].includes(lateZi)) return null;

  // hasOwn และ PLACES[x] แปลงค่าเป็นข้อความให้เอง จึงต้องเช็คชนิดก่อน
  if (typeof country !== 'string') return null;
  let city = null, longitude = null, zone = null;
  if (country === OTHER) {
    ({ longitude, zone } = b);
    if (!within(longitude, -180, 180) || !within(zone, -12, 14)) return null;
  } else {
    if (!Object.hasOwn(PLACES, country) || !PLACES[country].some((c) => c.name === b.city)) return null;
    city = b.city;
  }
  return { day, month, year, hour, minute, gender, country, city, longitude, zone, solar, lateZi };
}

export function cleanPerson(body, now = Date.now()) {
  const self = body?.self === true;
  const nickname = cleanNickname(body?.nickname);
  if (!nickname) return { field: 'nickname' };
  const relation = self ? null : body.relation;
  if (!self && !isRelation(relation)) return { field: 'relation' };
  const mbti = cleanMbti(body.mbti);
  if (mbti === undefined) return { field: 'mbti' };
  const birth = cleanBirth(body.birth, now);
  if (!birth) return { field: 'birth' };
  return { value: { self, nickname, relation, mbti, birth } };
}

// ไม่รู้ว่าเป็นตัวเองไหม จึงยอมให้ไม่มีความสัมพันธ์ (store ใส่ null ให้ตัวเองอยู่แล้ว)
export function cleanEdit(body) {
  const id = body?.id;
  if (!isId(id)) return { field: 'id' };
  const nickname = cleanNickname(body.nickname);
  if (!nickname) return { field: 'nickname' };
  const relation = body.relation ?? null;
  if (relation !== null && !isRelation(relation)) return { field: 'relation' };
  // ต้องส่งมาเสมอ null คือลบ ถ้าไม่ส่งแล้วถือเป็น null ของเดิมจะหายโดยไม่ตั้งใจ
  const mbti = body.mbti === undefined ? undefined : cleanMbti(body.mbti);
  if (mbti === undefined) return { field: 'mbti' };
  return { value: { id, nickname, relation, mbti } };
}
