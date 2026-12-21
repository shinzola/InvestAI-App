import { PageHeader } from '../components/ui/Card';
import { AssistantPanel } from '../components/assistant/AssistantPanel';

export function ChatPage() {
  return (
    <div className="flex flex-col gap-4 h-[calc(100dvh-var(--header-h)-7.5rem)] md:h-[calc(100dvh-var(--header-h)-4.5rem)] min-h-[440px]">
      <PageHeader title="Assistente" subtitle="Peça em português: ele registra, planeja e aporta de verdade." />
      <section className="card !p-0 flex-1 min-h-0" aria-label="Conversa">
        <AssistantPanel />
      </section>
    </div>
  );
}
