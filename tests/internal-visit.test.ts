import { describe, expect, it } from 'vitest';
import { cookieDomainFor, decideInternalVisit } from '../src/internalVisit';

const base = { param: null, stored: false, cookie: false, webdriver: false };

describe('visita interna (equipe e agentes de teste fora da contagem de acessos)', () => {
  it('visitante comum conta e nada é gravado', () => {
    expect(decideInternalVisit(base)).toEqual({ internal: false, write: null });
  });
  it('?interno=1 marca; ?interno=0 desmarca', () => {
    expect(decideInternalVisit({ ...base, param: '1' })).toEqual({ internal: true, write: true });
    expect(decideInternalVisit({ ...base, param: '0', stored: true, cookie: true })).toEqual({ internal: false, write: false });
  });
  it('marcado só no cookie (veio de outro site da Dabi Tech) grava também no navegador', () => {
    expect(decideInternalVisit({ ...base, cookie: true })).toEqual({ internal: true, write: true });
  });
  it('navegador automatizado nunca conta', () => {
    expect(decideInternalVisit({ ...base, webdriver: true }).internal).toBe(true);
    expect(decideInternalVisit({ ...base, param: '0', webdriver: true }).internal).toBe(true);
  });
  it('cookie vale para todos os subdomínios só em dabitech.com.br', () => {
    expect(cookieDomainFor('custo.dabitech.com.br')).toBe('dabitech.com.br');
    expect(cookieDomainFor('localhost')).toBeNull();
    expect(cookieDomainFor('evildabitech.com.br')).toBeNull();
  });
});
