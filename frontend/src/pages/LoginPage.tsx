import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Field, Input } from '../components/ui/Form';
import { PasswordInput } from '../components/ui/PasswordInput';
import { problemDetailMessage } from '../services/api';

const schema = z.object({
  email: z.string().trim().email('E-mail inválido').max(255),
  password: z.string().min(1, 'Informe a senha'),
});

export function LoginPage() {
  const { login, notice } = useAuth();
  const [failure, setFailure] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (data) => {
    setFailure(null);
    try {
      await login(data.email, data.password);
    } catch (error) {
      setFailure(problemDetailMessage(error));
    }
  });

  return (
    <AuthLayout message="Bom te ver de novo. Suas plantas sentiram falta de água.">
      <h1 className="display text-4xl mb-6">Entrar na sua vila</h1>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field label="E-mail" error={errors.email?.message}>
          <Input type="email" autoComplete="email" placeholder="voce@email.com" {...register('email')} />
        </Field>
        <Field label="Senha" error={errors.password?.message}>
          <PasswordInput autoComplete="current-password" {...register('password')} />
        </Field>
        {notice && !failure && <p role="status" className="panel">{notice}</p>}
        {failure && <p role="alert" className="bg-danger-soft text-danger font-semibold px-3 py-2">{failure}</p>}
        <button className="btn-primary w-[calc(100%-4px)] !min-h-12" disabled={isSubmitting}>{isSubmitting ? 'Entrando…' : 'Entrar'}</button>
      </form>
      <p className="mt-6">Não tem conta? <Link to="/register" className="link">Criar conta</Link></p>
    </AuthLayout>
  );
}
