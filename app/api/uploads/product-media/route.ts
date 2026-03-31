import { NextRequest, NextResponse } from 'next/server';
import { deleteUploadByUrl, isUploadFile, saveUpload } from '../../../../src/server/uploads';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!isUploadFile(file)) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const lowerName = file.name.toLowerCase();
    const isDocument =
      file.type === 'application/pdf' ||
      file.type === 'application/vnd.ms-powerpoint' ||
      file.type === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
      lowerName.endsWith('.pdf') ||
      lowerName.endsWith('.ppt') ||
      lowerName.endsWith('.pptx');
    const isHtml = file.type === 'text/html' || lowerName.endsWith('.html') || lowerName.endsWith('.htm');
    const url = await saveUpload(file, request.nextUrl.origin, {
      directory: 'products',
      maxSizeBytes: 10 * 1024 * 1024,
      allowedMimeTypes: isDocument
        ? [
            'application/pdf',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          ]
        : isHtml
          ? ['text/html']
          : ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
      allowedExtensions: isDocument
        ? ['.pdf', '.ppt', '.pptx']
        : isHtml
          ? ['.html', '.htm']
          : ['.png', '.jpg', '.jpeg', '.webp', '.gif'],
      defaultExtension: isDocument ? '.pdf' : isHtml ? '.html' : '.png',
      oversizeMessage: isDocument || isHtml ? 'Media file must be 10MB or less' : 'Image must be 10MB or less',
      invalidTypeMessage: isDocument
        ? 'Only PDF, PPT, and PPTX files are allowed'
        : isHtml
          ? 'Only HTML uploads are allowed'
          : 'Only image uploads are allowed',
    });

    return NextResponse.json({ url }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message || 'Upload failed' }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { url } = await request.json();
    await deleteUploadByUrl(url, request.nextUrl.origin);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message || 'Failed to delete upload' }, { status: 400 });
  }
}
