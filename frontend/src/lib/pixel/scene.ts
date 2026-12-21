import { lazy, paint, type Painter, type PixelImage } from './painter';

/* ------------------------------------------------------------------ */
/* Construções                                                         */
/* ------------------------------------------------------------------ */

/** Casa do Planejamento. Janelas acesas quando está tudo pago. */
const house = (lit: boolean, mail: boolean) =>
  paint(56, 46, (p) => {
    // chaminé
    p.box(37, 3, 7, 13, 'd').r(36, 2, 9, 3, 'k').r(37, 3, 7, 1, 's');
    // telhado em degraus
    for (let i = 0; i < 9; i++) {
      const x = 20 - i * 2;
      const w = 10 + i * 4;
      p.r(x - 1, 4 + i * 2, w + 2, 2, 'k').r(x, 4 + i * 2, w, 2, i % 2 ? 'R' : 'r');
    }
    p.r(0, 22, 50, 2, 'k').r(1, 21, 48, 1, 'R');
    // paredes
    p.box(4, 23, 42, 23, 'e').r(5, 24, 40, 2, 't').r(5, 43, 40, 2, 'd');
    // porta
    p.box(21, 29, 10, 17, 'n').r(23, 31, 6, 5, 'N').r(28, 38, 1, 2, 'y');
    // janelas
    const glass = lit ? 'y' : 'c';
    for (const x of [8, 35]) {
      p.box(x, 29, 8, 8, glass).r(x + 3, 30, 2, 6, 'k').r(x + 1, 32, 6, 1, 'k').r(x + 1, 30, 1, 1, 'w');
      p.r(x - 1, 37, 10, 3, 'k').r(x, 37, 8, 2, 'g').r(x + 2, 37, 1, 1, 'P').r(x + 5, 37, 1, 1, 'P');
    }
    // caixa de correio: a bandeira sobe quando há conta a pagar
    p.r(51, 36, 2, 10, 'N').box(48, 30, 8, 7, 'b').r(49, 31, 6, 1, 'c');
    if (mail) p.r(54, 25, 1, 6, 'k').r(50, 25, 4, 3, 'r');
  });

/** Banca das Entradas. */
const stall = () =>
  paint(48, 40, (p) => {
    p.r(5, 12, 3, 28, 'k').r(6, 12, 1, 28, 'n').r(40, 12, 3, 28, 'k').r(41, 12, 1, 28, 'n');
    // toldo listrado
    p.r(1, 3, 46, 13, 'k');
    for (let i = 0; i < 11; i++) {
      const c = i % 2 ? 'w' : 'g';
      p.r(2 + i * 4, 4, 4, 9, c).r(3 + i * 4, 13, 2, 3, c);
    }
    p.r(2, 4, 44, 1, 'l');
    // fundo
    p.r(8, 16, 32, 10, '#3b5570');
    // balcão
    p.box(2, 25, 44, 15, 'n').r(3, 26, 42, 2, 't').r(3, 33, 42, 1, 'N').r(16, 28, 1, 11, 'N').r(31, 28, 1, 11, 'N');
    // moedas no balcão
    for (const [x, n] of [[10, 3], [17, 2], [32, 4]] as const) {
      for (let i = 0; i < n; i++) p.r(x, 23 - i * 2, 6, 2, 'k').r(x + 1, 23 - i * 2, 4, 1, 'y');
    }
    p.box(23, 17, 7, 8, 'D').r(24, 18, 5, 2, 'l').r(24, 21, 5, 1, 's').r(24, 23, 5, 1, 's');
  });

/** Torre da Carteira: um andar para cada ativo, de 1 a 4. */
const tower = (floors: number) => {
  const h = 22 + floors * 13;
  return paint(36, h, (p) => {
    // antena + bandeira
    p.r(17, 0, 2, 9, 'k').r(19, 1, 7, 4, 'k').r(19, 2, 6, 2, 'y');
    // topo
    p.r(8, 8, 20, 2, 'k').box(6, 9, 24, 6, 'B').r(7, 10, 22, 1, 'b');
    for (let f = 0; f < floors; f++) {
      const y = 14 + f * 13;
      p.box(4, y, 28, 14, 'b').r(5, y + 1, 2, 12, 'c').r(28, y + 1, 3, 12, 'B');
      for (const x of [9, 16, 23]) p.r(x, y + 4, 5, 6, 'k').r(x + 1, y + 5, 3, 4, (x + f) % 2 ? 'y' : 'c');
    }
    const g = 14 + floors * 13;
    p.box(2, g - 1, 32, 9, 's').r(3, g, 30, 1, 'w').r(13, g + 1, 10, 7, 'k').r(14, g + 2, 4, 6, 'c').r(19, g + 2, 3, 6, 'c');
  });
};

/** Lote vazio com placa: o que abre no modo avançado. */
const sign = () =>
  paint(40, 30, (p) => {
    p.r(7, 14, 3, 16, 'k').r(8, 14, 1, 16, 'n').r(30, 14, 3, 16, 'k').r(31, 14, 1, 16, 'n');
    p.box(1, 3, 38, 15, 't').r(2, 4, 36, 1, 'e').r(2, 16, 36, 1, 'n');
    p.r(18, 6, 4, 9, 'G').r(15, 9, 10, 3, 'G');
  });

/* ------------------------------------------------------------------ */
/* Plantas das metas                                                   */
/* ------------------------------------------------------------------ */

const soil = (p: Painter, w: number, h: number) =>
  p.r(1, h - 5, w - 2, 5, 'k').r(2, h - 4, w - 4, 3, 'N').r(4, h - 4, 3, 1, 'n').r(w - 9, h - 3, 4, 1, 'n');

const blob = (p: Painter, x: number, y: number, w: number, h: number) => {
  p.r(x + 2, y, w - 4, h, 'k').r(x, y + 2, w, h - 4, 'k').r(x + 1, y + 1, w - 2, h - 2, 'k');
  p.r(x + 2, y + 1, w - 4, h - 2, 'g').r(x + 1, y + 2, w - 2, h - 4, 'g');
  p.r(x + 2, y + h - 4, w - 4, 2, 'G').r(x + w - 4, y + 3, 2, h - 6, 'G');
  p.r(x + 3, y + 2, Math.max(2, w >> 2), 2, 'l').r(x + 2, y + 4, 2, 2, 'l');
};

/**
 * Seis estágios: 0 terra, 1 broto, 2 muda, 3 arbusto, 4 árvore, 5 árvore com
 * moedas (meta concluída).
 */
const PLANTS: ((p: Painter) => void)[] = [
  (p) => {
    soil(p, 28, 40);
    p.r(12, 34, 4, 2, 'k').r(13, 34, 2, 1, 'y');
  },
  (p) => {
    soil(p, 28, 40);
    p.r(13, 27, 2, 9, 'G').r(7, 24, 6, 4, 'k').r(8, 25, 5, 2, 'l').r(15, 22, 6, 4, 'k').r(15, 23, 5, 2, 'g');
  },
  (p) => {
    soil(p, 28, 40);
    p.r(13, 16, 2, 20, 'G');
    for (const [x, y, c] of [[6, 28, 'g'], [15, 25, 'l'], [6, 20, 'l'], [15, 17, 'g']] as const) {
      p.r(x, y, 7, 4, 'k').r(x + 1, y + 1, 5, 2, c);
    }
    p.r(11, 12, 6, 5, 'k').r(12, 13, 4, 3, 'l');
  },
  (p) => {
    soil(p, 28, 40);
    p.r(11, 29, 6, 7, 'k').r(12, 29, 4, 7, 'n');
    blob(p, 4, 13, 20, 18);
  },
  (p) => {
    soil(p, 28, 40);
    p.r(11, 24, 6, 12, 'k').r(12, 24, 4, 12, 'n').r(12, 24, 1, 12, 't');
    blob(p, 1, 9, 26, 17);
    blob(p, 6, 1, 16, 14);
    p.r(8, 10, 12, 4, 'g');
  },
  (p) => {
    soil(p, 28, 40);
    p.r(11, 24, 6, 12, 'k').r(12, 24, 4, 12, 'n').r(12, 24, 1, 12, 't');
    blob(p, 1, 9, 26, 17);
    blob(p, 6, 1, 16, 14);
    p.r(8, 10, 12, 4, 'g');
    for (const [x, y] of [[5, 14], [19, 13], [12, 18], [10, 5], [16, 8]] as const) {
      p.r(x, y, 4, 5, 'k').r(x, y + 1, 4, 3, 'y').r(x + 1, y, 2, 5, 'y').r(x + 1, y + 1, 1, 2, 'w');
    }
  },
];

export const PLANT_STAGES = ['Semente', 'Broto', 'Muda', 'Arbusto', 'Árvore', 'Colheita'] as const;

export function plantStage(progressPct: number): number {
  if (progressPct >= 100) return 5;
  if (progressPct >= 70) return 4;
  if (progressPct >= 40) return 3;
  if (progressPct >= 15) return 2;
  return progressPct > 0 ? 1 : 0;
}

/* ------------------------------------------------------------------ */
/* Robô assistente                                                     */
/* ------------------------------------------------------------------ */

const robot = (blink: boolean) =>
  paint(24, 28, (p) => {
    p.r(11, 2, 2, 4, 'k').r(10, 0, 4, 3, 'k').r(11, 1, 2, 1, 'y');
    p.r(2, 10, 2, 5, 'k').r(20, 10, 2, 5, 'k');
    p.box(3, 5, 18, 14, 'w').r(4, 17, 16, 1, 's').r(19, 6, 1, 12, 's');
    p.r(5, 8, 14, 8, 'k').r(6, 9, 12, 6, 'B');
    if (blink) p.r(8, 12, 3, 1, 'c').r(13, 12, 3, 1, 'c');
    else p.r(8, 10, 3, 3, 'c').r(13, 10, 3, 3, 'c').r(8, 10, 1, 1, 'w').r(13, 10, 1, 1, 'w');
    p.r(11, 14, 2, 1, 'c');
    p.box(6, 18, 12, 8, 'b').r(7, 19, 10, 1, 'c').r(10, 20, 4, 4, 'k').r(11, 21, 2, 2, 'y');
    p.r(3, 19, 3, 5, 'k').r(4, 20, 1, 3, 'w').r(18, 19, 3, 5, 'k').r(19, 20, 1, 3, 'w');
    p.r(7, 25, 4, 3, 'k').r(13, 25, 4, 3, 'k');
  });

/* ------------------------------------------------------------------ */
/* Céu e chão                                                          */
/* ------------------------------------------------------------------ */

const sun = () =>
  paint(22, 22, (p) => {
    p.r(10, 0, 2, 3, 'y').r(10, 19, 2, 3, 'y').r(0, 10, 3, 2, 'y').r(19, 10, 3, 2, 'y');
    p.r(3, 3, 2, 2, 'y').r(17, 3, 2, 2, 'y').r(3, 17, 2, 2, 'y').r(17, 17, 2, 2, 'y');
    p.r(7, 5, 8, 12, 'y').r(5, 7, 12, 8, 'y').r(6, 6, 10, 10, 'y').r(7, 6, 4, 2, 'w').r(6, 8, 2, 2, 'w');
    p.r(7, 16, 8, 1, 'Y').r(15, 7, 2, 8, 'Y');
  });

const moon = () =>
  paint(22, 22, (p) => {
    p.r(7, 3, 8, 16, '#f3ecd2').r(4, 6, 14, 10, '#f3ecd2').r(5, 4, 12, 14, '#f3ecd2');
    p.r(8, 7, 3, 3, '#d3cba9').r(12, 12, 4, 3, '#d3cba9').r(7, 14, 2, 2, '#d3cba9').r(16, 7, 2, 8, '#d3cba9');
  });

const cloud = (night: boolean) =>
  paint(40, 14, (p) => {
    const a = night ? '#43597a' : '#ffffff';
    const b = night ? '#34486a' : '#cfe3ee';
    p.r(10, 2, 12, 10, a).r(20, 0, 10, 12, a).r(4, 6, 32, 6, a).r(0, 8, 40, 4, a);
    p.r(4, 11, 32, 2, b).r(0, 10, 4, 2, b).r(26, 4, 4, 3, b);
  });

/** Faixa de colinas que se repete na horizontal. */
const hills = (night: boolean) =>
  paint(160, 40, (p) => {
    const far = night ? '#1f3f58' : '#8fcdb4';
    const near = night ? '#1c4a4d' : '#5fb583';
    const rim = night ? '#256060' : '#7fcb93';
    for (let x = 0; x < 160; x += 2) {
      const t = (x / 160) * Math.PI * 2;
      const hf = Math.round((22 + 9 * Math.sin(t) + 5 * Math.sin(t * 3 + 1)) / 2) * 2;
      p.r(x, 40 - hf, 2, hf, far);
    }
    for (let x = 0; x < 160; x += 2) {
      const t = (x / 160) * Math.PI * 2;
      const hn = Math.round((12 + 5 * Math.sin(t * 2 + 2) + 3 * Math.sin(t * 3)) / 2) * 2;
      p.r(x, 40 - hn, 2, hn, near).r(x, 40 - hn, 2, 2, rim);
    }
  });

const ground = (night: boolean) =>
  paint(64, 40, (p) => {
    const [grass, rim, tuft, path, pebble, edge] = night
      ? ['#1d5a45', '#2c7a58', '#174a3b', '#5b5560', '#4a4552', '#3b3744']
      : ['#5cb85a', '#8fd14f', '#3f9c4e', '#ecd3a2', '#d5b680', '#c29e66'];
    p.r(0, 0, 64, 40, grass).r(0, 0, 64, 2, rim);
    for (let i = 0; i < 64; i += 8) p.r(i + ((i / 8) % 3), 2, 3, 1, rim);
    for (const [x, y] of [[6, 7], [27, 5], [45, 8], [58, 5]] as const) p.r(x, y, 1, 2, tuft).r(x + 2, y, 1, 2, tuft).r(x + 1, y + 1, 1, 2, tuft);
    p.r(0, 12, 64, 28, path).r(0, 12, 64, 1, edge);
    for (const [x, y] of [[5, 17], [22, 24], [38, 16], [52, 28], [12, 34], [44, 36]] as const) p.r(x, y, 4, 2, pebble);
  });

const stars = () =>
  paint(120, 50, (p) => {
    for (const [x, y] of [[6, 8], [22, 20], [37, 5], [51, 28], [66, 12], [80, 34], [92, 6], [108, 22], [14, 40], [114, 44]] as const) {
      p.r(x, y, 1, 1, '#e8f2ff');
    }
    for (const [x, y] of [[44, 16], [100, 38]] as const) p.r(x, y - 1, 1, 3, '#ffe9a8').r(x - 1, y, 3, 1, '#ffe9a8');
  });

/* ------------------------------------------------------------------ */
/* API                                                                 */
/* ------------------------------------------------------------------ */

const towers = [1, 2, 3, 4].map((n) => lazy(() => tower(n)));
const plants = PLANTS.map((draw) => lazy(() => paint(28, 40, draw)));
const houses = {
  litMail: lazy(() => house(true, true)), lit: lazy(() => house(true, false)),
  darkMail: lazy(() => house(false, true)), dark: lazy(() => house(false, false)),
};

export const scene = {
  house: (lit: boolean, mail: boolean): PixelImage =>
    houses[lit ? (mail ? 'litMail' : 'lit') : (mail ? 'darkMail' : 'dark')](),
  tower: (floors: number): PixelImage => towers[Math.max(1, Math.min(4, floors)) - 1](),
  plant: (stage: number): PixelImage => plants[Math.max(0, Math.min(5, stage))](),
  stall: lazy(stall),
  sign: lazy(sign),
  robot: lazy(() => robot(false)),
  robotBlink: lazy(() => robot(true)),
  sun: lazy(sun),
  moon: lazy(moon),
  stars: lazy(stars),
  cloudDay: lazy(() => cloud(false)),
  cloudNight: lazy(() => cloud(true)),
  hillsDay: lazy(() => hills(false)),
  hillsNight: lazy(() => hills(true)),
  groundDay: lazy(() => ground(false)),
  groundNight: lazy(() => ground(true)),
};
