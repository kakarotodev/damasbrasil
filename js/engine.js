/**
 * Port fiel de engine/*.kt — Texas Hold'em No-Limit.
 * Mesmas regras, mesmos escores de mão, mesmos potes e a mesma máquina de estados.
 */

export class IllegalArgumentError extends Error {}
export class IllegalStateError extends Error {}

function requireArg(cond, msg) {
  if (!cond) throw new IllegalArgumentError(msg);
}
function checkState(cond, msg) {
  if (!cond) throw new IllegalStateError(msg);
}

export function defaultRandom() {
  return {
    nextInt(bound) {
      return Math.floor(Math.random() * bound);
    },
    nextDouble() {
      return Math.random();
    },
  };
}

export const Suit = {
  SPADES: { symbol: "♠", isRed: false, name: "SPADES", ordinal: 0 },
  HEARTS: { symbol: "♥", isRed: true, name: "HEARTS", ordinal: 1 },
  DIAMONDS: { symbol: "♦", isRed: true, name: "DIAMONDS", ordinal: 2 },
  CLUBS: { symbol: "♣", isRed: false, name: "CLUBS", ordinal: 3 },
};
export const SUITS = [Suit.SPADES, Suit.HEARTS, Suit.DIAMONDS, Suit.CLUBS];

export class Card {
  constructor(rank, suit) {
    requireArg(rank >= 2 && rank <= 14, `Valor de carta inválido: ${rank}`);
    this.rank = rank;
    this.suit = suit;
  }
  get code() {
    return this.suit.ordinal * 13 + (this.rank - 2);
  }
  get rankLabel() {
    return rankLabel(this.rank);
  }
  toString() {
    return this.rankLabel + this.suit.symbol;
  }
  static fromCode(code) {
    return new Card((code % 13) + 2, SUITS[Math.floor(code / 13)]);
  }
  static parse(text) {
    const t = text.trim();
    const suitChar = t.charAt(t.length - 1).toLowerCase();
    const rankText = t.slice(0, -1).toUpperCase();
    const rank =
      rankText === "A" ? 14 : rankText === "K" ? 13 : rankText === "Q" ? 12 : rankText === "J" ? 11 : rankText === "T" ? 10 : Number(rankText);
    const suit =
      suitChar === "s" ? Suit.SPADES : suitChar === "h" ? Suit.HEARTS : suitChar === "d" ? Suit.DIAMONDS : suitChar === "c" ? Suit.CLUBS : null;
    if (!suit) throw new IllegalArgumentError(`Naipe inválido: ${text}`);
    return new Card(rank, suit);
  }
  static parseAll(text) {
    return text
      .trim()
      .split(/\s+/)
      .filter((s) => s.length > 0)
      .map((s) => Card.parse(s));
  }
}

export function rankLabel(rank) {
  if (rank === 14) return "A";
  if (rank === 13) return "K";
  if (rank === 12) return "Q";
  if (rank === 11) return "J";
  return String(rank);
}

export class Deck {
  constructor(random = defaultRandom()) {
    this.random = random;
    this.cards = [];
    this.next = 0;
    this.reset();
  }
  reset() {
    this.cards = [];
    for (const suit of SUITS) for (let rank = 2; rank <= 14; rank++) this.cards.push(new Card(rank, suit));
    this.shuffle();
  }
  shuffle() {
    const cards = this.cards;
    for (let i = cards.length - 1; i >= 1; i--) {
      const j = this.random.nextInt(i + 1);
      const tmp = cards[i];
      cards[i] = cards[j];
      cards[j] = tmp;
    }
    this.next = 0;
  }
  get remaining() {
    return this.cards.length - this.next;
  }
  deal() {
    checkState(this.next < this.cards.length, "Baralho vazio");
    return this.cards[this.next++];
  }
}

export const ActionType = {
  FOLD: "FOLD",
  CHECK: "CHECK",
  CALL: "CALL",
  BET: "BET",
  RAISE: "RAISE",
  ALL_IN: "ALL_IN",
};

export function action(type, amount = 0) {
  return { type, amount };
}

export class Player {
  constructor(seat, name, chips, style = null, avatar = 0) {
    this.seat = seat;
    this.name = name;
    this.chips = chips;
    this.style = style;
    this.avatar = avatar;
    this.holeCards = [];
    this.folded = false;
    this.allIn = false;
    this.eliminated = false;
    this.hasActed = false;
    this.bet = 0;
    this.totalBet = 0;
    this.startChips = 0;
    this.raisesSeenAtLastAction = -1;
    this.lastActionText = "";
    this.revealed = false;
  }
  get isHuman() {
    return this.style == null;
  }
  get inHand() {
    return !this.eliminated && !this.folded;
  }
  get canAct() {
    return this.inHand && !this.allIn;
  }
}

export const HandCategory = {
  HIGH_CARD: { label: "Carta Alta", ordinal: 0 },
  ONE_PAIR: { label: "Um Par", ordinal: 1 },
  TWO_PAIR: { label: "Dois Pares", ordinal: 2 },
  THREE_OF_A_KIND: { label: "Trinca", ordinal: 3 },
  STRAIGHT: { label: "Sequência", ordinal: 4 },
  FLUSH: { label: "Flush", ordinal: 5 },
  FULL_HOUSE: { label: "Full House", ordinal: 6 },
  FOUR_OF_A_KIND: { label: "Quadra", ordinal: 7 },
  STRAIGHT_FLUSH: { label: "Straight Flush", ordinal: 8 },
  ROYAL_FLUSH: { label: "Royal Flush", ordinal: 9 },
};
export const CATEGORIES = [
  HandCategory.HIGH_CARD,
  HandCategory.ONE_PAIR,
  HandCategory.TWO_PAIR,
  HandCategory.THREE_OF_A_KIND,
  HandCategory.STRAIGHT,
  HandCategory.FLUSH,
  HandCategory.FULL_HOUSE,
  HandCategory.FOUR_OF_A_KIND,
  HandCategory.STRAIGHT_FLUSH,
  HandCategory.ROYAL_FLUSH,
];

const CATEGORY_UNIT = 759375; // 15^5

export function rankName(rank) {
  if (rank === 14) return "Ás";
  if (rank === 13) return "Rei";
  if (rank === 12) return "Dama";
  if (rank === 11) return "Valete";
  return String(rank);
}
export function rankPlural(rank) {
  if (rank === 14) return "Ases";
  if (rank === 13) return "Reis";
  if (rank === 12) return "Damas";
  if (rank === 11) return "Valetes";
  return rank + "s";
}

export class HandRank {
  constructor(score) {
    this.score = score;
  }
  get category() {
    return CATEGORIES[Math.floor(this.score / CATEGORY_UNIT)];
  }
  get kickers() {
    let rest = this.score % CATEGORY_UNIT;
    const out = [0, 0, 0, 0, 0];
    for (let i = 4; i >= 0; i--) {
      out[i] = rest % 15;
      rest = Math.floor(rest / 15);
    }
    return out;
  }
  compareTo(other) {
    return this.score < other.score ? -1 : this.score > other.score ? 1 : 0;
  }
  describe() {
    const k = this.kickers;
    const c = this.category;
    if (c === HandCategory.ROYAL_FLUSH) return "Royal Flush";
    if (c === HandCategory.STRAIGHT_FLUSH) return `Straight Flush até ${rankName(k[0])}`;
    if (c === HandCategory.FOUR_OF_A_KIND) return `Quadra de ${rankPlural(k[0])}`;
    if (c === HandCategory.FULL_HOUSE) return `Full House: ${rankPlural(k[0])} e ${rankPlural(k[1])}`;
    if (c === HandCategory.FLUSH) return `Flush até ${rankName(k[0])}`;
    if (c === HandCategory.STRAIGHT) return `Sequência até ${rankName(k[0])}`;
    if (c === HandCategory.THREE_OF_A_KIND) return `Trinca de ${rankPlural(k[0])}`;
    if (c === HandCategory.TWO_PAIR) return `Dois Pares: ${rankPlural(k[0])} e ${rankPlural(k[1])}`;
    if (c === HandCategory.ONE_PAIR) return `Par de ${rankPlural(k[0])}`;
    return `Carta Alta ${rankName(k[0])}`;
  }
}

function buildCombos(n) {
  const result = [];
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++)
      for (let c = b + 1; c < n; c++)
        for (let d = c + 1; d < n; d++)
          for (let e = d + 1; e < n; e++) result.push([a, b, c, d, e]);
  return result;
}
const COMBOS7 = buildCombos(7);

function pack(category, k0, k1 = 0, k2 = 0, k3 = 0, k4 = 0) {
  return category * CATEGORY_UNIT + k0 * 50625 + k1 * 3375 + k2 * 225 + k3 * 15 + k4;
}

export const HandEvaluator = {
  evaluate5Codes(c) {
    const ranks = [0, 1, 2, 3, 4].map((i) => (c[i] % 13) + 2);
    const suits = [0, 1, 2, 3, 4].map((i) => Math.floor(c[i] / 13));
    ranks.sort((a, b) => b - a);
    const flush = suits[0] === suits[1] && suits[1] === suits[2] && suits[2] === suits[3] && suits[3] === suits[4];
    let straightHigh = 0;
    const distinct = ranks[0] !== ranks[1] && ranks[1] !== ranks[2] && ranks[2] !== ranks[3] && ranks[3] !== ranks[4];
    if (distinct) {
      if (ranks[0] - ranks[4] === 4) straightHigh = ranks[0];
      else if (ranks[0] === 14 && ranks[1] === 5 && ranks[2] === 4 && ranks[3] === 3 && ranks[4] === 2) straightHigh = 5;
    }
    if (flush && straightHigh > 0) return straightHigh === 14 ? pack(9, 14) : pack(8, straightHigh);
    const counts = new Array(15).fill(0);
    for (const r of ranks) counts[r]++;
    let quad = 0;
    let trip = 0;
    const pairs = [0, 0];
    let pairCount = 0;
    const singles = [0, 0, 0, 0, 0];
    let singleCount = 0;
    for (let r = 14; r >= 2; r--) {
      const n = counts[r];
      if (n === 4) quad = r;
      else if (n === 3) trip = r;
      else if (n === 2) {
        if (pairCount < 2) pairs[pairCount] = r;
        pairCount++;
      } else if (n === 1) singles[singleCount++] = r;
    }
    if (quad > 0) return pack(7, quad, singles[0]);
    if (trip > 0 && pairCount === 1) return pack(6, trip, pairs[0]);
    if (flush) return pack(5, ranks[0], ranks[1], ranks[2], ranks[3], ranks[4]);
    if (straightHigh > 0) return pack(4, straightHigh);
    if (trip > 0) return pack(3, trip, singles[0], singles[1]);
    if (pairCount === 2) return pack(2, pairs[0], pairs[1], singles[0]);
    if (pairCount === 1) return pack(1, pairs[0], singles[0], singles[1], singles[2]);
    return pack(0, ranks[0], ranks[1], ranks[2], ranks[3], ranks[4]);
  },
  evaluateCodes(codes, size = codes.length) {
    requireArg(size >= 5 && size <= 7, "São necessárias de 5 a 7 cartas");
    if (size === 5) return this.evaluate5Codes(codes.slice(0, 5));
    const combos = size === 7 ? COMBOS7 : buildCombos(size);
    let best = -1;
    const tmp = [0, 0, 0, 0, 0];
    for (const combo of combos) {
      for (let i = 0; i < 5; i++) tmp[i] = codes[combo[i]];
      const s = this.evaluate5Codes(tmp);
      if (s > best) best = s;
    }
    return best;
  },
  evaluate5(cards) {
    requireArg(cards.length === 5, "Exatamente 5 cartas");
    return new HandRank(this.evaluate5Codes(cards.map((c) => c.code)));
  },
  evaluateBest(cards) {
    requireArg(cards.length >= 5 && cards.length <= 7, "São necessárias de 5 a 7 cartas");
    const n = cards.length;
    const combos = n === 7 ? COMBOS7 : buildCombos(n);
    let bestScore = -1;
    let bestCombo = combos[0];
    const tmp = [0, 0, 0, 0, 0];
    for (const combo of combos) {
      for (let i = 0; i < 5; i++) tmp[i] = cards[combo[i]].code;
      const s = this.evaluate5Codes(tmp);
      if (s > bestScore) {
        bestScore = s;
        bestCombo = combo;
      }
    }
    return { rank: new HandRank(bestScore), cards: bestCombo.map((i) => cards[i]) };
  },
};

export const PotManager = {
  buildPots(contributions) {
    const active = contributions.filter((c) => c.amount > 0);
    if (active.length === 0) return [];
    const levels = [...new Set(active.filter((c) => !c.folded).map((c) => c.amount))].sort((a, b) => a - b);
    if (levels.length === 0) return [];
    const pots = [];
    let previous = 0;
    for (const level of levels) {
      let amount = 0;
      for (const c of active) amount += Math.min(c.amount, level) - Math.min(c.amount, previous);
      const eligible = active.filter((c) => !c.folded && c.amount >= level).map((c) => c.seat);
      if (amount > 0) {
        const last = pots.length ? pots[pots.length - 1] : null;
        if (last && sameSeats(last.eligibleSeats, eligible)) {
          pots[pots.length - 1] = { amount: last.amount + amount, eligibleSeats: eligible };
        } else pots.push({ amount, eligibleSeats: eligible });
      }
      previous = level;
    }
    const top = levels[levels.length - 1];
    let excess = 0;
    for (const c of active) excess += Math.max(0, c.amount - top);
    if (excess > 0 && pots.length) {
      const last = pots[pots.length - 1];
      pots[pots.length - 1] = { amount: last.amount + excess, eligibleSeats: last.eligibleSeats };
    }
    return pots;
  },
  split(amount, winnersInOrder) {
    requireArg(winnersInOrder.length > 0, "Sem vencedores");
    const share = Math.floor(amount / winnersInOrder.length);
    let remainder = amount % winnersInOrder.length;
    const result = new Map();
    for (const seat of winnersInOrder) {
      let value = share;
      if (remainder > 0) {
        value++;
        remainder--;
      }
      result.set(seat, value);
    }
    return result;
  },
};

function sameSeats(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export const Stage = {
  WAITING: { name: "WAITING", label: "Aguardando" },
  PREFLOP: { name: "PREFLOP", label: "Pré-flop" },
  FLOP: { name: "FLOP", label: "Flop" },
  TURN: { name: "TURN", label: "Turn" },
  RIVER: { name: "RIVER", label: "River" },
  SHOWDOWN: { name: "SHOWDOWN", label: "Showdown" },
  HAND_OVER: { name: "HAND_OVER", label: "Fim da mão" },
};
const BETTING = new Set([Stage.PREFLOP, Stage.FLOP, Stage.TURN, Stage.RIVER]);

export class GameEngine {
  constructor(players, smallBlind, bigBlind, random = defaultRandom()) {
    this.players = players;
    this.smallBlind = smallBlind;
    this.bigBlind = bigBlind;
    this.random = random;
    this.listener = null;
    this.stage = Stage.WAITING;
    this.community = [];
    this.dealerSeat = -1;
    this.currentSeat = -1;
    this.currentBet = 0;
    this.minRaise = 0;
    this.handNumber = 0;
    this.smallBlindSeat = -1;
    this.bigBlindSeat = -1;
    this.lastResult = null;
    this.fullRaiseCount = 0;
    this.deck = null;
    this.eliminationCount = 0;
  }
  get activePlayerCount() {
    return this.players.filter((p) => !p.eliminated).length;
  }
  get isGameOver() {
    return this.activePlayerCount <= 1;
  }
  get totalPot() {
    return this.players.reduce((s, p) => s + p.totalBet, 0);
  }
  currentPots() {
    return PotManager.buildPots(this.players.map((p) => ({ seat: p.seat, amount: p.totalBet, folded: !p.inHand })));
  }
  get currentPlayer() {
    if (!BETTING.has(this.stage)) return null;
    return this.players[this.currentSeat] ?? null;
  }
  emit(event) {
    this.listener?.(event);
  }
  restoreState(dealer, handsPlayed, eliminated) {
    this.dealerSeat = dealer;
    this.handNumber = handsPlayed;
    this.eliminationCount = eliminated;
  }
  nextSeat(from, predicate) {
    const n = this.players.length;
    for (let step = 1; step <= n; step++) {
      const seat = (((from + step) % n) + n) % n;
      if (predicate(this.players[seat])) return seat;
    }
    return -1;
  }
  startHand() {
    checkState(!this.isGameOver, "A partida terminou");
    checkState(this.stage === Stage.WAITING || this.stage === Stage.HAND_OVER, "Há uma mão em andamento");
    this.handNumber++;
    this.community = [];
    this.deck = new Deck(this.random);
    this.currentBet = 0;
    this.minRaise = this.bigBlind;
    this.fullRaiseCount = 0;
    for (const p of this.players) {
      p.holeCards = [];
      p.folded = p.eliminated;
      p.allIn = false;
      p.hasActed = false;
      p.bet = 0;
      p.totalBet = 0;
      p.startChips = p.chips;
      p.raisesSeenAtLastAction = -1;
      p.lastActionText = "";
      p.revealed = false;
    }
    if (this.dealerSeat < 0) {
      const first = this.random.nextInt(this.players.length);
      this.dealerSeat = !this.players[first].eliminated ? first : this.nextSeat(first, (p) => !p.eliminated);
    } else {
      this.dealerSeat = this.nextSeat(this.dealerSeat, (p) => !p.eliminated);
    }
    const active = this.players.filter((p) => !p.eliminated).length;
    const headsUp = active === 2;
    this.smallBlindSeat = headsUp ? this.dealerSeat : this.nextSeat(this.dealerSeat, (p) => !p.eliminated);
    this.bigBlindSeat = this.nextSeat(this.smallBlindSeat, (p) => !p.eliminated);
    this.stage = Stage.PREFLOP;
    this.emit({
      type: "HandStarted",
      handNumber: this.handNumber,
      dealerSeat: this.dealerSeat,
      smallBlindSeat: this.smallBlindSeat,
      bigBlindSeat: this.bigBlindSeat,
    });
    const order = [];
    let seat = this.dealerSeat;
    for (let i = 0; i < active; i++) {
      seat = this.nextSeat(seat, (p) => !p.eliminated);
      order.push(seat);
    }
    const hands = new Map();
    for (const s of order) hands.set(s, []);
    for (const s of order) hands.get(s).push(this.deck.deal());
    for (const s of order) hands.get(s).push(this.deck.deal());
    for (const s of order) this.players[s].holeCards = hands.get(s).slice();
    this.emit({ type: "HoleCardsDealt", seatsInDealOrder: order });
    this.postBlind(this.players[this.smallBlindSeat], this.smallBlind, false);
    this.postBlind(this.players[this.bigBlindSeat], this.bigBlind, true);
    this.currentBet = Math.max(this.players[this.smallBlindSeat].bet, this.players[this.bigBlindSeat].bet);
    this.minRaise = this.bigBlind;
    if (this.isBettingRoundComplete()) this.proceedToNextStage();
    else {
      this.currentSeat = this.nextSeat(this.bigBlindSeat, (p) => p.canAct);
      this.emit({ type: "TurnChanged", seat: this.currentSeat });
    }
  }
  postBlind(p, amount, isBig) {
    const pay = Math.min(amount, p.chips);
    p.chips -= pay;
    p.bet += pay;
    p.totalBet += pay;
    if (p.chips === 0) p.allIn = true;
    p.lastActionText = isBig ? "BIG BLIND" : "SMALL BLIND";
    this.emit({ type: "BlindPosted", seat: p.seat, amount: pay, isBig });
  }
  legalActions(p = this.players[this.currentSeat]) {
    const toCall = Math.max(0, this.currentBet - p.bet);
    const maxTo = p.bet + p.chips;
    const raiseAllowed = !p.hasActed || p.raisesSeenAtLastAction !== this.fullRaiseCount;
    const canRaiseNow = p.chips > toCall && raiseAllowed;
    const minTo = Math.min(this.currentBet === 0 ? this.bigBlind : this.currentBet + this.minRaise, maxTo);
    return {
      toCall,
      canFold: true,
      canCheck: toCall === 0,
      canCall: toCall > 0,
      callAmount: Math.min(toCall, p.chips),
      canBet: this.currentBet === 0 && canRaiseNow,
      canRaise: this.currentBet > 0 && canRaiseNow,
      minTo,
      maxTo,
      canAllIn: p.chips > 0,
    };
  }
  applyAction(seat, act) {
    checkState(BETTING.has(this.stage), "Não há rodada de apostas em andamento");
    requireArg(seat === this.currentSeat, `Não é a vez do jogador ${seat}`);
    const p = this.players[seat];
    const legal = this.legalActions(p);
    let shownType = act.type;
    let shownAmount = 0;
    if (act.type === ActionType.FOLD) {
      p.folded = true;
      p.lastActionText = "DESISTIU";
    } else if (act.type === ActionType.CHECK) {
      requireArg(legal.canCheck, "Não é possível passar: há aposta a pagar");
      p.lastActionText = "PASSOU";
    } else if (act.type === ActionType.CALL) {
      requireArg(legal.canCall, "Não há aposta para pagar");
      const pay = legal.callAmount;
      this.pay(p, pay);
      shownAmount = pay;
      p.lastActionText = p.allIn ? "ALL-IN" : `PAGOU ${pay}`;
    } else if (act.type === ActionType.BET || act.type === ActionType.RAISE) {
      const isBet = this.currentBet === 0;
      requireArg(isBet ? legal.canBet : legal.canRaise, "Não é possível apostar/aumentar agora");
      requireArg(act.amount <= legal.maxTo, "Aposta maior que as fichas disponíveis");
      requireArg(act.amount >= legal.minTo, `Aposta abaixo do mínimo (${legal.minTo})`);
      this.raiseTo(p, act.amount);
      shownType = isBet ? ActionType.BET : ActionType.RAISE;
      shownAmount = act.amount;
      p.lastActionText = p.allIn ? `ALL-IN ${act.amount}` : (isBet ? "APOSTOU " : "AUMENTOU PARA ") + act.amount;
    } else if (act.type === ActionType.ALL_IN) {
      requireArg(legal.canAllIn, "Sem fichas");
      const target = p.bet + p.chips;
      if (target <= this.currentBet) {
        const pay = p.chips;
        this.pay(p, pay);
        shownType = ActionType.CALL;
        shownAmount = pay;
      } else {
        shownType = this.currentBet === 0 ? ActionType.BET : ActionType.RAISE;
        this.raiseTo(p, target);
        shownAmount = target;
      }
      p.lastActionText = `ALL-IN ${target}`;
    }
    p.hasActed = true;
    p.raisesSeenAtLastAction = this.fullRaiseCount;
    this.emit({ type: "PlayerActed", seat, action: shownType, amount: shownAmount });
    this.afterAction(p);
  }
  pay(p, amount) {
    p.chips -= amount;
    p.bet += amount;
    p.totalBet += amount;
    if (p.chips === 0) p.allIn = true;
  }
  raiseTo(p, target) {
    const previousBet = this.currentBet;
    this.pay(p, target - p.bet);
    const raiseSize = target - previousBet;
    if (raiseSize >= this.minRaise) {
      this.minRaise = raiseSize;
      this.fullRaiseCount++;
    }
    this.currentBet = target;
  }
  afterAction(p) {
    if (this.players.filter((x) => x.inHand).length === 1) {
      this.finishHand(false);
      return;
    }
    if (this.isBettingRoundComplete()) this.proceedToNextStage();
    else {
      this.currentSeat = this.nextSeat(p.seat, (it) => it.canAct && (!it.hasActed || it.bet < this.currentBet));
      this.emit({ type: "TurnChanged", seat: this.currentSeat });
    }
  }
  isBettingRoundComplete() {
    const contenders = this.players.filter((it) => it.inHand);
    if (contenders.length <= 1) return true;
    const actors = contenders.filter((it) => !it.allIn);
    if (actors.length === 0) return true;
    if (actors.length === 1 && actors[0].bet >= this.currentBet) return true;
    return actors.every((it) => it.hasActed && it.bet === this.currentBet);
  }
  proceedToNextStage() {
    while (true) {
      const newCards = [];
      if (this.stage === Stage.PREFLOP) {
        for (let i = 0; i < 3; i++) newCards.push(this.deck.deal());
        this.stage = Stage.FLOP;
      } else if (this.stage === Stage.FLOP) {
        newCards.push(this.deck.deal());
        this.stage = Stage.TURN;
      } else if (this.stage === Stage.TURN) {
        newCards.push(this.deck.deal());
        this.stage = Stage.RIVER;
      } else if (this.stage === Stage.RIVER) {
        this.finishHand(true);
        return;
      } else return;
      this.community.push(...newCards);
      for (const p of this.players) {
        p.bet = 0;
        p.hasActed = false;
        p.raisesSeenAtLastAction = -1;
        if (p.inHand && !p.allIn) p.lastActionText = "";
      }
      this.currentBet = 0;
      this.minRaise = this.bigBlind;
      this.fullRaiseCount = 0;
      this.emit({ type: "StageChanged", stage: this.stage, newCards });
      if (!this.isBettingRoundComplete()) {
        this.currentSeat = this.nextSeat(this.dealerSeat, (it) => it.canAct);
        this.emit({ type: "TurnChanged", seat: this.currentSeat });
        return;
      }
    }
  }
  finishHand(showdown) {
    const contenders = this.players.filter((p) => p.inHand);
    const pots = PotManager.buildPots(this.players.map((p) => ({ seat: p.seat, amount: p.totalBet, folded: !p.inHand })));
    const bestHands = new Map();
    if (showdown) {
      this.stage = Stage.SHOWDOWN;
      for (const p of contenders) {
        bestHands.set(p.seat, HandEvaluator.evaluateBest(p.holeCards.concat(this.community)));
        p.revealed = true;
      }
      this.emit({ type: "ShowdownStarted", revealedSeats: contenders.map((p) => p.seat) });
    }
    const payoutsTotal = new Map();
    const potResults = [];
    for (const pot of pots) {
      const eligible = pot.eligibleSeats;
      let winners;
      let description = null;
      if (eligible.length === 1 || !showdown) winners = eligible.slice();
      else {
        const bestScore = Math.max(...eligible.map((it) => bestHands.get(it).rank.score));
        winners = eligible.filter((it) => bestHands.get(it).rank.score === bestScore);
        description = bestHands.get(winners[0]).rank.describe();
      }
      const n = this.players.length;
      const ordered = winners.slice().sort((a, b) => ((a - this.dealerSeat - 1 + n) % n) - ((b - this.dealerSeat - 1 + n) % n));
      const payouts = PotManager.split(pot.amount, ordered);
      for (const [seat, value] of payouts) {
        this.players[seat].chips += value;
        payoutsTotal.set(seat, (payoutsTotal.get(seat) || 0) + value);
      }
      potResults.push({ amount: pot.amount, winnerSeats: ordered, payouts, description });
    }
    const delta = new Map();
    for (const p of this.players) if (p.startChips > 0 || p.totalBet > 0) delta.set(p.seat, p.chips - p.startChips);
    const winningSeats = [];
    for (const pr of potResults) for (const s of pr.winnerSeats) if (!winningSeats.includes(s)) winningSeats.push(s);
    const highlightSeat = potResults[0]?.winnerSeats?.[0];
    const winningCards = showdown && highlightSeat != null ? bestHands.get(highlightSeat).cards : [];
    const result = {
      handNumber: this.handNumber,
      potResults,
      totalPot: pots.reduce((s, p) => s + p.amount, 0),
      chipDelta: delta,
      showdown,
      winningSeats,
      winningCards,
    };
    this.lastResult = result;
    this.stage = Stage.HAND_OVER;
    const busted = this.players.filter((p) => !p.eliminated && p.chips === 0).sort((a, b) => a.startChips - b.startChips);
    let position = this.players.filter((p) => !p.eliminated).length;
    for (const p of busted) {
      p.eliminated = true;
      p.folded = true;
      this.eliminationCount++;
      this.emit({ type: "PlayerEliminated", seat: p.seat, finishPosition: position });
      position--;
    }
    this.emit({ type: "HandFinished", result });
    if (this.isGameOver) {
      const winner = this.players.find((p) => !p.eliminated);
      this.emit({ type: "GameOver", winnerSeat: winner.seat });
    }
  }
  aiView(seat) {
    const p = this.players[seat];
    const after = this.players.filter((it) => it.canAct && it.seat !== seat && !it.hasActed).length;
    return {
      seat,
      holeCards: p.holeCards,
      community: this.community.slice(),
      stage: this.stage,
      pot: this.totalPot,
      chips: p.chips,
      bet: p.bet,
      currentBet: this.currentBet,
      bigBlind: this.bigBlind,
      legal: this.legalActions(p),
      opponentsInHand: this.players.filter((it) => it.inHand && it.seat !== seat).length,
      playersToActAfter: after,
      others: this.players
        .filter((it) => it.seat !== seat)
        .map((it) => ({
          seat: it.seat,
          chips: it.chips,
          bet: it.bet,
          folded: it.folded || it.eliminated,
          allIn: it.allIn,
        })),
    };
  }
}
