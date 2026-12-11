// Gera dist/_headers e dist/_routes.json (Cloudflare Pages) com a política de segurança do app. Roda depois do `vite build`.
// A única parte que depende do ambiente é a origem da API (VITE_API_URL), liberada em `connect-src`.
// Sem VITE_API_URL o app é local-only e a política não libera nenhum destino externo.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const raw = process.env.VITE_API_URL ?? (existsSync('.env.production') ? /^VITE_API_URL=(.*)$/m.exec(readFileSync('.env.production', 'utf8'))?.[1] : '') ?? '';
let apiOrigin = '';
// `same-origin`: a API é servida no MESMO host do app (Pages Functions em /api/*); nenhum destino externo é liberado.
if (raw && raw.trim() !== 'same-origin') {
  const u = new URL(raw.trim()); // lança se for inválida: o build falha em vez de publicar uma política errada
  if (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) throw new Error('VITE_API_URL precisa ser https (ou localhost).');
  apiOrigin = u.origin;
}
// Cloudflare Web Analytics (opcional): com VITE_CF_BEACON_TOKEN o app carrega o beacon (src/webAnalytics.ts) e a política
// libera só o script e o envio dele. Sem o token, nada muda.
const beaconToken = (process.env.VITE_CF_BEACON_TOKEN ?? (existsSync('.env.production') ? /^VITE_CF_BEACON_TOKEN=(.*)$/m.exec(readFileSync('.env.production', 'utf8'))?.[1] : '') ?? '').trim();
if (beaconToken && !/^[a-f0-9]{32}$/.test(beaconToken)) throw new Error('VITE_CF_BEACON_TOKEN inválido (32 caracteres hexadecimais).');
const beacon = Boolean(beaconToken);
const csp = [
  "default-src 'self'",
  `script-src 'self'${beacon ? ' https://static.cloudflareinsights.com' : ''}`,
  "style-src 'self' 'unsafe-inline'", // o app usa atributos style inline do React; scripts continuam restritos a 'self'
  "img-src 'self' data:",
  "font-src 'self'",
  `connect-src 'self'${apiOrigin ? ` ${apiOrigin}` : ''}${beacon ? ' https://cloudflareinsights.com' : ''}`,
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');

const headers = `# Gerado por scripts/generate-headers.mjs (não edite o arquivo em dist/).
/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin

# Arquivos com hash no nome nunca mudam: cache longo.
/assets/*
  Cache-Control: public, max-age=31536000, immutable

# A página e a configuração mudam a cada publicação: sempre revalidar.
/
  Cache-Control: no-cache
/index.html
  Cache-Control: no-cache

# Painel do proprietário: fora de buscadores e sem cache compartilhado (a permissão é sempre decidida pelo servidor).
/admin
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store
/admin/*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store
`;
writeFileSync('dist/_headers', headers);
// Cloudflare Pages: as Functions só rodam onde são necessárias (o resto é estático, sem consumir a cota de Functions).
writeFileSync('dist/_routes.json', JSON.stringify({ version: 1, include: ['/api/*', '/o/*'], exclude: [] }, null, 2) + '\n');
console.log(`dist/_headers gerado (connect-src: ${apiOrigin || "somente 'self'"}).`);
