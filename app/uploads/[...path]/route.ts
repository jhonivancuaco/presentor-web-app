import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

const PUBLIC_UPLOADS_DIR = path.resolve(process.cwd(), 'public/uploads');

function getContentType(filePath: string) {
  const extension = path.extname(filePath).toLowerCase();

  switch (extension) {
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.webp':
      return 'image/webp';
    case '.gif':
      return 'image/gif';
    case '.svg':
      return 'image/svg+xml';
    case '.pdf':
      return 'application/pdf';
    case '.ppt':
      return 'application/vnd.ms-powerpoint';
    case '.pptx':
      return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    default:
      return 'application/octet-stream';
  }
}

function resolveUploadFilePath(segments: string[]) {
  const relativePath = segments.join('/');
  const filePath = path.normalize(path.join(PUBLIC_UPLOADS_DIR, relativePath));

  if (!filePath.startsWith(PUBLIC_UPLOADS_DIR)) {
    throw new Error('Invalid upload path');
  }

  return filePath;
}

async function serveUpload(request: NextRequest, context: { params: Promise<{ path: string[] }> }, headOnly = false) {
  try {
    const { path: segments } = await context.params;
    const filePath = resolveUploadFilePath(segments);
    const stats = await fs.stat(filePath);

    if (!stats.isFile()) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    const headers = new Headers({
      'Content-Type': getContentType(filePath),
      'Content-Length': String(stats.size),
      'Cache-Control': 'public, max-age=31536000, immutable',
    });

    if (headOnly) {
      return new NextResponse(null, { headers });
    }

    const buffer = await fs.readFile(filePath);
    return new NextResponse(buffer, { headers });
  } catch {
    return NextResponse.json({ error: 'File not found' }, { status: 404 });
  }
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return serveUpload(request, context);
}

export async function HEAD(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return serveUpload(request, context, true);
}
