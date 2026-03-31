'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ImageUp, Package, Paperclip, Plus, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { ProductEditorForm } from '../../components/ProductEditorForm';
import { useAuth } from '../../contexts/AuthContext';
import { useProducts } from '../../hooks/useProducts';
import type { Product } from '../../lib/types';

export function ProductsPage() {
  const { company } = useAuth();
  const { products, loading, deleteProduct, refreshProducts } = useProducts();
  const [showCreateModal, setShowCreateModal] = useState(false);

  const themeColor = company?.theme_color || '#007bff';
  const productGridColumns = Number(company?.product_grid_columns || 3);
  const productGridClassName =
    productGridColumns >= 4
      ? 'grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4'
      : productGridColumns === 2
        ? 'grid grid-cols-1 gap-6 lg:grid-cols-2'
        : 'grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3';

  const handleDelete = async (product: Product) => {
    if (!confirm(`Are you sure you want to delete "${product.name}"?`)) {
      return;
    }

    const { error } = await deleteProduct(product.id);
    if (error) {
      alert('Failed to delete product: ' + error.message);
    }
  };

  return (
    <DashboardLayout currentPage="products">
      <div className="mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Products</h1>
            <p className="text-gray-600">Manage your product catalog and open products for full details</p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center space-x-2 px-4 py-2 text-white rounded-lg font-medium hover:opacity-90 transition-opacity"
            style={{ backgroundColor: themeColor }}
          >
            <Plus className="h-5 w-5" />
            <span>Add Product</span>
          </button>
        </div>

        {loading ? (
          <div className={productGridClassName}>
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-xl shadow-sm p-6 animate-pulse">
                <div className="h-40 bg-gray-200 rounded-lg mb-4"></div>
                <div className="h-6 bg-gray-200 rounded w-3/4 mb-4"></div>
                <div className="h-4 bg-gray-200 rounded w-full mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-2/3 mb-4"></div>
                <div className="h-8 bg-gray-200 rounded w-full"></div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No products yet</h3>
            <p className="text-gray-600 mb-6">Get started by adding your first product</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center space-x-2 px-4 py-2 text-white rounded-lg font-medium hover:opacity-90 transition-opacity"
              style={{ backgroundColor: themeColor }}
            >
              <Plus className="h-5 w-5" />
              <span>Add Product</span>
            </button>
          </div>
        ) : (
          <div className={productGridClassName}>
            {products.map((product) => {
              const productAttachments = product.attachments || [];

              return (
                <div key={product.id} className="bg-white rounded-xl shadow-md hover:shadow-lg transition-shadow overflow-hidden">
                  <div className="h-48 bg-gray-100 border-b border-gray-200 flex items-center justify-center overflow-hidden">
                    {product.image_url ? (
                      <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="text-center text-gray-400">
                        <ImageUp className="h-10 w-10 mx-auto mb-2" />
                        <p className="text-sm font-medium">No product image</p>
                      </div>
                    )}
                  </div>
                  <div className="p-6">
                    <h3 className="text-lg font-bold text-gray-900 mb-2">{product.name}</h3>
                    <div className="mb-4 space-y-2 text-sm text-gray-600">
                      <div className="w-full truncate">
                        <span className="font-medium text-gray-800">Brand:</span>{' '}
                        {product.brand || 'No brand'}
                      </div>
                      <div className="w-full truncate">
                        <span className="font-medium text-gray-800">Category:</span>{' '}
                        {product.category || 'No category'}
                      </div>
                      <div className="w-full truncate">
                        <span className="font-medium text-gray-800">Description:</span>{' '}
                        {product.description || 'No description'}
                      </div>
                    </div>

                    <div className="mb-4 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
                      <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
                        <Paperclip className="h-4 w-4" />
                        <span>{productAttachments.length} media file{productAttachments.length === 1 ? '' : 's'}</span>
                      </div>
                    </div>

                    <div className="flex space-x-2">
                      <Link
                        href={`/dashboard/products/${product.id}`}
                        className="flex-1 flex items-center justify-center px-3 py-2 border-2 rounded-lg font-medium transition-colors"
                        style={{ borderColor: themeColor, color: themeColor }}
                      >
                        View More
                      </Link>
                      <button
                        onClick={() => handleDelete(product)}
                        className="flex-1 flex items-center justify-center space-x-1 px-3 py-2 border-2 border-red-500 text-red-500 rounded-lg font-medium hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
          <div className="hide-scrollbar max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white p-6">
              <h2 className="text-xl font-bold text-gray-900">Add Product</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                ×
              </button>
            </div>

            <div className="p-6">
              <ProductEditorForm
                submitLabel="Create"
                savingLabel="Saving..."
                submitButtonStyle={{ backgroundColor: themeColor }}
                onCancel={() => setShowCreateModal(false)}
                onSaved={async () => {
                  await refreshProducts();
                  setShowCreateModal(false);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
