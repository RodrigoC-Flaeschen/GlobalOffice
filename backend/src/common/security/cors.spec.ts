import { allowedCorsOrigins, rotaDeFormularioPublico } from './cors';

describe('origens liberadas no CORS', () => {
  it('em produção aceita só FRONTEND_URL e CORS_ORIGINS exatos', () => {
    const o = allowedCorsOrigins({
      NODE_ENV: 'production',
      FRONTEND_URL: 'https://app.exemplo.com.br',
      CORS_ORIGINS: 'https://outro.exemplo.com.br, https://x.exemplo.com.br',
    });
    expect(o).toEqual([
      'https://app.exemplo.com.br',
      'https://outro.exemplo.com.br',
      'https://x.exemplo.com.br',
    ]);
    expect(o).not.toContain('http://localhost:5173');
    expect(o.some((x) => x.includes('devmania'))).toBe(false);
  });

  it('fora de produção inclui o Vite local', () => {
    expect(allowedCorsOrigins({ NODE_ENV: 'development' })).toContain(
      'http://localhost:5173',
    );
  });
});

describe('rotaDeFormularioPublico', () => {
  it('só a entrada pública do CRM fica aberta a qualquer site', () => {
    expect(rotaDeFormularioPublico('/api/v1/crm/entrada/site')).toBe(true);
    expect(rotaDeFormularioPublico('/api/v1/crm/entrada/site?x=1')).toBe(true);
    expect(rotaDeFormularioPublico('/api/v1/crm/leads')).toBe(false);
    expect(
      rotaDeFormularioPublico('/api/v1/crm/entrada/site/../../users'),
    ).toBe(false);
    expect(
      rotaDeFormularioPublico('/api/v1/auth/login?/api/v1/crm/entrada/site'),
    ).toBe(false);
    expect(rotaDeFormularioPublico(undefined)).toBe(false);
  });
});
