import { NextRequest, NextResponse } from 'next/server';
import { saveUpload, deleteUploadByUrl } from '../../../../src/server/uploads';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('logo');

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const url = await saveUpload(file, request.nextUrl.origin, {
      directory: 'logos',
      maxSizeBytes: 5 * 1024 * 1024,
      allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
      allowedExtensions: ['.png', '.jpg', '.jpeg', '.webp', '.gif'],
      defaultExtension: '.png',
      oversizeMessage: 'Logo must be 5MB or less',
      invalidTypeMessage: 'Only image uploads are allowed',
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
