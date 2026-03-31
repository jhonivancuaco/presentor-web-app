'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle, FileText, ImageUp, X } from 'lucide-react';
import { api } from '../lib/api';
import type { Product, ProductAttachment } from '../lib/types';

interface PendingAttachment {
  id: string;
  file: File;
}

interface ProductEditorFormProps {
  product?: Product | null;
  onSaved?: (product: Product) => void;
  onCancel?: () => void;
  showCancel?: boolean;
  submitLabel?: string;
  savingLabel?: string;
  submitButtonStyle?: React.CSSProperties;
}

function isImageFile(file: File) {
  return file.type.startsWith('image/');
}

function isMediaFile(file: File) {
  const lowerName = file.name.toLowerCase();
  return (
    file.type === 'application/pdf' ||
    file.type === 'application/vnd.ms-powerpoint' ||
    file.type === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
    lowerName.endsWith('.pdf') ||
    lowerName.endsWith('.ppt') ||
    lowerName.endsWith('.pptx')
  );
}

function getMediaDocumentType(file: File) {
  const lowerName = file.name.toLowerCase();
  if (file.type === 'application/pdf' || lowerName.endsWith('.pdf')) {
    return 'pdf';
  }
  if (file.type === 'application/vnd.ms-powerpoint' || lowerName.endsWith('.ppt')) {
    return 'ppt';
  }
  if (
    file.type === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
    lowerName.endsWith('.pptx')
  ) {
    return 'pptx';
  }
  return 'document';
}

export function ProductEditorForm({
  product = null,
  onSaved,
  onCancel,
  showCancel = true,
  submitLabel = 'Save',
  savingLabel = 'Saving...',
  submitButtonStyle,
}: ProductEditorFormProps) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<ProductAttachment[]>([]);
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [imageDragging, setImageDragging] = useState(false);
  const [attachmentDragging, setAttachmentDragging] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const hasPendingUploads = !!imageFile || pendingAttachments.length > 0;

  useEffect(() => {
    setName(product?.name || '');
    setBrand(product?.brand || '');
    setCategory(product?.category || '');
    setDescription(product?.description || '');
    setImageUrl(product?.image_url || '');
    setImageFile(null);
    setAttachments(product?.attachments || []);
    setPendingAttachments([]);
    setError('');
    setSuccess('');
    setImageDragging(false);
    setAttachmentDragging(false);

    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImagePreviewUrl(null);
  }, [product]);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  const resetImagePreview = () => {
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImagePreviewUrl(null);
  };

  const handleImageSelect = (file: File | null) => {
    if (!file) {
      resetImagePreview();
      setImageFile(null);
      setImageUrl('');
      return;
    }

    if (!isImageFile(file)) {
      setError('Product image must be a valid image file');
      return;
    }

    resetImagePreview();
    const previewUrl = URL.createObjectURL(file);
    setImagePreviewUrl(previewUrl);
    setImageFile(file);
    setImageUrl(previewUrl);
    setError('');
  };

  const handleAttachmentSelect = (files: FileList | File[]) => {
    const incoming = Array.from(files);
    const invalid = incoming.find((file) => !isMediaFile(file));

    if (invalid) {
      setError('Media files must be PDF, PPT, or PPTX only');
      return;
    }

    setPendingAttachments((current) => [
      ...current,
      ...incoming.map((file, index) => ({
        id: `${file.name}-${file.size}-${Date.now()}-${index}`,
        file,
      })),
    ]);
    setError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);

    const uploadedUrls: string[] = [];
    const removedUrlsAfterSave: string[] = [];

    try {
      let nextImageUrl = imageUrl || '';

      if (imageFile) {
        nextImageUrl = await api.uploadProductMedia(imageFile);
        uploadedUrls.push(nextImageUrl);
      }

      const uploadedAttachments = await Promise.all(
        pendingAttachments.map(async ({ file }) => {
          const url = await api.uploadProductMedia(file);
          uploadedUrls.push(url);
          return {
            name: file.name,
            url,
            source_name: file.name,
            type: getMediaDocumentType(file),
            size: file.size,
            status: 'pending',
            uploaded_at: new Date().toISOString(),
          };
        })
      );

      const nextAttachments = [...attachments, ...uploadedAttachments];

      let savedProduct: Product;

      if (product) {
        savedProduct = await api.updateProduct(product.id, {
          name,
          brand: brand || null,
          category: category || null,
          description: description || null,
          image_url: nextImageUrl || null,
          attachments: nextAttachments,
          updated_at: new Date().toISOString(),
        });

        if (product.image_url && product.image_url !== (nextImageUrl || null)) {
          removedUrlsAfterSave.push(product.image_url);
        }

        const nextAttachmentUrls = new Set(nextAttachments.map((attachment) => attachment.url));
        for (const attachment of product.attachments || []) {
          if (!nextAttachmentUrls.has(attachment.url)) {
            removedUrlsAfterSave.push(attachment.url);
          }
        }

        setSuccess('Product updated successfully!');
      } else {
        savedProduct = await api.createProduct({
          name,
          brand: brand || null,
          category: category || null,
          description: description || null,
          image_url: nextImageUrl || null,
          attachments: nextAttachments,
        });

        setSuccess('Product created successfully!');
      }

      await Promise.all(
        removedUrlsAfterSave.map((url) => api.deleteUploadedProductMedia(url).catch(() => undefined))
      );

      onSaved?.(savedProduct);
    } catch (submitError) {
      await Promise.all(uploadedUrls.map((url) => api.deleteUploadedProductMedia(url).catch(() => undefined)));
      setError((submitError as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-start space-x-2">
          <AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg flex items-start space-x-2">
          <CheckCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
          <span className="text-sm">{success}</span>
        </div>
      )}

      <div>
        <label htmlFor="product-name" className="block text-sm font-medium text-gray-700 mb-2">
          Name
        </label>
        <input
          id="product-name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          placeholder="Product name"
        />
      </div>

      <div>
        <label htmlFor="product-brand" className="block text-sm font-medium text-gray-700 mb-2">
          Brand
        </label>
        <input
          id="product-brand"
          type="text"
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          placeholder="Brand name"
        />
      </div>

      <div>
        <label htmlFor="product-category" className="block text-sm font-medium text-gray-700 mb-2">
          Category
        </label>
        <input
          id="product-category"
          type="text"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          placeholder="Category"
        />
      </div>

      <div>
        <label htmlFor="product-description" className="block text-sm font-medium text-gray-700 mb-2">
          Description
        </label>
        <textarea
          id="product-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
          className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
          placeholder="Product description"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Thumbnail Image</label>
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setImageDragging(true);
          }}
          onDragLeave={() => setImageDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setImageDragging(false);
            if (event.dataTransfer.files?.[0]) {
              handleImageSelect(event.dataTransfer.files[0]);
            }
          }}
          onClick={() => imageInputRef.current?.click()}
          className={`rounded-lg border-2 border-dashed p-5 transition-colors cursor-pointer ${
            imageDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400'
          }`}
        >
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0] || null;
              handleImageSelect(file);
              event.target.value = '';
            }}
          />

          {imageUrl ? (
            <div className="flex items-start gap-4">
              <img
                src={imageUrl}
                alt="Product preview"
                className="h-24 w-24 rounded-lg border border-gray-200 object-cover bg-white"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-gray-900">
                  {imageFile ? 'Image selected' : 'Image uploaded'}
                </p>
                <p className="mt-1 text-xs text-gray-500 break-all">{imageUrl}</p>
                <p className="mt-2 text-xs text-gray-500">
                  {imageFile ? 'This image will upload when you save' : 'Drag another image or click to replace'}
                </p>
              </div>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  handleImageSelect(null);
                }}
                className="rounded-md p-1 text-gray-500 hover:text-red-600 hover:bg-red-50"
                title="Remove image"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="text-center text-gray-600">
              <ImageUp className="h-8 w-8 mx-auto mb-2 text-gray-400" />
              <p className="font-medium">Drag and drop product image here</p>
              <p className="text-sm text-gray-500">or click to upload an image</p>
            </div>
          )}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Upload Media (PPT/PPTX/PDF)</label>
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setAttachmentDragging(true);
          }}
          onDragLeave={() => setAttachmentDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setAttachmentDragging(false);
            if (event.dataTransfer.files?.length) {
              handleAttachmentSelect(event.dataTransfer.files);
            }
          }}
          onClick={() => attachmentInputRef.current?.click()}
          className={`rounded-lg border-2 border-dashed p-5 transition-colors cursor-pointer ${
            attachmentDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400'
          }`}
        >
          <input
            ref={attachmentInputRef}
            type="file"
            accept="application/pdf,.pdf,.ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
            multiple
            className="hidden"
            onChange={(event) => {
              if (event.target.files?.length) {
                handleAttachmentSelect(event.target.files);
              }
              event.target.value = '';
            }}
          />

          <div className="text-center text-gray-600">
            <FileText className="h-8 w-8 mx-auto mb-2 text-gray-400" />
            <p className="font-medium">Drag and drop media files here</p>
            <p className="text-sm text-gray-500">or click to add PDF, PPT, or PPTX files</p>
          </div>
        </div>

        {pendingAttachments.length > 0 && (
          <div className="mt-3 space-y-2">
            {pendingAttachments.map((attachment) => (
              <div
                key={attachment.id}
                className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-3 py-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="h-4 w-4 text-blue-600" />
                  <div className="min-w-0">
                    <div className="truncate text-sm text-blue-900">{attachment.file.name}</div>
                    <div className="text-xs text-blue-700">Uploads when you save</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPendingAttachments((current) => current.filter((item) => item.id !== attachment.id));
                  }}
                  className="rounded-md p-1 text-blue-700 hover:text-red-600 hover:bg-white"
                  title="Remove pending attachment"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}

            {hasPendingUploads ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-900">
                Pending uploads are ready. Click <span className="font-semibold">{submitLabel}</span> below to save them to this product.
              </div>
            ) : null}
          </div>
        )}
      </div>

      <div className="sticky bottom-0 z-10 -mx-6 flex space-x-3 border-t border-gray-200 bg-white/95 px-6 pb-1 pt-4 backdrop-blur">
        {showCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          style={submitButtonStyle}
          className="flex-1 rounded-lg bg-blue-600 px-4 py-2 font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? savingLabel : submitLabel}
        </button>
      </div>
    </form>
  );
}
