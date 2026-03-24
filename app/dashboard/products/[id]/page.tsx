import { ProductDetailsPage } from '../../../../src/views/dashboard/ProductDetailsPage';

export default function DashboardProductDetailsRoute({ params }: { params: { id: string } }) {
  return <ProductDetailsPage productId={params.id} />;
}
