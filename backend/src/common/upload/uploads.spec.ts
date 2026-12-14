import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { IMAGE_EXTENSIONS, UPLOADS_ROOT, isRealImage, resolveUploadedPath, safeStoredName } from './uploads';

describe('regras de upload', () => {
  it('nome gerado pelo servidor, sem nada da requisição', () => {
    const n = safeStoredName('../../dist/x.png', IMAGE_EXTENSIONS, 'usuario');
    expect(n).toMatch(/^usuario-[0-9a-f-]{36}\.png$/);
  });

  it('recusa extensões fora da lista', () => {
    expect(() => safeStoredName('x.html', IMAGE_EXTENSIONS)).toThrow();
    expect(() => safeStoredName('x.svg', IMAGE_EXTENSIONS)).toThrow();
    expect(() => safeStoredName('semextensao', IMAGE_EXTENSIONS)).toThrow();
  });

  it('confere o conteúdo da imagem', () => {
    const png = Buffer.from('89504e470d0a1a0a0000000d', 'hex');
    expect(isRealImage(png)).toBe(true);
    expect(isRealImage(Buffer.from('<script>alert(1)</script>'))).toBe(false);
  });

  it('download só lê dentro da pasta, mesmo com caminho malicioso no banco', () => {
    const dir = join(UPLOADS_ROOT, 'teste-unitario');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'ok.pdf'), 'x');
    expect(resolveUploadedPath('teste-unitario', 'uploads/teste-unitario/ok.pdf')).toBe(join(dir, 'ok.pdf'));
    expect(() => resolveUploadedPath('teste-unitario', '/etc/passwd')).toThrow();
    expect(() => resolveUploadedPath('teste-unitario', '../../package.json')).toThrow();
  });
});
