/** Port fiel de ai/*.kt */
import { ActionType, Card, HandEvaluator, Stage, action, defaultRandom } from "./engine.js";

export const AiStyle = {
  CONSERVATIVE: style(0, "CONSERVATIVE", "Conservador", "Joga poucas mãos e evita riscos.", 1.4, 2.2, 0.08, 0.72, 0.35, 0.0, 0.02, 250),
  AGGRESSIVE: style(1, "AGGRESSIVE", "Agressivo", "Aposta e aumenta com frequência.", 0.95, 1.45, -0.02, 0.5, 0.8, 0.12, 0.03, 250),
  BALANCED: style(2, "BALANCED", "Equilibrado", "Combina cautela e agressividade.", 1.15, 1.8, 0.03, 0.62, 0.55, 0.05, 0.02, 300),
  BLUFFER: style(3, "BLUFFER", "Blefador", "Blefa de vez em quando para roubar potes.", 1.05, 1.7, 0.02, 0.58, 0.6, 0.3, 0.03, 250),
  NOVICE: style(4, "NOVICE", "Novato", "Comete erros estratégicos.", 0.85, 2.0, 0.0, 0.65, 0.4, 0.08, 0.15, 120),
  PROFESSIONAL: style(5, "PROFESSIONAL", "Profissional", "Decide por probabilidades e força da mão.", 1.15, 1.75, 0.02, 0.6, 0.65, 0.1, 0.01, 600),
};
export const AI_STYLES = [AiStyle.CONSERVATIVE, AiStyle.AGGRESSIVE, AiStyle.BALANCED, AiStyle.BLUFFER, AiStyle.NOVICE, AiStyle.PROFESSIONAL];

function style(ordinal, name, label, description, preflopPlayRel, preflopRaiseRel, callMargin, valueEquity, aggression, bluffChance, noise, simulations) {
  return { ordinal, name, label, description, preflopPlayRel, preflopRaiseRel, callMargin, valueEquity, aggression, bluffChance, noise, simulations };
}

export const Difficulty = {
  EASY: { ordinal: 0, name: "EASY", label: "Fácil", styles: [AiStyle.NOVICE, AiStyle.CONSERVATIVE, AiStyle.NOVICE, AiStyle.BALANCED] },
  NORMAL: {
    ordinal: 1,
    name: "NORMAL",
    label: "Normal",
    styles: [AiStyle.BALANCED, AiStyle.AGGRESSIVE, AiStyle.CONSERVATIVE, AiStyle.BLUFFER, AiStyle.NOVICE, AiStyle.PROFESSIONAL],
  },
  HARD: {
    ordinal: 2,
    name: "HARD",
    label: "Difícil",
    styles: [AiStyle.PROFESSIONAL, AiStyle.AGGRESSIVE, AiStyle.BLUFFER, AiStyle.PROFESSIONAL, AiStyle.BALANCED],
  },
};
export const DIFFICULTIES = [Difficulty.EASY, Difficulty.NORMAL, Difficulty.HARD];
export function difficultyFromOrdinal(i) {
  return DIFFICULTIES[i] || Difficulty.NORMAL;
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
function atLeast(v, lo) {
  return Math.max(lo, v);
}
function atMost(v, hi) {
  return Math.min(hi, v);
}

export const EquityCalculator = {
  estimate(holeCards, community, opponents, simulations, random = defaultRandom()) {
    if (holeCards.length !== 2) throw new Error("São necessárias duas cartas privadas");
    if (opponents <= 0) return 1;
    const known = holeCards.concat(community).map((c) => c.code);
    const knownSet = new Set(known);
    const pool = new Array(52 - known.length);
    let idx = 0;
    for (let c = 0; c < 52; c++) if (!knownSet.has(c)) pool[idx++] = c;
    const boardMissing = 5 - community.length;
    const drawsNeeded = boardMissing + opponents * 2;
    if (drawsNeeded > pool.length) return 0;
    const mine = new Array(7);
    mine[0] = holeCards[0].code;
    mine[1] = holeCards[1].code;
    for (let i = 0; i < community.length; i++) mine[2 + i] = community[i].code;
    const theirs = new Array(7);
    let score = 0;
    for (let sim = 0; sim < simulations; sim++) {
      for (let i = 0; i < drawsNeeded; i++) {
        const j = i + random.nextInt(pool.length - i);
        const t = pool[i];
        pool[i] = pool[j];
        pool[j] = t;
      }
      let cursor = 0;
      for (let i = 0; i < boardMissing; i++) mine[2 + community.length + i] = pool[cursor++];
      const myScore = HandEvaluator.evaluateCodes(mine, 7);
      let best = -1;
      let tiesAtBest = 0;
      for (let o = 0; o < opponents; o++) {
        theirs[0] = pool[cursor++];
        theirs[1] = pool[cursor++];
        for (let i = 0; i < 5; i++) theirs[2 + i] = mine[2 + i];
        const s = HandEvaluator.evaluateCodes(theirs, 7);
        if (s > best) {
          best = s;
          tiesAtBest = 1;
        } else if (s === best) tiesAtBest++;
      }
      if (myScore > best) score += 1;
      else if (myScore === best) score += 1 / (tiesAtBest + 1);
    }
    return score / simulations;
  },
};

export class AiBrain {
  constructor(random = defaultRandom()) {
    this.random = random;
  }
  decide(view, st) {
    const legal = view.legal;
    const playersInHand = view.opponentsInHand + 1;
    const rawEquity = EquityCalculator.estimate(view.holeCards, view.community, view.opponentsInHand, st.simulations, this.random);
    const noise = (this.random.nextDouble() * 2 - 1) * st.noise;
    let equity = clamp(rawEquity + noise, 0, 1);
    if (legal.toCall > 0 && view.pot > 0 && st !== AiStyle.NOVICE) {
      const pressure = Math.min(1, legal.toCall / view.pot);
      equity *= 1 - 0.18 * pressure;
    }
    return view.stage === Stage.PREFLOP ? this.preflop(view, st, equity, playersInHand) : this.postflop(view, st, equity, playersInHand);
  }
  preflop(view, st, equity, playersInHand) {
    const legal = view.legal;
    const rel = equity * playersInHand;
    const positionBonus = view.playersToActAfter <= 1 ? 0.1 : 0;
    const toCallBlinds = legal.toCall / view.bigBlind;
    const commit = view.chips > 0 ? legal.toCall / (view.chips + view.bet) : 1;
    const playNeed = st.preflopPlayRel - positionBonus + (toCallBlinds > 1 ? 0.3 * atMost(toCallBlinds - 1, 8) : 0) + commit;
    const raiseNeed = st.preflopRaiseRel + 0.15 * clamp(toCallBlinds - 1, 0, 6);
    const wantsRaise = rel >= raiseNeed && this.random.nextDouble() < st.aggression + 0.2;
    const bluffRaise = this.random.nextDouble() < st.bluffChance * 0.25 && legal.toCall <= view.bigBlind * 3;
    if ((wantsRaise || bluffRaise) && (legal.canRaise || legal.canBet)) {
      const target = view.currentBet + view.bigBlind * (2 + this.random.nextInt(3)) + (rel > 2.4 ? view.bigBlind : 0);
      return this.raiseTo(view, atLeast(target, legal.minTo));
    }
    if (legal.canCheck) return action(ActionType.CHECK);
    if (rel >= playNeed) return this.call(view);
    if (st === AiStyle.NOVICE && legal.toCall <= view.bigBlind && this.random.nextDouble() < 0.4) return this.call(view);
    return action(ActionType.FOLD);
  }
  postflop(view, st, equity, playersInHand) {
    const legal = view.legal;
    const pot = Math.max(view.pot, 1);
    const valueNeed = atLeast(st.valueEquity - 0.04 * (playersInHand - 2), 0.35);
    const strong = equity >= valueNeed;
    const veryStrong = equity >= valueNeed + 0.15;
    if (legal.toCall === 0) {
      if (legal.canBet) {
        if (strong && this.random.nextDouble() < st.aggression) {
          const fraction = veryStrong ? 0.75 + this.random.nextDouble() * 0.5 : 0.45 + this.random.nextDouble() * 0.3;
          return this.betSized(view, Math.trunc(pot * fraction));
        }
        if (!strong && view.opponentsInHand <= 2 && this.random.nextDouble() < st.bluffChance) {
          return this.betSized(view, Math.trunc(pot * (0.5 + this.random.nextDouble() * 0.2)));
        }
      }
      return action(ActionType.CHECK);
    }
    const potOdds = legal.toCall / (pot + legal.toCall);
    const callNeed = potOdds + st.callMargin;
    if (legal.canRaise && equity < callNeed && this.random.nextDouble() < st.bluffChance * 0.25) {
      return this.raiseTo(view, view.currentBet + Math.trunc(pot * 0.8));
    }
    if (equity < callNeed) {
      if (st === AiStyle.NOVICE && potOdds < 0.25 && this.random.nextDouble() < 0.5) return this.call(view);
      return action(ActionType.FOLD);
    }
    if (legal.canRaise && veryStrong && this.random.nextDouble() < st.aggression) {
      const raiseBy = atLeast(Math.trunc(pot * (0.6 + this.random.nextDouble() * 0.6)), legal.minTo - view.currentBet);
      return this.raiseTo(view, view.currentBet + raiseBy);
    }
    return this.call(view);
  }
  call(view) {
    return view.legal.toCall >= view.chips ? action(ActionType.ALL_IN) : action(ActionType.CALL);
  }
  betSized(view, amount) {
    return this.raiseTo(view, atLeast(amount, view.legal.minTo));
  }
  raiseTo(view, desired) {
    const legal = view.legal;
    if (!legal.canRaise && !legal.canBet) return legal.canCheck ? action(ActionType.CHECK) : this.call(view);
    const target = clamp(desired, legal.minTo, legal.maxTo);
    if (target >= legal.maxTo || target >= Math.trunc(legal.maxTo * 0.75)) return action(ActionType.ALL_IN);
    return action(view.currentBet === 0 ? ActionType.BET : ActionType.RAISE, target);
  }
}

/** Reconstrói a visão da IA a partir de dados simples (worker). */
export function viewFromPlain(plain) {
  return {
    ...plain,
    stage: Stage[plain.stage],
    holeCards: plain.holeCodes.map((c) => Card.fromCode(c)),
    community: plain.communityCodes.map((c) => Card.fromCode(c)),
  };
}

export function plainFromView(view) {
  return {
    seat: view.seat,
    stage: view.stage.name,
    pot: view.pot,
    chips: view.chips,
    bet: view.bet,
    currentBet: view.currentBet,
    bigBlind: view.bigBlind,
    legal: view.legal,
    opponentsInHand: view.opponentsInHand,
    playersToActAfter: view.playersToActAfter,
    holeCodes: view.holeCards.map((c) => c.code),
    communityCodes: view.community.map((c) => c.code),
    others: view.others,
  };
}
