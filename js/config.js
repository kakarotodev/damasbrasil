/** Port fiel de game/GameConfig.kt */
import { AiStyle, Difficulty } from "./ai.js";
import { Player } from "./engine.js";

export const GameMode = {
  QUICK: { name: "QUICK", label: "Partida Rápida" },
  CUSTOM: { name: "CUSTOM", label: "Partida Personalizada" },
  TOURNAMENT: { name: "TOURNAMENT", label: "Torneio Offline" },
};

export function makeConfig({
  mode = GameMode.QUICK,
  playerName = "Você",
  opponents = 5,
  startingChips = 10000,
  smallBlind = 50,
  bigBlind = 100,
  difficulty = Difficulty.NORMAL,
} = {}) {
  return {
    mode,
    playerName,
    opponents,
    startingChips,
    smallBlind,
    bigBlind,
    difficulty,
    isTournament: mode === GameMode.TOURNAMENT,
  };
}

export const BlindSchedule = {
  HANDS_PER_LEVEL: 8,
  multipliers: [1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32],
  blindsFor(level, baseSmall, baseBig) {
    const m = this.multipliers[Math.min(this.multipliers.length - 1, Math.max(0, level))];
    const extra = level >= this.multipliers.length ? (level - this.multipliers.length + 1) * 8 : 0;
    const factor = m + extra;
    return [Math.max(1, Math.trunc(baseSmall * factor)), Math.max(2, Math.trunc(baseBig * factor))];
  },
  levelForHand(handNumber) {
    return Math.max(0, Math.floor((handNumber - 1) / this.HANDS_PER_LEVEL));
  },
};

export const TournamentPrizes = {
  BUY_IN: 1000,
  prizeFor(position, players) {
    const pool = this.BUY_IN * players;
    const shares = players >= 6 ? [0.5, 0.3, 0.2] : [0.65, 0.35];
    const share = shares[position - 1];
    if (share == null) return 0;
    return Math.trunc(pool * share);
  },
};

const NAMES = ["Dom Rafael", "Tony Dados", "Lady Vegas", "Pedro Blefe", "Joãozinho", "Dr. Odds", "Madame Ruby", "Capitão Flush"];

export function buildPlayers(config) {
  const styles = config.difficulty.styles;
  const list = [new Player(0, config.playerName, config.startingChips, null, 0)];
  for (let i = 0; i < config.opponents; i++) {
    list.push(new Player(i + 1, NAMES[i % NAMES.length], config.startingChips, styles[i % styles.length], i + 1));
  }
  return list;
}

export function playersFromSaved(saved) {
  return saved.players.map((it) => {
    const p = new Player(it.seat, it.name, it.chips, it.styleOrdinal < 0 ? null : AI_BY_ORDINAL[it.styleOrdinal], it.avatar);
    p.eliminated = it.eliminated;
    return p;
  });
}

const AI_BY_ORDINAL = [
  AiStyle.CONSERVATIVE,
  AiStyle.AGGRESSIVE,
  AiStyle.BALANCED,
  AiStyle.BLUFFER,
  AiStyle.NOVICE,
  AiStyle.PROFESSIONAL,
];
