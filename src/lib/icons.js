// ไอคอนของทั้งเว็บ มาจากชุดเดียวกันคือ useAnimations (MIT) — ดู src/vendor/useanimations
// หน้าเว็บได้ภาพนิ่งไปก่อนเสมอ ส่วนการเคลื่อนไหวอยู่ใน src/client/icons.js
import { readFileSync } from 'node:fs';

const vendor = new URL('../vendor/useanimations/', import.meta.url);
const read = (name) => readFileSync(new URL(name, vendor), 'utf8');
const ICONS = JSON.parse(read('icons.json'));

// mode: '' = ขยับเมื่อชี้ลิงก์หรือปุ่มที่ครอบอยู่ · 'toggle' = สคริปต์สั่งเอง · 'view' = เล่นหนึ่งครั้งเมื่อเลื่อนมาเห็น
export function icon(name, mode = '') {
  if (!ICONS[name]) throw new Error(`ไม่มีไอคอน ${name}`);
  return `<span class="ua" data-ua="${name}"${mode ? ` data-ua-mode="${mode}"` : ''} aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">${ICONS[name].svg}</svg></span>`;
}

// ไฟล์ assets/icons.js — ข้อความลิขสิทธิ์ต้องติดไปด้วยตามเงื่อนไขของ MIT
export function iconsJs() {
  return `/*!\n${read('LICENSE').trim()}\n*/\n${read('player.min.js')}\nwindow.__UA__ = ${JSON.stringify(ICONS)};\n${readFileSync(new URL('../client/icons.js', import.meta.url), 'utf8')}`;
}
