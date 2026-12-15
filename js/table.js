/** Port fiel de TableView.kt */
import { ActionType, Stage } from "./engine.js";
import {
  GOLD_LIGHT,
  cssColor,
  drawAvatar,
  drawBlindBadge,
  drawCardBack,
  drawCardFace,
  drawCardSlot,
  drawChipStack,
  drawDealerButton,
  drawText,
  formatChips,
} from "./graphics.js";

const MAX_SEATS = 9;

export class TableView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.engine = null;
    this.flies = [];
    this.timeline = 0;
    this.holeVisibleAt = Array.from({ length: MAX_SEATS }, () => [Infinity, Infinity]);
    this.communityVisibleAt = new Array(5).fill(Infinity);
    this.displayBet = new Array(MAX_SEATS).fill(0);
    this.betVisibleAt = new Array(MAX_SEATS).fill(0);
    this.showdownRevealAt = Infinity;
    this.pendingResult = null;
    this.resultAt = 0;
    this.resultActive = false;
    this.payoutHidden = new Array(MAX_SEATS).fill(0);
    this.winnerSeats = [];
    this.winningCodes = new Set();
    this.banner = "";
    this.bannerSince = 0;
    this.layoutKey = "";
    this.u = 0;
    this.cx = 0;
    this.tableCy = 0;
    this.avatarR = 0;
    this.px = new Array(MAX_SEATS).fill(0);
    this.py = new Array(MAX_SEATS).fill(0);
    this.betX = new Array(MAX_SEATS).fill(0);
    this.betY = new Array(MAX_SEATS).fill(0);
    this.deckX = 0;
    this.deckY = 0;
    this.potX = 0;
    this.potY = 0;
    this.commY = 0;
    this.commW = 0;
    this.humanCardW = 0;
    this.humanCardsY = 0;
    this.raf = 0;
    this.running = false;
  }
  now() {
    return performance.now();
  }
  remainingAnimationMs() {
    const busyUntil = this.pendingResult && !this.resultActive ? Math.max(this.timeline, this.resultAt) + 900 : this.timeline;
    return Math.max(0, busyUntil - this.now());
  }
  start() {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }
  resize() {
    const el = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (w < 2 || h < 2) return;
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    if (el.width !== bw || el.height !== bh) {
      el.width = bw;
      el.height = bh;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.layoutKey = "";
    this.cssW = w;
    this.cssH = h;
    this.ensureLayout();
  }
  onEvent(event) {
    const e = this.engine;
    if (!e) return;
    const t = this.now();
    if (event.type === "HandStarted") {
      this.flies = [];
      this.timeline = t;
      for (let i = 0; i < MAX_SEATS; i++) {
        this.holeVisibleAt[i][0] = Infinity;
        this.holeVisibleAt[i][1] = Infinity;
        this.displayBet[i] = 0;
        this.betVisibleAt[i] = 0;
        this.payoutHidden[i] = 0;
      }
      this.communityVisibleAt.fill(Infinity);
      this.showdownRevealAt = Infinity;
      this.pendingResult = null;
      this.resultActive = false;
      this.winnerSeats = [];
      this.winningCodes = new Set();
      this.banner = "";
      this.ensureLayout();
    } else if (event.type === "HoleCardsDealt") {
      this.ensureLayout();
      const order = event.seatsInDealOrder;
      let at = Math.max(t, this.timeline);
      for (let round = 0; round <= 1; round++) {
        for (const seat of order) {
          const cw = seat === 0 ? this.humanCardW : this.avatarR * 1.25;
          const tx = seat === 0 ? this.px[0] + (round === 0 ? -this.humanCardW * 0.32 : this.humanCardW * 0.32) : this.px[seat];
          const ty = seat === 0 ? this.humanCardsY : this.py[seat] - this.avatarR * 0.8;
          this.flies.push({ kind: 0, card: null, x0: this.deckX, y0: this.deckY, x1: tx, y1: ty, start: at, dur: 380, amount: 0, cardW: cw });
          this.holeVisibleAt[seat][round] = at + 380;
          at += 140;
        }
      }
      this.timeline = at + 240;
    } else if (event.type === "BlindPosted") {
      const at = Math.max(t, this.timeline);
      this.putBet(event.seat, at);
      this.timeline = at + 160;
    } else if (event.type === "PlayerActed") {
      const at = Math.max(t, this.timeline);
      if (event.action === ActionType.FOLD) {
        if (event.seat !== 0) {
          this.flies.push({
            kind: 0,
            card: null,
            x0: this.px[event.seat],
            y0: this.py[event.seat] - this.avatarR * 0.8,
            x1: this.deckX,
            y1: this.deckY,
            start: at,
            dur: 350,
            amount: 0,
            cardW: this.avatarR * 1.25,
          });
        }
        this.timeline = at + 200;
      } else if (event.action === ActionType.CHECK) this.timeline = at + 150;
      else {
        this.putBet(event.seat, at);
        this.timeline = at + 250;
      }
    } else if (event.type === "StageChanged") {
      let at = this.sweepBets(Math.max(t, this.timeline));
      const total = e.community.length;
      const first = total - event.newCards.length;
      event.newCards.forEach((card, j) => {
        const idx = first + j;
        this.flies.push({
          kind: 1,
          card,
          x0: this.deckX,
          y0: this.deckY,
          x1: this.commSlotX(idx),
          y1: this.commY,
          start: at,
          dur: 420,
          amount: 0,
          cardW: this.commW,
        });
        this.communityVisibleAt[idx] = at + 420;
        at += 180;
      });
      this.timeline = at + 300;
    } else if (event.type === "ShowdownStarted") {
      this.showdownRevealAt = Math.max(t, this.timeline) + 300;
      this.timeline = this.showdownRevealAt;
    } else if (event.type === "HandFinished") {
      const at = this.sweepBets(Math.max(t, this.timeline));
      this.timeline = at;
      this.pendingResult = event.result;
      this.resultActive = false;
      this.payoutHidden.fill(0);
      for (const pr of event.result.potResults) for (const [seat, v] of pr.payouts) this.payoutHidden[seat] += v;
      this.resultAt = event.result.showdown ? Math.max(at, this.showdownRevealAt) + 1300 : at + 250;
    }
  }
  putBet(seat, at) {
    const p = this.engine?.players?.[seat];
    if (!p) return;
    const previous = this.displayBet[seat];
    const diff = p.bet - previous;
    this.displayBet[seat] = p.bet;
    if (diff > 0) {
      this.flies.push({
        kind: 2,
        card: null,
        x0: this.px[seat],
        y0: this.py[seat],
        x1: this.betX[seat],
        y1: this.betY[seat],
        start: at,
        dur: 300,
        amount: diff,
        cardW: 0,
      });
      this.betVisibleAt[seat] = at + 300;
    }
  }
  sweepBets(at) {
    let any = false;
    for (let i = 0; i < MAX_SEATS; i++) {
      if (this.displayBet[i] > 0) {
        this.flies.push({
          kind: 2,
          card: null,
          x0: this.betX[i],
          y0: this.betY[i],
          x1: this.potX,
          y1: this.potY,
          start: at,
          dur: 450,
          amount: this.displayBet[i],
          cardW: 0,
        });
        this.displayBet[i] = 0;
        any = true;
      }
    }
    return any ? at + 450 : at;
  }
  startPayout(result, t) {
    this.resultActive = true;
    this.payoutHidden.fill(0);
    this.winnerSeats = result.winningSeats;
    this.winningCodes = new Set(result.winningCards.map((c) => c.code));
    const e = this.engine;
    let delay = 0;
    const totals = new Map();
    for (const pr of result.potResults) for (const [seat, v] of pr.payouts) totals.set(seat, (totals.get(seat) || 0) + v);
    for (const [seat, v] of totals) {
      this.flies.push({
        kind: 2,
        card: null,
        x0: this.potX,
        y0: this.potY,
        x1: this.px[seat],
        y1: this.py[seat],
        start: t + delay,
        dur: 750,
        amount: v,
        cardW: 0,
      });
      delay += 120;
    }
    this.timeline = t + 750 + delay;
    const names = result.winningSeats.map((it) => e.players[it].name);
    const description = result.potResults[0]?.description ?? null;
    const gain = Math.max(0, ...totals.values(), 0);
    if (names.length > 1) this.banner = "EMPATE: " + names.join(" e ") + " dividem o pote";
    else if (description != null) this.banner = names[0].toUpperCase() + " VENCE COM " + description.toUpperCase();
    else this.banner = names[0].toUpperCase() + " LEVA O POTE (+" + formatChips(gain) + ")";
    this.bannerSince = t;
  }
  commSlotX(i) {
    return this.cx + (i - 2) * this.commW * 1.12;
  }
  ensureLayout() {
    const e = this.engine;
    const w = this.cssW || this.canvas.clientWidth;
    const h = this.cssH || this.canvas.clientHeight;
    if (!e || w <= 0 || h <= 0) return;
    const key = `${w},${h},${e.players.length}`;
    if (key === this.layoutKey) return;
    this.layoutKey = key;
    this.u = Math.min(w, h * 0.6);
    this.cx = w / 2;
    this.tableCy = h * 0.43;
    this.avatarR = Math.min(w * 0.072, h * 0.045);
    this.commW = this.u * 0.145;
    this.commY = h * 0.405;
    this.potX = this.cx;
    this.potY = h * 0.315;
    this.deckX = this.cx;
    this.deckY = h * 0.235;
    this.humanCardW = this.u * 0.175;
    this.humanCardsY = h * 0.69;
    const n = e.players.length;
    const rx = w * 0.4;
    const ry = h * 0.31;
    for (let i = 0; i < n; i++) {
      if (i === 0) {
        this.px[0] = this.cx;
        this.py[0] = h * 0.855;
        this.betX[0] = this.cx;
        this.betY[0] = h * 0.545;
      } else {
        const a = ((90 + (i * 360) / n) * Math.PI) / 180;
        this.px[i] = this.cx + rx * Math.cos(a);
        this.py[i] = h * 0.43 + ry * Math.sin(a);
        const dx = this.cx - this.px[i];
        const dy = this.tableCy - this.py[i];
        this.betX[i] = this.px[i] + dx * 0.4;
        this.betY[i] = this.py[i] + dy * 0.4;
      }
    }
  }
  draw() {
    const ctx = this.ctx;
    const w = this.cssW || this.canvas.clientWidth;
    const h = this.cssH || this.canvas.clientHeight;
    if (w < 2 || h < 2) return;
    ctx.clearRect(0, 0, w, h);
    this.drawTable(ctx, w, h);
    const e = this.engine;
    if (!e) return;
    this.ensureLayout();
    const t = this.now();
    if (this.pendingResult && !this.resultActive && t >= this.resultAt) this.startPayout(this.pendingResult, t);
    this.drawDeckAndPot(ctx, e, t, h);
    this.drawCommunity(ctx, e, t);
    for (const p of e.players) this.drawSeat(ctx, e, p.seat, t);
    this.drawBets(ctx, e, t);
    this.drawFlies(ctx, t);
    this.drawBanner(ctx, w, h, t);
  }
  drawTable(ctx, w, h) {
    const l = w * 0.025, t = h * 0.012, r = w * 0.975, b = h * 0.988;
    const radius = w * 0.47;
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#3A1528");
    g.addColorStop(1, "#1A0A14");
    round(ctx, l, t, r, b, radius);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "#F5C542";
    ctx.lineWidth = w * 0.007;
    const il = l + w * 0.012, it = t + w * 0.012, ir = r - w * 0.012, ib = b - w * 0.012;
    round(ctx, il, it, ir, ib, radius);
    ctx.stroke();
    const fl = l + w * 0.03, ft = t + w * 0.03, fr = r - w * 0.03, fb = b - w * 0.03;
    const rg = ctx.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, h * 0.62);
    rg.addColorStop(0, "#C42A40");
    rg.addColorStop(0.55, "#9B1B2E");
    rg.addColorStop(1, "#6B1020");
    round(ctx, fl, ft, fr, fb, radius * 0.93);
    ctx.fillStyle = rg;
    ctx.fill();
    ctx.strokeStyle = "rgba(245,197,66,0.4)";
    ctx.lineWidth = w * 0.004;
    round(ctx, fl + w * 0.045, ft + w * 0.045, fr - w * 0.045, fb - w * 0.045, radius * 0.8);
    ctx.stroke();
  }
  drawDeckAndPot(ctx, e, t, h) {
    const dw = this.commW * 0.75;
    for (let k = 2; k >= 0; k--) drawCardBack(ctx, this.deckX - dw / 2 - k * 1.5, this.deckY - dw * 0.7 - k * 1.5, dw, dw * 1.4);
    const pot =
      e.stage === Stage.HAND_OVER && this.resultActive ? 0 : e.stage === Stage.HAND_OVER ? (this.pendingResult?.totalPot ?? e.totalPot) : e.totalPot;
    const textSize = this.u * 0.052;
    if (pot > 0) {
      drawChipStack(ctx, this.potX - this.u * 0.26, this.potY + textSize * 0.2, this.u * 0.026, pot);
      drawText(ctx, "POTE", this.potX + this.u * 0.02, this.potY - textSize * 0.55, textSize * 0.6, 0xb9b39a);
      drawText(ctx, formatChips(pot), this.potX + this.u * 0.02, this.potY + textSize * 0.55, textSize, GOLD_LIGHT, false, "center", this.u * 0.4);
      if (e.stage !== Stage.HAND_OVER) {
        const pots = e.currentPots();
        if (pots.length > 1) {
          const text = pots
            .slice(1)
            .map((p, i) => `Secundário ${i + 1}: ${formatChips(p.amount)}`)
            .join("  •  ");
          drawText(ctx, text, this.potX, this.potY + textSize * 1.6, textSize * 0.5, 0xf8f4e6, false, "center", this.u * 0.9);
        }
      }
    }
    if (e.stage !== Stage.WAITING) {
      drawText(ctx, e.stage.label.toUpperCase(), this.cx, h * 0.485, this.u * 0.034, 0x88f5d77a);
    }
  }
  drawCommunity(ctx, e, t) {
    const ch = this.commW * 1.4;
    const showdownDim = this.resultActive && this.winningCodes.size > 0;
    for (let i = 0; i < 5; i++) {
      const left = this.commSlotX(i) - this.commW / 2;
      const top = this.commY - ch / 2;
      if (i < e.community.length && t >= this.communityVisibleAt[i]) {
        const card = e.community[i];
        const hi = showdownDim && this.winningCodes.has(card.code);
        drawCardFace(ctx, card, left, top - (hi ? ch * 0.06 : 0), this.commW, ch, hi, showdownDim && !hi);
      } else drawCardSlot(ctx, left, top, this.commW, ch);
    }
  }
  shortAction(text) {
    return text.replace(/\s*(PARA\s*)?[\d.]+$/g, "").trim();
  }
  drawSeat(ctx, e, seat, t) {
    const p = e.players[seat];
    const x = this.px[seat];
    const y = this.py[seat];
    const r = this.avatarR;
    const isTurn = e.currentPlayer?.seat === seat;
    const isWinner = this.resultActive && this.winnerSeats.includes(seat);
    if (p.inHand || (p.folded && !p.eliminated && seat === 0)) {
      const dim = p.folded;
      const visible0 = t >= this.holeVisibleAt[seat][0];
      const visible1 = t >= this.holeVisibleAt[seat][1];
      if (seat === 0) {
        const cw = this.humanCardW;
        const chh = cw * 1.4;
        for (let k = 0; k <= 1; k++) {
          if (p.holeCards.length <= k || !(k === 0 ? visible0 : visible1)) continue;
          const card = p.holeCards[k];
          const ccx = x + (k === 0 ? -cw * 0.32 : cw * 0.32);
          ctx.save();
          ctx.translate(ccx, this.humanCardsY + chh * 0.5);
          ctx.rotate(((k === 0 ? -6 : 6) * Math.PI) / 180);
          ctx.translate(-ccx, -(this.humanCardsY + chh * 0.5));
          const hi = this.resultActive && this.winningCodes.has(card.code);
          drawCardFace(ctx, card, ccx - cw / 2, this.humanCardsY - chh / 2, cw, chh, hi, dim || (this.resultActive && this.winningCodes.size > 0 && !hi));
          ctx.restore();
        }
      } else {
        const cw = r * 1.25;
        const chh = cw * 1.4;
        const reveal = p.revealed && t >= this.showdownRevealAt && p.holeCards.length === 2;
        for (let k = 0; k <= 1; k++) {
          if (!(k === 0 ? visible0 : visible1)) continue;
          const ccx = x + (k === 0 ? -cw * 0.38 : cw * 0.38);
          const ccy = y - r * 0.8;
          ctx.save();
          ctx.translate(ccx, ccy + chh * 0.5);
          ctx.rotate(((k === 0 ? -9 : 9) * Math.PI) / 180);
          ctx.translate(-ccx, -(ccy + chh * 0.5));
          if (reveal) {
            const card = p.holeCards[k];
            const hi = this.resultActive && this.winningCodes.has(card.code);
            drawCardFace(ctx, card, ccx - cw / 2, ccy - chh / 2, cw, chh, hi, this.resultActive && this.winningCodes.size > 0 && !hi);
          } else drawCardBack(ctx, ccx - cw / 2, ccy - chh / 2, cw, chh);
          ctx.restore();
        }
      }
    }
    drawAvatar(ctx, x, y, r, p.avatar, p.folded || p.eliminated);
    ctx.beginPath();
    if (isTurn) {
      const pulse = 0.6 + 0.4 * Math.sin(t / 180);
      ctx.strokeStyle = cssColor(0xfff5d77a, pulse);
      ctx.lineWidth = r * 0.16;
      ctx.arc(x, y, r * 1.1, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isWinner) {
      ctx.strokeStyle = "#F5D77A";
      ctx.lineWidth = r * 0.2;
      ctx.arc(x, y, r * 1.12, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = p.folded || p.eliminated ? "#555555" : "#D4AF37";
      ctx.lineWidth = r * 0.1;
      ctx.arc(x, y, r * 1.03, 0, Math.PI * 2);
      ctx.stroke();
    }
    const plateW = r * 3.2;
    const plateH = r * 1.3;
    const plateTop = y + r * 0.95;
    round(ctx, x - plateW / 2, plateTop, x + plateW / 2, plateTop + plateH, plateH * 0.35);
    ctx.fillStyle = "rgba(10,10,18,0.8)";
    ctx.fill();
    ctx.strokeStyle = isWinner ? "#F5D77A" : "#8A6D1B";
    ctx.lineWidth = Math.max(1.5, r * 0.06);
    ctx.stroke();
    const chips = p.chips - (this.pendingResult && !this.resultActive ? this.payoutHidden[seat] || 0 : 0);
    drawText(ctx, p.name, x, plateTop + plateH * 0.42, r * 0.5, 0xf8f4e6, false, "center", plateW * 0.9);
    const chipText = p.eliminated ? "ELIMINADO" : p.allIn && p.inHand ? "ALL-IN" : formatChips(chips);
    drawText(ctx, chipText, x, plateTop + plateH * 0.86, r * 0.5, p.eliminated ? 0xb9b39a : 0xf5d77a, false, "center", plateW * 0.9);
    if (p.style) drawText(ctx, p.style.label, x, plateTop + plateH + r * 0.42, r * 0.36, 0x99f8f4e6, false, "center", plateW);
    if (!p.eliminated && p.lastActionText && (p.inHand || p.folded)) {
      const label = this.shortAction(p.lastActionText);
      const pw = r * 1.9;
      const ph = r * 0.5;
      const top = y + r * 0.45;
      round(ctx, x - pw / 2, top, x + pw / 2, top + ph, ph / 2);
      ctx.fillStyle = p.folded ? "rgba(90,16,16,0.87)" : "rgba(10,10,18,0.87)";
      ctx.fill();
      drawText(ctx, label, x, top + ph * 0.72, ph * 0.62, 0xf5d77a, false, "center", pw * 0.92);
    }
    if (!p.eliminated && e.stage !== Stage.WAITING) {
      if (seat === e.dealerSeat) drawDealerButton(ctx, x + r * 1.25, y - r * 0.35, r * 0.42);
      if (seat === e.smallBlindSeat) drawBlindBadge(ctx, x - r * 1.2, y - r * 0.35, r * 0.36, "SB", 0x1e5aa8);
      if (seat === e.bigBlindSeat) drawBlindBadge(ctx, x - r * 1.2, y - r * 0.35, r * 0.36, "BB", 0xb3121f);
    }
  }
  drawBets(ctx, e, t) {
    const chipR = this.u * 0.026;
    for (const p of e.players) {
      const amount = this.displayBet[p.seat];
      if (amount <= 0 || t < this.betVisibleAt[p.seat]) continue;
      drawChipStack(ctx, this.betX[p.seat], this.betY[p.seat], chipR, amount);
      drawText(ctx, formatChips(amount), this.betX[p.seat], this.betY[p.seat] + chipR * 2.3, chipR * 1.25, 0xf8f4e6, false, "center", this.u * 0.25);
    }
  }
  drawFlies(ctx, t) {
    this.flies = this.flies.filter((f) => {
      if (t < f.start) return true;
      const prog = (t - f.start) / f.dur;
      if (prog >= 1) return false;
      const k = 1 - Math.pow(1 - prog, 3);
      const x = f.x0 + (f.x1 - f.x0) * k;
      const y = f.y0 + (f.y1 - f.y0) * k;
      if (f.kind === 0) drawCardBack(ctx, x - f.cardW / 2, y - f.cardW * 0.7, f.cardW, f.cardW * 1.4);
      else if (f.kind === 1) drawCardFace(ctx, f.card, x - f.cardW / 2, y - f.cardW * 0.7, f.cardW, f.cardW * 1.4);
      else {
        const rad = this.u * 0.026;
        const arc = -Math.sin(prog * Math.PI) * Math.hypot(f.x1 - f.x0, f.y1 - f.y0) * 0.08;
        drawChipStack(ctx, x, y + arc, rad, Math.min(f.amount, 400));
      }
      return true;
    });
  }
  drawBanner(ctx, w, h, t) {
    if (!this.banner || !this.resultActive) return;
    const age = Math.max(0, t - this.bannerSince);
    const appear = Math.min(1, age / 300);
    const bw = w * 0.86;
    const bh = this.u * 0.15;
    const top = h * 0.495 - bh / 2 + (1 - appear) * 20;
    round(ctx, w / 2 - bw / 2, top, w / 2 + bw / 2, top + bh, bh * 0.3);
    ctx.fillStyle = `rgba(10,10,18,${0.93 * appear})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(245,215,122,${appear})`;
    ctx.lineWidth = this.u * 0.008;
    ctx.stroke();
    drawText(ctx, this.banner, w / 2, top + bh * 0.62, bh * 0.34, 0xf5d77a, true, "center", bw * 0.92);
  }
}

function round(ctx, l, t, r, b, rad) {
  const rr = Math.max(0, Math.min(rad, (r - l) / 2, (b - t) / 2));
  ctx.beginPath();
  ctx.moveTo(l + rr, t);
  ctx.arcTo(r, t, r, b, rr);
  ctx.arcTo(r, b, l, b, rr);
  ctx.arcTo(l, b, l, t, rr);
  ctx.arcTo(l, t, r, t, rr);
  ctx.closePath();
}
