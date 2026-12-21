import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'pixelarticons/react';
import { clsx } from 'clsx';
import { useExperience } from '../../hooks/useExperience';
import { useAssistant } from '../assistant/AssistantContext';
import { useDialog } from '../ui/Form';
import { Icon } from '../pixel/Sprite';
import type { IconName } from '../../lib/pixel/icons';
import { NAV, QUICK_ACTIONS } from './nav';

interface Option { id: string; label: string; hint: string; icon: IconName; run: () => void }

const normalize = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Um único campo para lançar, navegar ou pedir ao assistente. Qualquer frase
 * que não seja um atalho vai para o assistente.
 */
export function QuickLauncher({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const { isAdvanced } = useExperience();
  const { ask } = useAssistant();
  const navigate = useNavigate();
  useDialog(ref, open, onClose);

  useEffect(() => { if (open) { setQuery(''); setIndex(0); } }, [open]);

  const options = useMemo<Option[]>(() => {
    const q = normalize(query.trim());
    const match = (label: string, keywords = '') => !q || normalize(`${label} ${keywords}`).includes(q);
    const go = (to: string) => () => { onClose(); navigate(to); };
    const actions = QUICK_ACTIONS
      .filter((a) => (isAdvanced || !a.advancedOnly) && match(a.label, a.keywords))
      .map((a) => ({ id: a.id, label: a.label, hint: a.hint, icon: a.icon, run: go(a.to) }));
    const pages = q
      ? NAV.filter((n) => (isAdvanced || !n.advancedOnly) && match(n.label, n.keywords))
          .map((n) => ({ id: n.to.replace(/\W/g, '-'), label: `Ir para ${n.label}`, hint: 'Página', icon: n.icon, run: go(n.to) }))
      : [];
    const talk: Option = {
      id: 'assistente',
      label: q ? `“${query.trim()}”` : 'Falar com o assistente',
      hint: q ? 'Enviar ao assistente' : 'Escreva uma frase e ele registra',
      icon: 'robot',
      run: () => { onClose(); ask(query.trim() || undefined); },
    };
    // frases (com número ou três palavras) são pedidos: o assistente vem primeiro
    const sentence = /\d/.test(q) || q.split(/\s+/).length >= 3;
    return sentence ? [talk, ...actions, ...pages] : [...actions, ...pages, talk];
  }, [query, isAdvanced, navigate, onClose, ask]);

  if (!open) return null;
  const active = Math.min(index, options.length - 1);

  return (
    <div
      className="overlay flex items-start justify-center p-3 pt-[12vh]"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="Lançar ou buscar"
        tabIndex={-1}
        className="card modal-in !p-0 w-full max-w-xl outline-none"
        style={{ '--frame': '#1b2a41' } as CSSProperties}
      >
        <div className="flex items-center gap-3 px-4 border-b-2 border-line">
          <Search aria-hidden className="text-muted shrink-0" />
          <input
            data-autofocus
            role="combobox"
            aria-expanded="true"
            aria-controls="lancar-opcoes"
            aria-activedescendant={`op-${options[active].id}`}
            aria-label="O que você quer fazer?"
            className="w-full bg-transparent py-4 text-lg !outline-none placeholder:text-muted"
            placeholder="Gastei 45,90 no mercado"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setIndex(0); }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setIndex((active + 1) % options.length); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setIndex((active - 1 + options.length) % options.length); }
              if (e.key === 'Enter') { e.preventDefault(); options[active].run(); }
            }}
          />
        </div>
        <ul id="lancar-opcoes" role="listbox" aria-label="Opções" className="p-2 max-h-[55vh] overflow-y-auto">
          {options.map((o, i) => (
            <li
              key={o.id}
              id={`op-${o.id}`}
              role="option"
              aria-selected={i === active}
              className={clsx('flex items-center gap-3 px-3 py-2 cursor-pointer', i === active && 'bg-coin text-coin-ink')}
              onMouseMove={() => setIndex(i)}
              onClick={o.run}
            >
              <Icon name={o.icon} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold truncate">{o.label}</span>
                <span className={clsx('block text-sm', i !== active && 'text-muted')}>{o.hint}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="hidden sm:block border-t-2 border-line px-4 py-2 text-sm text-muted">
          Setas para escolher, Enter para abrir, Esc para fechar.
        </p>
      </div>
    </div>
  );
}
