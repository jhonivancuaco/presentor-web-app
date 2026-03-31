import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../../src/server/db';
import { Product, toEntity } from '../../../../../src/server/models';
import { getAccessContext } from '../../../../../src/server/access';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ id: string }> };

function normalizeAttachments(input: unknown) {
  return Array.isArray(input)
    ? input
        .filter((item): item is Record<string, unknown> & { name: string; url: string } => {
          if (!item || typeof item !== 'object') {
            return false;
          }

          return typeof item.name === 'string' && typeof item.url === 'string';
        })
        .map((item) => ({
          name: item.name,
          url: item.url,
          group_id: typeof item.group_id === 'string' ? item.group_id : null,
          source_name: typeof item.source_name === 'string' ? item.source_name : null,
          thumbnail_url: typeof item.thumbnail_url === 'string' ? item.thumbnail_url : null,
          type: typeof item.type === 'string' ? item.type : null,
          title: typeof item.title === 'string' ? item.title : null,
          size: typeof item.size === 'number' ? item.size : null,
          status: typeof item.status === 'string' ? item.status : null,
          uploaded_at: typeof item.uploaded_at === 'string' ? item.uploaded_at : null,
          converted_at: typeof item.converted_at === 'string' ? item.converted_at : null,
          page_number: typeof item.page_number === 'number' ? item.page_number : null,
          hotspots: Array.isArray(item.hotspots) ? item.hotspots : [],
        }))
    : [];
}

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

  const body = await request.json();
  const attachments = normalizeAttachments(body.attachments);
  if (!attachments.length) {
    return NextResponse.json({ error: 'At least one attachment is required' }, { status: 400 });
  }

  product.set('attachments', [...(product.attachments || []).map((item) => item.toObject()), ...attachments]);
  product.updated_at = new Date();
  await product.save();

  return NextResponse.json({ product: toEntity(product) });
}
