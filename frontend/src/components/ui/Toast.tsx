import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Icon } from '../pixel/Sprite';
import type { IconName } from '../../lib/pixel/icons';

type ToastKind = 'success' | 'error' | 'info';
interface Toast { id: number; kind: ToastKind; message: string }

const ICONS: Record<ToastKind, IconName> = { success: 'coin', error: 'flame', info: 'star' };

const ToastContext = createContext<{ notify: (kind: ToastKind, message: string) => void }>({
  notify: () => {},
});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const notify = useCallback((kind: ToastKind, message: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((toast) => toast.id !== id)), kind === 'error' ? 7000 : 4200);
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-[70] flex flex-col gap-2 w-max max-w-[calc(100vw-2rem)] sm:max-w-md"
        role="status"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div key={t.id} className="card modal-in !p-3 !pr-5 flex items-center gap-3" style={{ '--frame': '#1b2a41' } as React.CSSProperties}>
            <Icon name={ICONS[t.kind]} size={32} />
            <p className="font-semibold">{t.message}</p>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
