import type { AccessToken } from '../types';

/**
 * Sessão no navegador.
 *
 * O access token vive só na memória da página. Quem mantém a pessoa conectada entre
 * abas é um cookie HttpOnly, que o navegador descarta ao fechar. No localStorage fica
 * apenas o horário do último uso, para todas as abas concordarem sobre a inatividade.
 */
const KEY = 'investia:session';
const WRITE_EVERY_MS = 5_000;

interface Mark { at: number; idleMinutes: number }

let accessToken: string | null = null;
let renewAt = 0;
// mudou a sessão: uma renovação que ainda estava a caminho não vale mais
let generation = 0;

// versões anteriores guardavam os tokens aqui
localStorage.removeItem('investia:access');
localStorage.removeItem('investia:refresh');

function read(): Mark | null {
  try {
    const mark = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Mark | null;
    return mark && Number.isFinite(mark.at) && mark.idleMinutes > 0 ? mark : null;
  } catch {
    return null;
  }
}

export const session = {
  KEY,
  token: () => accessToken,
  generation: () => generation,
  /** Há uma sessão que talvez ainda valha? O servidor dá a palavra final. */
  exists: () => read() !== null,
  /** `fresh`: a pessoa acabou de entrar; senão é só uma renovação, que não conta como uso. */
  open({ accessToken: token, expiresInMinutes, idleMinutes }: AccessToken, fresh = false) {
    if (fresh) generation += 1;
    accessToken = token;
    renewAt = Date.now() + expiresInMinutes * 60_000 * 0.8;
    const at = fresh ? Date.now() : read()?.at ?? Date.now();
    localStorage.setItem(KEY, JSON.stringify({ at, idleMinutes }));
  },
  close() {
    accessToken = null;
    generation += 1;
    localStorage.removeItem(KEY);
  },
  touch() {
    const mark = read();
    if (mark && Date.now() - mark.at > WRITE_EVERY_MS) {
      localStorage.setItem(KEY, JSON.stringify({ ...mark, at: Date.now() }));
    }
  },
  /** Milissegundos até encerrar por inatividade. */
  remaining(): number {
    const mark = read();
    return mark ? mark.at + mark.idleMinutes * 60_000 - Date.now() : 0;
  },
  shouldRenew: () => accessToken !== null && Date.now() >= renewAt,
};
