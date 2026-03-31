import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { resolveUploadPath, saveGeneratedUpload } from './uploads';

interface ConvertedAttachment {
  name: string;
  url: string;
  group_id: string;
  source_name: string;
  thumbnail_url: string;
  type: string;
  title: string;
  size: number | null;
  status: string;
  uploaded_at: string | null;
  converted_at: string;
  page_number: number;
  hotspots: [];
}

function slugify(value: string) {
  return String(value || 'document')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'document';
}

function getExtension(value: string) {
  return path.extname(String(value || '')).toLowerCase();
}

export function isConvertibleDocument(value?: string | null) {
  return ['.pdf', '.ppt', '.pptx'].includes(getExtension(String(value || '')));
}

function runCommand(command: string, args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stderr = '';
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(stderr.trim() || `${command} exited with code ${code}`));
    });
  });
}

async function convertOfficeDocumentToPdf(sourcePath: string, tempDir: string) {
  await runCommand('libreoffice', [
    '--headless',
    '--convert-to',
    'pdf',
    '--outdir',
    tempDir,
    sourcePath,
  ]);

  const pdfPath = path.join(
    tempDir,
    `${path.basename(sourcePath, path.extname(sourcePath))}.pdf`
  );
  await fs.access(pdfPath);
  return pdfPath;
}

async function convertPdfToImages(pdfPath: string, tempDir: string) {
  const outputPrefix = path.join(tempDir, 'page');
  await runCommand('pdftoppm', ['-png', '-r', '144', pdfPath, outputPrefix]);

  const files = await fs.readdir(tempDir);
  return files
    .filter((file) => /^page-\d+\.png$/i.test(file))
    .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }))
    .map((file) => path.join(tempDir, file));
}

export async function convertDocumentUploadToImageAttachments(input: {
  sourceUrl: string;
  sourceName: string;
  size?: number | null;
  uploadedAt?: string | null;
}) {
  const sourcePath = resolveUploadPath(input.sourceUrl);
  const sourceName = String(input.sourceName || path.basename(sourcePath));
  const extension = getExtension(sourceName);
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'presentor-convert-'));
  const groupId = randomUUID();

  try {
    let pdfPath = sourcePath;

    if (extension === '.ppt' || extension === '.pptx') {
      pdfPath = await convertOfficeDocumentToPdf(sourcePath, tempDir);
    }

    const imagePaths = await convertPdfToImages(pdfPath, tempDir);
    if (!imagePaths.length) {
      throw new Error('No PDF pages were converted into images');
    }

    const baseName = slugify(path.basename(sourceName, extension));
    const attachments: ConvertedAttachment[] = [];
    const convertedAt = new Date().toISOString();

    for (let index = 0; index < imagePaths.length; index += 1) {
      const imagePath = imagePaths[index];
      const buffer = await fs.readFile(imagePath);
      const pageNumber = index + 1;
      const url = await saveGeneratedUpload(buffer, {
        directory: 'products',
        extension: '.png',
        filenamePrefix: `${baseName}-page-${pageNumber}`,
      });

      attachments.push({
        name: `${baseName}-page-${pageNumber}.png`,
        url,
        group_id: groupId,
        source_name: sourceName,
        thumbnail_url: url,
        type: 'image',
        title: `${sourceName} - Page ${pageNumber}`,
        size: input.size ?? null,
        status: 'ready',
        uploaded_at: input.uploadedAt || null,
        converted_at: convertedAt,
        page_number: pageNumber,
        hotspots: [],
      });
    }

    return attachments;
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
