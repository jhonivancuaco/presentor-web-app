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
        .filter((item): item is { name: string; url: string } => Boolean(item?.name && item?.url))
        .map((item) => ({ name: item.name, url: item.url }))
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
