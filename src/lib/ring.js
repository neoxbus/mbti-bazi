// วงแหวนห้าธาตุ — แผนภาพ SVG นิ่ง แสดงวงจรหล่อเลี้ยง (相生) และวงจรควบคุม (相克)
import { ELEMENTS, ELEMENT_ORDER, GENERATES, OVERCOMES } from '../data/elements.js';
import { elementBadge } from '../badges/badge-art.js';

const C = 180; // จุดศูนย์กลาง
const R = 118; // รัศมีวงที่จุดธาตุวางอยู่
const NODE = 54; // ขนาดภาพ badge ของธาตุ
const LABEL_R = R + 54; // ระยะของป้ายชื่อ อยู่นอกวง
const GAP = 36; // ระยะที่เส้นเว้นจากศูนย์กลางจุดธาตุ (รัศมีจุด + ช่องว่าง)

const n = (v) => Number(v.toFixed(1));
const rad = (deg) => (deg * Math.PI) / 180;
// มุมของธาตุลำดับที่ i — เริ่มที่ด้านบน (−90°) เรียงตามเข็มนาฬิกา
const angleOf = (i) => -90 + i * 72;
const point = (deg, r = R) => ({ x: n(C + r * Math.cos(rad(deg))), y: n(C + r * Math.sin(rad(deg))) });

export function elementRing() {
  const pos = Object.fromEntries(ELEMENT_ORDER.map((k, i) => [k, { ...point(angleOf(i)), angle: angleOf(i) }]));
  // มุมที่ต้องเว้นบนเส้นโค้ง เพื่อไม่ให้เส้นทับจุดธาตุ
  const trim = (2 * Math.asin(GAP / (2 * R)) * 180) / Math.PI;

  const gen = ELEMENT_ORDER.map((k) => {
    const a = point(pos[k].angle + trim);
    const b = point(pos[GENERATES[k]].angle - trim);
    return `<path class="ring-gen" d="M${a.x} ${a.y} A${R} ${R} 0 0 1 ${b.x} ${b.y}" marker-end="url(#ringArrowGen)"></path>`;
  }).join('\n      ');

  const ctl = ELEMENT_ORDER.map((k) => {
    const from = pos[k];
    const to = pos[OVERCOMES[k]];
    const len = Math.hypot(to.x - from.x, to.y - from.y);
    const ux = (to.x - from.x) / len;
    const uy = (to.y - from.y) / len;
    return `<line class="ring-ctl" x1="${n(from.x + ux * GAP)}" y1="${n(from.y + uy * GAP)}" x2="${n(to.x - ux * GAP)}" y2="${n(to.y - uy * GAP)}" marker-end="url(#ringArrowCtl)"></line>`;
  }).join('\n      ');

  const nodes = ELEMENT_ORDER.map((k) => {
    const el = ELEMENTS[k];
    const p = pos[k];
    // ป้ายชื่อ: ธาตุด้านข้างวางชิดข้างภาพ ธาตุอื่นวางนอกวงตามแนวรัศมี
    const cos = Math.cos(rad(p.angle));
    const side = Math.abs(cos) > 0.9;
    const l = side ? { x: n(p.x + Math.sign(cos) * (NODE / 2 + 8)), y: p.y } : point(p.angle, LABEL_R);
    const anchor = side ? (cos > 0 ? 'start' : 'end') : 'middle';
    const badge = elementBadge(k, 'small').replace('<svg xmlns="http://www.w3.org/2000/svg" ', `<svg x="${n(p.x - NODE / 2)}" y="${n(p.y - NODE / 2)}" width="${NODE}" height="${NODE}" `);
    return `<g class="ring-node">
        ${badge}
        <text class="ring-label" x="${l.x}" y="${n(l.y + 9)}" style="text-anchor:${anchor}"><tspan class="ring-hanzi" style="fill:${el.cssVar}">${el.hanzi}</tspan><tspan class="ring-name" dx="6">${el.thai}</tspan></text>
      </g>`;
  }).join('\n      ');

  const genText = ELEMENT_ORDER.map((k) => `${ELEMENTS[k].thai}หล่อเลี้ยง${ELEMENTS[GENERATES[k]].thai}`).join(' ');
  const ctlText = ELEMENT_ORDER.map((k) => `${ELEMENTS[k].thai}ควบคุม${ELEMENTS[OVERCOMES[k]].thai}`).join(' ');

  return `<figure class="element-ring">
    <svg viewBox="-34 -12 428 364" role="img" aria-labelledby="ringTitle ringDesc">
      <title id="ringTitle">วงจรห้าธาตุ</title>
      <desc id="ringDesc">วงจรหล่อเลี้ยง: ${genText} วงจรควบคุม: ${ctlText}</desc>
      <defs>
        <marker id="ringArrowGen" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path class="ring-arrow-gen" d="M0 0.5 L9 5 L0 9.5 Z"></path></marker>
        <marker id="ringArrowCtl" markerUnits="userSpaceOnUse" markerWidth="8" markerHeight="8" refX="6.5" refY="4" orient="auto"><path class="ring-arrow-ctl" d="M0 0.5 L7 4 L0 7.5 Z"></path></marker>
      </defs>
      ${ctl}
      ${gen}
      ${nodes}
    </svg>
    <figcaption><span class="key-gen">เส้นวงนอก: หล่อเลี้ยง</span> · <span class="key-ctl">เส้นประด้านใน: ควบคุม</span></figcaption>
  </figure>`;
}
