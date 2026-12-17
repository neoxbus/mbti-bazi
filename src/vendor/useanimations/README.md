# useAnimations (ไอคอนเคลื่อนไหว)

มาจาก https://github.com/useAnimations/react-useanimations (commit 010844f) สัญญาอนุญาต MIT ดูไฟล์ LICENSE

- `player.min.js` — ตัวเล่นใน `src/player` ของต้นฉบับ รวมเป็นไฟล์เดียวด้วย esbuild เปิดให้เรียกผ่าน `window.uaLoad`
- `icons.json` — เฉพาะไอคอนที่เว็บนี้ใช้: `svg` คือภาพนิ่ง, `data` คือข้อมูลการเคลื่อนไหวตามต้นฉบับ

ตอนสร้างเว็บ ไฟล์เหล่านี้ถูกรวมกับ `src/client/icons.js` เป็น `assets/icons.js`
