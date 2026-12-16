// เครื่องมือช่วยเขียน HTML
export const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const slug = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

// สีของคะแนนตามช่วง
export function scoreColor(score) {
  if (score >= 90) return 'var(--peak)';
  if (score >= 80) return 'var(--high)';
  if (score >= 68) return 'var(--good)';
  if (score >= 55) return 'var(--mixed)';
  return 'var(--hard)';
}

export const BAND_TONE = {
  peak: 'peak',
  high: 'high',
  good: 'good',
  mixed: 'mixed',
  hard: 'hard',
};

export function scoreTone(score) {
  if (score >= 88) return 'peak';
  if (score >= 78) return 'high';
  if (score >= 66) return 'good';
  if (score >= 54) return 'mixed';
  return 'hard';
}

// วงแหวนคะแนน — ตัวเลขกับป้าย "จาก 100" อยู่ในวงด้วยกัน ให้อ่านเป็นก้อนเดียว
export function scoreRing(score, size = 120) {
  const stroke = 8;
  const mid = size / 2;
  const r = mid - stroke / 2 - 1;
  const c = 2 * Math.PI * r;
  const dash = (c * Math.max(0, Math.min(100, score))) / 100;
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="คะแนน ${score} จาก 100">
    <circle class="ring-track" cx="${mid}" cy="${mid}" r="${r}" fill="none" stroke-width="${stroke}" />
    <circle class="ring-fill tone-${scoreTone(score)}" cx="${mid}" cy="${mid}" r="${r}" fill="none" stroke-width="${stroke}"
      stroke-linecap="round" stroke-dasharray="${dash.toFixed(2)} ${(c - dash).toFixed(2)}"
      transform="rotate(-90 ${mid} ${mid})" />
    <text x="${mid}" y="${mid + 7}" text-anchor="middle" class="ring-text">${score}</text>
    <text x="${mid}" y="${mid + 27}" text-anchor="middle" class="ring-sub">จาก 100</text>
  </svg>`;
}

// แถบคะแนนแนวนอน
export function scoreBar(score) {
  return `<div class="bar" role="img" aria-label="คะแนน ${score} จาก 100">
    <span class="bar-fill tone-${scoreTone(score)}" style="width:${Math.max(0, Math.min(100, score))}%"></span>
  </div>`;
}

export function chip(text, { href, tone = '', extra = '' } = {}) {
  const cls = `chip ${tone} ${extra}`.trim();
  return href
    ? `<a class="${cls}" href="${href}">${text}</a>`
    : `<span class="${cls}">${text}</span>`;
}

export function elementDot(key, colors) {
  return `<span class="dot" style="background:${colors[key].cssVar}"></span>`;
}
