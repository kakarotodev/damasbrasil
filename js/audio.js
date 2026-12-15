/** Efeitos sonoros originais (res/raw), tocados como o SoundPool do Android. */
import { settings } from "./data.js";

export const Sfx = {
  DEAL: "deal",
  CHIP: "chip",
  BET: "bet",
  WIN: "win",
  LOSE: "lose",
  CLICK: "click",
  START: "start",
  FOLD: "fold",
  CHECK: "check",
};

const cache = {};
let unlocked = false;

function urlOf(name) {
  return new URL(`../audio/snd_${name}.wav`, import.meta.url).href;
}

export function preloadSounds() {
  for (const name of Object.values(Sfx)) {
    const a = new Audio(urlOf(name));
    a.preload = "auto";
    cache[name] = a;
  }
}

export function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  const a = cache[Sfx.CLICK] || new Audio(urlOf(Sfx.CLICK));
  const p = a.play();
  if (p && p.then) {
    p.then(() => {
      a.pause();
      a.currentTime = 0;
    }).catch(() => {});
  }
}

export function playSfx(name) {
  if (!settings.soundEnabled) return;
  const base = cache[name];
  if (!base) return;
  try {
    const node = base.cloneNode(true);
    node.volume = 1;
    const p = node.play();
    if (p && p.catch) p.catch(() => {});
  } catch {
    /* áudio ainda bloqueado pelo navegador */
  }
}
