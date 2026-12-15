/** Port fiel de RankingsPanelView.kt */
import { Card, HandCategory } from "./engine.js";
import { drawSuit } from "./graphics.js";

const examples = [
  [HandCategory.ROYAL_FLUSH, "Royal flush", ["As", "Ks", "Qs", "Js", "Ts"]],
  [HandCategory.STRAIGHT_FLUSH, "Straight flush", ["Ts", "9s", "8s", "7s", "6s"]],
  [HandCategory.FOUR_OF_A_KIND, "Quadra", ["Kd", "Kc", "Kh", "Ks", "2d"]],
  [HandCategory.FULL_HOUSE, "Full house", ["Kd", "Kc", "Kh", "Ts", "Td"]],
  [HandCategory.FLUSH, "Flush", ["As", "Js", "7s", "3s", "2s"]],
  [HandCategory.STRAIGHT, "Straight", ["Td", "9c", "8h", "7s", "6d"]],
  [HandCategory.THREE_OF_A_KIND, "Trinca", ["Kd", "Kc", "Kh", "5s", "2d"]],
  [HandCategory.TWO_PAIR, "Dois pares", ["Kd", "Kc", "Th", "Ts", "2d"]],
  [HandCategory.ONE_PAIR, "Par", ["Kd", "Kc", "7h", "5s", "2d"]],
  [HandCategory.HIGH_CARD, "Carta alta", ["Kd", "9c", "7h", "5s", "2d"]],
].map(([category, label, codes]) => ({
  category,
  label,
  cards: codes.map((t) => Card.parse(t === "Ts" || t.startsWith("T") ? t.replace("T", "10") : t)),
}));

export class RankingsPanel {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.currentCategory = null;
  }
  setCategory(cat) {
    if (this.currentCategory !== cat) {
      this.currentCategory = cat;
      this.draw();
    }
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (w < 2 || h < 2) return;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.cssW = w;
    this.cssH = h;
    this.draw();
  }
  draw() {
    const ctx = this.ctx;
    const w = this.cssW || this.canvas.clientWidth;
    const h = this.cssH || this.canvas.clientHeight;
    if (w < 2) return;
    const density = 1;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#1A237E";
    ctx.fillRect(0, 0, w, h);
    const pad = 6 * density;
    const legendH = 22 * density;
    const usableH = h - pad * 2 - legendH;
    const rowH = usableH / examples.length;
    const cardH = Math.max(14 * density, Math.min(28 * density, rowH * 0.72));
    const cardW = cardH * 0.7;
    const gap = 1.5 * density;
    const cardsBlockW = 5 * cardW + 4 * gap;
    const labelX = pad + cardsBlockW + 6 * density;
    examples.forEach((ex, i) => {
      const top = pad + i * rowH;
      const highlighted = this.currentCategory === ex.category;
      if (highlighted) {
        ctx.fillStyle = "#F5C542";
        ctx.fillRect(0, top, w, rowH);
      }
      let x = pad;
      const cy = top + (rowH - cardH) / 2;
      for (const card of ex.cards) {
        drawMini(ctx, card, x, cy, cardW, cardH, highlighted, density);
        x += cardW + gap;
      }
      ctx.fillStyle = highlighted ? "#1A0A14" : "#FFFFFF";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      let size = Math.min(11 * density, rowH * 0.42);
      ctx.font = `bold ${size}px Roboto, "Segoe UI", sans-serif`;
      const maxLabelW = w - labelX - pad;
      let label = ex.label;
      while (ctx.measureText(label).width > maxLabelW && label.length > 3) label = label.slice(0, -1);
      ctx.fillText(label, labelX, top + rowH / 2 + size * 0.35);
    });
    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.fillRect(0, h - legendH, w, legendH);
    ctx.fillStyle = "#B0BEC5";
    ctx.font = `${9 * density}px Roboto, "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("A-Ás  K-Rei  Q-Dama  J-Valete", w / 2, h - legendH * 0.32);
  }
}

function round(ctx, l, t, r, b, rad) {
  const rr = Math.min(rad, (r - l) / 2, (b - t) / 2);
  ctx.beginPath();
  ctx.moveTo(l + rr, t);
  ctx.arcTo(r, t, r, b, rr);
  ctx.arcTo(r, b, l, b, rr);
  ctx.arcTo(l, b, l, t, rr);
  ctx.arcTo(l, t, r, t, rr);
  ctx.closePath();
}

function drawMini(ctx, card, left, top, w, h, highlighted, density) {
  const rad = 2.5 * density;
  round(ctx, left, top, left + w, top + h, rad);
  ctx.fillStyle = "#FBF8EF";
  ctx.fill();
  ctx.strokeStyle = highlighted ? "#5D4037" : "#90A4AE";
  ctx.lineWidth = 0.8 * density;
  ctx.stroke();
  const color = card.suit.isRed ? "#C0121F" : "#15151A";
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const rankSize = Math.max(8 * density, h * 0.38);
  ctx.font = `bold ${rankSize}px Roboto, "Segoe UI", sans-serif`;
  ctx.fillText(card.rankLabel, left + w / 2, top + h * 0.42);
  drawSuit(ctx, card.suit, left + w / 2, top + h * 0.72, h * 0.22, card.suit.isRed ? 0xc0121f : 0x15151a);
}
