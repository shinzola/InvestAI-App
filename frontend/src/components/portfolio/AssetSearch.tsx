import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { portfolioApi } from '../../services/endpoints';
import { SkeletonRows } from '../ui/Card';
import { brl, Field, Input } from '../ui/Form';

export type AssetClass = 'ACAO' | 'FII';
export type FoundAsset = Awaited<ReturnType<typeof portfolioApi.searchAssets>>['data'][number];

/** Busca de ação ou fundo por ticker ou nome. */
export function AssetSearch({ assetClass, onPick }: { assetClass: AssetClass; onPick: (asset: FoundAsset) => void }) {
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const typed = text.trim();

  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(typed), 300);
    return () => window.clearTimeout(timer);
  }, [typed]);

  const search = useQuery({
    queryKey: ['market-asset-search', assetClass, term],
    queryFn: () => portfolioApi.searchAssets(term, assetClass).then((r) => r.data),
    enabled: term.length >= 2,
    staleTime: 60_000,
  });

  return (
    <div className="space-y-3">
      <Field label={assetClass === 'FII' ? 'Buscar fundo' : 'Buscar ação'}>
        <Input
          autoComplete="off"
          maxLength={60}
          value={text}
          placeholder={assetClass === 'FII' ? 'Ticker ou nome, como MXRF11' : 'Ticker ou nome, como PETR4'}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
        />
      </Field>
      {typed.length >= 2 && (
        search.isFetching || term !== typed ? <SkeletonRows rows={2} /> : search.isError ? (
          <p className="text-danger">Não consegui consultar o provedor de cotações. Tente de novo em instantes.</p>
        ) : !search.data?.length ? (
          <p className="text-muted">Nenhum ativo encontrado para “{typed}”.</p>
        ) : (
          <ul className="frame bg-card max-h-56 overflow-y-auto divide-y divide-line">
            {search.data.map((a) => (
              <li key={a.ticker}>
                <button type="button" className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-card-2" onClick={() => { setText(''); setTerm(''); onPick(a); }}>
                  <span className="font-semibold w-20 shrink-0">{a.ticker}</span>
                  <span className="flex-1 truncate text-sm text-muted">{a.name}{a.subType === 'fi-agro' ? ' (Fiagro)' : ''}</span>
                  <span className="num text-sm">{a.price == null ? 'Sem cotação' : brl(a.price)}</span>
                </button>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}
