/**
 * Visitas internas (a equipe e os agentes de teste) não entram na medição de acessos.
 *
 * - Abra qualquer site em *.dabitech.com.br com `?interno=1`, uma vez em cada navegador ou aparelho: o cookie vale para
 *   todos os sites da Dabi Tech (Dabi Price, Emanor, Cuidaí Kids, Custô e o institucional). `?interno=0` desfaz.
 * - Navegadores automatizados (Playwright, Puppeteer, Selenium) se declaram por `navigator.webdriver` e nunca contam.
 *
 * Mesmo código nos sites da Dabi Tech: ao mudar aqui, mude nos outros.
 */

export const INTERNAL_VISIT_NAME = "dabi_interno";
const ROOT_DOMAIN = "dabitech.com.br";
/** Os navegadores limitam cookies a 400 dias. */
const MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

/** Pura, para teste: a visita é interna? E o que gravar (true = marcar, false = desmarcar, null = nada). */
export function decideInternalVisit(input: {
  param: string | null;
  stored: boolean;
  cookie: boolean;
  webdriver: boolean;
}): { internal: boolean; write: boolean | null } {
  if (input.param === "0") return { internal: input.webdriver, write: false };
  const marked = input.param === "1" || input.stored || input.cookie;
  // Grava de novo quando falta em um dos dois lugares: renova o prazo do cookie e recupera o que o navegador apagou.
  const write = input.param === "1" || (marked && !(input.stored && input.cookie)) ? true : null;
  return { internal: marked || input.webdriver, write };
}

/** Domínio do cookie: o principal, para valer em todos os subdomínios; fora dele (localhost, prévias), só o host. */
export function cookieDomainFor(hostname: string): string | null {
  return hostname === ROOT_DOMAIN || hostname.endsWith(`.${ROOT_DOMAIN}`) ? ROOT_DOMAIN : null;
}

function write(on: boolean) {
  const domain = cookieDomainFor(window.location.hostname);
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie =
    `${INTERNAL_VISIT_NAME}=${on ? "1" : ""}; Path=/; SameSite=Lax; Max-Age=${on ? MAX_AGE_SECONDS : 0}` +
    `${domain ? `; Domain=${domain}` : ""}${secure}`;
  try {
    if (on) window.localStorage.setItem(INTERNAL_VISIT_NAME, "1");
    else window.localStorage.removeItem(INTERNAL_VISIT_NAME);
  } catch {
    // Armazenamento bloqueado: fica só o cookie.
  }
}

let cached: boolean | null = null;

/** Para useSyncExternalStore: a marca não muda durante a página. */
export const subscribeInternalVisit = () => () => {};

/** No servidor é sempre false. No navegador, decide uma vez por carregamento de página. */
export function isInternalVisit(): boolean {
  if (typeof window === "undefined") return false;
  if (cached !== null) return cached;

  let decision: ReturnType<typeof decideInternalVisit>;
  try {
    let stored = false;
    try {
      stored = window.localStorage.getItem(INTERNAL_VISIT_NAME) === "1";
    } catch {
      stored = false;
    }
    decision = decideInternalVisit({
      param: new URLSearchParams(window.location.search).get("interno"),
      stored,
      cookie: (document.cookie ?? "").split("; ").includes(`${INTERNAL_VISIT_NAME}=1`),
      webdriver: navigator.webdriver === true,
    });
    if (decision.write !== null) write(decision.write);
  } catch {
    // Ambiente sem cookie ou armazenamento: conta como visita comum.
    decision = { internal: false, write: null };
  }
  if (decision.internal) console.info("[medição] Visita interna: não entra nos acessos.");
  cached = decision.internal;
  return cached;
}
