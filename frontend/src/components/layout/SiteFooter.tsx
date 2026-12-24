import { Link } from 'react-router-dom';
import { OPERATOR } from '../../lib/operator';
import { Icon } from '../pixel/Sprite';

export function LegalLinks({ className }: { className: string }) {
  return (
    <>
      <Link to="/privacidade" className={className}>Privacidade</Link>
      <Link to="/termos" className={className}>Termos</Link>
      <Link to="/acessibilidade" className={className}>Acessibilidade</Link>
    </>
  );
}

/** Rodapé das páginas públicas, com a identificação do fornecedor (Decreto 7.962/2013, art. 2º). */
export function SiteFooter() {
  const { name, document, address, contact } = OPERATOR;
  const link = 'hover:text-white';
  return (
    <footer className="rail border-t-2 border-white/10">
      <div className="mx-auto max-w-6xl px-4 py-6 text-sm space-y-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link to="/" className="flex items-center gap-2 font-semibold text-white"><Icon name="logo" size={24} /> InvestIA</Link>
          <a href="/#precos" className={link}>Preços</a>
          <a href="/#duvidas" className={link}>Dúvidas</a>
          <LegalLinks className={link} />
          <a href="/licencas.txt" className={link}>Licenças</a>
          <span className="sm:ml-auto">© {new Date().getFullYear()} InvestIA, feito no Brasil</span>
        </div>
        {(name || document || address || contact) && (
          <address className="not-italic flex flex-wrap gap-x-6 gap-y-1">
            {name && <span>{name}</span>}
            {document && <span>{document}</span>}
            {address && <span>{address}</span>}
            {contact && <span>Contato: {contact.includes('@') ? <a className="underline hover:text-white" href={`mailto:${contact}`}>{contact}</a> : contact}</span>}
          </address>
        )}
      </div>
    </footer>
  );
}
