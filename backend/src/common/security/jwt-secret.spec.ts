import { mkdtempSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { assertStrongJwtSecret, ensureJwtSecret } from './jwt-secret';

describe('segredo do JWT', () => {
  it('recusa segredo curto', () => {
    expect(() => assertStrongJwtSecret('curto')).toThrow();
  });

  it('recusa o segredo que já esteve no docker-compose', () => {
    expect(() =>
      assertStrongJwtSecret('homologacao-troque-este-segredo-com-32-caracteres'),
    ).toThrow(/público/);
  });

  it('em produção recusa segredo conhecido vindo do ambiente', () => {
    const env: NodeJS.ProcessEnv = {
      NODE_ENV: 'production',
      JWT_SECRET: 'homologacao-troque-este-segredo-com-32-caracteres',
    };
    expect(() => ensureJwtSecret(env)).toThrow();
  });

  it('sem JWT_SECRET gera um aleatório no arquivo e reaproveita depois', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'jwt-')), 'segredo');
    const env1: NodeJS.ProcessEnv = { NODE_ENV: 'production', JWT_SECRET_FILE: file };
    ensureJwtSecret(env1);
    expect(env1.JWT_SECRET!.length).toBeGreaterThanOrEqual(32);
    expect(readFileSync(file, 'utf8')).toBe(env1.JWT_SECRET);
    const env2: NodeJS.ProcessEnv = { NODE_ENV: 'production', JWT_SECRET_FILE: file };
    ensureJwtSecret(env2);
    expect(env2.JWT_SECRET).toBe(env1.JWT_SECRET);
  });

  it('sem segredo e sem arquivo, não sobe', () => {
    expect(() => ensureJwtSecret({ NODE_ENV: 'production' })).toThrow();
  });
});
