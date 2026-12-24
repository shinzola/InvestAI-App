import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'pixelarticons/react';
import { Icon } from '../components/pixel/Sprite';
import { SiteFooter } from '../components/layout/SiteFooter';
import { OPERATOR } from '../lib/operator';

/** Ao mudar o texto, atualize também User.CURRENT_TERMS no backend. */
const UPDATED = '24 de dezembro de 2026';
const CONTACT = OPERATOR.contact;

function Operator() {
  const { name, document, address } = OPERATOR;
  return <>{[name ?? 'o responsável por esta instalação do InvestIA', document, address].filter(Boolean).join(', ')}</>;
}

function Contact() {
  if (!CONTACT) return <>pelo canal de atendimento de quem mantém este site</>;
  return CONTACT.includes('@') ? <>pelo e-mail <a className="link" href={`mailto:${CONTACT}`}>{CONTACT}</a></> : <>por {CONTACT}</>;
}

function LegalLayout({ title, intro, sections }: {
  title: string; intro: ReactNode; sections: { id: string; title: string; body: ReactNode }[];
}) {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} | InvestIA`;
    if (!window.location.hash) window.scrollTo(0, 0);
    return () => { document.title = previous; };
  }, [title]);

  return (
    <div className="min-h-dvh bg-card">
      <header className="mx-auto max-w-5xl px-4 py-5 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3" aria-label="InvestIA, página inicial">
          <Icon name="logo" size={32} /><span className="display text-2xl">InvestIA</span>
        </Link>
        <Link to="/" className="btn"><ArrowLeft aria-hidden /> Início</Link>
      </header>
      <div className="mx-auto max-w-5xl px-4 pt-8 pb-20 grid gap-x-12 gap-y-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <div className="lg:col-span-2">
          <h1 className="display text-5xl md:text-6xl">{title}</h1>
          <p className="mt-2 text-muted">Atualizado em {UPDATED}</p>
          <div className="mt-5 text-lg max-w-[68ch]">{intro}</div>
        </div>
        <nav aria-label="Nesta página" className="lg:sticky lg:top-6 self-start">
          <ul className="space-y-1.5">
            {sections.map((s) => <li key={s.id}><a className="link" href={`#${s.id}`}>{s.title}</a></li>)}
          </ul>
        </nav>
        <main className="space-y-10 max-w-[68ch]">
          {sections.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-6">
              <h2 className="display text-3xl mb-3">{s.title}</h2>
              <div className="space-y-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5">{s.body}</div>
            </section>
          ))}
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}

export function PrivacyPage() {
  return (
    <LegalLayout
      title="Política de privacidade"
      intro={<p>Aqui está o que o InvestIA guarda sobre você, por que guarda, com quem compartilha e como você apaga tudo. O tratamento segue a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).</p>}
      sections={[
        { id: 'responsavel', title: 'Quem é o responsável', body: <p>O controlador dos seus dados é <Operator />. Fale sobre privacidade <Contact />.</p> },
        { id: 'dados', title: 'Que dados guardamos', body: <>
          <ul>
            <li><strong>Cadastro:</strong> nome, e-mail e senha. A senha é guardada só como hash, que não permite ler a original. A data de nascimento serve para confirmar que você tem 18 anos ou mais. Telefone, país e renda desejada são opcionais.</li>
            <li><strong>Finanças que você registra:</strong> contas, cartões (limite e datas, nunca o número), entradas, gastos, planejamento, metas, carteira e proventos.</li>
            <li><strong>Assistente:</strong> as mensagens trocadas e a quantidade de uso da IA.</li>
            <li><strong>Registros de acesso:</strong> data, hora, endereço IP e porta de cada sessão.</li>
            <li><strong>Segurança:</strong> endereço IP, data e tipo de ações como entrar na conta ou trocar a senha.</li>
          </ul>
          <p>Não pedimos senha de banco, número de cartão nem acesso à sua conta bancária. As faturas e os extratos que você anexa são lidos no servidor. Guardamos os lançamentos encontrados, não o arquivo.</p>
        </> },
        { id: 'finalidades', title: 'Para que usamos', body: <ul>
          <li><strong>Fazer o serviço funcionar:</strong> manter sua conta, somar gastos, montar relatórios e responder no assistente. Base legal: execução do contrato.</li>
          <li><strong>Proteger sua conta:</strong> limitar tentativas de acesso e registrar ações sensíveis. Base legal: legítimo interesse e prevenção a fraudes.</li>
          <li><strong>Mandar novidades:</strong> só se você marcou essa opção no cadastro. Base legal: consentimento, que você retira quando quiser em Ajustes.</li>
          <li><strong>Cumprir a lei:</strong> guardar os registros de acesso (Marco Civil da Internet, art. 15) e atender ordem judicial. Base legal: obrigação legal.</li>
        </ul> },
        { id: 'compartilhamento', title: 'Com quem compartilhamos', body: <>
          <p>Não vendemos seus dados nem mostramos anúncios. Eles saem do InvestIA apenas nestes casos:</p>
          <ul>
            <li><strong>Assistente com IA na nuvem (plano Pro):</strong> para responder, enviamos ao provedor de IA, por padrão a DeepSeek, suas mensagens recentes e um resumo financeiro com saldos, gastos, planejamento e metas, incluindo os nomes que você deu a eles. O provedor fica fora do Brasil, então há transferência internacional de dados. Nome, e-mail e senha do cadastro não são enviados. Evite escrever documentos ou senhas na conversa.</li>
            <li><strong>Cotações e proventos:</strong> a brapi recebe só o código ou o nome do ativo pesquisado, sem saber quem perguntou.</li>
            <li><strong>Hospedagem:</strong> o servidor onde o sistema e o banco de dados funcionam.</li>
          </ul>
          <p>No plano Gratuito, o assistente funciona em modo local e a conversa não vai para nenhum provedor de IA.</p>
        </> },
        { id: 'navegador', title: 'O que fica no seu navegador', body: <p>Não usamos cookies de rastreamento. Há um único cookie, necessário para manter você conectado: ele some quando o navegador fecha, e a sessão também termina se você ficar um tempo sem usar. O navegador guarda ainda o horário do último uso, o tema claro ou escuro e as dicas de economia que você marcou.</p> },
        { id: 'prazo', title: 'Por quanto tempo guardamos', body: <p>Enquanto sua conta existir. Ao excluir a conta, seus dados são apagados do sistema na hora, com duas exceções: um registro de que houve uma exclusão, sem nome, e-mail ou IP, e os registros de acesso (data, hora, IP, porta e um código interno). A lei manda guardar esses registros por 6 meses, em sigilo. Depois desse prazo eles são apagados automaticamente, e o IP também sai dos registros de segurança. Cópias de segurança, se existirem, são descartadas no ciclo normal de renovação. Sessões e pedidos de senha vencidos são apagados todos os dias.</p> },
        { id: 'direitos', title: 'Seus direitos', body: <>
          <p>Em Ajustes, na aba Privacidade e segurança, você mesmo pode:</p>
          <ul>
            <li>baixar uma cópia de tudo o que guardamos;</li>
            <li>trocar a senha e encerrar o acesso em outros aparelhos;</li>
            <li>ligar ou desligar as novidades por e-mail;</li>
            <li>excluir a conta e os dados.</li>
          </ul>
          <p>Você também pode corrigir dados, retirar consentimentos, pedir explicações sobre o tratamento ou se opor a ele <Contact />. Se a resposta não resolver, é possível reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>
        </> },
        { id: 'seguranca', title: 'Como protegemos', body: <p>Senhas com hash, sessões curtas que se renovam, bloqueio depois de várias tentativas erradas, limite de requisições e separação dos dados de cada usuário. Nenhum sistema é imune a falhas. Se um incidente puder causar risco relevante a você, avisaremos você e a ANPD.</p> },
        { id: 'menores', title: 'Menores de idade', body: <p>O InvestIA é feito para maiores de 18 anos. O cadastro pede a data de nascimento e recusa quem não tem essa idade. Se souber de um menor com conta, avise <Contact />.</p> },
        { id: 'mudancas', title: 'Mudanças nesta política', body: <p>Quando o texto mudar, a data no topo muda junto. Mudanças importantes serão avisadas no próprio aplicativo. Veja também os <Link className="link" to="/termos">termos de uso</Link>.</p> },
      ]}
    />
  );
}

export function TermsPage() {
  return (
    <LegalLayout
      title="Termos de uso"
      intro={<p>Ao criar uma conta, você concorda com estes termos e com a <Link className="link" to="/privacidade">política de privacidade</Link>.</p>}
      sections={[
        { id: 'servico', title: 'O que é o InvestIA', body: <p>Uma ferramenta para organizar gastos, metas e investimentos. Você registra as informações e o sistema soma, compara e projeta. Ele não movimenta dinheiro e não compra nem vende ativos por você.</p> },
        { id: 'fornecedor', title: 'Quem oferece o serviço', body: <p>O InvestIA é oferecido por <Operator />. Você pode falar conosco <Contact />.</p> },
        { id: 'recomendacao', title: 'Não é recomendação de investimento', body: <p>O InvestIA não é consultor, analista nem corretora, e o assistente não indica em que investir. Simulações, dicas e respostas são informativas e educativas. Elas usam dados passados e estimativas, que podem conter erros. Proventos e rentabilidade passados não garantem resultados futuros. Antes de investir, avalie seu caso ou procure um profissional habilitado.</p> },
        { id: 'conta', title: 'Sua conta', body: <ul>
          <li>É preciso ter 18 anos ou mais e informar dados verdadeiros.</li>
          <li>A senha é pessoal. Use uma que você não usa em outros sites.</li>
          <li>Se desconfiar de acesso indevido, troque a senha em Ajustes. Isso encerra as outras sessões.</li>
        </ul> },
        { id: 'uso', title: 'Uso permitido', body: <><p>Não é permitido:</p><ul>
          <li>tentar acessar dados de outras pessoas ou burlar limites e proteções;</li>
          <li>sobrecarregar o serviço com acessos automáticos;</li>
          <li>enviar arquivos maliciosos ou conteúdo ilegal.</li>
        </ul><p>Contas que fizerem isso podem ser suspensas.</p></> },
        { id: 'planos', title: 'Planos', body: <>
          <p>O plano Gratuito tem limites de contas, metas e recursos, que aparecem na página inicial e em Ajustes. O Pro ainda não está à venda, e o InvestIA não cobra nada hoje.</p>
          <p>Quando a assinatura abrir, antes de confirmar você verá o preço total, a forma de pagamento, como funciona a renovação e como cancelar. Você poderá desistir em até 7 dias da contratação e receber tudo de volta, como garante o art. 49 do Código de Defesa do Consumidor.</p>
        </> },
        { id: 'dados', title: 'Seus dados são seus', body: <p>Você pode exportar ou excluir seus dados quando quiser, em Ajustes. A <Link className="link" to="/privacidade">política de privacidade</Link> explica o pouco que a lei nos obriga a guardar depois. Usamos o que você registra apenas para prestar o serviço.</p> },
        { id: 'responsabilidade', title: 'Disponibilidade e responsabilidade', body: <p>Trabalhamos para manter o serviço correto e no ar, mas pode haver interrupções e dados de terceiros, como cotações, podem atrasar. Confira valores importantes na fonte oficial, como seu banco ou corretora. Nada aqui reduz os direitos que o Código de Defesa do Consumidor garante a você.</p> },
        { id: 'encerramento', title: 'Encerramento', body: <p>Você pode excluir a conta a qualquer momento. Estes termos seguem as leis brasileiras. Dúvidas podem ser enviadas <Contact />.</p> },
      ]}
    />
  );
}

export function AccessibilityPage() {
  return (
    <LegalLayout
      title="Acessibilidade"
      intro={<div className="flex items-start gap-4"><Icon name="access" size={64} /><p>Queremos que qualquer pessoa consiga organizar o próprio dinheiro aqui. Veja o que já funciona e como avisar quando algo atrapalhar.</p></div>}
      sections={[
        { id: 'recursos', title: 'O que já funciona', body: <ul>
          <li><strong>Teclado:</strong> os menus, botões e formulários funcionam com Tab, Enter e Esc. No aplicativo, o primeiro Tab mostra um atalho para pular direto ao conteúdo.</li>
          <li><strong>Leitor de tela:</strong> os botões, campos e avisos principais têm nome em texto.</li>
          <li><strong>Leitura:</strong> usamos a fonte Atkinson Hyperlegible, criada para baixa visão. Há tema claro e escuro, e o zoom do navegador funciona.</li>
          <li><strong>Movimento:</strong> as animações param se o seu aparelho estiver configurado para reduzir movimento.</li>
          <li><strong>Tempo:</strong> a sessão avisa um minuto antes de terminar por falta de uso, e basta um toque para continuar.</li>
        </ul> },
        { id: 'limites', title: 'O que ainda falta', body: <p>O site ainda não passou por uma avaliação completa com pessoas com deficiência, então pode haver barreiras que não conhecemos.</p> },
        { id: 'avisar', title: 'Encontrou uma barreira?', body: <p>Conte qual página e o que aconteceu <Contact />.</p> },
      ]}
    />
  );
}
