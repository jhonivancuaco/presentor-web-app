import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../src/server/db';
import { Product, toEntity } from '../../../src/server/models';
import { getAccessContext } from '../../../src/server/access';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  await connectToDatabase();

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const products = await Product.find({ company_id: access.companyId }).sort({ created_at: -1 });
  return NextResponse.json({ products: products.map(toEntity) });
}

export async function POST(request: NextRequest) {
  await connectToDatabase();

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { name, brand, category, description, image_url, attachments } = await request.json();

  if (!name) {
    return NextResponse.json({ error: 'Name is required' }, { status: 400 });
  }

  const normalizedAttachments = Array.isArray(attachments)
    ? attachments
        .filter(
          (
            item
          ): item is {
            name: string;
            url: string;
            group_id?: string | null;
            source_name?: string | null;
            thumbnail_url?: string | null;
            type?: string | null;
            title?: string | null;
            size?: number | null;
            status?: string | null;
            uploaded_at?: string | null;
            converted_at?: string | null;
            page_number?: number | null;
            hotspots?: Array<{
              id: string;
              label?: string | null;
              x: number;
              y: number;
              width: number;
              height: number;
              shape?: string | null;
              target_page_id?: string | null;
              target_url?: string | null;
            }>;
          } => Boolean(item?.name && item?.url)
        )
        .map((item) => ({
          name: item.name,
          url: item.url,
          group_id: item.group_id || null,
          source_name: item.source_name || null,
          thumbnail_url: item.thumbnail_url || null,
          type: item.type || null,
          title: item.title || null,
          size: typeof item.size === 'number' ? item.size : null,
          status: item.status || null,
          uploaded_at: typeof item.uploaded_at === 'string' ? item.uploaded_at : null,
          converted_at: typeof item.converted_at === 'string' ? item.converted_at : null,
          page_number: typeof item.page_number === 'number' ? item.page_number : null,
          hotspots: Array.isArray(item.hotspots)
            ? item.hotspots
                .filter((hotspot) => hotspot?.id)
                .map((hotspot) => ({
                  id: hotspot.id,
                  label: hotspot.label || 'Hotspot',
                  x: Number(hotspot.x || 0),
                  y: Number(hotspot.y || 0),
                  width: Number(hotspot.width || 0),
                  height: Number(hotspot.height || 0),
                  shape: hotspot.shape || 'rectangle',
                  target_page_id: hotspot.target_page_id || null,
                  target_url: hotspot.target_url || null,
                }))
            : [],
        }))
    : [];

  const product = await Product.create({
    name,
    brand: brand || null,
    category: category || null,
    description: description || null,
    image_url: image_url || null,
    attachments: normalizedAttachments,
    company_id: access.companyId,
    updated_at: new Date(),
  });

  return NextResponse.json({ product: toEntity(product) }, { status: 201 });
}
