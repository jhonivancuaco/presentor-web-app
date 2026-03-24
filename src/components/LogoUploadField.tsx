'use client';

import { useEffect, useRef, useState } from 'react';
import { ImageUp, X } from 'lucide-react';

interface LogoUploadFieldProps {
  value: string;
  hasPendingFile: boolean;
  onChange: (file: File | null, previewUrl: string) => void;
  required?: boolean;
  label?: string;
}

export function LogoUploadField({
  value,
  hasPendingFile,
  onChange,
  required = false,
  label = 'Company Logo',
}: LogoUploadFieldProps) {
  const [dragging, setDragging] = useState(false);
  const [objectUrl, setObjectUrl] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [objectUrl]);

  const selectFile = (file: File) => {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    setObjectUrl(nextUrl);
    onChange(file, nextUrl);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);

    if (event.dataTransfer.files?.[0]) {
      selectFile(event.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      selectFile(file);
    }
    event.target.value = '';
  };

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">
        {label} {required ? '' : '(Optional)'}
      </label>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`rounded-lg border-2 border-dashed p-5 transition-colors cursor-pointer ${
          dragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileSelect}
        />

        {value ? (
          <div className="flex items-start gap-4">
            <img
              src={value}
              alt="Company logo"
              className="h-16 w-16 rounded-lg border border-gray-200 object-contain bg-white"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-gray-900">
                {hasPendingFile ? 'Logo selected' : 'Logo uploaded'}
              </p>
              <p className="text-xs text-gray-500 truncate">{value}</p>
              <p className="mt-2 text-xs text-gray-500">
                {hasPendingFile
                  ? 'This logo will upload when you save'
                  : 'Drag another image or click to replace'}
              </p>
            </div>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                if (objectUrl) {
                  URL.revokeObjectURL(objectUrl);
                  setObjectUrl('');
                }
                onChange(null, '');
              }}
              className="rounded-md p-1 text-gray-500 hover:text-red-600 hover:bg-red-50"
              title="Remove logo"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="text-center text-gray-600">
            <ImageUp className="h-8 w-8 mx-auto mb-2 text-gray-400" />
            <p className="font-medium">Drag and drop logo here</p>
            <p className="text-sm text-gray-500">or click to upload an image</p>
          </div>
        )}
      </div>
    </div>
  );
}
