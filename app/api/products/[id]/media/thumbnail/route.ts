import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../../../src/server/db';
import { Product, toEntity } from '../../../../../../src/server/models';
import { getAccessContext } from '../../../../../../src/server/access';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  await connectToDatabase();
  const { id } = await context.params;

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const product = await Product.findById(id);
  if (!product || product.company_id !== access.companyId) {
    return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  }

  const { attachmentUrl, thumbnailUrl } = await request.json();
  const matchedAttachment = (product.attachments || []).find((item) => item.url === attachmentUrl);

  const nextThumbnail =
    typeof thumbnailUrl === 'string' && thumbnailUrl.trim()
      ? thumbnailUrl.trim()
      : matchedAttachment
        ? String(matchedAttachment.thumbnail_url || matchedAttachment.url || '').trim()
        : '';

  if (!nextThumbnail) {
    return NextResponse.json({ error: 'A thumbnail source is required' }, { status: 400 });
  }

  product.image_url = nextThumbnail;
  product.updated_at = new Date();
  await product.save();

  return NextResponse.json({ product: toEntity(product) });
}
