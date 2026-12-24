import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Attachment, Check, Send, Trash } from 'pixelarticons/react';
import { clsx } from 'clsx';
import { chatApi, type ChatEntry, type InvoiceImport } from '../../services/endpoints';
import { brl, ConfirmButton } from '../ui/Form';
import { Icon, Sprite } from '../pixel/Sprite';
import { scene } from '../../lib/pixel/scene';
import { coinPop } from '../../lib/coinPop';

const SUGGESTIONS = [
  'Gastei 45,90 no mercado hoje',
  'Recebi 3.200 de salário',
  'Planeje 120 de internet para 10/12',
  'Como posso economizar este mês?',
  'Quanto sobrou para aportar?',
  'Aportar 300 na reserva de emergência',
];

const TOOL_LABELS: Record<string, string> = {
  create_income: 'Entrada registrada',
  create_expense: 'Despesa registrada',
  create_planned_expense: 'Gasto planejado',
  mark_planned_paid: 'Conta quitada',
  create_goal: 'Meta criada',
  contribute_goal: 'Aporte na meta',
  summary: 'Resumo do mês',
  list_accounts: 'Contas',
  list_planning: 'Planejamento',
  list_goals: 'Metas',
  savings_tips: 'Dicas de economia',
};

const HISTORY = ['chat-history'];

/** Conversa com o assistente. A gaveta e a página usam o mesmo histórico. */
export function AssistantPanel({ initialMessage, onInitialSent }: {
  initialMessage?: string | null;
  onInitialSent?: () => void;
}) {
  const qc = useQueryClient();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<InvoiceImport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [usedLlm, setUsedLlm] = useState<boolean | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const sendButton = useRef<HTMLButtonElement>(null);

  const history = useQuery({ queryKey: HISTORY, queryFn: () => chatApi.history().then((r) => r.data) });
  const entries = history.data ?? [];

  useEffect(() => {
    const el = scroller.current;
    el?.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [entries.length, sending, importResult]);

  const push = (entry: ChatEntry) =>
    qc.setQueryData<ChatEntry[]>(HISTORY, (prev) => [...(prev ?? []), entry]);

  /** Atualiza as telas abertas: o assistente altera dados reais. */
  const refreshData = () =>
    qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== HISTORY[0] });

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || sending) return;
    setInput('');
    setError(null);
    setSending(true);
    // histórico ainda chegando sobrescreveria a mensagem: espera a busca em andamento
    if (qc.isFetching({ queryKey: HISTORY })) await history.refetch({ cancelRefetch: false });
    push({ id: `local-${Date.now()}`, role: 'USER', content: message, actions: [], createdAt: new Date().toISOString() });
    try {
      const { data } = await chatApi.send(message);
      setUsedLlm(data.usedLlm);
      push({ id: `reply-${Date.now()}`, role: 'ASSISTANT', content: data.answer, actions: data.actions, createdAt: new Date().toISOString() });
      if (data.actions.length) {
        coinPop(sendButton.current);
        void refreshData();
      }
    } catch {
      setInput(message);
      setError('Não consegui falar com o servidor. Sua mensagem voltou para o campo: tente de novo.');
    } finally {
      setSending(false);
    }
  };

  // mensagem vinda da busca rápida: espera o histórico para não ser sobrescrita
  const started = useRef<string | null>(null);
  useEffect(() => {
    if (!initialMessage || history.isFetching || started.current === initialMessage) return;
    started.current = initialMessage;
    onInitialSent?.();
    void send(initialMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMessage, history.isFetching]);

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    setImporting(true);
    setError(null);
    setImportResult(null);
    try {
      const { data } = await chatApi.importInvoice(file);
      setImportResult(data);
      void refreshData();
    } catch {
      setError('Não consegui ler a fatura. Envie um PDF ou um arquivo de texto.');
    } finally {
      setImporting(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const clear = async () => {
    try {
      await chatApi.clear();
      qc.setQueryData(HISTORY, []);
      setImportResult(null);
    } catch {
      setError('Não consegui limpar a conversa. Tente de novo.');
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div ref={scroller} className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4" aria-live="polite">
        {entries.length === 0 && !history.isLoading && !sending && (
          <div className="flex flex-col items-center text-center py-6">
            <Sprite image={scene.robot()} scale={4} className="bob mb-4" />
            <p className="card-title">Comece com uma frase</p>
            <p className="text-muted max-w-sm mt-1">
              O assistente executa a ação nos seus dados reais. Nada de números inventados.
            </p>
          </div>
        )}

        {entries.map((entry) => {
          const mine = entry.role === 'USER';
          return (
            <div key={entry.id} className={clsx('flex gap-2 items-end', mine ? 'justify-end' : 'justify-start')}>
              {!mine && <Icon name="robot" size={32} />}
              <div
                className={clsx('frame max-w-[82%] px-3 py-2', mine ? 'bg-accent text-card' : 'bg-card-2')}
                style={mine ? { '--frame': 'var(--accent)' } as CSSProperties : undefined}
              >
                <p className="whitespace-pre-wrap break-words">{entry.content}</p>
                {entry.actions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {entry.actions.map((action, i) => (
                      <span key={i} className="tag-success" title={action.summary}>
                        <Check width={16} height={16} aria-hidden /> {TOOL_LABELS[action.tool] ?? action.tool}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {(sending || importing) && (
          <div className="flex gap-2 items-end">
            <Icon name="robot" size={32} />
            <div className="frame bg-card-2 px-3 py-3 flex items-center gap-2 text-muted">
              <span className="typing flex gap-1" aria-hidden><span /><span /><span /></span>
              <span className="text-sm">{importing ? 'Lendo a fatura' : 'Executando'}</span>
            </div>
          </div>
        )}

        {importResult && (
          <div className="panel">
            <p className="font-semibold">{importResult.created} gastos importados de {importResult.fileName}</p>
            <p className="text-sm text-muted">{importResult.extracted} linhas lidas, {importResult.skipped} ignoradas</p>
            <ul className="mt-2 space-y-1 text-sm">
              {importResult.items.slice(0, 6).map((item) => (
                <li key={item.id} className="flex justify-between gap-3">
                  <span className="truncate">{item.description}</span>
                  <span className="num shrink-0">{brl(item.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="border-t-2 border-line p-3 space-y-2">
        {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              className="tag !min-h-8 hover:!bg-accent-soft hover:!text-accent"
              onClick={() => send(s)}
              disabled={sending}
            >
              {s}
            </button>
          ))}
        </div>
        <form className="flex items-end gap-1" onSubmit={(e) => { e.preventDefault(); void send(input); }}>
          <textarea
            className="input resize-none flex-1"
            aria-label="Mensagem para o assistente"
            placeholder="Ex.: gastei 45,90 no mercado"
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(input);
              }
            }}
          />
          <button ref={sendButton} className="btn-primary" type="submit" disabled={sending || !input.trim()} aria-label="Enviar" title="Enviar (Enter)">
            <Send aria-hidden />
          </button>
        </form>
        <p className="text-sm text-muted">Respostas automáticas podem conter erros. Confira os valores. O assistente não recomenda investimentos.</p>
        <div className="flex flex-wrap items-center gap-1">
          <input ref={fileInput} type="file" accept=".pdf,.txt,.csv" className="hidden" onChange={(e) => importFile(e.target.files?.[0])} />
          <button type="button" className="btn-quiet" onClick={() => fileInput.current?.click()} disabled={importing}>
            <Attachment width={20} height={20} aria-hidden /> Anexar fatura
          </button>
          {entries.length > 0 && (
            <ConfirmButton label="Limpar conversa" confirmLabel="Apagar tudo?" onConfirm={clear}>
              <Trash width={20} height={20} aria-hidden /> Limpar
            </ConfirmButton>
          )}
          {usedLlm !== null && (
            <span
              className={clsx('ml-auto', usedLlm ? 'tag-accent' : 'tag')}
              title={usedLlm
                ? 'O assistente está usando um provedor de IA conectado.'
                : 'Sem provedor de IA: use frases como "gastei 45,90 no mercado". A IA na nuvem faz parte do plano Pro.'}
            >
              {usedLlm ? 'IA conectada' : 'Modo local'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
