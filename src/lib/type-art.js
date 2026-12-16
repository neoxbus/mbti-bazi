// ภาพตัวละครท้ายการ์ด MBTI — ไฟล์ SVG อยู่ที่ src/assets/mbti/<CODE>.svg
// ที่มา: ภาพตัวละคร 16 แบบของ 16personalities.com (ไฟล์จาก github.com/Amirgizz/MBTI_Avatars)
// เจ้าของเว็บแจ้งว่าได้รับอนุญาตจาก 16Personalities ให้ใช้ภาพชุดนี้แล้ว
export function typeArt(code) {
  return `<span class="tc-art" aria-hidden="true"><img src="/assets/mbti/${code}.svg" alt="" width="400" height="400" loading="lazy" decoding="async"></span>`;
}
