import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Close } from 'pixelarticons/react';
import { AssistantPanel } from './AssistantPanel';
import { useDialog } from '../ui/Form';

interface AssistantValue {
  /** Abre a gaveta; com texto, já envia a mensagem. */
  ask: (message?: string) => void;
}

const AssistantContext = createContext<AssistantValue>({ ask: () => {} });

export function AssistantProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const ref = useRef<HTMLElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDialog(ref, open, close);

  const ask = useCallback((text?: string) => {
    setMessage(text ?? null);
    setOpen(true);
  }, []);
  const value = useMemo(() => ({ ask }), [ask]);

  return (
    <AssistantContext.Provider value={value}>
      {children}
      {open && (
        <div className="overlay flex justify-end" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
          <aside
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label="Assistente"
            tabIndex={-1}
            className="sheet bg-card w-full sm:max-w-md h-dvh flex flex-col outline-none"
          >
            <header className="flex items-center gap-2 pl-5 pr-2 py-2 border-b-2 border-line">
              <h2 className="card-title flex-1">Assistente</h2>
              <Link to="/app/chat" className="btn-quiet" onClick={close}>Tela cheia</Link>
              <button type="button" className="btn-quiet" onClick={close} aria-label="Fechar"><Close aria-hidden /></button>
            </header>
            <div className="flex-1 min-h-0">
              <AssistantPanel initialMessage={message} onInitialSent={() => setMessage(null)} />
            </div>
          </aside>
        </div>
      )}
    </AssistantContext.Provider>
  );
}

export const useAssistant = () => useContext(AssistantContext);
