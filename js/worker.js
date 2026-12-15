import { AiBrain, AiStyle, viewFromPlain } from "./ai.js";

const brain = new AiBrain();
const byName = Object.fromEntries(Object.values(AiStyle).map((s) => [s.name, s]));

self.onmessage = (e) => {
  const { id, plain, styleName } = e.data;
  try {
    const action = brain.decide(viewFromPlain(plain), byName[styleName]);
    self.postMessage({ id, action });
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message ? err.message : err) });
  }
};
