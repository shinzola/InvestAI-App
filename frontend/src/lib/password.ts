import { z } from 'zod';

/** As mesmas regras do backend (StrongPassword); lá é que elas valem de fato. */
export const PASSWORD_RULES: { label: string; test: (value: string) => boolean }[] = [
  { label: '8 caracteres ou mais', test: (v) => v.length >= 8 },
  { label: 'Uma letra', test: (v) => /\p{L}/u.test(v) },
  { label: 'Um número', test: (v) => /\d/.test(v) },
];

export const newPassword = z.string()
  .refine((v) => PASSWORD_RULES.every((r) => r.test(v)), 'A senha ainda não cumpre os requisitos')
  .refine((v) => new TextEncoder().encode(v).length <= 72, 'Use uma senha de até 72 caracteres');
