// ภาพสัญลักษณ์ของ 10 เสา — วาดเป็น SVG สีเดียว (currentColor = สีธาตุ) ใช้เป็นพื้นหลังท้ายการ์ดในหน้า 10 เสา
// ทุกภาพใช้กรอบ 220 × 70

const ground = (o = 0.35) => `<path d="M0 70V60Q55 53 110 58T220 56V70Z" opacity="${o}"/>`;

const leaf = (x, y, r, flip = 1) =>
  `<path d="M${x} ${y}q${6 * flip} ${-r} ${r * flip} ${-r}q0 ${r - 2} ${-r * flip} ${r}z"/>`;

const sprout = (x, y) =>
  `<path d="M${x} ${y}v-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>${leaf(x, y - 12, 10)}${leaf(x, y - 12, 10, -1)}`;

const drop = (x, y, s = 1, o = 0.8) =>
  `<path d="M${x} ${y}q${5 * s} ${8 * s} 0 ${11 * s}q${-5 * s} ${-3 * s} 0 ${-11 * s}z" opacity="${o}"/>`;

const star = (x, y, r, o = 0.9) =>
  `<path d="M${x} ${y - r}L${x + r / 4} ${y - r / 4}L${x + r} ${y}L${x + r / 4} ${y + r / 4}L${x} ${y + r}L${x - r / 4} ${y + r / 4}L${x - r} ${y}L${x - r / 4} ${y - r / 4}Z" opacity="${o}"/>`;

const wave = (y, o) =>
  `<path d="M0 70V${y}Q14 ${y - 9} 28 ${y}T55 ${y}T83 ${y}T110 ${y}T138 ${y}T165 ${y}T193 ${y}T220 ${y}V70Z" opacity="${o}"/>`;

export const STEM_ART = {
  // 甲 ต้นไม้ใหญ่
  jia: `${ground()}
    <path d="M106 60V34h8v26z" opacity=".75"/>
    <path d="M110 44l-12-9M110 40l11-8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".75"/>
    <g opacity=".8"><circle cx="110" cy="20" r="15"/><circle cx="93" cy="29" r="11"/><circle cx="127" cy="29" r="11"/><circle cx="101" cy="13" r="9"/><circle cx="120" cy="13" r="9"/></g>`,

  // 乙 ไม้พุ่ม / เถาวัลย์
  yi: `${ground()}
    <g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".7">
      <path d="M14 60C34 30 52 56 72 36S108 50 128 30s40 14 78-6"/>
      <path d="M40 62C60 48 78 62 100 50s40 6 62-8"/>
    </g>
    <g opacity=".85">${leaf(34, 40, 9)}${leaf(60, 46, 9, -1)}${leaf(84, 34, 9)}${leaf(112, 40, 9, -1)}${leaf(138, 30, 9)}${leaf(166, 36, 9, -1)}${leaf(190, 28, 9)}${leaf(76, 56, 8)}${leaf(128, 50, 8, -1)}</g>`,

  // 丙 ดวงอาทิตย์
  bing: `<circle cx="110" cy="46" r="30" opacity=".14"/>
    <circle cx="110" cy="46" r="17" opacity=".9"/>
    <g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" opacity=".7">
      <path d="M110 22V10M87 30l-9-9M133 30l9-9M78 46H64M142 46h14M70 14l-5-4M150 14l5-4"/>
    </g>
    <path d="M0 70V58Q40 46 80 54T150 52T220 56V70Z" opacity=".45"/>`,

  // 丁 เปลวเทียน
  ding: `<circle cx="110" cy="24" r="22" opacity=".14"/>
    <path d="M110 6c8 10 10 17 0 26c-10-9-8-16 0-26z"/>
    <path d="M110 32v6" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".8"/>
    <rect x="102" y="38" width="16" height="26" rx="2" opacity=".6"/>
    <ellipse cx="110" cy="65" rx="24" ry="4" opacity=".35"/>`,

  // 戊 ภูเขาสูงใหญ่
  wu: `<path d="M0 70L46 34l22 16L96 22l30 30l24-18l70 36Z" opacity=".3"/>
    <path d="M20 70L78 30l18 14L122 8l32 38l18-12l48 36Z" opacity=".6"/>
    <path d="M122 8l9 11l-6 3l-4-4l-5 5l-4-3z"/>`,

  // 己 ดินเพาะปลูก
  ji: `<path d="M0 70V54Q55 46 110 52T220 50V70Z" opacity=".5"/>
    <g opacity=".3"><circle cx="30" cy="62" r="2"/><circle cx="84" cy="64" r="2"/><circle cx="138" cy="62" r="2"/><circle cx="192" cy="63" r="2"/></g>
    <g opacity=".9">${sprout(56, 52)}${sprout(110, 53)}${sprout(164, 51)}</g>`,

  // 庚 ดาบไขว้กับขวาน
  geng: `${ground()}
    <path transform="translate(-10 0)" d="M152 40l12-2h36v8h-12c-2 6-2 8 4 12h6v6h-32v-6h6c6-4 6-6 4-12h-12z" opacity=".8"/>
    <g transform="translate(-30 0) rotate(-38 110 36)">
      <path d="M110 0l4.5 9v33h-9V9z" opacity=".9"/>
      <rect x="99" y="42" width="22" height="4" rx="1"/>
      <rect x="107.5" y="46" width="5" height="13" opacity=".8"/>
      <circle cx="110" cy="61" r="3"/>
    </g>
    <g transform="translate(-30 0) rotate(38 110 36)">
      <rect x="108" y="0" width="4" height="66" rx="2" opacity=".8"/>
      <path d="M112 9C120 9 129 5 135-3C142 8 142 23 135 34C129 26 120 22 112 22Z"/>
      <path d="M108 10h-6v11h6z" opacity=".85"/>
    </g>`,

  // 辛 แหวนเพชร
  xin: `<ellipse cx="110" cy="65" rx="30" ry="3.5" opacity=".3"/>
    <circle cx="110" cy="46" r="15" fill="none" stroke="currentColor" stroke-width="4.5" opacity=".85"/>
    <path d="M103 31l3-5M117 31l-3-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <path d="M96 14l6-8h16l6 8l-14 15z" opacity=".6"/>
    <path d="M96 14h28M102 6l8 8l8-8M110 14v15M103 14l7 15l7-15" fill="none" stroke="currentColor" stroke-width="1.1"/>
    ${star(66, 22, 7)}${star(156, 18, 6)}${star(148, 48, 4, 0.7)}${star(74, 50, 4, 0.7)}`,

  // 壬 แม่น้ำใหญ่ / มหาสมุทร
  ren: `${wave(34, 0.3)}${wave(46, 0.45)}${wave(58, 0.7)}`,

  // 癸 น้ำค้าง / ละอองฝน
  gui: `${drop(40, 10)}${drop(74, 22, 0.8, 0.6)}${drop(110, 6)}${drop(146, 20, 0.8, 0.6)}${drop(180, 10)}${drop(58, 34, 0.7, 0.5)}${drop(164, 36, 0.7, 0.5)}
    <g fill="none" stroke="currentColor" stroke-width="1.5" opacity=".6">
      <ellipse cx="110" cy="58" rx="46" ry="7"/><ellipse cx="110" cy="58" rx="26" ry="4"/><ellipse cx="110" cy="58" rx="9" ry="1.5"/>
    </g>`,
};

export function stemArt(key) {
  return `<svg viewBox="0 0 220 70" preserveAspectRatio="xMidYMax slice" fill="currentColor" focusable="false">${STEM_ART[key]}</svg>`;
}

// ภาพย่อสำหรับปุ่มเลือกเสาในหน้าแรก — ตัดเฉพาะส่วนกลางของภาพ
const ICON_BOX = { geng: '34 0 96 70', wu: '62 0 100 70', xin: '60 0 100 70' };
export function stemIcon(key) {
  return `<svg viewBox="${ICON_BOX[key] || '66 0 88 70'}" preserveAspectRatio="xMidYMax meet" fill="currentColor" focusable="false">${STEM_ART[key]}</svg>`;
}
