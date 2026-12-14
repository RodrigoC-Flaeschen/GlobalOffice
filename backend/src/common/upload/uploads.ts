/*
 * Regras únicas para arquivos enviados pelos usuários.
 *
 * - O nome gravado no disco é sempre gerado pelo servidor (UUID). Nada que venha da
 *   requisição (id da URL, nome original) entra no caminho: assim ninguém consegue
 *   gravar fora da pasta de uploads (path traversal).
 * - Só extensões da lista são aceitas. Imagens têm o conteúdo conferido depois do
 *   envio (os primeiros bytes), porque o "tipo" informado pelo navegador pode ser falso.
 * - Todo upload tem limite de tamanho.
 * - Só as fotos (`uploads/fotos`) são servidas diretamente; documentos e anexos saem
 *   apenas por rotas com login que conferem o cliente (ver `sendUploadedFile`).
 */
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { closeSync, existsSync, mkdirSync, openSync, readSync, unlinkSync, createReadStream } from 'fs';
import { basename, extname, join, resolve, sep } from 'path';
import { diskStorage, memoryStorage } from 'multer';
import type { Response } from 'express';

export const UPLOADS_ROOT = join(process.cwd(), 'uploads');

export const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif'];
export const DOCUMENT_EXTENSIONS = [
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'xlsm', 'csv', 'txt', 'rtf', 'odt', 'ods', 'odp',
  'ppt', 'pptx', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'tif', 'tiff', 'bmp', 'heic',
  'zip', 'rar', '7z', 'xml', 'ofx', 'ret', 'rem', 'msg', 'eml', 'mp3', 'ogg', 'wav', 'mp4',
];
export const SPREADSHEET_EXTENSIONS = ['xlsx', 'xls', 'xlsm', 'csv', 'ods'];

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024;
export const MAX_SPREADSHEET_BYTES = 15 * 1024 * 1024;

/** Extensão (minúscula, sem ponto) do nome original, se estiver na lista; senão erro. */
export function allowedExtension(originalName: string, allowed: string[]): string {
  const ext = extname(originalName || '').replace('.', '').toLowerCase();
  if (!ext || !allowed.includes(ext)) {
    throw new BadRequestException(`Tipo de arquivo não permitido. Aceitos: ${allowed.join(', ')}`);
  }
  return ext;
}

/** Nome seguro gerado pelo servidor. */
export function safeStoredName(originalName: string, allowed: string[], prefix = ''): string {
  const ext = allowedExtension(originalName, allowed);
  const p = prefix.replace(/[^a-z0-9-]/gi, '');
  return `${p ? `${p}-` : ''}${randomUUID()}.${ext}`;
}

function fileFilterFor(allowed: string[]) {
  return (_req: unknown, file: Express.Multer.File, cb: (e: Error | null, ok: boolean) => void) => {
    try {
      allowedExtension(file.originalname, allowed);
      cb(null, true);
    } catch (e) {
      cb(e as Error, false);
    }
  };
}

/** Opções do multer para gravar em `uploads/<subdir>` com nome seguro. */
export function diskUploadOptions(
  subdir: string,
  opts: { allowed: string[]; maxBytes: number; prefix?: string },
) {
  return {
    storage: diskStorage({
      destination: (_req, _file, cb) => {
        const dir = join(UPLOADS_ROOT, subdir);
        if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (_req, file, cb) => {
        try {
          cb(null, safeStoredName(file.originalname, opts.allowed, opts.prefix));
        } catch (e) {
          cb(e as Error, '');
        }
      },
    }),
    limits: { fileSize: opts.maxBytes, files: 1 },
    fileFilter: fileFilterFor(opts.allowed),
  };
}

export const imageUploadOptions = (prefix?: string) =>
  diskUploadOptions('fotos', { allowed: IMAGE_EXTENSIONS, maxBytes: MAX_IMAGE_BYTES, prefix });

export const documentUploadOptions = (subdir: string) =>
  diskUploadOptions(subdir, { allowed: DOCUMENT_EXTENSIONS, maxBytes: MAX_DOCUMENT_BYTES });

/** Upload em memória (planilhas de importação), com limite e lista de extensões. */
export function memoryUploadOptions(opts: { allowed: string[]; maxBytes: number }) {
  return {
    storage: memoryStorage(),
    limits: { fileSize: opts.maxBytes, files: 1 },
    fileFilter: fileFilterFor(opts.allowed),
  };
}

/** Confere pelos primeiros bytes que o arquivo é mesmo uma imagem (png, jpg, gif, webp). */
export function isRealImage(head: Buffer): boolean {
  if (head.length < 12) return false;
  const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  const jpg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  const gif = head.subarray(0, 4).toString('ascii') === 'GIF8';
  const webp = head.subarray(0, 4).toString('ascii') === 'RIFF' && head.subarray(8, 12).toString('ascii') === 'WEBP';
  return png || jpg || gif || webp;
}

/** Para uma foto já gravada: apaga e recusa se o conteúdo não for imagem. */
export function assertUploadedImage(file: Express.Multer.File | undefined): Express.Multer.File {
  if (!file) throw new BadRequestException('Envie uma imagem');
  const head = Buffer.alloc(12);
  let fd: number | null = null;
  try {
    fd = openSync(file.path, 'r');
    readSync(fd, head, 0, 12, 0);
  } finally {
    if (fd !== null) closeSync(fd);
  }
  if (!isRealImage(head)) {
    try { unlinkSync(file.path); } catch { /* já removido */ }
    throw new BadRequestException('O arquivo enviado não é uma imagem válida (use PNG, JPG, GIF ou WEBP)');
  }
  return file;
}

/**
 * Caminho no disco de um arquivo salvo em `uploads/<subdir>`, a partir do que está no
 * banco. Usa só o nome do arquivo (basename) e confere que fica dentro da pasta.
 */
export function resolveUploadedPath(subdir: string, storedPath: string | null | undefined): string {
  if (!storedPath) throw new NotFoundException('Arquivo não encontrado');
  const dir = resolve(UPLOADS_ROOT, subdir);
  const full = resolve(dir, basename(storedPath));
  if (!full.startsWith(dir + sep) || !existsSync(full)) throw new NotFoundException('Arquivo não encontrado');
  return full;
}

const SAFE_INLINE_MIMES = ['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp'];

/**
 * Envia um arquivo enviado por usuário. Só PDF e imagens comuns podem abrir no
 * navegador (`inline`); qualquer outro tipo (HTML, SVG, scripts) vai como download
 * genérico. O CSP "sandbox" impede que o arquivo rode código no endereço do sistema.
 */
export function sendUploadedFile(
  res: Response,
  fullPath: string,
  opts: { nome?: string | null; mime?: string | null; inline?: boolean } = {},
) {
  const nome = (opts.nome || basename(fullPath)).replace(/[\r\n"]/g, '');
  const porExtensao: Record<string, string> = {
    '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.gif': 'image/gif', '.webp': 'image/webp',
  };
  const mime = (opts.mime || porExtensao[extname(fullPath).toLowerCase()] || '').toLowerCase().split(';')[0].trim();
  const safeMime = SAFE_INLINE_MIMES.includes(mime) ? mime : 'application/octet-stream';
  const disposition = opts.inline && safeMime !== 'application/octet-stream' ? 'inline' : 'attachment';
  res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodeURIComponent(nome)}`);
  res.setHeader('Content-Type', safeMime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  createReadStream(fullPath).pipe(res);
}
