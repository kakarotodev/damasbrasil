/** Port fiel de CasinoGraphics.kt — cartas, naipes, fichas e avatares em Canvas. */
import { Suit } from "./engine.js";

export const RED_SUIT = 0xc0121f;
export const BLACK_SUIT = 0x15151a;
export const IVORY = 0xfbf8ef;
export const GOLD = 0xd4af37;
export const GOLD_LIGHT = 0xf5d77a;

const SERIF = 'bold {s}px Georgia, "Times New Roman", serif';
const SANS = 'bold {s}px Roboto, "Segoe UI", sans-serif';

export function formatChips(value) {
  const n = Math.trunc(Number(value) || 0);
  const neg = n < 0;
  const digits = String(Math.abs(n));
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return (neg ? "-" : "") + grouped;
}

export function cssColor(c, alphaMul = 1) {
  if (typeof c === "string") return c;
  let u = c >>> 0;
  // Constantes RGB (sem byte alfa) são opacas, como Color.parseColor.
  if ((u & 0xff000000) === 0) u |= 0xff000000;
  const a = (u >>> 24) & 255;
  const r = (u >>> 16) & 255;
  const g = (u >>> 8) & 255;
  const b = u & 255;
  const al = Math.max(0, Math.min(1, (a / 255) * alphaMul));
  return `rgba(${r},${g},${b},${al})`;
}
function rgb(r, g, b, a = 255) {
  return `rgba(${r},${g},${b},${a / 255})`;
}

export function drawText(ctx, text, x, baselineY, size, color, serif = false, align = "center", maxWidth = Infinity) {
  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = typeof color === "number" ? cssColor(color) : color;
  let s = size;
  ctx.font = (serif ? SERIF : SANS).replace("{s}", String(s));
  const w = ctx.measureText(text).width;
  if (w > maxWidth && w > 0) {
    s = size * (maxWidth / w);
    ctx.font = (serif ? SERIF : SANS).replace("{s}", String(s));
  }
  ctx.fillText(text, x, baselineY);
  ctx.restore();
}

export function drawSuit(ctx, suit, cx, cy, s, color) {
  ctx.save();
  ctx.fillStyle = typeof color === "number" ? cssColor(color) : color;
  ctx.beginPath();
  if (suit === Suit.HEARTS) heart(ctx, cx, cy, s, false);
  else if (suit === Suit.SPADES) {
    heart(ctx, cx, cy - 0.1 * s, s, true);
    ctx.moveTo(cx, cy + 0.15 * s);
    ctx.lineTo(cx - 0.38 * s, cy + 1.0 * s);
    ctx.lineTo(cx + 0.38 * s, cy + 1.0 * s);
    ctx.closePath();
  } else if (suit === Suit.DIAMONDS) {
    ctx.moveTo(cx, cy - 1.05 * s);
    ctx.lineTo(cx + 0.72 * s, cy);
    ctx.lineTo(cx, cy + 1.05 * s);
    ctx.lineTo(cx - 0.72 * s, cy);
    ctx.closePath();
  } else {
    ctx.moveTo(cx + 0.43 * s, cy - 0.45 * s);
    ctx.arc(cx, cy - 0.45 * s, 0.43 * s, 0, Math.PI * 2);
    ctx.moveTo(cx - 0.52 * s + 0.43 * s, cy + 0.22 * s);
    ctx.arc(cx - 0.52 * s, cy + 0.22 * s, 0.43 * s, 0, Math.PI * 2);
    ctx.moveTo(cx + 0.52 * s + 0.43 * s, cy + 0.22 * s);
    ctx.arc(cx + 0.52 * s, cy + 0.22 * s, 0.43 * s, 0, Math.PI * 2);
    ctx.moveTo(cx, cy + 0.05 * s);
    ctx.lineTo(cx - 0.32 * s, cy + 1.0 * s);
    ctx.lineTo(cx + 0.32 * s, cy + 1.0 * s);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

function heart(ctx, cx, cy, s, flipped) {
  const k = flipped ? -1 : 1;
  ctx.moveTo(cx, cy + k * 0.95 * s);
  ctx.bezierCurveTo(cx - 1.35 * s, cy + k * 0.05 * s, cx - 0.85 * s, cy - k * 0.95 * s, cx, cy - k * 0.35 * s);
  ctx.bezierCurveTo(cx + 0.85 * s, cy - k * 0.95 * s, cx + 1.35 * s, cy + k * 0.05 * s, cx, cy + k * 0.95 * s);
  ctx.closePath();
}

const pipLayouts = {
  2: [[0.5, 0], [0.5, 1]],
  3: [[0.5, 0], [0.5, 0.5], [0.5, 1]],
  4: [[0, 0], [1, 0], [0, 1], [1, 1]],
  5: [[0, 0], [1, 0], [0.5, 0.5], [0, 1], [1, 1]],
  6: [[0, 0], [1, 0], [0, 0.5], [1, 0.5], [0, 1], [1, 1]],
  7: [[0, 0], [1, 0], [0.5, 0.25], [0, 0.5], [1, 0.5], [0, 1], [1, 1]],
  8: [[0, 0], [1, 0], [0.5, 0.25], [0, 0.5], [1, 0.5], [0.5, 0.75], [0, 1], [1, 1]],
  9: [[0, 0], [1, 0], [0, 0.333], [1, 0.333], [0.5, 0.5], [0, 0.667], [1, 0.667], [0, 1], [1, 1]],
  10: [[0, 0], [1, 0], [0.5, 0.167], [0, 0.333], [1, 0.333], [0, 0.667], [1, 0.667], [0.5, 0.833], [0, 1], [1, 1]],
};

function roundRect(ctx, l, t, r, b, rad) {
  const rr = Math.min(rad, (r - l) / 2, (b - t) / 2);
  ctx.beginPath();
  ctx.moveTo(l + rr, t);
  ctx.arcTo(r, t, r, b, rr);
  ctx.arcTo(r, b, l, b, rr);
  ctx.arcTo(l, b, l, t, rr);
  ctx.arcTo(l, t, r, t, rr);
  ctx.closePath();
}

export function drawCardFace(ctx, card, left, top, w, h, highlight = false, dim = false) {
  const radius = w * 0.1;
  ctx.save();
  roundRect(ctx, left + w * 0.03, top + w * 0.04, left + w * 1.03, top + h + w * 0.04, radius);
  ctx.fillStyle = "rgba(0,0,0,0.33)";
  ctx.fill();
  roundRect(ctx, left, top, left + w, top + h, radius);
  ctx.fillStyle = cssColor(IVORY);
  ctx.fill();
  ctx.strokeStyle = "#55504a";
  ctx.lineWidth = Math.max(1, w * 0.015);
  ctx.stroke();
  const color = card.suit.isRed ? RED_SUIT : BLACK_SUIT;
  const label = card.rank === 10 ? "10" : card.rankLabel;
  for (let corner = 0; corner < 2; corner++) {
    ctx.save();
    if (corner === 1) {
      ctx.translate(left + w / 2, top + h / 2);
      ctx.rotate(Math.PI);
      ctx.translate(-(left + w / 2), -(top + h / 2));
    }
    drawText(ctx, label, left + w * 0.19, top + h * 0.17, w * (label.length > 1 ? 0.26 : 0.31), color, true, "center", w * 0.3);
    drawSuit(ctx, card.suit, left + w * 0.19, top + h * 0.27, w * 0.085, color);
    ctx.restore();
  }
  const cx = left + w / 2;
  if (card.rank === 14) drawSuit(ctx, card.suit, cx, top + h / 2, w * 0.27, color);
  else if (card.rank >= 11) drawFaceCard(ctx, card, left, top, w, h, color);
  else {
    const px0 = left + w * 0.3;
    const px1 = left + w * 0.7;
    const py0 = top + h * 0.2;
    const py1 = top + h * 0.8;
    const pip = w * 0.1;
    for (const [fx, fy] of pipLayouts[card.rank] || []) {
      const x = px0 + (px1 - px0) * fx;
      const y = py0 + (py1 - py0) * fy;
      if (fy > 0.5) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI);
        ctx.translate(-x, -y);
        drawSuit(ctx, card.suit, x, y, pip, color);
        ctx.restore();
      } else drawSuit(ctx, card.suit, x, y, pip, color);
    }
  }
  if (dim) {
    roundRect(ctx, left, top, left + w, top + h, radius);
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fill();
  }
  if (highlight) {
    roundRect(ctx, left, top, left + w, top + h, radius);
    ctx.strokeStyle = cssColor(GOLD_LIGHT);
    ctx.lineWidth = Math.max(2.5, w * 0.05);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFaceCard(ctx, card, left, top, w, h, color) {
  const frameL = left + w * 0.24;
  const frameT = top + h * 0.13;
  const frameR = left + w * 0.76;
  const frameB = top + h * 0.87;
  roundRect(ctx, frameL, frameT, frameR, frameB, w * 0.05);
  ctx.fillStyle = card.suit.isRed ? "#fbe6e6" : "#e9eaf2";
  ctx.fill();
  ctx.strokeStyle = cssColor(GOLD);
  ctx.lineWidth = Math.max(1.5, w * 0.025);
  ctx.stroke();
  ctx.save();
  roundRect(ctx, frameL, frameT, frameR, frameB, w * 0.05);
  ctx.clip();
  const cr = (color >> 16) & 255;
  const cg = (color >> 8) & 255;
  const cb = color & 255;
  ctx.strokeStyle = `rgba(${cr},${cg},${cb},0.2)`;
  ctx.lineWidth = w * 0.03;
  const span = frameB - frameT;
  for (let x = frameL - span; x < frameR; x += w * 0.09) {
    ctx.beginPath();
    ctx.moveTo(x, frameB);
    ctx.lineTo(x + span, frameT);
    ctx.stroke();
  }
  ctx.restore();
  const cx = left + w / 2;
  drawSuit(ctx, card.suit, cx, top + h * 0.26, w * 0.085, color);
  drawText(ctx, card.rankLabel, cx, top + h * 0.6, w * 0.52, color, true);
  ctx.save();
  ctx.translate(cx, top + h * 0.5);
  ctx.rotate(Math.PI);
  ctx.translate(-cx, -(top + h * 0.5));
  drawSuit(ctx, card.suit, cx, top + h * 0.26, w * 0.085, color);
  ctx.restore();
}

export function drawCardBack(ctx, left, top, w, h, alpha = 255) {
  const radius = w * 0.1;
  ctx.save();
  roundRect(ctx, left + w * 0.03, top + w * 0.04, left + w * 1.03, top + h + w * 0.04, radius);
  ctx.fillStyle = rgb(0, 0, 0, Math.min(alpha, 85));
  ctx.fill();
  roundRect(ctx, left, top, left + w, top + h, radius);
  ctx.fillStyle = rgb(250, 246, 235, alpha);
  ctx.fill();
  const m = w * 0.07;
  const l2 = left + m, t2 = top + m, r2 = left + w - m, b2 = top + h - m;
  roundRect(ctx, l2, t2, r2, b2, radius * 0.6);
  ctx.fillStyle = rgb(142, 27, 40, alpha);
  ctx.fill();
  ctx.save();
  roundRect(ctx, l2, t2, r2, b2, radius * 0.6);
  ctx.clip();
  ctx.strokeStyle = rgb(245, 215, 122, Math.min(alpha, 110));
  ctx.lineWidth = Math.max(1, w * 0.018);
  const step = w * 0.16;
  for (let d = -h; d < w + h; d += step) {
    ctx.beginPath();
    ctx.moveTo(left + d, top);
    ctx.lineTo(left + d + h, top + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(left + d + h, top);
    ctx.lineTo(left + d, top + h);
    ctx.stroke();
  }
  ctx.restore();
  const cx = left + w / 2;
  const cy = top + h / 2;
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = rgb(110, 10, 18, alpha);
  ctx.fill();
  ctx.strokeStyle = rgb(212, 175, 55, alpha);
  ctx.lineWidth = Math.max(1.5, w * 0.03);
  ctx.stroke();
  drawSuit(ctx, Suit.SPADES, cx, cy, w * 0.11, rgb(245, 215, 122, alpha));
  roundRect(ctx, l2, t2, r2, b2, radius * 0.6);
  ctx.strokeStyle = rgb(212, 175, 55, alpha);
  ctx.lineWidth = Math.max(1, w * 0.02);
  ctx.stroke();
  ctx.restore();
}

export function drawCardSlot(ctx, left, top, w, h) {
  roundRect(ctx, left, top, left + w, top + h, w * 0.1);
  ctx.strokeStyle = "rgba(245,215,122,0.27)";
  ctx.lineWidth = Math.max(1.5, w * 0.03);
  ctx.stroke();
}

const denominations = [5000, 1000, 500, 100, 50, 25, 10, 5, 1];
const chipColors = [0xe67e22, 0xe5b80b, 0x7b2fa8, 0x1b1b1f, 0x1e5aa8, 0x1f8a4c, 0xc0392b, 0xb03a2e, 0xe8e8e8];

export function drawChip(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.7, r, r * 0.25, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.33)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = cssColor(color);
  ctx.fill();
  ctx.strokeStyle = "#111";
  ctx.lineWidth = Math.max(1, r * 0.07);
  ctx.stroke();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = r * 0.22;
  ctx.lineCap = "butt";
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.86, ((i * 45 + 8) * Math.PI) / 180, ((i * 45 + 28) * Math.PI) / 180);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2);
  ctx.fillStyle = cssColor(color);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.6)";
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.stroke();
  ctx.restore();
}

export function drawChipStack(ctx, cx, cy, r, amount) {
  if (amount <= 0) return;
  let rest = amount;
  const stacks = [];
  for (let i = 0; i < denominations.length; i++) {
    const n = Math.floor(rest / denominations[i]);
    if (n > 0) {
      stacks.push([i, Math.min(n, 5)]);
      rest -= n * denominations[i];
    }
    if (stacks.length === 3) break;
  }
  if (!stacks.length) stacks.push([denominations.length - 1, 1]);
  const spacing = r * 2.05;
  const startX = cx - (spacing * (stacks.length - 1)) / 2;
  stacks.forEach((st, si) => {
    const x = startX + si * spacing;
    for (let k = 0; k < st[1]; k++) drawChip(ctx, x, cy - k * r * 0.28, r, chipColors[st[0]]);
  });
}

export function drawDealerButton(ctx, cx, cy, r) {
  ctx.beginPath();
  ctx.arc(cx + r * 0.1, cy + r * 0.12, r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
  ctx.strokeStyle = cssColor(GOLD);
  ctx.lineWidth = Math.max(1.5, r * 0.14);
  ctx.stroke();
  drawText(ctx, "D", cx, cy + r * 0.38, r * 1.1, 0x111111, true);
}

export function drawBlindBadge(ctx, cx, cy, r, label, color) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = cssColor(color);
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = Math.max(1, r * 0.12);
  ctx.stroke();
  drawText(ctx, label, cx, cy + r * 0.36, r, 0xffffff, false);
}

const looks = [
  { bg: 0x2c5e8a, skin: 0xf1c9a0, hair: 0x3b2a1a, hairStyle: 3, glasses: 0, mustache: false, suit: 0x111111, accent: 0xd4af37 },
  { bg: 0x5a3a2a, skin: 0xe7b88e, hair: 0xbfbfbf, hairStyle: 1, glasses: 0, mustache: true, suit: 0x3d3d52, accent: 0xb3121f },
  { bg: 0x7a1f2b, skin: 0x8d5a3a, hair: 0x111111, hairStyle: 3, glasses: 2, mustache: false, suit: 0x1b1b1b, accent: 0xe5b80b },
  { bg: 0x4b2a6b, skin: 0xf3d2b3, hair: 0xd9a441, hairStyle: 2, glasses: 0, mustache: false, suit: 0x8e1b40, accent: 0xc0121f },
  { bg: 0x1f6b3a, skin: 0xd9a57a, hair: 0x4a2f1b, hairStyle: 4, glasses: 0, mustache: false, suit: 0x2d4f8a, accent: 0xffffff },
  { bg: 0x3f5f8a, skin: 0xf5d3b0, hair: 0x8a4b1b, hairStyle: 4, glasses: 0, mustache: false, suit: 0xb35a1f, accent: 0xffffff },
  { bg: 0x3a3a3a, skin: 0xefc6a0, hair: 0x8a8a8a, hairStyle: 0, glasses: 1, mustache: true, suit: 0xe8e8e8, accent: 0x1e5aa8 },
  { bg: 0x8a2a5b, skin: 0xb87850, hair: 0xb3261e, hairStyle: 6, glasses: 0, mustache: false, suit: 0x5b1f8a, accent: 0xf5d77a },
  { bg: 0x1b4f72, skin: 0xe9be96, hair: 0x5a5a5a, hairStyle: 5, glasses: 0, mustache: true, suit: 0x1b2a49, accent: 0xd4af37 },
];

export function drawAvatar(ctx, cx, cy, r, index, folded = false) {
  const look = looks[Math.max(0, Math.min(looks.length - 1, index))];
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = cssColor(look.bg);
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 1.1, r * 0.95, r * 0.58, 0, 0, Math.PI * 2);
  ctx.fillStyle = cssColor(look.suit);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.22, cy + r * 0.58);
  ctx.lineTo(cx + r * 0.22, cy + r * 0.58);
  ctx.lineTo(cx, cy + r * 1.05);
  ctx.closePath();
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.1, cy + r * 0.66);
  ctx.lineTo(cx + r * 0.1, cy + r * 0.66);
  ctx.lineTo(cx + r * 0.06, cy + r * 1.0);
  ctx.lineTo(cx - r * 0.06, cy + r * 1.0);
  ctx.closePath();
  ctx.fillStyle = cssColor(look.accent);
  ctx.fill();
  ctx.fillStyle = cssColor(look.skin);
  ctx.fillRect(cx - r * 0.14, cy + r * 0.3, r * 0.28, r * 0.35);
  ctx.fillStyle = cssColor(look.hair);
  if (look.hairStyle === 2) {
    roundRect(ctx, cx - r * 0.5, cy - r * 0.55, cx + r * 0.5, cy + r * 0.75, r * 0.35);
    ctx.fill();
  }
  if (look.hairStyle === 6) {
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.68, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 0.04, r * 0.38, r * 0.46, 0, 0, Math.PI * 2);
  ctx.fillStyle = cssColor(look.skin);
  ctx.fill();
  ctx.fillStyle = cssColor(look.hair);
  if (look.hairStyle === 1 || look.hairStyle === 3 || look.hairStyle === 6 || look.hairStyle === 2) {
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.32, r * 0.42, r * 0.3, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  } else if (look.hairStyle === 4) {
    ctx.fillStyle = cssColor(look.suit);
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.335, r * 0.42, r * 0.285, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cssColor(look.accent);
    ctx.fillRect(cx - r * 0.3, cy - r * 0.2, r * 0.92, r * 0.1);
  } else if (look.hairStyle === 5) {
    ctx.fillStyle = cssColor(look.suit);
    ctx.fillRect(cx - r * 0.45, cy - r * 0.62, r * 0.9, r * 0.32);
    ctx.fillStyle = cssColor(look.accent);
    ctx.fillRect(cx - r * 0.45, cy - r * 0.38, r * 0.9, r * 0.08);
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.47, r * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  const ey = cy - r * 0.08;
  if (look.glasses !== 2) {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(cx - r * 0.16, ey, r * 0.07, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.16, ey, r * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1a1a1a";
    ctx.beginPath();
    ctx.arc(cx - r * 0.16, ey, r * 0.035, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.16, ey, r * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
  if (look.glasses === 1) {
    ctx.strokeStyle = "#222";
    ctx.lineWidth = Math.max(1, r * 0.04);
    ctx.beginPath();
    ctx.arc(cx - r * 0.16, ey, r * 0.12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + r * 0.16, ey, r * 0.12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.04, ey);
    ctx.lineTo(cx + r * 0.04, ey);
    ctx.stroke();
  } else if (look.glasses === 2) {
    ctx.fillStyle = "#0a0a0a";
    roundRect(ctx, cx - r * 0.3, ey - r * 0.08, cx - r * 0.03, ey + r * 0.1, r * 0.05);
    ctx.fill();
    roundRect(ctx, cx + r * 0.03, ey - r * 0.08, cx + r * 0.3, ey + r * 0.1, r * 0.05);
    ctx.fill();
    ctx.fillRect(cx - r * 0.05, ey - r * 0.04, r * 0.1, r * 0.04);
  }
  if (look.mustache) {
    roundRect(ctx, cx - r * 0.2, cy + r * 0.12, cx + r * 0.2, cy + r * 0.24, r * 0.06);
    ctx.fillStyle = cssColor(look.hair);
    ctx.fill();
  }
  ctx.strokeStyle = index === 3 || index === 7 ? "#c0121f" : "#7a3b2a";
  ctx.lineWidth = Math.max(1.2, r * 0.05);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.21, r * 0.12, r * 0.09, 0, (20 * Math.PI) / 180, ((20 + 140) * Math.PI) / 180);
  ctx.stroke();
  ctx.lineCap = "butt";
  if (folded) {
    ctx.fillStyle = "rgba(0,0,0,0.67)";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
