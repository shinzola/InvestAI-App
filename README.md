# InvestIA — Finanças pessoais e investimentos (Brasil)

Sistema modular de finanças pessoais e carteira de investimentos, com assistente de IA que
responde **apenas com números calculados a partir dos seus dados**.

- **Backend:** Java 21 · Spring Boot 3.3 · PostgreSQL 16 · Redis 7 · Flyway · JWT
- **Frontend:** React 18 · Vite · TypeScript · Tailwind CSS v4 · React Query · Recharts
- **Arquitetura:** Clean Architecture modular (bounded contexts) com eventos de domínio

---

## 1. Como rodar

### Docker Compose (recomendado)

```bash
docker compose up --build
```

| Serviço | URL |
|---|---|
| Frontend | http://localhost:5173 |
| API | http://localhost:8080/api/v1 |
| Swagger UI (com `SWAGGER_ENABLED=true` no `.env`) | http://localhost:8080/swagger-ui.html |
| Health | http://localhost:8080/actuator/health |

### Em um servidor (VPS)

Crie um `.env` na raiz antes de subir. Sem `JWT_SECRET`, o backend sorteia uma chave a cada reinício
(o segredo de exemplo antigo, que é público, é recusado).

```bash
echo "JWT_SECRET=$(openssl rand -hex 32)" >> .env
docker compose up -d --build
```

- No firewall, abra só a porta do site (5173). O compose já deixa Postgres, Redis e a API (8080) acessíveis
  apenas pela própria máquina.
- Use HTTPS assim que tiver um domínio (veja abaixo). Em `http://`, a senha viaja sem criptografia.
- `OPERATOR_NAME`, `OPERATOR_DOCUMENT`, `OPERATOR_ADDRESS` e `PRIVACY_CONTACT` no `.env` aparecem no rodapé,
  na política de privacidade (`/privacidade`) e nos termos (`/termos`). Preencha, refaça o build e peça uma revisão jurídica dos textos.
- Site e API saem do mesmo endereço, então não é preciso configurar CORS. `ALLOWED_ORIGINS` só é
  necessário quando o navegador acessa a API por outro endereço ou quando há HTTPS na frente do nginx.

#### HTTPS

1. Aponte o domínio para o IP do servidor e abra as portas 80 e 443 no firewall. Feche a 5173.
2. Preencha `DOMAIN` no `.env`, sem `https://`.
3. Suba com os dois arquivos. O certificado é obtido e renovado sozinho:

```bash
docker compose -f docker-compose.yml -f docker-compose.https.yml up -d --build
```

### Desenvolvimento local

```bash
# infraestrutura
docker compose up -d postgres redis

# backend
cd backend && mvn spring-boot:run

# frontend
cd frontend && npm install && npm run dev
```

Variáveis de ambiente principais (backend):

| Variável | Padrão | Descrição |
|---|---|---|
| `DB_URL` | `jdbc:postgresql://localhost:5432/investia` | JDBC do PostgreSQL |
| `DB_USER` / `DB_PASSWORD` | `investia` / `investia` | Credenciais |
| `REDIS_HOST` / `REDIS_PORT` | `localhost` / `6379` | Cache e rate limiting |
| `JWT_SECRET` | sorteado a cada início | **Defina em produção**, mínimo 32 bytes |
| `SWAGGER_ENABLED` | `false` no compose | Documentação da API |
| `LOG_RESET_TOKEN` | `false` | Mostra no log o token de redefinição de senha (só em desenvolvimento) |
| `BRAPI_TOKEN` | vazio | Libera cotações e proventos de todos os ativos (sem ela, só alguns) |
| `JWT_ACCESS_TTL_MINUTES` | `5` | Validade do access token |
| `SESSION_IDLE_MINUTES` | `15` | Encerra a sessão depois deste tempo sem uso |
| `SESSION_MAX_HOURS` | `12` | Duração máxima da sessão |
| `COOKIE_SECURE` | `false` | Mude para `true` quando o site estiver em HTTPS |
| `PRO_MANUAL_ACTIVATION` | `false` | `true` libera o Pro sem pagamento (uso próprio e testes) |
| `RATE_LIMIT_AUTH_ATTEMPTS` / `RATE_LIMIT_AUTH_WINDOW_MINUTES` | `10` / `10` | Tentativas de login, cadastro e senha por IP |
| `AI_PROVIDER_URL` / `AI_PROVIDER_KEY` | vazio | LLM opcional (só redige texto) |

> O assistente funciona **sem** LLM: as respostas numéricas vêm de consultas ao banco e o LLM,
> quando configurado, apenas reformula a frase.

---

## 2. Módulos (bounded contexts)

| Módulo | Responsabilidade |
|---|---|
| `shared` | `Money` (BigDecimal), `Percentage`, `PeriodRange`, erros RFC 7807, auditoria |
| `identity` | Registro, login, JWT + refresh rotativo, LGPD (exportar/excluir), recuperação de senha |
| `accounts` | Contas, cartões de crédito, saldo consolidado |
| `transactions` | Receitas/despesas/transferências, parcelamento, recorrências, importação OFX/CSV |
| `budgeting` | Envelopes por categoria, alertas 80%/100%, gasto atípico |
| `portfolio` | Ativos, operações, preço médio, posições, cotações, alocação-alvo |
| `earnings` | Proventos, média 12m, projeção, "viver de renda" |
| `goals` | Metas, aportes, aporte necessário (PMT), simulador com IPCA |
| `analytics` | Sumário, score de saúde, volatilidade, drawdown, Sharpe, beta, benchmarks |
| `tax` | Isenção R$ 20k, 15%/20% day trade, renda fixa regressiva, come-cotas, DARF |
| `ai` | Assistente, categorização por regras, alertas |

### Comunicação entre módulos

Módulos não se importam diretamente: usam **portas** (`TransactionQueryPort`,
`OperationQueryPort`, `QuoteQueryPort`) e **eventos** (`TransactionCreatedEvent`,
`BudgetAlertRaisedEvent`). Assim `ai` e `budgeting` reagem a transações sem acoplamento.

---

## 3. Regras financeiras implementadas

- **Preço médio (compras):** `((qtd_atual × pm_atual) + (qtd_compra × preço) + taxas) / (qtd_atual + qtd_compra)`
- **Venda:** reduz quantidade, mantém preço médio, registra resultado realizado.
- **IR ações à vista:** isento até R$ 20.000 de vendas no mês; acima disso 15% sobre o ganho.
- **Day trade:** 20% sobre o ganho, sem isenção.
- **Renda fixa:** alíquota regressiva (22,5% → 15%) por prazo.
- **Come-cotas:** 15% (fundos DI) / 20% (multimercado) em maio e novembro.
- **Aporte necessário:** PMT com taxa real = `(1+nominal)/(1+IPCA) − 1`.
- **Score de saúde:** poupança, reserva de emergência, concentração, orçamento (pesos em `HealthScoreService`).

---

## 4. Segurança

- Senhas com BCrypt; JWT assinado (HS256) com `jti`; refresh tokens armazenados como hash,
  com **rotação e detecção de reuso** (reuso encerra todas as sessões do usuário).
- O refresh token fica em cookie de sessão `HttpOnly` e `SameSite=Strict`; o access token, só na memória da página.
  Fechar o navegador ou ficar parado encerra a sessão.
- Bloqueio da conta por 15 minutos após 5 senhas erradas + rate limiting no Redis.
- CORS restrito, headers de segurança, correlation-id por requisição.
- LGPD: exportação completa dos dados e exclusão de conta.
- Registros de acesso (data, hora, IP e porta) em `access_logs`, apagados após 6 meses (Marco Civil, art. 15).
  Eles permanecem depois da exclusão da conta. Entregue a terceiros só com ordem judicial.
- Cadastro só para maiores de 18 anos, conferido no servidor.
- O assistente recusa pedidos de recomendação de investimento (`InvestmentAdviceGuard`), atividade regulada pela CVM.
- `/licencas.txt` é gerado no build com as licenças do que vai para o navegador.

---

## 5. Testes

```bash
cd backend
mvn test                 # unitários (32 testes)
mvn verify               # + integração com Testcontainers (requer Docker)
```

Cobertura atual dos unitários: `Money`, `PositionCalculator`, `TaxRules`, `FinancialMath`,
`Goal`, `CategorizationRules`, `InsightService`, `BigDecimalPrecision`.

---

## 6. Estrutura

```
backend/
  src/main/java/br/com/investia/
    shared/ identity/ accounts/ transactions/ budgeting/
    portfolio/ earnings/ goals/ analytics/ tax/ ai/
  src/main/resources/db/migration/   # V1 schema, V2 seeds
frontend/
  src/{components,contexts,pages,services,styles,types}
docker-compose.yml
```

## 7. Limitações conhecidas

- Cotações usam o último preço cadastrado (integração com provedor externo é um adaptador isolado).
- Relatórios PDF dependem do endpoint de exportação; o CSV de transações é gerado no backend.
- Testes de integração exigem Docker (não executados neste ambiente).

---

## 8. Gamificação e design (v3, vila em pixel art)

O painel é uma vila em pixel art montada com os dados reais: a casa é o planejamento (caixa de
correio levantada quando há conta a pagar), a barraca são as entradas, cada planta é uma meta que
cresce com os aportes e o prédio é a carteira. Todo prédio leva à tela correspondente. No modo
básico, metas e carteira aparecem como um terreno a ativar.

**Design tokens** (`frontend/src/styles/tokens.css`): tema claro é dia, tema escuro é noite. Amarelo
moeda marca a ação principal e azul marca links e seleção. Cores de interface passam por variáveis CSS.

**Pixel art** (`frontend/src/lib/pixel/`): ícones e cenários são desenhados em código, sem arquivos
de imagem. Para criar um ícone, acrescente uma grade 16×16 em `icons.ts` e use `<Icon name="…" />`.

**Atalhos**: `Ctrl+K` abre "Lançar"; `?novo=1` abre o formulário da tela e `?aba=` escolhe a aba.

**Progressão** (`frontend/src/lib/gamification.ts`): XP, nível, sequência de dias, conquistas e
missões são **derivados de dados reais**, sem estado paralelo no banco.

| Ação | XP |
|---|---|
| Transação registrada | 10 (até 100 transações) |
| Meta criada | 30 |
| Meta concluída | 120 |
| Aporte em meta | 25 |
| Operação de carteira | 20 |
| Provento registrado | 15 |
| Orçamento definido | 40 |
| Score de saúde | pontos do score |

Cada nível custa `100 × nível` de XP. A sequência (`streak`) conta dias consecutivos com
lançamento, começando hoje ou ontem. Nove conquistas cobrem do primeiro lançamento à
conclusão de meta e score acima de 80.

**Seleção de metas** (`/app/goals`): catálogo com oito objetivos prontos (reserva, viagem, imóvel,
aposentadoria, carro, educação, casamento, liberdade financeira). O usuário seleciona vários,
ajusta o valor-alvo de cada um e cria todos de uma vez.

---

## 9. Assistente IA e provedores

O assistente (`/chat`) é um agente com tool calling: o modelo escolhe entre nove ferramentas
(`create_expense`, `create_income`, `create_planned_expense`, `create_goal`, `contribute_goal`,
`mark_planned_paid`, `summary`, `list_goals`, `list_accounts`), recebe os resultados reais e só
então redige a resposta. Nenhum número é inventado pelo modelo.

### Provedores suportados

Qualquer endpoint compatível com `POST /v1/chat/completions` e `GET /v1/models`:

| Preset | Base URL | Modelo padrão |
|---|---|---|
| **DeepSeek** (padrão) | `https://api.deepseek.com/v1` | `deepseek-flash` |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| Google AI Studio | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-3.5-flash-lite` |
| Groq | `https://api.groq.com/openai/v1` | `llama-3.3-70b-versatile` |
| Ollama (local) | `http://host.docker.internal:11434/v1` | `llama3.1` |

A configuração fica em **Ajustes → Inteligência artificial**, por usuário, com precedência sobre
as variáveis de ambiente. A chave é gravada no banco e devolvida sempre mascarada (`••••1234`).

### DeepSeek (padrão de produção)

O `deepseek-flash` é o modelo mais barato da plataforma e o padrão do InvestIA. Preços oficiais
por 1M de tokens (novembro/2026):

| Uso | Fora de pico | Pico |
|---|---|---|
| Entrada (cache hit) | US$ 0,003 | US$ 0,006 |
| Entrada (cache miss) | US$ 0,15 | US$ 0,30 |
| Saída | US$ 0,60 | US$ 1,20 |

Pico: 01h–04h e 06h–10h UTC, de segunda a sexta. Fora disso, metade do preço. O cache de contexto
é automático — manter o system prompt no início da requisição já garante o acerto de cache.

Para configurar:

1. Gere uma chave em [platform.deepseek.com](https://platform.deepseek.com/api_keys).
2. Em **Ajustes → Inteligência artificial**, clique no preset **DeepSeek**, cole a chave e salve.
3. Clique em **Testar conexão** — deve responder "Conexão com deepseek-flash funcionando".

Ou por ambiente, sem tocar na UI:

```bash
AI_API_KEY=sk-...
AI_BASE_URL=https://api.deepseek.com/v1
AI_MODEL=deepseek-flash
```

Detalhes de implementação:

- `LlmConfig.normalizedBaseUrl()` completa o `/v1` quando a URL vem sem versão
  (`https://api.deepseek.com` → `https://api.deepseek.com/v1`), evitando 404.
- `OpenAiCompatibleLlmClient.models()` consome `GET /v1/models` e alimenta os chips de modelo na UI.
- `parse()` aceita `content` como texto, nulo ou lista de partes e cai para `reasoning_content`
  quando o provedor devolve o texto apenas no fluxo de raciocínio.
- Sem chave configurada, o assistente continua funcionando no modo determinístico em pt-BR.

