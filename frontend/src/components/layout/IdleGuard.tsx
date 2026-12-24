import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { refreshSession } from '../../services/api';
import { session } from '../../services/session';
import { Modal } from '../ui/Form';

const WARN_MS = 60_000;
const ACTIVITY = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;

/** Encerra a sessão de quem parou de usar a tela, avisando um minuto antes. */
export function IdleGuard() {
  const { expire } = useAuth();
  const [seconds, setSeconds] = useState<number | null>(null);

  useEffect(() => {
    const check = () => {
      const left = session.remaining();
      if (left <= 0) return expire();
      setSeconds(left <= WARN_MS ? Math.ceil(left / 1000) : null);
      // quem lê ou digita sem chamar o servidor também mantém a sessão
      if (session.shouldRenew()) void refreshSession().catch(() => {});
    };
    const onActivity = () => {
      // ao voltar de uma suspensão, o primeiro toque não pode reviver a sessão vencida
      if (session.remaining() <= 0) return expire();
      session.touch();
    };
    const timer = window.setInterval(check, 1000);
    ACTIVITY.forEach((e) => window.addEventListener(e, onActivity, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      ACTIVITY.forEach((e) => window.removeEventListener(e, onActivity, { capture: true }));
      document.removeEventListener('visibilitychange', check);
    };
  }, [expire]);

  return (
    <Modal open={seconds !== null} title="Ainda está aí?" onClose={() => session.touch()}>
      <p>Por segurança, sua sessão termina em <strong className="num">{seconds} s</strong> se você não mexer na tela.</p>
      <div className="mt-5 flex justify-end">
        <button type="button" className="btn-primary" data-autofocus onClick={() => session.touch()}>Continuar conectado</button>
      </div>
    </Modal>
  );
}
