// แปลงค่าฟอร์มวันเกิด (ที่ form.js ฝากใน bzCarry) ↔ ข้อมูลเกิดที่เก็บ ใช้ได้ทั้ง Node และเบราว์เซอร์
import { PLACES, OTHER } from '../bazi/places.js';

export const RELATIONS = [['partner', 'คนรัก'], ['family', 'ครอบครัว'], ['friend', 'เพื่อน'], ['work', 'เพื่อนร่วมงาน'], ['other', 'อื่น ๆ']];
export const NICK_MAX = 30;

const num = (v) => (v === '' ? null : Number(v));
const str = (v) => (v === null ? '' : String(v));

// เก็บเมืองเป็นชื่อ เพราะลำดับในรายการเปลี่ยนได้ ค่าที่ค้างในช่องที่ซ่อนอยู่ไม่เก็บ
export function toSaved(s) {
  const other = s.bzCountry === OTHER;
  const time = (v) => (s.bzNoTime ? null : num(v));
  return {
    day: num(s.bzDay), month: num(s.bzMonth), year: num(s.bzYear),
    hour: time(s.bzHour), minute: time(s.bzMinute),
    gender: s.gender,
    country: s.bzCountry,
    city: other ? null : PLACES[s.bzCountry][Number(s.bzCity)].name,
    longitude: other ? num(s.bzLon) : null,
    zone: other ? num(s.bzZone) : null,
    solar: s.bzSolar,
    lateZi: s.bzLate ? 'next' : 'same',
  };
}

// เขียนแบบยาวเพราะ hasOwn แบบสั้นไม่มีในเบราว์เซอร์รุ่นเก่า
const citiesOf = (country) => (Object.prototype.hasOwnProperty.call(PLACES, country) ? PLACES[country] : []);

// ข้อมูลเกิดในรูปที่ chartOf ใช้ หรือ null ถ้าไม่มีเมืองนี้ในรายการแล้ว
export function chartInput(b) {
  const place = b.country === OTHER
    ? { longitude: b.longitude, zone: b.zone * 60 }
    : citiesOf(b.country).find((c) => c.name === b.city);
  return place ? { ...b, knowTime: b.hour !== null, longitude: place.longitude, zone: place.zone } : null;
}

export function fromSaved(b) {
  let city = -1;
  if (b.country !== OTHER) {
    city = citiesOf(b.country).findIndex((c) => c.name === b.city);
    if (city < 0) return null;
  }
  return {
    bzCountry: b.country, bzCity: city < 0 ? '' : String(city), bzLon: str(b.longitude), bzZone: str(b.zone),
    bzDay: str(b.day), bzMonth: str(b.month), bzYear: str(b.year), bzHour: str(b.hour), bzMinute: str(b.minute),
    bzNoTime: b.hour === null, bzSolar: b.solar, bzLate: b.lateZi === 'next', gender: b.gender,
  };
}
