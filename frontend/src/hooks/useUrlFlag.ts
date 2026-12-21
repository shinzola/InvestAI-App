import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/** Estado aberto/fechado guardado na URL, para abrir formulários por atalho. */
export function useUrlFlag(name: string): [boolean, (open: boolean) => void] {
  const [params, setParams] = useSearchParams();
  const set = useCallback((open: boolean) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (open) next.set(name, '1');
      else next.delete(name);
      return next;
    }, { replace: true });
  }, [name, setParams]);
  return [params.has(name), set];
}

/** Valor (por exemplo, a aba aberta) guardado na URL. */
export function useUrlValue<T extends string>(name: string, options: readonly T[]): [T, (v: T) => void] {
  const [params, setParams] = useSearchParams();
  const current = params.get(name) as T | null;
  const set = useCallback((v: T) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set(name, v);
      return next;
    }, { replace: true });
  }, [name, setParams]);
  return [current && options.includes(current) ? current : options[0], set];
}
