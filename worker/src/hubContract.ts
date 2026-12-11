/**
 * Contrato do Dabi Hub — v1.
 *
 * Cada sistema plugado no hub expõe, autenticado por `Authorization: Bearer <DABI_HUB_TOKEN>`:
 *
 *   GET /api/hub/v1/health    → HubHealth
 *   GET /api/hub/v1/overview  → HubOverview
 *
 * Gestão de contas (opcional; quem não implementa responde 404 e o hub mostra "não disponível"),
 * autenticada por OUTRO segredo, `Authorization: Bearer <DABI_HUB_ADMIN_TOKEN>`:
 *
 *   GET  /api/hub/v1/accounts?q=<busca>             → HubAccountList
 *   POST /api/hub/v1/accounts/<id>/actions          → HubAccountActionResult (corpo: HubAccountAction)
 *
 * Caixa de suporte (opcional, mesmo segredo de contas, porque traz mensagens e e-mails de clientes):
 *
 *   GET  /api/hub/v1/support?status=open|all        → HubSupportInbox
 *   POST /api/hub/v1/support/<id>/actions           → HubSupportActionResult (corpo: HubSupportAction)
 *
 * O token de leitura NÃO vale nas rotas de contas e o de contas NÃO vale nas de leitura:
 * um monitor que só conhece o primeiro não vê e-mails nem bloqueia ninguém.
 *
 * CÓPIA do contrato. A fonte da verdade fica no repositório dabi-hub,
 * em `src/contract/hub-contract.ts`. Não edite só aqui: altere lá e copie.
 */

export const HUB_CONTRACT_VERSION = 1 as const;

export const HUB_PATHS = {
  health: "/api/hub/v1/health",
  overview: "/api/hub/v1/overview",
  accounts: "/api/hub/v1/accounts",
  accountActions: (accountId: string) => `/api/hub/v1/accounts/${encodeURIComponent(accountId)}/actions`,
  support: "/api/hub/v1/support",
  supportActions: (ticketId: string) => `/api/hub/v1/support/${encodeURIComponent(ticketId)}/actions`,
} as const;

/** Limites da busca de contas. A busca vazia devolve as contas mais recentes. */
export const HUB_ACCOUNT_SEARCH = { queryMax: 60, limit: 25 } as const;
/** Limites da prorrogação de teste, em dias. */
export const HUB_TRIAL_EXTENSION = { minDays: 1, maxDays: 365 } as const;
/** Limites da caixa de suporte: conversas por listagem e tamanho da resposta. */
export const HUB_SUPPORT = { listLimit: 50, replyMax: 2000 } as const;

export type HubStatus = "ok" | "degraded" | "down";

export type HubHealthCheck = {
  /** Ex.: "database", "email", "mercadopago". */
  name: string;
  status: "ok" | "fail";
  latencyMs?: number;
  /** Mensagem curta e sem segredos. */
  detail?: string;
};

export type HubHealth = {
  contract: typeof HUB_CONTRACT_VERSION;
  /** Slug do sistema, igual ao do registro no hub. */
  system: string;
  /** Versão ou commit do deploy em execução, quando disponível. */
  version: string | null;
  environment: string;
  status: HubStatus;
  checks: HubHealthCheck[];
  generatedAt: string;
};

export type HubMetricFormat = "number" | "currency-brl-cents" | "percent";

export type HubMetric = {
  key: string;
  label: string;
  value: number | null;
  format: HubMetricFormat;
  /** Texto auxiliar curto, ex.: "últimos 30 dias". */
  hint?: string;
  /** Sinaliza que o número pede atenção (pagamentos falhos, tickets abertos…). */
  attention?: boolean;
};

export type HubOverview = {
  contract: typeof HUB_CONTRACT_VERSION;
  system: string;
  generatedAt: string;
  /** Contas de clientes do sistema (usuários, workspaces, licenças — o que fizer sentido). */
  accounts: {
    total: number;
    active: number;
    new30d: number;
    /** Contas por situação da assinatura, quando o sistema tem teste grátis e cancelamento. */
    trial?: number;
    pending?: number;
    canceled?: number;
  };
  /** Clientes finais atendidos pelas contas (ex.: os clientes das barbearias). */
  customers?: {
    total: number;
    new30d: number;
  };
  /** Presente quando o sistema cobra assinatura. Valores em centavos de BRL. */
  billing?: {
    mrrCents: number;
    activeSubscriptions: number;
    pastDueSubscriptions: number;
    failedPayments: number;
  };
  /** Presente quando o sistema tem atendimento/suporte. */
  support?: {
    open: number;
  };
  /** Indicadores específicos do sistema, exibidos como cartões no hub. */
  metrics: HubMetric[];
  /** Rotinas agendadas (crons) e a última execução de cada uma. */
  jobs?: HubJob[];
  /** Cotas de serviços externos (e-mail, WhatsApp…) medidas pelo próprio sistema. */
  usage?: HubUsage[];
  /** Problemas que o sistema enxerga nos próprios dados (cobranças recusadas, envios falhos…). */
  issues?: HubIssue[];
  /** Acessos ao site de vendas (analytics próprio do sistema). */
  traffic?: HubTraffic;
};

// ── Campos opcionais da visão geral (v1, adicionados depois) ─────

export type HubJob = {
  key: string;
  label: string;
  /** Intervalo esperado entre execuções, em minutos. `null` = sob demanda (o hub não cobra atraso). */
  expectedEveryMinutes: number | null;
  lastRunAt: string | null;
  lastStatus: "ok" | "fail" | null;
  lastDurationMs: number | null;
  /** Mensagem curta e sem segredos. */
  lastError: string | null;
  runs24h: number;
  failures24h: number;
};

export type HubUsage = {
  key: string;
  label: string;
  used: number;
  /** `null` = sem limite conhecido (o hub mostra só o número). */
  limit: number | null;
  /** Ex.: "hoje", "no mês", "últimas 24 h". */
  period: string;
  /** Serviço dono da cota, ex.: "Resend", "WhatsApp (Meta)". */
  source: string;
  hint?: string;
};

export type HubIssue = {
  key: string;
  severity: "critical" | "warning" | "info";
  title: string;
  detail?: string;
  /** O que fazer, em passos curtos. */
  steps?: string[];
};

export type HubTrafficRow = { label: string; visitors: number };

export type HubTraffic = {
  periodDays: number;
  visitors: number;
  pageviews: number;
  sessions: number;
  avgSessionSeconds: number;
  /** Mesmos totais no período anterior de mesmo tamanho. */
  previous: { visitors: number; pageviews: number; signups: number; purchases: number };
  signups: number;
  purchases: number;
  revenueCents: number;
  /** Por dia, no fuso de São Paulo ("AAAA-MM-DD"). */
  daily: { date: string; visitors: number; pageviews: number; signups: number; purchases: number }[];
  /** Origem da primeira visita (Google, Instagram, direto…). */
  channels: (HubTrafficRow & { signups: number; purchases: number })[];
  campaigns: (HubTrafficRow & { source: string | null; signups: number; purchases: number })[];
  countries: HubTrafficRow[];
  devices: HubTrafficRow[];
  pages: { path: string; views: number; avgSeconds: number }[];
  clicks: { label: string; clicks: number; visitors: number }[];
  /** Funil em visitantes únicos, do primeiro passo ao último. */
  funnel: { key: string; label: string; value: number }[];
};

// ── Gestão de contas ─────────────────────────────────────────────

/**
 * - active:  pode usar o sistema.
 * - pending: cadastrada, mas ainda não entrou (convite/primeiro acesso).
 * - expired: o teste acabou (só sistemas com teste).
 * - blocked: acesso suspenso por um administrador.
 */
export type HubAccountStatus = "active" | "pending" | "expired" | "blocked";

/** Ações que o sistema aceita. O hub só mostra os botões das ações anunciadas aqui. */
export type HubAccountCapability = "block" | "extend-trial";

export type HubAccount = {
  /** Identificador estável no sistema (opaco para o hub). */
  id: string;
  email: string;
  name: string | null;
  status: HubAccountStatus;
  createdAt: string;
  lastAccessAt: string | null;
  /**
   * Só em sistemas com teste. `null` = sem prazo (licença permanente ou paga);
   * ausente = o sistema não tem teste.
   */
  trialEndsAt?: string | null;
  /** Dias de teste ainda não iniciados (o prazo só começa no primeiro acesso). */
  trialDaysPending?: number | null;
  /** Conta da equipe/administração: o hub não pode bloqueá-la. */
  protected: boolean;
};

export type HubAccountList = {
  contract: typeof HUB_CONTRACT_VERSION;
  system: string;
  generatedAt: string;
  capabilities: HubAccountCapability[];
  accounts: HubAccount[];
  /** Há mais resultados além dos devolvidos: refine a busca. */
  truncated: boolean;
};

/**
 * Corpo de POST /accounts/<id>/actions.
 * `actor` é o e-mail de quem agiu no hub; o sistema grava na própria auditoria.
 * Bloquear exige `confirmEmail` igual ao e-mail da conta, conferido NO SISTEMA.
 */
export type HubAccountAction =
  | { action: "block"; actor: string; confirmEmail: string }
  | { action: "unblock"; actor: string }
  | { action: "extend-trial"; actor: string; days: number };

export type HubAccountActionResult = {
  contract: typeof HUB_CONTRACT_VERSION;
  system: string;
  account: HubAccount;
  /** false quando a conta já estava no estado pedido (nada mudou). */
  changed: boolean;
};

/**
 * Erros das rotas de contas: status HTTP 4xx com corpo `{ error: HubAccountErrorCode, message: string }`.
 * `message` é curta, em português e sem segredos; o hub a mostra ao administrador.
 */
export type HubAccountErrorCode =
  | "INVALID_REQUEST"
  | "ACCOUNT_NOT_FOUND"
  | "CONFIRMATION_MISMATCH"
  | "PROTECTED_ACCOUNT"
  | "NOT_A_TRIAL"
  | "UNSUPPORTED_ACTION";

// ── Caixa de suporte ─────────────────────────────────────────────

/**
 * Tipo da conversa. `question`, `suggestion` e `complaint` quando o cliente escolhe ao escrever;
 * `message` quando o sistema não separa por tipo.
 */
export type HubSupportKind = "question" | "suggestion" | "complaint" | "message";

/**
 * - open:     aguardando a equipe.
 * - answered: respondida (pela equipe ou pelo assistente de IA); volta a open se o cliente escrever de novo.
 * - closed:   encerrada pela equipe.
 */
export type HubSupportStatus = "open" | "answered" | "closed";

/** Ações que o sistema aceita na caixa. O hub só mostra os botões anunciados aqui. */
export type HubSupportCapability = "reply" | "close";

export type HubSupportMessage = {
  id: string;
  /** customer = o cliente; ai = assistente virtual; team = equipe (inclusive respostas dadas pelo hub). */
  author: "customer" | "ai" | "team";
  /** Nome do autor quando o sistema souber (ex.: o nome do assistente de IA). */
  authorName?: string | null;
  body: string;
  createdAt: string;
};

export type HubSupportTicket = {
  /** Identificador estável no sistema (opaco para o hub). */
  id: string;
  kind: HubSupportKind;
  status: HubSupportStatus;
  /** Quem abriu a conversa. `account` é a conta/empresa do cliente quando houver (ex.: a barbearia). */
  customer: { name: string | null; email: string | null; account?: string | null };
  createdAt: string;
  updatedAt: string;
  /** Da mais antiga para a mais recente. */
  messages: HubSupportMessage[];
};

export type HubSupportInbox = {
  contract: typeof HUB_CONTRACT_VERSION;
  system: string;
  generatedAt: string;
  capabilities: HubSupportCapability[];
  /** Total de conversas aguardando a equipe (não só as devolvidas nesta lista). */
  openCount: number;
  /** As mais recentemente atualizadas primeiro; no máximo HUB_SUPPORT.listLimit. */
  tickets: HubSupportTicket[];
  /** Há mais conversas além das devolvidas. */
  truncated: boolean;
};

/**
 * Corpo de POST /support/<id>/actions.
 * `actor` é o e-mail de quem agiu no hub; o sistema grava na própria auditoria.
 * Responder grava a mensagem como da equipe e deixa a conversa `answered`; o cliente vê a resposta no sistema.
 */
export type HubSupportAction =
  | { action: "reply"; actor: string; message: string }
  | { action: "close"; actor: string };

export type HubSupportActionResult = {
  contract: typeof HUB_CONTRACT_VERSION;
  system: string;
  ticket: HubSupportTicket;
};

/**
 * Erros das rotas de suporte: status HTTP 4xx com corpo `{ error: HubSupportErrorCode, message: string }`.
 */
export type HubSupportErrorCode = "INVALID_REQUEST" | "TICKET_NOT_FOUND" | "TICKET_CLOSED" | "UNSUPPORTED_ACTION";
