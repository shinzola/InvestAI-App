import { forwardRef, useState } from 'react';
import { Check, Eye, EyeOff } from 'pixelarticons/react';
import { clsx } from 'clsx';
import { PASSWORD_RULES } from '../../lib/password';
import { Input } from './Form';

/** Campo de senha com botão para conferir o que foi digitado. */
export const PasswordInput = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function PasswordInput(props, ref) {
    const [visible, setVisible] = useState(false);
    const Icon = visible ? EyeOff : Eye;
    return (
      <div className="relative">
        <Input ref={ref} maxLength={72} autoCapitalize="none" spellCheck={false} {...props} type={visible ? 'text' : 'password'} className="!pr-12" />
        <button
          type="button"
          className="absolute inset-y-0 right-0 w-11 grid place-items-center text-muted hover:text-content"
          aria-label={visible ? 'Esconder senha' : 'Mostrar senha'}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          <Icon width={24} height={24} aria-hidden />
        </button>
      </div>
    );
  },
);

/** Requisitos da senha nova, marcados conforme a pessoa digita. */
export function PasswordRules({ value }: { value: string }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Requisitos da senha">
      {PASSWORD_RULES.map((rule) => {
        const ok = rule.test(value);
        return (
          <li key={rule.label} className={clsx('flex items-center gap-1', ok ? 'text-success font-semibold' : 'text-muted')}>
            {ok ? <Check width={16} height={16} aria-hidden /> : <span className="w-4 text-center" aria-hidden>·</span>}
            {rule.label}<span className="sr-only">{ok ? ': cumprido' : ': falta'}</span>
          </li>
        );
      })}
    </ul>
  );
}
