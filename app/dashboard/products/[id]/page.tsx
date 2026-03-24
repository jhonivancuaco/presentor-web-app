import { ProductDetailsPage } from '../../../../src/views/dashboard/ProductDetailsPage';

export default async function DashboardProductDetailsRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProductDetailsPage productId={id} />;
}
