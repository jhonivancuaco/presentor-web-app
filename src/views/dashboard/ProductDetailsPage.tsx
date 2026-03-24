'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Calendar, FileText, ImageUp, Paperclip, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { ProductEditorForm } from '../../components/ProductEditorForm';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';
import type { Product } from '../../lib/types';

interface ProductDetailsPageProps {
  productId: string;
}

export function ProductDetailsPage({ productId }: ProductDetailsPageProps) {
  const { company } = useAuth();
  const router = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const themeColor = company?.theme_color || '#007bff';

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const data = await api.getProduct(productId);
        if (active) {
          setProduct(data);
          setError('');
        }
      } catch (loadError) {
        if (active) {
          setError((loadError as Error).message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [productId]);

  const handleDelete = async () => {
    if (!product || deleting) {
      return;
    }

    if (!window.confirm(`Delete "${product.name}"?`)) {
      return;
    }

    setDeleting(true);
    try {
      await api.deleteProduct(product.id);
      router.push('/dashboard/products');
    } catch (deleteError) {
      setError((deleteError as Error).message);
      setDeleting(false);
    }
  };

  const getAttachmentType = (name: string) => {
    const extension = name.split('.').pop()?.toUpperCase();
    return extension || 'FILE';
  };

  return (
    <DashboardLayout currentPage="products">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <Link
              href="/dashboard/products"
              className="inline-flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Products
            </Link>
            <h1 className="mt-3 text-3xl font-bold text-gray-900">
              {loading ? 'Product Details' : product?.name || 'Product Details'}
            </h1>
            <p className="mt-2 text-gray-600">View the product summary and edit its information on this page.</p>
          </div>
          {!loading && product && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" />
              <span>{deleting ? 'Deleting...' : 'Delete Product'}</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="grid gap-6 lg:grid-cols-[1.1fr_1.4fr]">
            <div className="bg-white rounded-xl shadow-sm p-6 animate-pulse">
              <div className="h-56 rounded-lg bg-gray-200 mb-4"></div>
              <div className="h-4 bg-gray-200 rounded w-full mb-2"></div>
              <div className="h-4 bg-gray-200 rounded w-2/3"></div>
            </div>
            <div className="bg-white rounded-xl shadow-sm p-6 animate-pulse">
              <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
              <div className="h-10 bg-gray-200 rounded w-full mb-3"></div>
              <div className="h-10 bg-gray-200 rounded w-full mb-3"></div>
              <div className="h-10 bg-gray-200 rounded w-full mb-3"></div>
              <div className="h-28 bg-gray-200 rounded w-full"></div>
            </div>
          </div>
        ) : error ? (
          <div className="bg-white rounded-xl shadow-sm p-8">
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-700">{error}</div>
          </div>
        ) : product ? (
          <div className="grid gap-6 lg:grid-cols-[1.1fr_1.4fr]">
            <div className="space-y-6">
              <div className="bg-white rounded-xl shadow-sm overflow-hidden">
                <div className="h-72 bg-gray-100 border-b border-gray-200 flex items-center justify-center overflow-hidden">
                  {product.image_url ? (
                    <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="text-center text-gray-400">
                      <ImageUp className="h-12 w-12 mx-auto mb-2" />
                      <p className="text-sm font-medium">No thumbnail image</p>
                    </div>
                  )}
                </div>

                <div className="p-6">
                  <h2 className="text-2xl font-bold text-gray-900">{product.name}</h2>
                  {(product.brand || product.category) && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {product.brand && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                          Brand: {product.brand}
                        </span>
                      )}
                      {product.category && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">
                          Category: {product.category}
                        </span>
                      )}
                    </div>
                  )}
                  {product.description && <p className="mt-4 text-sm leading-6 text-gray-600">{product.description}</p>}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-white p-5 shadow-sm">
                  <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                    <Calendar className="h-4 w-4" />
                    <span>Created</span>
                  </div>
                  <p className="mt-2 text-sm text-gray-600">{new Date(product.created_at).toLocaleString()}</p>
                </div>
                <div className="rounded-xl bg-white p-5 shadow-sm">
                  <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                    <Calendar className="h-4 w-4" />
                    <span>Last Updated</span>
                  </div>
                  <p className="mt-2 text-sm text-gray-600">{new Date(product.updated_at).toLocaleString()}</p>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm p-6">
                <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                  <Paperclip className="h-4 w-4" />
                  <span>{(product.attachments || []).length} media file{(product.attachments || []).length === 1 ? '' : 's'}</span>
                </div>

                {(product.attachments || []).length > 0 ? (
                  <div className="mt-4 space-y-2">
                    {(product.attachments || []).map((attachment) => (
                      <div
                        key={attachment.url}
                        className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <FileText className="h-4 w-4 text-gray-500" />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-gray-900">{attachment.name}</div>
                            <div className="mt-1 text-xs text-gray-500">{getAttachmentType(attachment.name)}</div>
                          </div>
                        </div>
                        <a
                          href={attachment.url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg border px-3 py-2 text-sm font-medium transition-colors"
                          style={{ borderColor: themeColor, color: themeColor }}
                        >
                          Open
                        </a>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-gray-500">No media files uploaded for this product.</p>
                )}
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Edit Product</h2>
              <ProductEditorForm
                product={product}
                submitLabel="Save Changes"
                savingLabel="Saving Changes..."
                showCancel={false}
                onSaved={(updatedProduct) => {
                  setProduct(updatedProduct);
                }}
              />
            </div>
          </div>
        ) : null}
      </div>
    </DashboardLayout>
  );
}
