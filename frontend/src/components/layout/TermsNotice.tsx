import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { problemDetailMessage } from '../../services/api';
import { usersApi } from '../../services/endpoints';
import { useToast } from '../ui/Toast';

/** Aparece para quem aceitou uma versão anterior dos termos, até aceitar a atual. */
export function TermsNotice() {
  const { profile, refreshProfile } = useAuth();
  const { notify } = useToast();
  const accept = useMutation({
    mutationFn: () => usersApi.acceptTerms(),
    onSuccess: () => { notify('success', 'Aceite registrado'); void refreshProfile(); },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });
  if (!profile?.termsPending) return null;
  return (
    <section aria-label="Termos atualizados" className="card mb-5 flex flex-wrap items-center gap-4">
      <p className="flex-1 min-w-56">
        <strong>Atualizamos os <Link to="/termos" target="_blank" rel="noopener" className="link">termos de uso</Link> e a{' '}
        <Link to="/privacidade" target="_blank" rel="noopener" className="link">política de privacidade</Link>.</strong>{' '}
        Agora guardamos os registros de acesso por 6 meses, como a lei exige, e explicamos melhor os planos e a idade mínima.
      </p>
      <button type="button" className="btn-primary" onClick={() => accept.mutate()} disabled={accept.isPending}>
        {accept.isPending ? 'Registrando…' : 'Li, aceito e tenho 18 anos ou mais'}
      </button>
    </section>
  );
}
