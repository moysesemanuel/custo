import { isInternalVisit } from './internalVisit';

/** Token do site no Cloudflare Web Analytics (público: vai no HTML de qualquer site medido). */
export const CF_BEACON_TOKEN_PATTERN = /^[a-f0-9]{32}$/;

/**
 * Contagem de visitas (Cloudflare Web Analytics, sem cookies), lida pelo Dabi Hub.
 * Só com VITE_CF_BEACON_TOKEN no build e fora de visitas internas (equipe e agentes de teste: ver internalVisit.ts).
 * O script é inserido aqui, e não pela injeção automática do Pages, porque a CSP só libera o domínio do beacon
 * quando o token existe (scripts/generate-headers.mjs).
 */
export function startWebAnalytics(token = import.meta.env.VITE_CF_BEACON_TOKEN): boolean {
  if (!token || !CF_BEACON_TOKEN_PATTERN.test(token) || isInternalVisit()) return false;
  const script = document.createElement('script');
  script.defer = true;
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  script.dataset.cfBeacon = JSON.stringify({ token, spa: true });
  document.head.appendChild(script);
  return true;
}
