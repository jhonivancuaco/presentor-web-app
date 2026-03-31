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

  const { targetUrl, replacement } = await request.json();
  if (!targetUrl || !replacement?.name || !replacement?.url) {
    return NextResponse.json({ error: 'Target media and replacement attachment are required' }, { status: 400 });
  }

  let replaced = false;
  const nextAttachments = (product.attachments || []).map((item) => {
    const current = item.toObject() as Record<string, unknown>;
    if (current.url !== targetUrl) {
      return current;
    }

    replaced = true;
    return {
      ...current,
      name: replacement.name,
      url: replacement.url,
      thumbnail_url:
        typeof replacement.thumbnail_url === 'string'
          ? replacement.thumbnail_url
          : typeof current.thumbnail_url === 'string'
            ? current.thumbnail_url
            : null,
      type: typeof replacement.type === 'string' ? replacement.type : current.type || null,
      title: typeof replacement.title === 'string' ? replacement.title : current.title || null,
      size: typeof replacement.size === 'number' ? replacement.size : current.size || null,
      status: typeof replacement.status === 'string' ? replacement.status : current.status || null,
      uploaded_at:
        typeof replacement.uploaded_at === 'string'
          ? replacement.uploaded_at
          : typeof current.uploaded_at === 'string'
            ? current.uploaded_at
            : null,
      converted_at:
        typeof replacement.converted_at === 'string'
          ? replacement.converted_at
          : typeof current.converted_at === 'string'
            ? current.converted_at
            : null,
      source_name:
        typeof replacement.source_name === 'string' ? replacement.source_name : current.source_name || null,
    };
  });

  if (!replaced) {
    return NextResponse.json({ error: 'Target media not found' }, { status: 404 });
  }

  product.set('attachments', nextAttachments);
  product.updated_at = new Date();
  await product.save();

  return NextResponse.json({ product: toEntity(product) });
}
