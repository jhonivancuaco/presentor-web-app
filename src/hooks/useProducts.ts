'use client';

import { useState, useEffect } from 'react';
import { api } from '../lib/api';
import type { Product } from '../lib/types';
import { useAuth } from '../contexts/AuthContext';

export function useProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const { company } = useAuth();

  const fetchProducts = async () => {
    if (!company) {
      setProducts([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const data = await api.listProducts();
      setProducts(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [company?.id]);

  const createProduct = async (product: {
    name: string;
    brand: string | null;
    category: string | null;
    description: string | null;
    image_url: string | null;
    attachments: Product['attachments'];
  }) => {
    try {
      const created = await api.createProduct(product);
      setProducts((prev) => [created, ...prev]);
      return { data: created, error: null };
    } catch (error) {
      return { data: null, error: error as Error };
    }
  };

  const updateProduct = async (id: string, updates: Partial<Product>) => {
    try {
      const updated = await api.updateProduct(id, updates);
      setProducts((prev) => prev.map((product) => (product.id === id ? updated : product)));
      return { data: updated, error: null };
    } catch (error) {
      return { data: null, error: error as Error };
    }
  };

  const deleteProduct = async (id: string) => {
    try {
      await api.deleteProduct(id);
      setProducts((prev) => prev.filter((product) => product.id !== id));
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  return {
    products,
    loading,
    createProduct,
    updateProduct,
    deleteProduct,
    refreshProducts: fetchProducts,
  };
}
