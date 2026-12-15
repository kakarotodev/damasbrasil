# Cassino Poker — Texas Hold'em No-Limit (Web)

Portabilidade fiel do aplicativo Android **Cassino Poker** para o navegador.
A única mudança é a plataforma: o jogo roda em HTML, Canvas e JavaScript, sem servidor, sem banco e sem internet depois do primeiro carregamento.

Fichas exclusivamente virtuais. Sem dinheiro real, compras ou apostas financeiras.

## O que foi preservado

- Menu: Jogar, Partida Rápida, Partida Personalizada, Torneio, Estatísticas, Regras, Configurações, Sobre.
- Texas Hold'em No-Limit: blinds, dealer, pré-flop, flop, turn, river, showdown, side pots, all-in e divisão de pote.
- Seis perfis de adversário (Conservador, Agressivo, Equilibrado, Blefador, Novato, Profissional) e três dificuldades.
- Torneio offline com blinds crescentes e premiação virtual.
- Salvamento da partida, estatísticas locais e os nove efeitos sonoros originais.
- Mesa desenhada no mesmo estilo (feltro vermelho, cartas, fichas, avatares e painel de ranking).

## Publicar no GitHub Pages

1. Crie um repositório vazio no GitHub.
2. Envie **o conteúdo desta pasta** para a raiz do repositório (`index.html` precisa ficar na raiz, não dentro de outra pasta).
3. Em Settings → Pages, publique a branch `main` na pasta `/ (root)`.
4. Abra `https://usuario.github.io/nome-do-repositorio/`.

O service worker usa caminhos relativos ao diretório do jogo, então funciona tanto em `usuario.github.io/nome-do-repositorio/` quanto na raiz de um site.

## Offline

Na primeira visita (com internet) o navegador guarda HTML, CSS, JavaScript, sons e ícone. Depois disso a partida abre sem conexão. Estatísticas e a partida em andamento ficam neste navegador (`localStorage`).

## Controles

Toque ou mouse nos botões da mesa. No teclado, durante a sua vez: **F** desistir, **C** ou espaço passar/pagar, **B** apostar, **R** aumentar, **A** all-in, **Esc** sair.

## Estrutura

- `index.html` — entrada
- `sw.js` — cache offline
- `js/engine.js` — regras, avaliador de mãos e pote
- `js/ai.js` — equidade e decisão dos adversários
- `js/controller.js` — ritmo da partida, som e gravação
- `js/graphics.js` / `js/table.js` — desenho da mesa
- `audio/` — WAV originais do aplicativo
