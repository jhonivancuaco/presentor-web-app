import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const PUBLIC_UPLOADS_DIR = path.resolve(process.cwd(), 'public/uploads');
const LEGACY_UPLOADS_PREFIX = '/uploads/';
const API_UPLOADS_PREFIX = '/api/uploads/file/';

interface UploadOptions {
  directory: string;
  maxSizeBytes: number;
  allowedMimeTypes: string[];
  allowedExtensions?: string[];
  defaultExtension: string;
  oversizeMessage: string;
  invalidTypeMessage: string;
}

export interface UploadFile {
  name: string;
  type: string;
  size: number;
  arrayBuffer: () => Promise<ArrayBuffer>;
}

export function isUploadFile(value: unknown): value is UploadFile {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Partial<UploadFile>;
  return (
    typeof candidate.name === 'string' &&
    typeof candidate.type === 'string' &&
    typeof candidate.size === 'number' &&
    typeof candidate.arrayBuffer === 'function'
  );
}

function ensureUploadsDir(directory: string) {
  const fullPath = path.join(PUBLIC_UPLOADS_DIR, directory);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
  }
  return fullPath;
}

function toApiUploadUrl(relativePath: string) {
  return `${API_UPLOADS_PREFIX}${String(relativePath || '').replace(/^\/+/, '')}`;
}

function getRelativeUploadPath(url: string, origin: string) {
  const parsed = new URL(url, origin);

  if (parsed.pathname.startsWith(API_UPLOADS_PREFIX)) {
    return parsed.pathname.slice(API_UPLOADS_PREFIX.length);
  }

  if (parsed.pathname.startsWith(LEGACY_UPLOADS_PREFIX)) {
    return parsed.pathname.slice(LEGACY_UPLOADS_PREFIX.length);
  }

  throw new Error('Invalid upload url');
}

export function getUploadsDir(directory: string) {
  return ensureUploadsDir(directory);
}

function extensionFor(file: UploadFile, defaultExtension: string) {
  const fromName = path.extname(file.name || '').toLowerCase();
  if (fromName) {
    return fromName;
  }

  if (file.type === 'image/png') return '.png';
  if (file.type === 'image/jpeg') return '.jpg';
  if (file.type === 'image/webp') return '.webp';
  if (file.type === 'image/gif') return '.gif';
  if (file.type === 'application/pdf') return '.pdf';
  return defaultExtension;
}

export async function saveUpload(file: UploadFile, origin: string, options: UploadOptions) {
  const extension = extensionFor(file, options.defaultExtension);
  const mimeAllowed = options.allowedMimeTypes.includes(file.type);
  const extensionAllowed = options.allowedExtensions?.includes(extension) ?? false;

  if (!mimeAllowed && !extensionAllowed) {
    throw new Error(options.invalidTypeMessage);
  }

  if (file.size > options.maxSizeBytes) {
    throw new Error(options.oversizeMessage);
  }

  const targetDirectory = ensureUploadsDir(options.directory);

  const filename = `${Date.now()}-${randomUUID()}${extension}`;
  const destination = path.join(targetDirectory, filename);

  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.promises.writeFile(destination, buffer);

  return toApiUploadUrl(`${options.directory}/${filename}`);
}

export async function saveGeneratedUpload(
  buffer: Buffer,
  options: {
    directory: string;
    extension?: string;
    filenamePrefix?: string;
  }
) {
  const targetDirectory = ensureUploadsDir(options.directory);
  const extension = String(options.extension || '.png').startsWith('.')
    ? String(options.extension || '.png')
    : `.${String(options.extension || 'png')}`;
  const prefix = String(options.filenamePrefix || 'generated').replace(/[^a-z0-9-_]+/gi, '-').toLowerCase();
  const filename = `${Date.now()}-${prefix}-${randomUUID()}${extension}`;
  const destination = path.join(targetDirectory, filename);

  await fs.promises.writeFile(destination, buffer);
  return toApiUploadUrl(`${options.directory}/${filename}`);
}

export function normalizeUploadUrl(url: string | null | undefined) {
  if (!url || typeof url !== 'string') {
    return null;
  }

  const trimmed = url.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith(API_UPLOADS_PREFIX)) {
    return trimmed;
  }

  if (trimmed.startsWith(LEGACY_UPLOADS_PREFIX)) {
    return toApiUploadUrl(trimmed.slice(LEGACY_UPLOADS_PREFIX.length));
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.pathname.startsWith(API_UPLOADS_PREFIX)) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    if (parsed.pathname.startsWith(LEGACY_UPLOADS_PREFIX)) {
      return `${toApiUploadUrl(parsed.pathname.slice(LEGACY_UPLOADS_PREFIX.length))}${parsed.search}${parsed.hash}`;
    }
  } catch {
    // Leave non-URL values unchanged.
  }

  return trimmed;
}

export async function deleteUploadByUrl(url: string, origin: string) {
  if (!url || typeof url !== 'string') {
    throw new Error('Missing upload url');
  }

  const relativePath = getRelativeUploadPath(url, origin);
  const fullPath = path.normalize(path.join(PUBLIC_UPLOADS_DIR, relativePath));

  if (!fullPath.startsWith(PUBLIC_UPLOADS_DIR)) {
    throw new Error('Invalid upload path');
  }

  if (fs.existsSync(fullPath)) {
    await fs.promises.unlink(fullPath);
  }
}

export function resolveUploadPath(url: string, origin = 'http://localhost') {
  if (!url || typeof url !== 'string') {
    throw new Error('Missing upload url');
  }

  const relativePath = getRelativeUploadPath(url, origin);
  const fullPath = path.normalize(path.join(PUBLIC_UPLOADS_DIR, relativePath));

  if (!fullPath.startsWith(PUBLIC_UPLOADS_DIR)) {
    throw new Error('Invalid upload path');
  }

  return fullPath;
}
