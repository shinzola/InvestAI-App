import { clsx } from 'clsx';
import { Close } from 'pixelarticons/react';
import {
  cloneElement, forwardRef, isValidElement, useEffect, useId, useRef, useState,
  type ReactElement, type ReactNode, type RefObject,
} from 'react';

/** Associa o rótulo (e o erro) ao primeiro campo filho. */
export function Field({ label, error, hint, children }: {
  label: string; error?: string; hint?: string; children: ReactNode;
}) {
  const id = useId();
  const list = Array.isArray(children) ? children : [children];
  const describedBy = error ? `${id}-e` : hint ? `${id}-h` : undefined;
  let linked = false;
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      {list.map((child, i) => {
        if (!linked && isValidElement(child)) {
          linked = true;
          return cloneElement(child as ReactElement<Record<string, unknown>>, {
            key: i, id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined,
          });
        }
        return child;
      })}
      {hint && !error && <p id={`${id}-h`} className="text-sm text-muted mt-1">{hint}</p>}
      {error && <p id={`${id}-e`} className="text-sm text-danger font-semibold mt-1">{error}</p>}
    </div>
  );
}

/**
 * forwardRef é obrigatório: o register() do react-hook-form devolve um `ref`
 * e, sem repasse ao elemento nativo, o RHF não lê o valor e valida como vazio.
 */
export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    // Limites iguais aos do servidor; cada campo pode definir o seu.
    const limits = props.type === 'number' ? { max: 999_999_999_999 } : props.type === 'date' ? { max: '2100-12-31' } : { maxLength: 255 };
    return <input ref={ref} className={clsx('input', className)} {...limits} {...props} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, ...props }, ref) {
    return <select ref={ref} className={clsx('input', className)} {...props} />;
  },
);

/**
 * Switch com input nativo oculto: o `register()` do react-hook-form continua
 * lendo `checked` normalmente, e o foco/teclado seguem acessíveis.
 */
export const Switch = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & {
  label?: ReactNode;
  description?: ReactNode;
}>(function Switch({ className, label, description, ...props }, ref) {
  return (
    <label className={clsx('switch-row', className)}>
      <input ref={ref} type="checkbox" role="switch" className="switch-input" {...props} />
      <span className="switch" aria-hidden="true"><span className="switch-thumb" /></span>
      {(label || description) && (
        <span className="leading-snug">
          {label && <span className="block">{label}</span>}
          {description && <span className="block text-sm text-muted">{description}</span>}
        </span>
      )}
    </label>
  );
});

/**
 * Controle deslizante. Com `editable`, o valor também pode ser digitado e
 * passar do limite da barra.
 */
export function Slider({ label, value, min, max, step, format, onChange, editable }: {
  editable?: boolean;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  const id = useId();
  const fill = ((Math.min(max, Math.max(min, value)) - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold">{label}</label>
        {editable ? (
          <input
            type="number"
            className="input !w-28 !h-9 text-right num"
            aria-label={`${label}, digitar valor`}
            min={min}
            step="any"
            value={String(value)}
            onChange={(e) => onChange(Math.max(min, Number(e.target.value) || 0))}
          />
        ) : <output htmlFor={id} className="figure text-xl">{format(value)}</output>}
      </div>
      <input
        id={id}
        type="range"
        className="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        style={{ '--fill': `${fill}%` } as React.CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function Segments<T extends string>({ label, value, options, onChange, className }: {
  label: string;
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={clsx('segments', className)} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className="segment" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Botão que pede confirmação no próprio lugar antes de executar. */
export function ConfirmButton({ label, confirmLabel = 'Remover?', onConfirm, children, disabled }: {
  label: string;
  confirmLabel?: string;
  onConfirm: () => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), 3500);
    return () => window.clearTimeout(timer);
  }, [armed]);
  return (
    <button
      type="button"
      disabled={disabled}
      className={clsx('btn-quiet', armed && '!bg-danger-soft !text-danger')}
      aria-label={armed ? `Confirmar: ${label}` : label}
      title={label}
      onBlur={() => setArmed(false)}
      onClick={() => {
        if (armed) onConfirm();
        setArmed(!armed);
      }}
    >
      {armed ? confirmLabel : children}
    </button>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])';

/** Esc fecha, Tab circula dentro, e o foco volta para quem abriu. */
export function useDialog(ref: RefObject<HTMLElement>, open: boolean, onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const el = ref.current;
    if (!open || !el) return;
    const opener = document.activeElement as HTMLElement | null;
    const first = el.querySelector<HTMLElement>('[data-autofocus], form input, form select, form textarea') ?? el;
    first.focus();
    const { overflow, paddingRight } = document.body.style;
    // ocupa o lugar da barra de rolagem escondida para a página não pular
    const bar = window.innerWidth - document.documentElement.clientWidth;
    if (bar > 0) document.body.style.paddingRight = `${bar}px`;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close.current();
      }
      if (e.key !== 'Tab') return;
      const nodes = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.offsetParent !== null);
      if (!nodes.length) return;
      const edge = e.shiftKey ? nodes[0] : nodes[nodes.length - 1];
      if (document.activeElement === edge || !el.contains(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? nodes[nodes.length - 1] : nodes[0]).focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
      opener?.focus?.();
    };
  }, [ref, open]);
}

export function Modal({ open, title, onClose, children, wide }: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, open, onClose);
  if (!open) return null;
  return (
    <div
      className="overlay flex items-end sm:items-center justify-center sm:p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={clsx('card modal-in !p-0 w-full max-h-[92dvh] flex flex-col outline-none', wide ? 'max-w-2xl' : 'max-w-lg')}
        style={{ '--frame': '#1b2a41' } as React.CSSProperties}
      >
        <header className="flex items-center justify-between gap-3 pl-5 pr-2 py-2 border-b-2 border-line">
          <h2 className="card-title first-letter:uppercase">{title}</h2>
          <button type="button" className="btn-quiet" onClick={onClose} aria-label="Fechar"><Close aria-hidden /></button>
        </header>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Valor em reais. `signed` colore ganho e perda; sem ele o valor é neutro. */
export function Money({ value, signed, className }: { value: number; signed?: boolean; className?: string }) {
  return (
    <span className={clsx('num whitespace-nowrap', value < 0 ? 'text-danger' : signed && value > 0 && 'text-success', className)}>
      {brl(value)}
    </span>
  );
}
