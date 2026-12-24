const read = (value: string | undefined) => value?.trim() || undefined;

/** Quem mantém esta instalação. Vem do .env e só aparece na tela quando preenchido. */
export const OPERATOR = {
  name: read(import.meta.env.VITE_OPERATOR_NAME),
  document: read(import.meta.env.VITE_OPERATOR_DOCUMENT),
  address: read(import.meta.env.VITE_OPERATOR_ADDRESS),
  contact: read(import.meta.env.VITE_PRIVACY_CONTACT),
};
