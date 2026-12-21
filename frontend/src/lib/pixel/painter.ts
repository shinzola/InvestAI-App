/**
 * Pintor de pixel art.
 *
 * Os sprites são descritos em código (grades de texto ou retângulos) e viram
 * PNG em memória uma única vez. Um pixel do sprite = um pixel da imagem; quem
 * exibe amplia com `image-rendering: pixelated`.
 */

export const PALETTE: Record<string, string> = {
  k: '#1b2a41', // contorno
  w: '#ffffff',
  s: '#cfdce6',
  d: '#7e93a8',
  D: '#4d6078',
  g: '#3fa34d',
  G: '#22694a',
  l: '#8fd14f',
  y: '#ffc53d',
  Y: '#d98a1f',
  o: '#f07f3c',
  r: '#e0454f',
  R: '#a62b45',
  b: '#3f8fe0',
  B: '#23549b',
  c: '#9be0f2',
  n: '#9a5f3c',
  N: '#6a3d2e',
  t: '#e8b98a',
  e: '#f8e2bd',
  p: '#8a63d2',
  P: '#f49ab2',
};

export interface PixelImage {
  w: number;
  h: number;
  url: string;
}

export class Painter {
  readonly ctx: CanvasRenderingContext2D;
  private readonly canvas: HTMLCanvasElement;

  constructor(readonly w: number, readonly h: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d')!;
  }

  /** Retângulo cheio. A cor é uma letra da paleta ou um hexadecimal. */
  r(x: number, y: number, w: number, h: number, color: string) {
    this.ctx.fillStyle = PALETTE[color] ?? color;
    this.ctx.fillRect(x, y, w, h);
    return this;
  }

  /** Caixa com contorno de 1px. */
  box(x: number, y: number, w: number, h: number, fill: string, line = 'k') {
    return this.r(x, y, w, h, line).r(x + 1, y + 1, w - 2, h - 2, fill);
  }

  /** Estampa uma grade de texto; "." é transparente. */
  grid(rows: string[], ox = 0, oy = 0) {
    rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        if (ch !== '.' && ch !== ' ') this.r(ox + x, oy + y, 1, 1, ch);
      });
    });
    return this;
  }

  done(): PixelImage {
    return { w: this.w, h: this.h, url: this.canvas.toDataURL() };
  }
}

/** Cria o sprite só no primeiro uso e guarda o resultado. */
export function lazy<T>(make: () => T): () => T {
  let value: T | undefined;
  return () => (value ??= make());
}

export function paint(w: number, h: number, draw: (p: Painter) => void): PixelImage {
  const p = new Painter(w, h);
  draw(p);
  return p.done();
}
