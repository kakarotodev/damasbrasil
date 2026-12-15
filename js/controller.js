/** Port fiel de GameController.kt */
import { AiBrain, plainFromView } from "./ai.js";
import { playSfx, Sfx } from "./audio.js";
import { BlindSchedule, TournamentPrizes, buildPlayers, playersFromSaved } from "./config.js";
import { saveStore, settings, snapshotFromEngine, statsRepo } from "./data.js";
import { ActionType, GameEngine, Stage, action } from "./engine.js";

export class GameController {
  constructor(config, saved, ui) {
    this.config = config;
    this.ui = ui;
    this.localBrain = new AiBrain();
    this.generation = 0;
    this.pendingDelayMs = 0;
    this.finished = false;
    this.humanFinishPosition = -1;
    this.handsPlayedByHuman = 0;
    this.blindLevel = 0;
    this.timers = new Set();
    this.aiSeq = 0;
    this.worker = null;
    this.workerWaiters = new Map();
    let players;
    if (saved) {
      players = playersFromSaved(saved);
      this.humanStartChips = saved.humanStart;
    } else {
      players = buildPlayers(config);
      this.humanStartChips = config.startingChips;
    }
    this.engine = new GameEngine(players, config.smallBlind, config.bigBlind);
    if (saved) {
      this.engine.restoreState(saved.dealer, saved.hand, saved.eliminated);
      this.handsPlayedByHuman = saved.hand;
    }
    this.engine.listener = (ev) => this.handleEvent(ev);
    try {
      this.worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
      this.worker.onmessage = (e) => {
        const waiter = this.workerWaiters.get(e.data.id);
        if (!waiter) return;
        this.workerWaiters.delete(e.data.id);
        waiter(e.data);
      };
      this.worker.onerror = () => {
        try { this.worker?.terminate(); } catch { /* ignore */ }
        this.worker = null;
        for (const waiter of this.workerWaiters.values()) waiter({ error: "worker" });
        this.workerWaiters.clear();
      };
    } catch {
      this.worker = null;
    }
  }
  later(fn, ms) {
    const id = setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, ms);
    this.timers.add(id);
    return id;
  }
  clearTimers() {
    for (const id of this.timers) clearTimeout(id);
    this.timers.clear();
  }
  scaled(ms) {
    return Math.trunc(ms * settings.delayFactor);
  }
  start() {
    if (this.config.isTournament) this.blindLevel = BlindSchedule.levelForHand(this.engine.handNumber + 1);
    playSfx(Sfx.START);
    this.later(() => this.beginNextHand(), this.scaled(700));
  }
  pause() {
    this.generation++;
    this.clearTimers();
  }
  resume() {
    if (this.finished) return;
    const st = this.engine.stage;
    if (st === Stage.WAITING) this.later(() => this.beginNextHand(), this.scaled(400));
    else if (st === Stage.HAND_OVER) this.later(() => this.beginNextHand(), this.scaled(800));
    else if (st === Stage.PREFLOP || st === Stage.FLOP || st === Stage.TURN || st === Stage.RIVER) this.scheduleNext();
  }
  destroy() {
    this.generation++;
    this.clearTimers();
    if (this.worker) this.worker.terminate();
  }
  beginNextHand() {
    if (this.finished) return;
    if (this.engine.isGameOver || this.engine.players[0].eliminated) {
      this.finishGame();
      return;
    }
    if (this.config.isTournament) {
      const level = BlindSchedule.levelForHand(this.engine.handNumber + 1);
      const [sb, bb] = BlindSchedule.blindsFor(level, this.config.smallBlind, this.config.bigBlind);
      if (level !== this.blindLevel || this.engine.bigBlind !== bb) {
        this.blindLevel = level;
        this.engine.smallBlind = sb;
        this.engine.bigBlind = bb;
        this.ui.onBlindsChanged(sb, bb, level + 1);
      }
    }
    this.saveSnapshot();
    this.pendingDelayMs = 0;
    this.engine.startHand();
    if (!this.finished) this.scheduleNext();
  }
  scheduleNext() {
    const myGen = ++this.generation;
    const st = this.engine.stage;
    if (st === Stage.PREFLOP || st === Stage.FLOP || st === Stage.TURN || st === Stage.RIVER) {
      const player = this.engine.currentPlayer;
      if (!player) return;
      const baseDelay = Math.max(this.pendingDelayMs, this.ui.remainingAnimationMs());
      this.pendingDelayMs = 0;
      if (player.isHuman) {
        this.later(() => {
          if (myGen === this.generation) this.ui.onHumanTurn(this.engine.legalActions(player));
        }, baseDelay);
      } else {
        this.ui.onHumanControlsHidden();
        const think = this.scaled(650 + Math.trunc(Math.random() * 800));
        this.runAi(player, myGen, baseDelay + think);
      }
    } else if (st === Stage.HAND_OVER) {
      this.ui.onHumanControlsHidden();
      const result = this.engine.lastResult;
      const base = result?.showdown ? 5200 : 3000;
      const wait = this.scaled(base) + this.ui.remainingAnimationMs();
      this.later(() => {
        if (myGen === this.generation) this.beginNextHand();
      }, wait);
    }
  }
  runAi(player, myGen, totalDelay) {
    const view = this.engine.aiView(player.seat);
    const style = player.style;
    if (!style) return;
    const startedAt = performance.now();
    const done = (act) => {
      const remaining = Math.max(0, totalDelay - (performance.now() - startedAt));
      this.later(() => {
        if (myGen === this.generation && !this.finished) this.applyActionSafely(player.seat, act, view.legal);
      }, remaining);
    };
    const fallback = () => (view.legal.canCheck ? action(ActionType.CHECK) : action(ActionType.FOLD));
    if (!this.worker) {
      try {
        done(this.localBrain.decide(view, style));
      } catch {
        done(fallback());
      }
      return;
    }
    const id = ++this.aiSeq;
    this.workerWaiters.set(id, (msg) => {
      if (msg.error || !msg.action) done(fallback());
      else done(msg.action);
    });
    try {
      this.worker.postMessage({ id, plain: plainFromView(view), styleName: style.name });
    } catch {
      this.workerWaiters.delete(id);
      done(fallback());
    }
  }
  onHumanAction(act) {
    const player = this.engine.currentPlayer;
    if (!player || !player.isHuman) return "Aguarde a sua vez";
    try {
      this.generation++;
      this.engine.applyAction(player.seat, act);
      if (!this.finished) this.scheduleNext();
      return null;
    } catch (e) {
      if (e?.name === "IllegalArgumentError" || e?.constructor?.name === "IllegalArgumentError") {
        this.scheduleNext();
        return e.message || "Ação inválida";
      }
      throw e;
    }
  }
  applyActionSafely(seat, act, legal) {
    try {
      this.engine.applyAction(seat, act);
    } catch (e) {
      if (e?.constructor?.name === "IllegalArgumentError") {
        const fallback = legal.canCheck ? action(ActionType.CHECK) : action(ActionType.FOLD);
        this.engine.applyAction(seat, fallback);
      } else throw e;
    }
    if (!this.finished) this.scheduleNext();
  }
  handleEvent(event) {
    if (event.type === "HoleCardsDealt") {
      playSfx(Sfx.DEAL);
      this.pendingDelayMs = this.scaled(500 + event.seatsInDealOrder.length * 2 * 140);
    } else if (event.type === "BlindPosted") playSfx(Sfx.CHIP);
    else if (event.type === "PlayerActed") {
      if (event.action === ActionType.FOLD) playSfx(Sfx.FOLD);
      else if (event.action === ActionType.CHECK) playSfx(Sfx.CHECK);
      else if (event.action === ActionType.CALL) playSfx(Sfx.CHIP);
      else playSfx(Sfx.BET);
    } else if (event.type === "StageChanged") {
      playSfx(Sfx.DEAL);
      this.pendingDelayMs = this.scaled(600 + event.newCards.length * 180);
    } else if (event.type === "HandFinished") this.onHandFinished(event);
    else if (event.type === "PlayerEliminated") {
      if (event.seat === 0) this.humanFinishPosition = event.finishPosition;
    } else if (event.type === "GameOver") {
      if (this.humanFinishPosition < 0) this.humanFinishPosition = 1;
    }
    this.ui.onEngineEvent(event);
  }
  onHandFinished(event) {
    const result = event.result;
    const human = this.engine.players[0];
    const delta = result.chipDelta.has(0) ? result.chipDelta.get(0) : null;
    if (delta != null && human.startChips > 0) {
      const won = result.winningSeats.includes(0);
      let description;
      if (won && result.showdown) description = result.potResults.find((p) => p.winnerSeats.includes(0))?.description || "Vitória";
      else if (won) description = "Todos desistiram";
      else if (human.folded) description = "Desistiu";
      else description = "Derrota no showdown";
      statsRepo.recordHand(result.handNumber, delta, result.totalPot, won, description);
      playSfx(won ? Sfx.WIN : delta < 0 && !human.folded ? Sfx.LOSE : Sfx.CHIP);
    }
  }
  finishGame() {
    if (this.finished) return;
    this.finished = true;
    this.generation++;
    const human = this.engine.players[0];
    const position =
      this.humanFinishPosition > 0 ? this.humanFinishPosition : !human.eliminated && this.engine.isGameOver ? 1 : this.engine.players.filter((p) => !p.eliminated).length;
    const total = this.engine.players.length;
    const won = position === 1;
    const prize = this.config.isTournament ? TournamentPrizes.prizeFor(position, total) : 0;
    const delta = human.chips - this.humanStartChips;
    statsRepo.recordGame(this.config.mode.label, total, won, position, this.engine.handNumber, delta, prize, this.config.isTournament);
    saveStore.clear();
    playSfx(won ? Sfx.WIN : Sfx.LOSE);
    this.ui.onGameFinished({
      won,
      position,
      players: total,
      hands: this.engine.handNumber,
      chipsDelta: delta,
      prize,
      mode: this.config.mode,
    });
  }
  saveSnapshot() {
    saveStore.save(snapshotFromEngine(this.config, this.engine, this.humanStartChips));
  }
}
