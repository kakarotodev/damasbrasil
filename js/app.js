/** Telas do Cassino Poker — mesma estrutura, textos e fluxo do app Android. */
import { Difficulty, difficultyFromOrdinal } from "./ai.js";
import { preloadSounds, playSfx, Sfx, unlockAudio } from "./audio.js";
import { BlindSchedule, GameMode, TournamentPrizes, makeConfig } from "./config.js";
import { GameController } from "./controller.js";
import { saveStore, settings, statsRepo } from "./data.js";
import { Card, HandCategory, HandEvaluator } from "./engine.js";
import { drawCardFace, formatChips } from "./graphics.js";
import { RankingsPanel } from "./rankings.js";
import { TableView } from "./table.js";

const root = document.getElementById("app");
let active = null;

preloadSounds();
document.addEventListener("pointerdown", () => unlockAudio(), { once: true });

function el(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text != null) n.textContent = text;
  return n;
}
function clear() {
  if (active?.destroy) active.destroy();
  active = null;
  root.replaceChildren();
}
function click() {
  playSfx(Sfx.CLICK);
}
function toast(message, long = false) {
  const t = el("div", "toast", message);
  root.appendChild(t);
  setTimeout(() => t.remove(), long ? 3500 : 2000);
}
function dialog({ title, message, buttons, cancelable = true }) {
  return new Promise((resolve) => {
    const back = el("div", "dialog-back");
    const card = el("div", "dialog");
    card.appendChild(el("h2", null, title));
    const p = el("p");
    p.textContent = message;
    card.appendChild(p);
    const actions = el("div", "dialog-actions");
    for (const b of buttons) {
      const btn = el("button", "dialog-btn", b.label);
      btn.type = "button";
      btn.addEventListener("click", () => {
        click();
        back.remove();
        resolve(b.id);
      });
      actions.appendChild(btn);
    }
    card.appendChild(actions);
    back.appendChild(card);
    if (cancelable) {
      back.addEventListener("click", (e) => {
        if (e.target === back) {
          back.remove();
          resolve(null);
        }
      });
    }
    root.appendChild(back);
  });
}
function goldButton(label, onClick, menu = false) {
  const b = el("button", menu ? "menu-btn" : "gold-btn", label);
  b.type = "button";
  b.addEventListener("click", () => {
    click();
    onClick();
  });
  return b;
}
function panel() {
  return el("div", "panel");
}
function heading(text) {
  return el("div", "heading", text);
}
function body(text) {
  const n = el("div", "body");
  n.textContent = text;
  return n;
}
function muted(text) {
  return el("div", "muted", text);
}
function scrollScreen(title) {
  clear();
  const sc = el("div", "screen-scroll");
  if (title) sc.appendChild(el("h1", "screen-title", title));
  root.appendChild(sc);
  return sc;
}

function showMenu() {
  clear();
  const sc = el("div", "screen-menu");
  const suits = el("div", "suits");
  [
    ["♠", "#4A5A55"],
    ["♥", "#FF2D3F"],
    ["♦", "#FF2D3F"],
    ["♣", "#4A5A55"],
  ].forEach(([s, c]) => {
    const t = el("span", "suit", s);
    t.style.color = c;
    suits.appendChild(t);
  });
  sc.append(suits, el("h1", "logo", "CASSINO\nPOKER"), el("div", "tagline", "TEXAS HOLD'EM  •  NO-LIMIT"));
  sc.append(
    goldButton("Jogar", onPlay, true),
    goldButton("Partida Rápida", onPlay, true),
    goldButton("Partida Personalizada", () => showSetup(GameMode.CUSTOM), true),
    goldButton("Torneio", () => showSetup(GameMode.TOURNAMENT), true),
    goldButton("Estatísticas", showStats, true),
    goldButton("Regras do Poker", showRules, true),
    goldButton("Configurações", showSettings, true),
    goldButton("Sobre o Jogo", showAbout, true),
    el("p", "disclaimer", "Fichas exclusivamente virtuais. Sem dinheiro real, compras ou apostas financeiras."),
  );
  root.appendChild(sc);
}

async function onPlay() {
  if (saveStore.hasSave()) {
    const choice = await dialog({
      title: "Partida em andamento",
      message: "Você tem uma partida salva. Deseja continuar de onde parou?",
      buttons: [
        { id: "cancel", label: "Cancelar" },
        { id: "new", label: "Nova partida rápida" },
        { id: "resume", label: "Continuar" },
      ],
    });
    if (choice === "resume") startGame(quickConfig(), true);
    else if (choice === "new") {
      saveStore.clear();
      startGame(quickConfig(), false);
    }
  } else startGame(quickConfig(), false);
}
function quickConfig() {
  return makeConfig({ mode: GameMode.QUICK, playerName: settings.playerName });
}

function showSetup(mode) {
  const col = scrollScreen(mode.label);
  const minOpp = mode === GameMode.TOURNAMENT ? 3 : 1;
  const maxOpp = 8;
  const chipOptions = [1000, 2000, 5000, 10000, 20000, 50000];
  if (mode === GameMode.TOURNAMENT) {
    const info = panel();
    info.append(
      heading("Como funciona"),
      body(
        "• Vários adversários controlados pelo computador.\n" +
          `• Os blinds sobem automaticamente a cada ${BlindSchedule.HANDS_PER_LEVEL} mãos.\n` +
          "• Quem fica sem fichas é eliminado.\n" +
          "• Vence quem sobrar sozinho na mesa.\n" +
          `• Premiação virtual (inscrição simbólica de ${formatChips(TournamentPrizes.BUY_IN)} por jogador): ` +
          "1º lugar 50%, 2º 30% e 3º 20% do total (com menos de 6 jogadores: 65% e 35%).",
      ),
    );
    col.appendChild(info);
  }
  const opp = panel();
  opp.appendChild(heading("Adversários"));
  const oppLabel = body("");
  const oppBar = document.createElement("input");
  oppBar.type = "range";
  oppBar.min = "0";
  oppBar.max = String(maxOpp - minOpp);
  oppBar.value = String((mode === GameMode.TOURNAMENT ? 7 : 5) - minOpp);
  opp.append(oppLabel, oppBar);
  col.appendChild(opp);

  const chips = panel();
  chips.appendChild(heading("Fichas iniciais"));
  const chipsLabel = body("");
  const chipsBar = document.createElement("input");
  chipsBar.type = "range";
  chipsBar.min = "0";
  chipsBar.max = String(chipOptions.length - 1);
  chipsBar.value = String(chipOptions.indexOf(10000));
  chips.append(chipsLabel, chipsBar);
  col.appendChild(chips);

  const blinds = panel();
  blinds.appendChild(heading(mode === GameMode.TOURNAMENT ? "Blinds iniciais" : "Blinds"));
  const row = el("div", "blind-row");
  const sb = numberInput("50");
  const bb = numberInput("100");
  row.append(labeled("Small Blind", sb), labeled("Big Blind", bb));
  blinds.appendChild(row);
  col.appendChild(blinds);

  const diff = panel();
  diff.appendChild(heading("Dificuldade dos adversários"));
  const notes = {
    EASY: " — novatos e jogadores cautelosos",
    NORMAL: " — todos os seis perfis",
    HARD: " — profissionais, agressivos e blefadores",
  };
  let picked = Difficulty.NORMAL;
  const radios = el("div", "radios");
  for (const d of [Difficulty.EASY, Difficulty.NORMAL, Difficulty.HARD]) {
    const lab = el("label", "radio");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "diff";
    input.checked = d === Difficulty.NORMAL;
    input.addEventListener("change", () => {
      picked = d;
    });
    lab.append(input, document.createTextNode(d.label + notes[d.name]));
    radios.appendChild(lab);
  }
  diff.appendChild(radios);
  col.appendChild(diff);

  const update = () => {
    const opponents = Number(oppBar.value) + minOpp;
    oppLabel.textContent = `${opponents} adversários  (${opponents + 1} jogadores na mesa)`;
    chipsLabel.textContent = formatChips(chipOptions[Number(chipsBar.value)]) + " fichas para cada jogador";
  };
  oppBar.addEventListener("input", update);
  chipsBar.addEventListener("input", update);
  update();

  col.appendChild(
    goldButton(mode === GameMode.TOURNAMENT ? "Iniciar Torneio" : "Iniciar Partida", () => {
      const sbv = Number(sb.value);
      const bbv = Number(bb.value);
      const stack = chipOptions[Number(chipsBar.value)];
      if (!(sbv > 0) || !(bbv > 0)) return toast("Informe valores de blinds maiores que zero");
      if (bbv < sbv) return toast("O Big Blind deve ser maior ou igual ao Small Blind");
      if (stack < bbv * 10) return toast("As fichas iniciais devem valer pelo menos 10 Big Blinds");
      const config = makeConfig({
        mode,
        playerName: settings.playerName,
        opponents: Number(oppBar.value) + minOpp,
        startingChips: stack,
        smallBlind: sbv,
        bigBlind: bbv,
        difficulty: picked,
      });
      saveStore.clear();
      startGame(config, false);
    }),
  );
  col.appendChild(goldButton("Voltar", showMenu));
}

function numberInput(value) {
  const i = document.createElement("input");
  i.type = "number";
  i.inputMode = "numeric";
  i.className = "num";
  i.value = value;
  return i;
}
function labeled(label, input) {
  const w = el("label", "field");
  w.append(el("span", "muted", label), input);
  return w;
}

function showSettings() {
  const col = scrollScreen("CONFIGURAÇÕES");
  const sound = panel();
  sound.appendChild(heading("Áudio"));
  const soundBox = el("label", "check");
  const soundInput = document.createElement("input");
  soundInput.type = "checkbox";
  soundInput.checked = settings.soundEnabled;
  soundInput.addEventListener("change", () => {
    settings.soundEnabled = soundInput.checked;
    if (soundInput.checked) click();
  });
  soundBox.append(soundInput, document.createTextNode("Efeitos sonoros"));
  sound.appendChild(soundBox);
  col.appendChild(sound);

  const speed = panel();
  speed.appendChild(heading("Velocidade do jogo"));
  const radios = el("div", "radios");
  ["Lenta", "Normal", "Rápida"].forEach((label, i) => {
    const lab = el("label", "radio");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "speed";
    input.checked = settings.gameSpeed === i;
    input.addEventListener("change", () => {
      settings.gameSpeed = i;
    });
    lab.append(input, document.createTextNode(label));
    radios.appendChild(lab);
  });
  speed.appendChild(radios);
  col.appendChild(speed);

  const hint = panel();
  hint.appendChild(heading("Ajuda"));
  const hintBox = el("label", "check");
  const hintInput = document.createElement("input");
  hintInput.type = "checkbox";
  hintInput.checked = settings.showHandHint;
  hintInput.addEventListener("change", () => {
    settings.showHandHint = hintInput.checked;
  });
  hintBox.append(hintInput, document.createTextNode("Mostrar minha melhor combinação durante a mão"));
  hint.appendChild(hintBox);
  col.appendChild(hint);

  const name = panel();
  name.appendChild(heading("Nome do jogador"));
  const nameInput = document.createElement("input");
  nameInput.className = "num";
  nameInput.maxLength = 12;
  nameInput.value = settings.playerName;
  name.appendChild(nameInput);
  col.appendChild(name);

  col.appendChild(
    goldButton("Salvar", () => {
      settings.playerName = nameInput.value;
      toast("Configurações salvas");
      showMenu();
    }),
  );
  col.appendChild(goldButton("Voltar", showMenu));
}

function showAbout() {
  const col = scrollScreen("SOBRE O JOGO");
  const p = panel();
  p.append(
    heading("Cassino Poker — Texas Hold'em No-Limit"),
    body(
      "Versão 1.0\n\n" +
        "Jogo de poker totalmente offline, com tema de cassino: mesa de feltro, cartas, fichas e adversários controlados pelo computador, " +
        "cada um com um estilo próprio (Conservador, Agressivo, Equilibrado, Blefador, Novato e Profissional).\n\n" +
        "• Não exige internet, login ou serviços externos.\n" +
        "• As fichas são exclusivamente virtuais: não há dinheiro real, compras ou apostas financeiras.\n" +
        "• Os adversários nunca enxergam suas cartas privadas.\n" +
        "• Estatísticas e partida em andamento ficam salvas apenas neste aparelho.\n\n" +
        "Jogue com responsabilidade e divirta-se!",
    ),
  );
  col.append(p, goldButton("Voltar", showMenu));
}

function formatWhen(ts) {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function showStats() {
  const col = scrollScreen("ESTATÍSTICAS");
  const slot = el("div");
  col.appendChild(slot);
  const render = (s, games, hands) => {
    slot.replaceChildren();
    const f = formatChips;
    const summary = panel();
    summary.append(
      heading("Resumo"),
      body(
        `Partidas jogadas: ${s.gamesPlayed}\n` +
          `Vitórias: ${s.gamesWon}\n` +
          `Derrotas: ${s.gamesLost}\n` +
          `Vitórias em torneios: ${s.tournamentsWon}\n` +
          `Mãos disputadas: ${s.handsPlayed}\n` +
          `Mãos vencidas: ${s.handsWon}\n` +
          `Maior pote conquistado: ${f(s.biggestPot)}\n` +
          `Total de fichas conquistadas: ${f(s.chipsWon)}\n` +
          `Total de fichas perdidas: ${f(s.chipsLost)}`,
      ),
    );
    slot.appendChild(summary);
    const gp = panel();
    gp.appendChild(heading("Últimas partidas"));
    if (!games.length) gp.appendChild(muted("Nenhuma partida concluída ainda."));
    for (const g of games) {
      const sign = g.chipsDelta >= 0 ? "+" : "";
      const prize = g.prize > 0 ? `  •  prêmio ${f(g.prize)}` : "";
      const line = body(
        `${formatWhen(g.timestamp)}  •  ${g.mode}\n` +
          `${g.won ? "VITÓRIA" : `${g.finishPosition}º de ${g.players}`}  •  ${g.handsPlayed} mãos  •  ${sign}${f(g.chipsDelta)}${prize}`,
      );
      line.style.padding = "4px 0 6px";
      gp.appendChild(line);
    }
    slot.appendChild(gp);
    const hp = panel();
    hp.appendChild(heading("Últimas mãos"));
    if (!hands.length) hp.appendChild(muted("Nenhuma mão registrada ainda."));
    for (const h of hands) {
      const sign = h.chipsDelta >= 0 ? "+" : "";
      const line = body(`${formatWhen(h.timestamp)}  •  Mão ${h.handNumber}  •  ${sign}${f(h.chipsDelta)}  •  ${h.description}`);
      line.style.fontSize = "13px";
      line.style.padding = "2px 0";
      hp.appendChild(line);
    }
    slot.appendChild(hp);
    slot.appendChild(
      goldButton("Apagar estatísticas", async () => {
        const ok = await dialog({
          title: "Apagar estatísticas?",
          message: "Todo o histórico será removido deste aparelho.",
          buttons: [
            { id: "no", label: "Cancelar" },
            { id: "yes", label: "Apagar" },
          ],
        });
        if (ok === "yes") statsRepo.clearAll(() => statsRepo.load(30, 30, render));
      }),
    );
    slot.appendChild(goldButton("Voltar", showMenu));
  };
  statsRepo.load(30, 30, render);
}

function showRules() {
  const col = scrollScreen("REGRAS DO POKER");
  section(
    col,
    "Como funciona o Texas Hold'em",
    "Cada jogador recebe duas cartas fechadas (cartas privadas). Cinco cartas comunitárias são abertas no centro da mesa, " +
      "e todos podem usá-las. Vence quem formar a melhor combinação de cinco cartas, usando nenhuma, uma ou duas das suas cartas privadas " +
      "junto com as comunitárias. Este jogo é No-Limit: você pode apostar qualquer quantidade de fichas, até todas, a qualquer momento da sua vez.",
  );
  section(
    col,
    "As rodadas de apostas",
    "1. Pré-flop: depois de receber as duas cartas, acontece a primeira rodada de apostas.\n" +
      "2. Flop: três cartas comunitárias são abertas e há nova rodada.\n" +
      "3. Turn: a quarta carta comunitária e outra rodada.\n" +
      "4. River: a quinta e última carta comunitária e a última rodada.\n" +
      "5. Showdown: os jogadores restantes mostram as cartas e o melhor jogo leva o pote.\n\n" +
      "Na sua vez você pode:\n" +
      "• FOLD: desistir da mão.\n" +
      "• CHECK: passar sem apostar (só quando não há aposta a pagar).\n" +
      "• CALL: pagar a aposta atual.\n" +
      "• BET: fazer a primeira aposta da rodada (mínimo: um Big Blind).\n" +
      "• RAISE: aumentar a aposta (o aumento deve ser pelo menos do tamanho da última aposta/aumento).\n" +
      "• ALL-IN: apostar todas as suas fichas.",
  );
  section(
    col,
    "Small Blind e Big Blind",
    "São apostas obrigatórias que criam o pote inicial. O jogador à esquerda do dealer paga o Small Blind (metade da aposta mínima) " +
      "e o próximo paga o Big Blind (a aposta mínima). Eles apostam antes de ver as cartas. No pré-flop, a ação começa pelo jogador " +
      "à esquerda do Big Blind, e o Big Blind ainda tem a opção de aumentar se ninguém aumentou. Com apenas dois jogadores (heads-up), " +
      "o dealer paga o Small Blind e age primeiro no pré-flop.",
  );
  section(
    col,
    "O Dealer",
    "O botão do dealer (D) indica quem 'distribui' a mão. A cada mão o botão avança um lugar no sentido horário, para que todos " +
      "ocupem todas as posições. Agir por último (perto do dealer) é uma vantagem, porque você já viu o que os outros fizeram.",
  );
  section(
    col,
    "Cartas comunitárias",
    "São as cinco cartas viradas para cima no centro da mesa: três no flop, uma no turn e uma no river. " +
      "Pertencem a todos os jogadores ao mesmo tempo.",
  );
  col.appendChild(heading("As dez combinações (da mais forte à mais fraca)"));
  const examples = [
    [HandCategory.ROYAL_FLUSH, "As Ks Qs Js 10s", "Sequência de 10 ao Ás, todas do mesmo naipe. É a mão imbatível."],
    [HandCategory.STRAIGHT_FLUSH, "9h 8h 7h 6h 5h", "Cinco cartas em sequência, todas do mesmo naipe."],
    [HandCategory.FOUR_OF_A_KIND, "8s 8h 8d 8c Kd", "Quatro cartas do mesmo valor, mais uma carta de desempate (kicker)."],
    [HandCategory.FULL_HOUSE, "Qs Qh Qd 4c 4s", "Uma trinca e um par. Se houver empate, vale a trinca mais alta."],
    [HandCategory.FLUSH, "Ad 10d 8d 5d 2d", "Cinco cartas do mesmo naipe, sem formar sequência. Desempata a carta mais alta."],
    [HandCategory.STRAIGHT, "9s 8h 7d 6c 5s", "Cinco cartas em sequência, de naipes diferentes. O Ás vale tanto no alto (10-J-Q-K-A) quanto no baixo (A-2-3-4-5)."],
    [HandCategory.THREE_OF_A_KIND, "Js Jh Jd 9c 4s", "Três cartas do mesmo valor."],
    [HandCategory.TWO_PAIR, "Ks Kh 5d 5c 9s", "Dois pares de valores diferentes, mais um kicker."],
    [HandCategory.ONE_PAIR, "As Ah 9d 6c 3s", "Duas cartas do mesmo valor."],
    [HandCategory.HIGH_CARD, "As Jh 8d 5c 2s", "Nenhuma combinação: vale a carta mais alta."],
  ];
  examples.forEach((ex, i) => {
    const p = panel();
    p.appendChild(heading(`${i + 1}. ${ex[0].label}`));
    p.appendChild(handExample(Card.parseAll(ex[1])));
    p.appendChild(body(ex[2]));
    col.appendChild(p);
  });
  section(
    col,
    "All-in",
    "Quando você aposta todas as suas fichas, está em all-in. Você continua na mão até o showdown sem precisar investir mais, " +
      "mas só pode ganhar do pote a parte que cada adversário conseguiu igualar com as próprias fichas.",
  );
  section(
    col,
    "Empates",
    "Se dois ou mais jogadores têm mãos exatamente iguais (mesma combinação e mesmos kickers), o pote é dividido igualmente. " +
      "Os naipes nunca desempatam. Se sobrar uma ficha na divisão, ela vai para o jogador mais próximo, à esquerda do dealer.",
  );
  section(
    col,
    "Side Pot (pote secundário)",
    "Quando um jogador entra all-in com menos fichas que os outros, o pote principal só vale até o valor que ele colocou. " +
      "As apostas adicionais dos demais formam um ou mais potes secundários, disputados apenas por quem as pagou. " +
      "Exemplo: A tem 100 fichas, B e C têm 500. Todos vão all-in/pagam. O pote principal tem 300 (100 de cada) e só A, B e C o disputam; " +
      "o pote secundário tem 800 (400 de B e C) e só B e C o disputam. Se A tiver a melhor mão, leva só o principal.",
  );
  col.appendChild(goldButton("Voltar", showMenu));
}
function section(parent, title, text) {
  const p = panel();
  p.append(heading(title), body(text));
  parent.appendChild(p);
}
function handExample(cards) {
  const canvas = document.createElement("canvas");
  canvas.className = "hand-example";
  const paint = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 320;
    const gap = 8;
    const cardW = Math.min((w - gap * (cards.length + 1)) / cards.length, 64);
    const cardH = cardW * 1.4;
    const h = cardH + 12;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.height = h + "px";
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const total = cards.length * cardW + (cards.length - 1) * gap;
    let x = (w - total) / 2;
    for (const card of cards) {
      drawCardFace(ctx, card, x, 4, cardW, cardH);
      x += cardW + gap;
    }
  };
  requestAnimationFrame(paint);
  return canvas;
}

function currentHandCategory(cards) {
  if (!cards.length) return null;
  if (cards.length >= 5) return HandEvaluator.evaluateBest(cards).rank.category;
  const counts = [...cards.reduce((m, c) => m.set(c.rank, (m.get(c.rank) || 0) + 1), new Map()).values()].sort((a, b) => b - a);
  const bySuit = new Map();
  for (const c of cards) bySuit.set(c.suit, (bySuit.get(c.suit) || 0) + 1);
  const maxSuit = Math.max(0, ...bySuit.values());
  if (counts[0] >= 4) return HandCategory.FOUR_OF_A_KIND;
  if (counts[0] === 3 && counts.length > 1 && counts[1] >= 2) return HandCategory.FULL_HOUSE;
  if (counts[0] === 3) return HandCategory.THREE_OF_A_KIND;
  if (counts[0] === 2 && counts.length > 1 && counts[1] === 2) return HandCategory.TWO_PAIR;
  if (counts[0] === 2) return HandCategory.ONE_PAIR;
  if (maxSuit >= 5) return HandCategory.FLUSH;
  return HandCategory.HIGH_CARD;
}

function startGame(config, resume) {
  clear();
  const saved = resume ? saveStore.load() : null;
  const cfg = saved
    ? makeConfig({
        mode: GameMode[saved.config.mode] || GameMode.QUICK,
        playerName: saved.config.playerName,
        opponents: saved.config.opponents,
        startingChips: saved.config.startingChips,
        smallBlind: saved.config.smallBlind,
        bigBlind: saved.config.bigBlind,
        difficulty: difficultyFromOrdinal(saved.config.difficulty),
      })
    : config;

  const screen = el("div", "game");
  const top = el("div", "topbar");
  const menuBtn = el("button", "small-btn", "☰ MENU");
  const rankBtn = el("button", "small-btn", "♠ RANK");
  const info = el("div", "info");
  top.append(menuBtn, rankBtn, info);

  const area = el("div", "table-area");
  const rankCanvas = document.createElement("canvas");
  rankCanvas.className = "rankings";
  rankCanvas.hidden = true;
  const tableCanvas = document.createElement("canvas");
  tableCanvas.className = "table";
  area.append(rankCanvas, tableCanvas);

  const controls = el("div", "controls");
  const hint = el("div", "hint");
  const sliderRow = el("div", "slider-row");
  const amountBar = document.createElement("input");
  amountBar.type = "range";
  amountBar.min = "0";
  amountBar.max = "1";
  amountBar.value = "0";
  amountBar.disabled = true;
  const amountLabel = el("div", "amount");
  sliderRow.append(amountBar, amountLabel);
  const quick = el("div", "quick-row");
  const halfBtn = el("button", "small-btn", "½ POTE");
  const potBtn = el("button", "small-btn", "POTE");
  const maxBtn = el("button", "small-btn", "MÁX");
  quick.append(halfBtn, potBtn, maxBtn);
  const row1 = el("div", "act-row");
  const row2 = el("div", "act-row");
  const foldBtn = actionButton("FOLD", "fold");
  const checkBtn = actionButton("CHECK", "check");
  const callBtn = actionButton("CALL", "call");
  const betBtn = actionButton("BET", "raise");
  const raiseBtn = actionButton("RAISE", "raise");
  const allBtn = actionButton("ALL-IN", "allin");
  row1.append(foldBtn, checkBtn, callBtn);
  row2.append(betBtn, raiseBtn, allBtn);
  controls.append(hint, sliderRow, quick, row1, row2);
  screen.append(top, area, controls);
  root.appendChild(screen);

  const table = new TableView(tableCanvas);
  const ranks = new RankingsPanel(rankCanvas);
  let legal = null;
  let sliderStep = 1;
  let started = false;
  let finishedDialog = false;
  let rankingsVisible = false;
  let hintTimer = 0;

  const ui = {
    onEngineEvent(event) {
      table.onEvent(event);
      if (event.type === "HandStarted") {
        legal = null;
        updateInfo();
        hint.textContent = "";
      } else if (event.type === "HoleCardsDealt" || event.type === "StageChanged") {
        clearTimeout(hintTimer);
        hintTimer = setTimeout(updateHint, table.remainingAnimationMs() + 100);
      } else if (event.type === "PlayerEliminated" && event.seat !== 0) {
        const name = controller.engine.players[event.seat].name;
        toast(`${name} foi eliminado (${event.finishPosition}º lugar)`);
      }
    },
    onHumanTurn(l) {
      legal = l;
      callBtn.textContent = l.canCall ? "PAGAR\n" + formatChips(l.callAmount) : "CALL";
      betBtn.textContent = "BET";
      raiseBtn.textContent = "RAISE";
      const range = Math.max(0, l.maxTo - l.minTo);
      sliderStep = Math.max(1, Math.min(controller.engine.smallBlind, Math.max(1, Math.floor(range / 50))));
      amountBar.max = String(Math.max(1, Math.ceil(range / sliderStep)));
      amountBar.value = "0";
      setControls(true);
      updateAmount();
      updateHint();
    },
    onHumanControlsHidden() {
      setControls(false);
    },
    onBlindsChanged(sb, bb, level) {
      updateInfo();
      toast(`Blinds aumentaram: ${formatChips(sb)} / ${formatChips(bb)} (nível ${level})`, true);
    },
    remainingAnimationMs: () => table.remainingAnimationMs(),
    onGameFinished(summary) {
      if (finishedDialog) return;
      finishedDialog = true;
      setControls(false);
      const sign = summary.chipsDelta >= 0 ? "+" : "";
      let text = summary.won
        ? "Você venceu a partida!\n\n"
        : `Você terminou em ${summary.position}º lugar de ${summary.players}.\n\n`;
      text += `Mãos jogadas: ${summary.hands}\n`;
      text += `Resultado em fichas: ${sign}${formatChips(summary.chipsDelta)}`;
      if (summary.mode === GameMode.TOURNAMENT) text += `\nPremiação virtual: ${formatChips(summary.prize)} fichas`;
      dialog({
        title: summary.won ? "🏆 VITÓRIA!" : "Fim de jogo",
        message: text,
        cancelable: false,
        buttons: [
          { id: "menu", label: "Menu" },
          { id: "again", label: "Jogar novamente" },
        ],
      }).then((id) => {
        const again = cfg;
        destroyGame();
        if (id === "again") startGame(again, false);
        else showMenu();
      });
    },
  };

  const controller = new GameController(cfg, saved, ui);
  table.engine = controller.engine;

  function currentSlider() {
    if (!legal) return 0;
    return Math.min(legal.minTo + Number(amountBar.value) * sliderStep, legal.maxTo);
  }
  function updateAmount() {
    if (!legal || !(legal.canBet || legal.canRaise)) {
      amountLabel.textContent = "";
      return;
    }
    amountLabel.textContent = (legal.canBet ? "APOSTA" : "AUMENTAR P/") + "\n" + formatChips(currentSlider());
  }
  function setControls(enabled) {
    const l = legal;
    const set = (b, on) => {
      b.disabled = !(enabled && on);
    };
    set(foldBtn, l != null);
    set(checkBtn, l?.canCheck === true);
    set(callBtn, l?.canCall === true);
    set(betBtn, l?.canBet === true);
    set(raiseBtn, l?.canRaise === true);
    set(allBtn, l?.canAllIn === true);
    const canSize = enabled && l && (l.canBet || l.canRaise) && l.maxTo > l.minTo;
    amountBar.disabled = !canSize;
    for (const b of [halfBtn, potBtn, maxBtn]) b.disabled = !canSize;
  }
  function act(a) {
    setControls(false);
    const error = controller.onHumanAction(a);
    if (error) toast(error);
  }
  function setSliderToPotFraction(fraction) {
    if (!legal) return;
    const engine = controller.engine;
    const desired = engine.currentBet + Math.trunc((engine.totalPot + legal.toCall) * fraction);
    const steps = Math.ceil((desired - legal.minTo) / sliderStep);
    amountBar.value = String(Math.max(0, Math.min(Number(amountBar.max), steps)));
    updateAmount();
  }
  function updateInfo() {
    const engine = controller.engine;
    const sb = formatChips(engine.smallBlind);
    const bb = formatChips(engine.bigBlind);
    const level = cfg.isTournament ? `  •  Nível ${controller.blindLevel + 1}` : "";
    info.textContent = `${cfg.mode.label}  •  Mão ${engine.handNumber}  •  Blinds ${sb}/${bb}${level}  •  Na mesa: ${engine.activePlayerCount}/${engine.players.length}`;
  }
  function updateHint() {
    const engine = controller.engine;
    const me = engine.players[0];
    if (me.holeCards.length !== 2 || me.eliminated) {
      hint.textContent = "";
      ranks.setCategory(null);
      return;
    }
    const cards = me.holeCards.concat(engine.community);
    const category = currentHandCategory(cards);
    ranks.setCategory(category);
    if (settings.showHandHint) {
      if (cards.length >= 5) hint.textContent = "Sua melhor mão: " + HandEvaluator.evaluateBest(cards).rank.describe();
      else if (category === HandCategory.ONE_PAIR) hint.textContent = "Suas cartas: " + me.holeCards.join("  ") + "  (Par)";
      else hint.textContent = "Suas cartas: " + me.holeCards.join("  ");
    } else hint.textContent = "";
  }
  function resize() {
    table.resize();
    if (!rankCanvas.hidden) ranks.resize();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(area);
  requestAnimationFrame(resize);
  table.start();
  updateInfo();
  setControls(false);

  function onVis() {
    if (document.hidden) controller.pause();
    else if (started) controller.resume();
  }
  document.addEventListener("visibilitychange", onVis);

  function destroyGame() {
    document.removeEventListener("visibilitychange", onVis);
    window.removeEventListener("keydown", onKey);
    ro.disconnect();
    table.stop();
    controller.destroy();
    if (active?.controller === controller) active = null;
  }
  active = { destroy: destroyGame, controller };

  menuBtn.addEventListener("click", () => {
    click();
    confirmExit();
  });
  rankBtn.addEventListener("click", () => {
    click();
    rankingsVisible = !rankingsVisible;
    rankCanvas.hidden = !rankingsVisible;
    requestAnimationFrame(resize);
  });
  amountBar.addEventListener("input", updateAmount);
  halfBtn.addEventListener("click", () => setSliderToPotFraction(0.5));
  potBtn.addEventListener("click", () => setSliderToPotFraction(1));
  maxBtn.addEventListener("click", () => {
    amountBar.value = amountBar.max;
    updateAmount();
  });
  foldBtn.addEventListener("click", () => {
    click();
    act({ type: "FOLD", amount: 0 });
  });
  checkBtn.addEventListener("click", () => {
    click();
    act({ type: "CHECK", amount: 0 });
  });
  callBtn.addEventListener("click", () => {
    click();
    act({ type: "CALL", amount: 0 });
  });
  betBtn.addEventListener("click", () => {
    click();
    act({ type: "BET", amount: currentSlider() });
  });
  raiseBtn.addEventListener("click", () => {
    click();
    act({ type: "RAISE", amount: currentSlider() });
  });
  allBtn.addEventListener("click", () => {
    click();
    act({ type: "ALL_IN", amount: 0 });
  });

  function onKey(e) {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    const k = e.key.toLowerCase();
    if (k === "escape") {
      confirmExit();
      return;
    }
    if (foldBtn.disabled) return;
    if (k === "f") foldBtn.click();
    else if (k === "c" || k === " ") {
      e.preventDefault();
      if (!checkBtn.disabled) checkBtn.click();
      else if (!callBtn.disabled) callBtn.click();
    } else if (k === "b" && !betBtn.disabled) betBtn.click();
    else if (k === "r" && !raiseBtn.disabled) raiseBtn.click();
    else if (k === "a" && !allBtn.disabled) allBtn.click();
  }
  window.addEventListener("keydown", onKey);

  async function confirmExit() {
    const id = await dialog({
      title: "Sair da partida?",
      message: "Seu progresso é salvo no início de cada mão. Você poderá continuar depois em JOGAR.",
      buttons: [
        { id: "stay", label: "Continuar jogando" },
        { id: "leave", label: "Sair" },
      ],
    });
    if (id === "leave") {
      destroyGame();
      showMenu();
    }
  }

  if (!started) {
    started = true;
    controller.start();
  }
  if ("wakeLock" in navigator) {
    navigator.wakeLock.request("screen").catch(() => {});
  }
}

function actionButton(label, kind) {
  const b = el("button", `act ${kind}`, label);
  b.type = "button";
  b.disabled = true;
  return b;
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => {});
  });
}

showMenu();
