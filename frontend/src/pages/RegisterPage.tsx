import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'pixelarticons/react';
import { useAuth } from '../contexts/AuthContext';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Field, Input, Select, Switch } from '../components/ui/Form';
import { PasswordInput, PasswordRules } from '../components/ui/PasswordInput';
import { newPassword } from '../lib/password';
import { Icon, Sprite } from '../components/pixel/Sprite';
import { scene } from '../lib/pixel/scene';
import { problemDetailMessage } from '../services/api';

function isAdult(date: string): boolean {
  const limit = new Date();
  limit.setFullYear(limit.getFullYear() - 18);
  const born = new Date(`${date}T00:00:00`);
  return born <= limit && born.getFullYear() >= 1900;
}

const schema = z.object({
  fullName: z.string().trim().min(3, 'Informe seu nome').max(160, 'Nome muito longo'),
  email: z.string().trim().email('E-mail inválido').max(255, 'E-mail muito longo'),
  password: newPassword,
  confirmPassword: z.string(),
  experienceLevel: z.enum(['BASIC', 'ADVANCED']),
  phone: z.string().regex(/^[0-9+() .-]{0,32}$/, 'Use só números, espaços e + ( ) -').optional().or(z.literal('')),
  birthDate: z.string().min(1, 'Informe sua data de nascimento').refine((v) => !v || isAdult(v), 'É preciso ter 18 anos ou mais'),
  country: z.string().optional().or(z.literal('')),
  investorProfile: z.enum(['CONSERVADOR', 'MODERADO', 'ARROJADO']).optional(),
  desiredMonthlyIncome: z.string().refine((v) => !v || (Number(v) >= 0 && Number(v) <= 1e9), 'Valor fora do limite').optional(),
  marketingOptIn: z.boolean().optional(),
  acceptTerms: z.boolean().refine((v) => v, 'É necessário aceitar os termos'),
}).refine((v) => v.password === v.confirmPassword, { path: ['confirmPassword'], message: 'As senhas não são iguais' });

type FormValues = z.infer<typeof schema>;

const STEPS: { title: string; message: string; fields: (keyof FormValues)[] }[] = [
  { title: 'Crie sua conta', message: 'Leva menos de um minuto. Eu cuido do terreno.', fields: ['fullName', 'email', 'password', 'confirmPassword'] },
  { title: 'Como você quer usar?', message: 'Pode trocar depois em Ajustes, sem perder nada.', fields: ['experienceLevel'] },
  { title: 'Para terminar', message: 'Só o nascimento e o aceite dos termos são obrigatórios.', fields: ['phone', 'birthDate', 'country', 'investorProfile', 'desiredMonthlyIncome', 'acceptTerms'] },
];

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const [step, setStep] = useState(0);
  const [failure, setFailure] = useState<string | null>(null);
  const { register, handleSubmit, setValue, trigger, watch, formState: { errors, isSubmitting } } =
    useForm<FormValues>({
      resolver: zodResolver(schema),
      defaultValues: { country: 'BR', investorProfile: 'MODERADO', birthDate: '', experienceLevel: 'BASIC', marketingOptIn: false, acceptTerms: false },
    });

  const mode = watch('experienceLevel');
  const last = step === STEPS.length - 1;

  const create = handleSubmit(async (data) => {
    setFailure(null);
    try {
      await registerUser({
        fullName: data.fullName,
        email: data.email,
        password: data.password,
        acceptTerms: data.acceptTerms,
        experienceLevel: data.experienceLevel,
        phone: data.phone || undefined,
        birthDate: data.birthDate,
        country: data.country || undefined,
        investorProfile: data.investorProfile,
        desiredMonthlyIncome: data.desiredMonthlyIncome ? Number(data.desiredMonthlyIncome) : undefined,
        marketingOptIn: data.marketingOptIn,
      });
    } catch (error) {
      setFailure(problemDetailMessage(error));
    }
  });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (last) return create();
    if (await trigger(STEPS[step].fields, { shouldFocus: true })) setStep(step + 1);
  };

  return (
    <AuthLayout message={STEPS[step].message}>
      <div className="flex items-end gap-3 mb-6">
        <Sprite key={step} image={scene.plant([1, 2, 4][step])} scale={2} className="sprout-in" />
        <div>
          <p className="text-sm text-muted">Passo {step + 1} de {STEPS.length}</p>
          <h1 className="display text-4xl">{STEPS[step].title}</h1>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {step === 0 && (
          <>
            <Field label="Nome completo" error={errors.fullName?.message}>
              <Input autoComplete="name" {...register('fullName')} />
            </Field>
            <Field label="E-mail" error={errors.email?.message}>
              <Input type="email" autoComplete="email" placeholder="voce@email.com" {...register('email')} />
            </Field>
            <Field label="Senha" error={errors.password?.message}>
              <PasswordInput autoComplete="new-password" {...register('password')} />
            </Field>
            <PasswordRules value={watch('password') ?? ''} />
            <Field label="Repita a senha" error={errors.confirmPassword?.message}>
              <PasswordInput autoComplete="new-password" {...register('confirmPassword')} />
            </Field>
          </>
        )}

        {step === 1 && (
          <div className="space-y-3">
            {([
              { id: 'BASIC', icon: 'coin', title: 'Controle de gastos', text: 'Registre entradas e planeje o mês. Simples e direto.' },
              { id: 'ADVANCED', icon: 'sprout', title: 'Gastos e investimentos', text: 'Divida os gastos, crie metas e invista as sobras.' },
            ] as const).map((opt) => (
              <button key={opt.id} type="button" aria-pressed={mode === opt.id} onClick={() => setValue('experienceLevel', opt.id)} className="choice !p-4 w-[calc(100%-4px)] flex items-center gap-4">
                <Icon name={opt.icon} size={48} />
                <span><span className="block font-semibold">{opt.title}</span><span className="block text-sm text-muted">{opt.text}</span></span>
              </button>
            ))}
          </div>
        )}

        {last && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Telefone" error={errors.phone?.message}><Input type="tel" autoComplete="tel" placeholder="(11) 90000-0000" {...register('phone')} /></Field>
              <Field label="Nascimento (obrigatório)" error={errors.birthDate?.message} hint="O InvestIA é para maiores de 18 anos"><Input type="date" required autoComplete="bday" {...register('birthDate')} /></Field>
              <Field label="País">
                <Select {...register('country')}>
                  <option value="BR">Brasil</option>
                  <option value="PT">Portugal</option>
                  <option value="US">Estados Unidos</option>
                  <option value="">Outro</option>
                </Select>
              </Field>
              <Field label="Perfil de investidor">
                <Select {...register('investorProfile')}>
                  <option value="CONSERVADOR">Conservador</option>
                  <option value="MODERADO">Moderado</option>
                  <option value="ARROJADO">Arrojado</option>
                </Select>
              </Field>
            </div>
            <Field label="Renda mensal desejada (R$)" error={errors.desiredMonthlyIncome?.message} hint="Quanto você gostaria de receber por mês vivendo de renda">
              <Input type="number" min={0} step="0.01" placeholder="0,00" {...register('desiredMonthlyIncome')} />
            </Field>
            <div className="space-y-3 pt-1">
              <Switch label="Li e aceito os termos de uso e a política de privacidade" {...register('acceptTerms')} />
              <p className="text-sm">
                Leia antes: <Link to="/termos" target="_blank" rel="noopener" className="link">termos de uso</Link> e{' '}
                <Link to="/privacidade" target="_blank" rel="noopener" className="link">política de privacidade</Link>.
              </p>
              {errors.acceptTerms && <p role="alert" className="text-sm font-semibold text-danger">{errors.acceptTerms.message}</p>}
              <Switch label="Quero receber novidades e dicas por e-mail" {...register('marketingOptIn')} />
            </div>
          </>
        )}

        {failure && <p role="alert" className="bg-danger-soft text-danger font-semibold px-3 py-2">{failure}</p>}

        <div className="flex gap-2 pt-2">
          {step > 0 && <button type="button" className="btn !min-h-12" onClick={() => setStep(step - 1)}><ArrowLeft aria-hidden /> Voltar</button>}
          <button className="btn-primary flex-1 !min-h-12" disabled={isSubmitting}>
            {isSubmitting ? 'Criando…' : last ? 'Criar conta' : <>Continuar <ArrowRight aria-hidden /></>}
          </button>
        </div>
      </form>
      <p className="mt-6">Já tem conta? <Link to="/login" className="link">Entrar</Link></p>
    </AuthLayout>
  );
}
