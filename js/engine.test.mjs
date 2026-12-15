import assert from "node:assert/strict";
import test from "node:test";
import { AiBrain, AiStyle } from "./ai.js";
import { BlindSchedule, TournamentPrizes } from "./config.js";
import {
  ActionType,
  Card,
  Deck,
  GameEngine,
  HandCategory,
  HandEvaluator,
  IllegalArgumentError,
  IllegalStateError,
  Player,
  PotManager,
  Stage,
  action,
  defaultRandom,
} from "./engine.js";

function best(text) {
  return HandEvaluator.evaluateBest(Card.parseAll(text));
}
function cat(text) {
  return best(text).rank.category;
}
function cmp(a, b) {
  return best(a).rank.compareTo(best(b).rank);
}

test("hand categories", () => {
  assert.equal(cat("As Ks Qs Js 10s 2d 3c"), HandCategory.ROYAL_FLUSH);
  assert.equal(cat("9h 8h 7h 6h 5h Ad Kc"), HandCategory.STRAIGHT_FLUSH);
  assert.equal(cat("8s 8h 8d 8c Kd 2s 3h"), HandCategory.FOUR_OF_A_KIND);
  assert.equal(cat("Qs Qh Qd 4c 4s 2d 9h"), HandCategory.FULL_HOUSE);
  assert.equal(cat("Ad 10d 8d 5d 2d Kc Ks"), HandCategory.FLUSH);
  assert.equal(cat("9s 8h 7d 6c 5s Ah Kd"), HandCategory.STRAIGHT);
  assert.equal(cat("Js Jh Jd 9c 4s 2d 7h"), HandCategory.THREE_OF_A_KIND);
  assert.equal(cat("Ks Kh 5d 5c 9s 2d 7h"), HandCategory.TWO_PAIR);
  assert.equal(cat("As Ah 9d 6c 3s 2d 7h"), HandCategory.ONE_PAIR);
  assert.equal(cat("As Jh 8d 5c 2s 9d 7h"), HandCategory.HIGH_CARD);
});

test("wheel and kickers", () => {
  const b = best("As 2h 3d 4c 5s 9d Kh");
  assert.equal(b.rank.category, HandCategory.STRAIGHT);
  assert.equal(b.rank.kickers[0], 5);
  assert.ok(cmp("As 2h 3d 4c 5s 9d Kh", "2s 3h 4d 5c 6s 9d Kh") < 0);
  assert.equal(best("As 2s 3s 4s 5s 9d Kh").rank.category, HandCategory.STRAIGHT_FLUSH);
  assert.equal(cat("Qs Kh As 2d 3c 7d 9h"), HandCategory.HIGH_CARD);
  const ordered = [
    "As Js 8d 5c 2s 9d 7h",
    "As Ah 9d 6c 3s 2d 7h",
    "Ks Kh 5d 5c 9s 2d 7h",
    "Js Jh Jd 9c 4s 2d 7h",
    "9s 8h 7d 6c 5s Ah Kd",
    "Ad 10d 8d 5d 2d Kc Ks",
    "Qs Qh Qd 4c 4s 2d 9h",
    "8s 8h 8d 8c Kd 2s 3h",
    "9h 8h 7h 6h 5h Ad Kc",
    "As Ks Qs Js 10s 2d 3c",
  ];
  for (let i = 0; i < ordered.length - 1; i++) assert.ok(cmp(ordered[i], ordered[i + 1]) < 0, String(i));
  assert.ok(cmp("As Ah Kd 6c 3s 2d 7h", "Ad Ac Qd 6h 3d 2c 7s") > 0);
  assert.ok(cmp("Ks Kh 5d 5c Qs 2d 7h", "Kd Kc 5h 5s Js 2c 7d") > 0);
  assert.ok(cmp("Ks Kh Kd 2c 2s 3d 4h", "Qs Qh Qd Ac As 3c 4d") > 0);
  assert.ok(cmp("Ad 10d 8d 5d 3d Kc Ks", "Kd Qd Jd 9d 8d 2c 3s") > 0);
  assert.equal(cmp("As Kh Qd Jc 9s 3d 2h", "Ad Kc Qh Js 9d 3c 2s"), 0);
  assert.equal(cmp("9s 8h 7d 6c 5s 2d 2h", "9s 8h 7d 6c 5s Kd Qh"), 0);
  const fh = best("Ks Kh Kd 4c 4s 4d 9h");
  assert.equal(fh.rank.category, HandCategory.FULL_HOUSE);
  assert.deepEqual(fh.rank.kickers.slice(0, 2), [13, 4]);
  const tp = best("As Ah Kd Kc 5s 5d 9h");
  assert.equal(tp.rank.category, HandCategory.TWO_PAIR);
  assert.deepEqual(tp.rank.kickers.slice(0, 3), [14, 13, 9]);
  assert.equal(cat("Ah 8h 7h 6h 2h 5s 4d"), HandCategory.FLUSH);
  assert.equal(cat("9h 8h 7h 6h 5h 2h Kc"), HandCategory.STRAIGHT_FLUSH);
  const fl = best("Ah Kh 9h 7h 4h 2h 3c");
  assert.equal(fl.rank.category, HandCategory.FLUSH);
  assert.deepEqual(fl.rank.kickers, [14, 13, 9, 7, 4]);
  assert.equal(HandEvaluator.evaluateBest(Card.parseAll("As Ah 9d 6c 3s")).rank.category, HandCategory.ONE_PAIR);
  assert.equal(HandEvaluator.evaluateBest(Card.parseAll("As Ah 9d 6c 3s 2d")).rank.category, HandCategory.ONE_PAIR);
});

test("codes and deck", () => {
  for (let c = 0; c < 52; c++) assert.equal(Card.fromCode(c).code, c);
  const deck = new Deck(defaultRandom());
  const seen = new Set();
  for (let i = 0; i < 52; i++) seen.add(deck.deal().code);
  assert.equal(seen.size, 52);
  assert.equal(deck.remaining, 0);
  assert.throws(() => deck.deal(), IllegalStateError);
});

test("pots", () => {
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  assert.ok(eq(PotManager.buildPots([
    { seat: 0, amount: 100, folded: false },
    { seat: 1, amount: 100, folded: false },
    { seat: 2, amount: 100, folded: false },
  ]), [{ amount: 300, eligibleSeats: [0, 1, 2] }]));
  const side = PotManager.buildPots([
    { seat: 0, amount: 100, folded: false },
    { seat: 1, amount: 500, folded: false },
    { seat: 2, amount: 500, folded: false },
  ]);
  assert.equal(side.length, 2);
  assert.deepEqual(side[0], { amount: 300, eligibleSeats: [0, 1, 2] });
  assert.deepEqual(side[1], { amount: 800, eligibleSeats: [1, 2] });
  assert.deepEqual(
    PotManager.buildPots([
      { seat: 0, amount: 50, folded: false },
      { seat: 1, amount: 200, folded: false },
      { seat: 2, amount: 500, folded: false },
      { seat: 3, amount: 500, folded: false },
    ]),
    [
      { amount: 200, eligibleSeats: [0, 1, 2, 3] },
      { amount: 450, eligibleSeats: [1, 2, 3] },
      { amount: 600, eligibleSeats: [2, 3] },
    ],
  );
  const folded = PotManager.buildPots([
    { seat: 0, amount: 100, folded: true },
    { seat: 1, amount: 300, folded: false },
    { seat: 2, amount: 300, folded: false },
  ]);
  assert.equal(folded.length, 1);
  assert.equal(folded[0].amount, 700);
  assert.deepEqual(folded[0].eligibleSeats, [1, 2]);
  const extra = PotManager.buildPots([
    { seat: 0, amount: 400, folded: true },
    { seat: 1, amount: 100, folded: false },
    { seat: 2, amount: 400, folded: false },
  ]);
  assert.equal(extra.reduce((s, p) => s + p.amount, 0), 900);
  assert.deepEqual(extra[0].eligibleSeats, [1, 2]);
  assert.deepEqual(extra[extra.length - 1].eligibleSeats, [2]);
  const c = [
    { seat: 0, amount: 37, folded: false },
    { seat: 1, amount: 120, folded: true },
    { seat: 2, amount: 999, folded: false },
    { seat: 3, amount: 450, folded: false },
    { seat: 4, amount: 450, folded: true },
  ];
  assert.equal(
    c.reduce((s, x) => s + x.amount, 0),
    PotManager.buildPots(c).reduce((s, p) => s + p.amount, 0),
  );
  assert.deepEqual(PotManager.buildPots([]), []);
  assert.deepEqual([...PotManager.split(300, [1, 2])], [[1, 150], [2, 150]]);
  const odd = PotManager.split(101, [4, 5]);
  assert.equal(odd.get(4), 51);
  assert.equal(odd.get(5), 50);
  const three = [...PotManager.split(100, [1, 2, 3]).values()];
  assert.deepEqual(three, [34, 33, 33]);
});

function engine(chips, seed = 1, sb = 50, bb = 100) {
  let s = seed >>> 0;
  const random = {
    nextDouble() {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    },
    nextInt(bound) {
      return Math.floor(this.nextDouble() * bound);
    },
  };
  const players = chips.map((c, i) => new Player(i, "P" + i, c, i === 0 ? null : AiStyle.BALANCED));
  return new GameEngine(players, sb, bb, random);
}

test("engine flow", () => {
  {
    const e = engine([1000, 1000, 1000, 1000]);
    e.startHand();
    const n = e.players.length;
    assert.equal(e.smallBlindSeat, (e.dealerSeat + 1) % n);
    assert.equal(e.bigBlindSeat, (e.dealerSeat + 2) % n);
    assert.equal(e.players[e.smallBlindSeat].bet, 50);
    assert.equal(e.players[e.bigBlindSeat].bet, 100);
    assert.equal(e.currentSeat, (e.bigBlindSeat + 1) % n);
  }
  {
    const e = engine([1000, 1000]);
    e.startHand();
    assert.equal(e.dealerSeat, e.smallBlindSeat);
    assert.equal(e.currentSeat, e.smallBlindSeat);
  }
  {
    const e = engine([1000, 1000, 1000, 1000, 1000, 1000]);
    e.startHand();
    const all = e.players.flatMap((p) => p.holeCards);
    assert.equal(all.length, 12);
    assert.equal(new Set(all.map((c) => c.code)).size, 12);
  }
  {
    const e = engine([10000, 10000, 10000, 10000]);
    e.startHand();
    const first = e.dealerSeat;
    while (e.stage !== Stage.HAND_OVER) e.applyAction(e.currentSeat, action(ActionType.FOLD));
    e.startHand();
    assert.equal(e.dealerSeat, (first + 1) % 4);
  }
  {
    const e = engine([1000, 1000, 1000]);
    const stages = [];
    e.listener = (ev) => {
      if (ev.type === "StageChanged") stages.push(ev.stage);
    };
    e.startHand();
    const sizes = [];
    while (e.stage !== Stage.HAND_OVER) {
      const before = e.stage;
      if (e.legalActions().canCheck) e.applyAction(e.currentSeat, action(ActionType.CHECK));
      else e.applyAction(e.currentSeat, action(ActionType.CALL));
      if (e.stage !== before && e.stage !== Stage.HAND_OVER) sizes.push(e.community.length);
    }
    assert.deepEqual(stages.map((s) => s.name), ["FLOP", "TURN", "RIVER"]);
    assert.deepEqual(sizes, [3, 4, 5]);
    assert.equal(e.community.length, 5);
  }
  {
    const e = engine([1000, 1000, 1000]);
    e.startHand();
    const bb = e.bigBlindSeat;
    while (e.stage !== Stage.HAND_OVER) e.applyAction(e.currentSeat, action(ActionType.FOLD));
    assert.equal(e.lastResult.showdown, false);
    assert.deepEqual(e.lastResult.winningSeats, [bb]);
    assert.equal(e.players.reduce((s, p) => s + p.chips, 0), 3000);
    assert.equal(e.players[bb].chips, 1050);
  }
  {
    const e = engine([1000, 1000, 1000]);
    e.startHand();
    assert.throws(() => e.applyAction(e.currentSeat, action(ActionType.CHECK)), IllegalArgumentError);
  }
  {
    const e = engine([1000, 1000, 1000]);
    e.startHand();
    assert.equal(e.legalActions().minTo, 200);
    assert.throws(() => e.applyAction(e.currentSeat, action(ActionType.RAISE, 150)), IllegalArgumentError);
    e.applyAction(e.currentSeat, action(ActionType.RAISE, 300));
    assert.equal(e.legalActions().minTo, 500);
  }
  {
    const e = engine([1000, 1000, 1000]);
    e.startHand();
    assert.throws(() => e.applyAction(e.currentSeat, action(ActionType.RAISE, 5000)), IllegalArgumentError);
  }
  {
    const e = engine([1000, 1000, 1000]);
    e.startHand();
    const bb = e.bigBlindSeat;
    e.applyAction(e.currentSeat, action(ActionType.CALL));
    e.applyAction(e.currentSeat, action(ActionType.CALL));
    assert.equal(e.stage, Stage.PREFLOP);
    assert.equal(e.currentSeat, bb);
    e.applyAction(e.currentSeat, action(ActionType.CHECK));
    assert.equal(e.stage, Stage.FLOP);
  }
  {
    const e = engine([1000, 1000, 1000, 1000]);
    e.startHand();
    for (let i = 0; i < 4; i++) {
      if (e.legalActions().canCheck) e.applyAction(e.currentSeat, action(ActionType.CHECK));
      else e.applyAction(e.currentSeat, action(ActionType.CALL));
    }
    assert.equal(e.stage, Stage.FLOP);
    assert.equal(e.currentSeat, (e.dealerSeat + 1) % 4);
  }
  {
    const e = engine([200, 1000, 1000], 7);
    e.startHand();
    let guard = 0;
    while (e.stage !== Stage.HAND_OVER && guard++ < 50) e.applyAction(e.currentSeat, action(ActionType.ALL_IN));
    assert.equal(e.stage, Stage.HAND_OVER);
    assert.equal(e.players.reduce((s, p) => s + p.chips, 0), 2200);
    assert.equal(e.lastResult.showdown, true);
    assert.equal(e.lastResult.potResults.reduce((s, p) => s + p.amount, 0), 2200);
  }
  {
    const e = engine([500, 500]);
    e.startHand();
    e.applyAction(e.currentSeat, action(ActionType.ALL_IN));
    e.applyAction(e.currentSeat, action(ActionType.CALL));
    assert.equal(e.stage, Stage.HAND_OVER);
    assert.equal(e.community.length, 5);
    assert.equal(e.players.reduce((s, p) => s + p.chips, 0), 1000);
  }
  {
    const e = engine([300, 2000, 2000], 3);
    e.startHand();
    let guard = 0;
    while (e.stage !== Stage.HAND_OVER && guard++ < 50) e.applyAction(e.currentSeat, action(ActionType.ALL_IN));
    assert.equal(e.players.reduce((s, p) => s + p.chips, 0), 4300);
  }
  {
    const e = engine([100, 100]);
    e.startHand();
    e.applyAction(e.currentSeat, action(ActionType.ALL_IN));
    assert.equal(e.stage, Stage.HAND_OVER);
    assert.equal(e.community.length, 5);
    const alive = e.players.filter((p) => !p.eliminated).length;
    if (alive === 1) {
      assert.equal(e.isGameOver, true);
      assert.throws(() => e.startHand(), IllegalStateError);
    } else {
      assert.equal(alive, 2);
      assert.equal(e.players.reduce((s, p) => s + p.chips, 0), 200);
    }
  }
  {
    const e = engine([1000, 1000, 1000]);
    e.startHand();
    const view = e.aiView(1);
    assert.deepEqual(view.holeCards.map((c) => c.code), e.players[1].holeCards.map((c) => c.code));
    assert.equal(view.others.length, 2);
    assert.equal(view.others[0].holeCards, undefined);
  }
});

test("ai conserves chips", () => {
  const rnd = {
    _s: 2024,
    nextDouble() {
      this._s = (Math.imul(this._s, 1664525) + 1013904223) >>> 0;
      return this._s / 4294967296;
    },
    nextInt(bound) {
      return Math.floor(this.nextDouble() * bound);
    },
  };
  const brain = new AiBrain(rnd);
  const styles = Object.values(AiStyle);
  for (let g = 0; g < 2; g++) {
    const players = [];
    for (let i = 0; i < 6; i++) players.push(new Player(i, "P" + i, 5000, styles[i]));
    const e = new GameEngine(players, 50, 100, rnd);
    let hands = 0;
    while (!e.isGameOver && hands < 12) {
      e.startHand();
      hands++;
      let guard = 0;
      while ([Stage.PREFLOP, Stage.FLOP, Stage.TURN, Stage.RIVER].includes(e.stage)) {
        assert.ok(guard++ < 300);
        const seat = e.currentSeat;
        e.applyAction(seat, brain.decide(e.aiView(seat), players[seat].style));
      }
      assert.equal(players.reduce((s, p) => s + p.chips, 0), 30000);
    }
  }
});

test("blinds and prizes", () => {
  let prev = 0;
  for (let level = 0; level <= 14; level++) {
    const [sb, bb] = BlindSchedule.blindsFor(level, 50, 100);
    assert.ok(bb > prev || level === 0);
    assert.ok(sb < bb);
    prev = bb;
  }
  assert.deepEqual(BlindSchedule.blindsFor(0, 50, 100), [50, 100]);
  assert.equal(BlindSchedule.levelForHand(1), 0);
  assert.equal(BlindSchedule.levelForHand(BlindSchedule.HANDS_PER_LEVEL), 0);
  assert.equal(BlindSchedule.levelForHand(BlindSchedule.HANDS_PER_LEVEL + 1), 1);
  const total = [1, 2, 3, 4, 5, 6].reduce((s, p) => s + TournamentPrizes.prizeFor(p, 6), 0);
  assert.equal(total, TournamentPrizes.BUY_IN * 6);
  assert.equal(TournamentPrizes.prizeFor(4, 6), 0);
});
