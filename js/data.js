/** Configurações, estatísticas e partida salva — equivalentes a SharedPreferences + Room. */

const SETTINGS_KEY = "cassino_settings";
const SAVE_KEY = "cassino_save";
const STATS_KEY = "cassino_stats_db";

function readJson(key, fallback) {
  try {
    const t = localStorage.getItem(key);
    return t ? JSON.parse(t) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

const settingsDefaults = {
  sound: true,
  speed: 1,
  name: "Você",
  chips: 10000,
  sb: 50,
  bb: 100,
  hint: true,
};

export const settings = {
  _all() {
    return { ...settingsDefaults, ...readJson(SETTINGS_KEY, {}) };
  },
  _set(patch) {
    writeJson(SETTINGS_KEY, { ...this._all(), ...patch });
  },
  get soundEnabled() {
    return this._all().sound;
  },
  set soundEnabled(v) {
    this._set({ sound: !!v });
  },
  get gameSpeed() {
    return this._all().speed;
  },
  set gameSpeed(v) {
    this._set({ speed: Math.min(2, Math.max(0, v | 0)) });
  },
  get playerName() {
    return this._all().name || "Você";
  },
  set playerName(v) {
    const name = String(v || "").trim();
    this._set({ name: (name || "Você").slice(0, 12) });
  },
  get startingChips() {
    return this._all().chips;
  },
  set startingChips(v) {
    this._set({ chips: v | 0 });
  },
  get smallBlind() {
    return this._all().sb;
  },
  set smallBlind(v) {
    this._set({ sb: v | 0 });
  },
  get bigBlind() {
    return this._all().bb;
  },
  set bigBlind(v) {
    this._set({ bb: v | 0 });
  },
  get showHandHint() {
    return this._all().hint;
  },
  set showHandHint(v) {
    this._set({ hint: !!v });
  },
  get delayFactor() {
    const s = this.gameSpeed;
    return s === 0 ? 1.6 : s === 2 ? 0.5 : 1;
  },
};

function emptyDb() {
  return { stats: null, games: [], hands: [] };
}
function emptyStats() {
  return {
    id: 1,
    gamesPlayed: 0,
    gamesWon: 0,
    gamesLost: 0,
    handsPlayed: 0,
    handsWon: 0,
    biggestPot: 0,
    chipsWon: 0,
    chipsLost: 0,
    tournamentsWon: 0,
  };
}

export const statsRepo = {
  _db() {
    return { ...emptyDb(), ...readJson(STATS_KEY, emptyDb()) };
  },
  _save(db) {
    writeJson(STATS_KEY, db);
  },
  recordHand(handNumber, delta, pot, won, description) {
    const db = this._db();
    const s = db.stats || emptyStats();
    s.handsPlayed += 1;
    s.handsWon += won ? 1 : 0;
    s.biggestPot = won ? Math.max(s.biggestPot, pot) : s.biggestPot;
    s.chipsWon += Math.max(0, delta);
    s.chipsLost += Math.max(0, -delta);
    db.stats = s;
    db.hands.unshift({ id: Date.now() + Math.random(), timestamp: Date.now(), handNumber, chipsDelta: delta, pot, won, description });
    db.hands = db.hands.slice(0, 200);
    this._save(db);
  },
  recordGame(mode, players, won, position, hands, chipsDelta, prize, tournament) {
    const db = this._db();
    const s = db.stats || emptyStats();
    s.gamesPlayed += 1;
    s.gamesWon += won ? 1 : 0;
    s.gamesLost += won ? 0 : 1;
    s.tournamentsWon += won && tournament ? 1 : 0;
    s.chipsWon += prize;
    db.stats = s;
    db.games.unshift({
      id: Date.now() + Math.random(),
      timestamp: Date.now(),
      mode,
      players,
      won,
      finishPosition: position,
      handsPlayed: hands,
      chipsDelta,
      prize,
    });
    this._save(db);
  },
  load(limitGames = 30, limitHands = 30, callback) {
    const db = this._db();
    const stats = db.stats || emptyStats();
    const games = (db.games || []).slice(0, limitGames);
    const hands = (db.hands || []).slice(0, limitHands);
    queueMicrotask(() => callback(stats, games, hands));
  },
  clearAll(done) {
    this._save(emptyDb());
    queueMicrotask(done);
  },
};

export const saveStore = {
  hasSave() {
    return localStorage.getItem(SAVE_KEY) != null;
  },
  clear() {
    localStorage.removeItem(SAVE_KEY);
  },
  save(game) {
    writeJson(SAVE_KEY, game);
  },
  load() {
    const o = readJson(SAVE_KEY, null);
    if (!o) return null;
    try {
      if (!o.config || !o.players) throw new Error("invalid");
      return o;
    } catch {
      this.clear();
      return null;
    }
  },
};

export function snapshotFromEngine(config, engine, humanStartChips) {
  return {
    config: {
      mode: config.mode.name,
      playerName: config.playerName,
      opponents: config.opponents,
      startingChips: config.startingChips,
      smallBlind: config.smallBlind,
      bigBlind: config.bigBlind,
      difficulty: config.difficulty.ordinal,
    },
    players: engine.players.map((p) => ({
      seat: p.seat,
      name: p.name,
      chips: p.chips,
      styleOrdinal: p.style ? p.style.ordinal : -1,
      avatar: p.avatar,
      eliminated: p.eliminated,
    })),
    dealer: engine.dealerSeat,
    hand: engine.handNumber,
    eliminated: engine.players.filter((p) => p.eliminated).length,
    humanStart: humanStartChips,
  };
}
