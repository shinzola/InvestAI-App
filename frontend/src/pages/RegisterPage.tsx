import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'pixelarticons/react';
import { useAuth } from '../contexts/AuthContext';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Field, Input, Select, Switch } from '../components/ui/Form';
import { Icon, Sprite } from '../components/pixel/Sprite';
import { scene } from '../lib/pixel/scene';
import { problemDetailMessage } from '../services/api';

const schema = z.object({
  fullName: z.string().min(3, 'Informe seu nome'),
  email: z.string().email('E-mail inválido'),
  password: z.string().min(8, 'Mínimo de 8 caracteres'),
  experienceLevel: z.enum(['BASIC', 'ADVANCED']),
  phone: z.string().max(32, 'Telefone muito longo').optional().or(z.literal('')),
  birthDate: z.string().optional().or(z.literal('')),
  country: z.string().optional().or(z.literal('')),
  investorProfile: z.enum(['CONSERVADOR', 'MODERADO', 'ARROJADO']).optional(),
  desiredMonthlyIncome: z.string().optional().or(z.literal('')),
  marketingOptIn: z.boolean().optional(),
  acceptTerms: z.literal(true, { message: 'É necessário aceitar os termos' }),
});

type FormValues = z.infer<typeof schema>;

const STEPS: { title: string; message: string; fields: (keyof FormValues)[] }[] = [
  { title: 'Crie sua conta', message: 'Leva menos de um minuto. Eu cuido do terreno.', fields: ['fullName', 'email', 'password'] },
  { title: 'Como você quer usar?', message: 'Pode trocar depois em Ajustes, sem perder nada.', fields: ['experienceLevel'] },
  { title: 'Para terminar', message: 'Tudo aqui é opcional, menos aceitar os termos.', fields: ['phone', 'birthDate', 'country', 'investorProfile', 'desiredMonthlyIncome', 'acceptTerms'] },
];

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const [step, setStep] = useState(0);
  const [failure, setFailure] = useState<string | null>(null);
  const { register, handleSubmit, setValue, trigger, watch, formState: { errors, isSubmitting } } =
    useForm<FormValues>({
      resolver: zodResolver(schema),
      defaultValues: { country: 'BR', investorProfile: 'MODERADO', experienceLevel: 'BASIC', marketingOptIn: false },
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
        birthDate: data.birthDate || undefined,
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
            <Field label="Senha" error={errors.password?.message} hint="Pelo menos 8 caracteres">
              <Input type="password" autoComplete="new-password" {...register('password')} />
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
              <Field label="Nascimento" error={errors.birthDate?.message}><Input type="date" autoComplete="bday" {...register('birthDate')} /></Field>
              <Field label="País">
                <Select {...register('country')}>
                  <option value="BR">Brasil</option>
                  <option value="PT">Portugal</option>
                  <option value="US">Estados Unidos</option>
                  <option value="OTHER">Outro</option>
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
            <Field label="Renda mensal desejada (R$)" hint="Quanto você gostaria de receber por mês vivendo de renda">
              <Input type="number" min={0} step="0.01" placeholder="0,00" {...register('desiredMonthlyIncome')} />
            </Field>
            <div className="space-y-3 pt-1">
              <Switch label="Aceito os termos de uso e a política de privacidade (LGPD)" {...register('acceptTerms')} />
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
