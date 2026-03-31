import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../src/server/db';
import { deleteUploadByUrl } from '../../../../src/server/uploads';
import { Product, toEntity } from '../../../../src/server/models';
import { getAccessContext } from '../../../../src/server/access';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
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

  return NextResponse.json({ product: toEntity(product) });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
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
  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.brand !== undefined) updates.brand = body.brand || null;
  if (body.category !== undefined) updates.category = body.category || null;
  if (body.description !== undefined) updates.description = body.description;
  if (body.image_url !== undefined) updates.image_url = body.image_url || null;
  if (body.attachments !== undefined) {
    updates.attachments = Array.isArray(body.attachments)
      ? body.attachments
          .filter((item: unknown): item is Record<string, unknown> & { name: string; url: string } => {
            if (!item || typeof item !== 'object') {
              return false;
            }
            const candidate = item as { name?: unknown; url?: unknown };
            return typeof candidate.name === 'string' && typeof candidate.url === 'string';
          })
          .map((item: Record<string, unknown> & { name: string; url: string }) => ({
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
            hotspots: Array.isArray(item.hotspots)
              ? item.hotspots
                  .filter(
                    (hotspot: unknown): hotspot is Record<string, unknown> =>
                      Boolean(hotspot && typeof hotspot === 'object')
                  )
                  .map((hotspot: Record<string, unknown>) => ({
                    id: typeof hotspot.id === 'string' ? hotspot.id : crypto.randomUUID(),
                    label: typeof hotspot.label === 'string' ? hotspot.label : 'Hotspot',
                    x: Number(hotspot.x || 0),
                    y: Number(hotspot.y || 0),
                    width: Number(hotspot.width || 0),
                    height: Number(hotspot.height || 0),
                    shape: typeof hotspot.shape === 'string' ? hotspot.shape : 'rectangle',
                    target_page_id: typeof hotspot.target_page_id === 'string' ? hotspot.target_page_id : null,
                    target_url: typeof hotspot.target_url === 'string' ? hotspot.target_url : null,
                  }))
              : [],
          }))
      : [];
  }

  const updated = await Product.findByIdAndUpdate(product._id, { ...updates, updated_at: new Date() }, { new: true });
  if (!updated) {
    return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  }
  return NextResponse.json({ product: toEntity(updated) });
}

export async function DELETE(request: NextRequest, context: RouteContext) {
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

  const uploadsToDelete = [
    product.image_url,
    ...((product.attachments || []).map((attachment: { url: string }) => attachment.url)),
  ].filter(Boolean) as string[];

  await Product.deleteOne({ _id: product._id });
  await Promise.all(uploadsToDelete.map((url) => deleteUploadByUrl(url, request.nextUrl.origin).catch(() => undefined)));
  return new NextResponse(null, { status: 204 });
}
