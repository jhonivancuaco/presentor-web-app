'use client';

import Link from 'next/link';
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Calendar, ChevronDown, ChevronRight, Copy, Crosshair, Eye, FileText, GripVertical, ImageUp, MousePointer, PlusSquare, Trash2, X } from 'lucide-react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { ProductEditorForm } from '../../components/ProductEditorForm';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';
import type { Product, ProductAttachment, ProductHotspot } from '../../lib/types';

interface ProductDetailsPageProps {
  productId: string;
}

interface MediaGroup {
  key: string;
  label: string;
  items: ProductAttachment[];
}

interface HotspotEditorState {
  open: boolean;
  groupKey: string;
  groupLabel: string;
  pages: HotspotPage[];
  initialHotspotsByPage: Record<string, ProductHotspot[]>;
  initialPageId: string;
}

interface HotspotPage {
  pageId: string;
  imageUrl: string;
  filename: string;
  index: number;
}

function isImageUrl(value?: string | null) {
  return /\.(png|jpe?g|gif|webp|svg)$/i.test(String(value || ''));
}

function isDocumentUrl(value?: string | null) {
  return /\.(pdf|ppt|pptx)$/i.test(String(value || ''));
}

function getFilenameFromUrl(value?: string | null) {
  const clean = String(value || '').split('#')[0].split('?')[0];
  return clean.split('/').pop() || clean;
}

function getHotspotPreviewUrl(item: ProductAttachment) {
  if (isImageUrl(item.url)) return item.url;
  if (isImageUrl(item.thumbnail_url)) return item.thumbnail_url || '';
  return '';
}

function isDocumentMediaGroup(group: MediaGroup) {
  return group.items.some((item) => isDocumentUrl(item.url) || isDocumentUrl(item.source_name || item.name));
}

function isManagedUploadUrl(value?: string | null) {
  return String(value || '').startsWith('/uploads/') || String(value || '').startsWith('/api/uploads/file/');
}

function collectMediaUrls(items: ProductAttachment[]) {
  const urls = new Set<string>();

  items.forEach((item) => {
    if (isManagedUploadUrl(item.url)) {
      urls.add(item.url);
    }
    if (isManagedUploadUrl(item.thumbnail_url)) {
      urls.add(item.thumbnail_url || '');
    }
  });

  return Array.from(urls);
}

function getFallbackThumbnailUrl(items: ProductAttachment[]) {
  for (const item of items) {
    if (isImageUrl(item.url)) {
      return item.url;
    }
    if (isImageUrl(item.thumbnail_url)) {
      return item.thumbnail_url || null;
    }
  }

  return null;
}

function groupExistingMedia(items: ProductAttachment[]) {
  const groups = new Map<string, MediaGroup>();

  items.forEach((item) => {
    const key = item.group_id ? `group:${item.group_id}` : `file:${getFilenameFromUrl(item.url)}`;
    const label = item.source_name || item.group_id || getFilenameFromUrl(item.url) || 'Media file';

    if (!groups.has(key)) {
      groups.set(key, { key, label, items: [] });
    }

    groups.get(key)?.items.push(item);
  });

  return Array.from(groups.values()).map((group) => ({
    ...group,
    items: [...group.items].sort((left, right) => {
      const leftPage = Number(left.page_number || 0);
      const rightPage = Number(right.page_number || 0);
      return leftPage - rightPage || left.name.localeCompare(right.name);
    }),
  }));
}

function moveAttachment<T>(items: T[], fromIndex: number, toIndex: number) {
  if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) {
    return items;
  }

  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

function getAttachmentType(item: ProductAttachment) {
  if (item.type) {
    return item.type.toUpperCase();
  }
  return item.name.split('.').pop()?.toUpperCase() || 'FILE';
}

function isSupportedGroupImageFile(file: File) {
  return file.type.startsWith('image/');
}

function isSupportedGroupHtmlFile(file: File) {
  const lowerName = file.name.toLowerCase();
  return file.type === 'text/html' || lowerName.endsWith('.html') || lowerName.endsWith('.htm');
}

function isSupportedGroupMediaFile(file: File) {
  return isSupportedGroupImageFile(file) || isSupportedGroupHtmlFile(file);
}

function getGroupMediaType(file: File) {
  return isSupportedGroupHtmlFile(file) ? 'html' : 'image';
}

function isHtmlAttachment(item: ProductAttachment) {
  const lowerName = item.name.toLowerCase();
  const lowerUrl = String(item.url || '').toLowerCase();
  return item.type === 'html' || lowerName.endsWith('.html') || lowerName.endsWith('.htm') || lowerUrl.endsWith('.html') || lowerUrl.endsWith('.htm');
}

function getHotspotCount(item: ProductAttachment) {
  return Array.isArray(item.hotspots) ? item.hotspots.length : 0;
}

function formatAttachmentTimestamp(value?: string | null) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toLocaleString();
}

function getAttachmentStatusLabel(item: ProductAttachment) {
  if (item.converted_at) {
    return {
      text: 'Converted',
      className: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    };
  }

  if (item.status === 'failed') {
    return {
      text: 'Conversion Failed',
      className: 'bg-red-50 text-red-700 border border-red-200',
    };
  }

  if (item.status === 'pending') {
    return {
      text: 'Pending Conversion',
      className: 'bg-amber-50 text-amber-700 border border-amber-200',
    };
  }

  return {
    text: 'Uploaded',
    className: 'bg-slate-100 text-slate-700 border border-slate-200',
  };
}

function getGroupTimeline(group: MediaGroup) {
  const uploadedAt = formatAttachmentTimestamp(
    group.items.find((item) => item.uploaded_at)?.uploaded_at || null
  );
  const convertedAt = formatAttachmentTimestamp(
    group.items.find((item) => item.converted_at)?.converted_at || null
  );
  const hasFailedItem = group.items.some((item) => item.status === 'failed');
  const hasPendingItem = group.items.some((item) => item.status === 'pending');

  return {
    uploadedAt,
    convertedAt,
    hasFailedItem,
    hasPendingItem,
  };
}

function buildGroupPages(group: MediaGroup): HotspotPage[] {
  return group.items
    .map((item, index) => {
      const imageUrl = getHotspotPreviewUrl(item);
      if (!imageUrl) {
        return null;
      }

      return {
        pageId: item.url,
        imageUrl,
        filename: item.name,
        index: Number(item.page_number || index + 1),
      };
    })
    .filter((page): page is HotspotPage => page !== null)
    .sort((left, right) => left.index - right.index);
}

function shapeClassName(value?: string | null) {
  if (value === 'circle' || value === 'pill') return 'rounded-full';
  if (value === 'round-rectangle') return 'rounded-lg';
  return 'rounded-none';
}

function HotspotEditor({
  open,
  groupLabel,
  pages,
  initialHotspotsByPage,
  initialPageId,
  onClose,
  onSave,
}: {
  open: boolean;
  groupLabel: string;
  pages: HotspotPage[];
  initialHotspotsByPage: Record<string, ProductHotspot[]>;
  initialPageId: string;
  onClose: () => void;
  onSave: (hotspotsByPage: Record<string, ProductHotspot[]>) => Promise<void>;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [currentPageId, setCurrentPageId] = useState('');
  const [hotspotsByPage, setHotspotsByPage] = useState<Record<string, ProductHotspot[]>>(initialHotspotsByPage || {});
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawMode, setDrawMode] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [draft, setDraft] = useState<{ id: string; x: number; y: number; width: number; height: number; startX: number; startY: number; shape: string } | null>(null);
  const [isPreview, setIsPreview] = useState(false);
  const [shape, setShape] = useState('rectangle');
  const [selectionMode, setSelectionMode] = useState(false);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionDraft, setSelectionDraft] = useState<{ startX: number; startY: number; x: number; y: number } | null>(null);
  const [clipboardHotspots, setClipboardHotspots] = useState<Array<Omit<ProductHotspot, 'id'>>>([]);
  const [activeAction, setActiveAction] = useState<{
    type: 'move' | 'resize';
    id: string;
    handle?: 'nw' | 'ne' | 'sw' | 'se';
    start: { x: number; y: number };
    origin: { x: number; y: number; width: number; height: number };
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const idCounterRef = useRef(0);

  useEffect(() => {
    if (open) {
      const preferredPage = initialPageId || pages[0]?.pageId || '';
      setCurrentPageId(preferredPage);
      setHotspotsByPage(initialHotspotsByPage || {});
      setSelectedId(null);
      setSelectedIds([]);
      setDraft(null);
      setDrawMode(false);
      setIsDrawing(false);
      setIsPreview(false);
      setShape('rectangle');
      setSelectionMode(false);
      setIsSelecting(false);
      setSelectionDraft(null);
      setClipboardHotspots([]);
      setActiveAction(null);
      setSaving(false);
    }
  }, [initialHotspotsByPage, initialPageId, open, pages]);

  if (!open) {
    return null;
  }

  const currentPage = pages.find((page) => page.pageId === currentPageId) || pages[0];
  const currentPageIndex = pages.findIndex((page) => page.pageId === currentPage?.pageId);
  const hotspots = hotspotsByPage[currentPage?.pageId] || [];
  const selectedSet = new Set(selectedIds);
  const selectedCount = selectedSet.size || (selectedId ? 1 : 0);
  const totalHotspots = Object.values(hotspotsByPage).reduce((sum, list) => sum + (Array.isArray(list) ? list.length : 0), 0);
  const minSize = 0.02;

  const toRelativePoint = (event: React.MouseEvent<HTMLDivElement> | React.MouseEvent<HTMLButtonElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) {
      return { x: 0, y: 0 };
    }
    const x = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1);
    const y = Math.min(Math.max((event.clientY - rect.top) / rect.height, 0), 1);
    return { x, y };
  };

  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
  const makeHotspotId = () => {
    idCounterRef.current += 1;
    return `hotspot-${idCounterRef.current}`;
  };
  const selectSingle = (id: string | null) => {
    setSelectedId(id);
    setSelectedIds(id ? [id] : []);
  };
  const isHotspotSelected = (hotspotId: string) =>
    selectedSet.has(hotspotId) || (!selectedSet.size && selectedId === hotspotId);
  const normalizeRect = (rect: { startX: number; startY: number; x: number; y: number }) => {
    const x = Math.min(rect.startX, rect.x);
    const y = Math.min(rect.startY, rect.y);
    const width = Math.abs(rect.x - rect.startX);
    const height = Math.abs(rect.y - rect.startY);
    return { x, y, width, height };
  };
  const intersects = (
    a: { x: number; y: number; width: number; height: number },
    b: { x: number; y: number; width: number; height: number }
  ) =>
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y;
  const updateHotspotsForCurrentPage = (next: ProductHotspot[]) => {
    if (!currentPage?.pageId) return;
    setHotspotsByPage((prev) => ({
      ...prev,
      [currentPage.pageId]: next,
    }));
  };
  const getSelectedHotspots = () => {
    if (selectedIds.length) {
      const ids = new Set(selectedIds);
      return hotspots.filter((spot) => ids.has(spot.id));
    }
    if (selectedId) {
      const found = hotspots.find((spot) => spot.id === selectedId);
      return found ? [found] : [];
    }
    return [];
  };
  const cloneHotspots = (source: Array<Omit<ProductHotspot, 'id'> | ProductHotspot>, withOffset = false) =>
    source.map((spot, index) => {
      const delta = withOffset ? 0.02 * (index + 1) : 0;
      const width = clamp(Number(spot.width || 0), minSize, 1);
      const height = clamp(Number(spot.height || 0), minSize, 1);
      const x = clamp(Number(spot.x || 0) + delta, 0, 1 - width);
      const y = clamp(Number(spot.y || 0) + delta, 0, 1 - height);
      return {
        ...spot,
        id: makeHotspotId(),
        x,
        y,
        width,
        height,
      } as ProductHotspot;
    });
  const pasteToPage = (pageId: string, source: Array<Omit<ProductHotspot, 'id'> | ProductHotspot>, withOffset = false) => {
    if (!pageId || !source.length) return [] as ProductHotspot[];
    const clones = cloneHotspots(source, withOffset);
    setHotspotsByPage((prev) => ({
      ...prev,
      [pageId]: [...(prev[pageId] || []), ...clones],
    }));
    return clones;
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(hotspotsByPage);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handlePointerDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!drawMode || !currentPage) return;
    event.preventDefault();
    const start = toRelativePoint(event);
    setIsDrawing(true);
    setDraft({
      id: `draft-${makeHotspotId()}`,
      x: start.x,
      y: start.y,
      width: 0,
      height: 0,
      startX: start.x,
      startY: start.y,
      shape,
    });
  };

  const handlePointerMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (isDrawing && draft) {
      event.preventDefault();
      const current = toRelativePoint(event);
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              x: Math.min(prev.startX, current.x),
              y: Math.min(prev.startY, current.y),
              width: Math.abs(current.x - prev.startX),
              height: Math.abs(current.y - prev.startY),
            }
          : null
      );
    }

    if (activeAction) {
      event.preventDefault();
      const point = toRelativePoint(event);
      const dx = point.x - activeAction.start.x;
      const dy = point.y - activeAction.start.y;
      updateHotspotsForCurrentPage(
        hotspots.map((spot) => {
          if (spot.id !== activeAction.id) return spot;
          if (activeAction.type === 'move') {
            const nextX = clamp(activeAction.origin.x + dx, 0, 1 - activeAction.origin.width);
            const nextY = clamp(activeAction.origin.y + dy, 0, 1 - activeAction.origin.height);
            return { ...spot, x: nextX, y: nextY };
          }

          let { x, y, width, height } = activeAction.origin;
          if (activeAction.handle === 'se') {
            width = clamp(activeAction.origin.width + dx, minSize, 1 - x);
            height = clamp(activeAction.origin.height + dy, minSize, 1 - y);
          }
          if (activeAction.handle === 'sw') {
            const newX = clamp(activeAction.origin.x + dx, 0, x + width - minSize);
            width = clamp(x + width - newX, minSize, 1 - newX);
            x = newX;
            height = clamp(activeAction.origin.height + dy, minSize, 1 - y);
          }
          if (activeAction.handle === 'ne') {
            const newY = clamp(activeAction.origin.y + dy, 0, y + height - minSize);
            height = clamp(y + height - newY, minSize, 1 - newY);
            y = newY;
            width = clamp(activeAction.origin.width + dx, minSize, 1 - x);
          }
          if (activeAction.handle === 'nw') {
            const newX = clamp(activeAction.origin.x + dx, 0, x + width - minSize);
            const newY = clamp(activeAction.origin.y + dy, 0, y + height - minSize);
            width = clamp(x + width - newX, minSize, 1 - newX);
            height = clamp(y + height - newY, minSize, 1 - newY);
            x = newX;
            y = newY;
          }
          return { ...spot, x, y, width, height };
        })
      );
    }

    if (isSelecting && selectionDraft) {
      event.preventDefault();
      const current = toRelativePoint(event);
      setSelectionDraft((prev) => (prev ? { ...prev, x: current.x, y: current.y } : null));
    }
  };

  const handlePointerUp = () => {
    if (isDrawing && draft) {
      setIsDrawing(false);
      if (draft.width >= minSize && draft.height >= minSize) {
        const newHotspot: ProductHotspot = {
          id: makeHotspotId(),
          label: `Hotspot ${hotspots.length + 1}`,
          x: draft.x,
          y: draft.y,
          width: draft.width,
          height: draft.height,
          shape: draft.shape,
          target_page_id: '',
          target_url: '',
        };
        updateHotspotsForCurrentPage([...hotspots, newHotspot]);
        selectSingle(newHotspot.id);
      }
      setDraft(null);
    }

    if (activeAction) {
      setActiveAction(null);
    }

    if (isSelecting && selectionDraft) {
      const area = normalizeRect(selectionDraft);
      const minSelectSize = 0.005;
      if (area.width >= minSelectSize && area.height >= minSelectSize) {
        const ids = hotspots
          .filter((spot) =>
            intersects(area, { x: spot.x, y: spot.y, width: spot.width, height: spot.height })
          )
          .map((spot) => spot.id);
        setSelectedIds(ids);
        setSelectedId(ids[0] || null);
      }
      setIsSelecting(false);
      setSelectionDraft(null);
    }
  };

  const beginMove = (event: React.MouseEvent<HTMLDivElement>, spot: ProductHotspot) => {
    if (drawMode || isPreview || selectionMode) return;
    event.preventDefault();
    event.stopPropagation();
    const start = toRelativePoint(event);
    selectSingle(spot.id);
    setActiveAction({
      type: 'move',
      id: spot.id,
      start,
      origin: { x: spot.x, y: spot.y, width: spot.width, height: spot.height },
    });
  };

  const beginResize = (
    event: React.MouseEvent<HTMLButtonElement>,
    spot: ProductHotspot,
    handle: 'nw' | 'ne' | 'sw' | 'se'
  ) => {
    if (drawMode || isPreview || selectionMode) return;
    event.preventDefault();
    event.stopPropagation();
    const start = toRelativePoint(event);
    selectSingle(spot.id);
    setActiveAction({
      type: 'resize',
      id: spot.id,
      handle,
      start,
      origin: { x: spot.x, y: spot.y, width: spot.width, height: spot.height },
    });
  };

  const handleSelectionStart = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!selectionMode || drawMode || isPreview || !currentPage) return;
    event.preventDefault();
    const start = toRelativePoint(event);
    setIsSelecting(true);
    setSelectionDraft({ startX: start.x, startY: start.y, x: start.x, y: start.y });
    selectSingle(null);
  };

  const handleDeleteSelected = () => {
    const ids = selectedIds.length ? selectedIds : selectedId ? [selectedId] : [];
    if (!ids.length) return;
    const selected = new Set(ids);
    updateHotspotsForCurrentPage(hotspots.filter((spot) => !selected.has(spot.id)));
    selectSingle(null);
  };

  const handleCopySelected = () => {
    const selected = getSelectedHotspots();
    if (!selected.length) return;
    setClipboardHotspots(selected.map(({ id, ...rest }) => ({ ...rest })));
  };

  const handlePasteCurrentPage = () => {
    if (!currentPage?.pageId || !clipboardHotspots.length) return;
    const inserted = pasteToPage(currentPage.pageId, clipboardHotspots, true);
    setSelectedIds(inserted.map((item) => item.id));
    setSelectedId(inserted[0]?.id || null);
  };

  const handlePasteNextPage = () => {
    if (!clipboardHotspots.length || currentPageIndex < 0 || currentPageIndex >= pages.length - 1) return;
    const nextPageId = pages[currentPageIndex + 1]?.pageId;
    if (!nextPageId) return;
    const inserted = pasteToPage(nextPageId, clipboardHotspots);
    setCurrentPageId(nextPageId);
    setSelectedIds(inserted.map((item) => item.id));
    setSelectedId(inserted[0]?.id || null);
  };

  const handleHotspotClick = (spot: ProductHotspot) => {
    if (drawMode) {
      setDrawMode(false);
    }
    if (isPreview) {
      const targetId = spot.target_page_id || spot.target_url;
      if (targetId && pages.some((page) => page.pageId === targetId)) {
        setCurrentPageId(targetId);
      }
      return;
    }
    if (selectionMode) return;
    selectSingle(spot.id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-6">
      <div className="hide-scrollbar max-h-[90vh] w-full max-w-6xl overflow-y-auto rounded-2xl bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white px-6 py-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Edit Hotspots</h3>
            <p className="text-sm text-gray-500">Group: {groupLabel}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-6 p-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDrawMode((prev) => !prev);
                  setIsPreview(false);
                  setSelectionMode(false);
                }}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                  drawMode ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600'
                }`}
              >
                <PlusSquare className="mr-1 inline h-3.5 w-3.5" />
                {drawMode ? 'Drawing Hotspot' : 'Add Hotspot'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectionMode((prev) => !prev);
                  setDrawMode(false);
                  setIsPreview(false);
                }}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                  selectionMode ? 'border-amber-500 bg-amber-50 text-amber-700' : 'border-gray-200 text-gray-600'
                }`}
              >
                <MousePointer className="mr-1 inline h-3.5 w-3.5" />
                {selectionMode ? 'Selecting' : 'Select Hotspots'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPreview((prev) => !prev);
                  setDrawMode(false);
                  setSelectionMode(false);
                }}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                  isPreview ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-gray-200 text-gray-600'
                }`}
              >
                <Eye className="mr-1 inline h-3.5 w-3.5" />
                {isPreview ? 'Preview On' : 'Preview'}
              </button>
              <button
                type="button"
                onClick={handleCopySelected}
                disabled={selectedCount === 0}
                className="rounded-md border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 disabled:opacity-40"
              >
                <Copy className="mr-1 inline h-3.5 w-3.5" />
                Copy
              </button>
              <button
                type="button"
                onClick={handlePasteCurrentPage}
                disabled={clipboardHotspots.length === 0}
                className="rounded-md border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 disabled:opacity-40"
              >
                Paste Here
              </button>
              <button
                type="button"
                onClick={handlePasteNextPage}
                disabled={clipboardHotspots.length === 0 || currentPageIndex >= pages.length - 1}
                className="rounded-md border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 disabled:opacity-40"
              >
                Paste to Next Slide
              </button>
              <div className="flex items-center gap-2">
                {[
                  { value: 'rectangle', label: 'Rectangle' },
                  { value: 'round-rectangle', label: 'Round Rect' },
                  { value: 'circle', label: 'Circle' },
                  { value: 'pill', label: 'Pill' },
                ].map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setShape(item.value)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                      shape === item.value ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-gray-400">
                {drawMode ? 'Drag to draw' : selectionMode ? 'Drag area to select multiple hotspots' : 'Select a hotspot'}
              </span>
              <span className="rounded-full bg-gray-100 px-2 py-1 text-[11px] font-semibold text-gray-600">{totalHotspots} total</span>
              <span className="rounded-full bg-gray-100 px-2 py-1 text-[11px] font-semibold text-gray-600">{selectedCount} selected</span>
              <span className="rounded-full bg-gray-100 px-2 py-1 text-[11px] font-semibold text-gray-600">{clipboardHotspots.length} copied</span>
            </div>
            <div
              ref={containerRef}
              className="relative overflow-hidden rounded-xl border border-gray-200 bg-slate-50"
              onMouseDown={(event) => {
                handlePointerDown(event);
                handleSelectionStart(event);
              }}
              onMouseMove={handlePointerMove}
              onMouseUp={handlePointerUp}
              onMouseLeave={handlePointerUp}
            >
              {currentPage?.imageUrl ? (
                <img
                  src={currentPage.imageUrl}
                  alt={currentPage.filename}
                  className="block h-auto w-full select-none object-contain"
                  draggable={false}
                  onMouseDown={(event) => event.preventDefault()}
                />
              ) : (
                <div className="flex h-80 items-center justify-center text-sm text-gray-400">
                  Select a page to edit.
                </div>
              )}

              {hotspots.map((spot, index) => (
                <div
                  key={spot.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleHotspotClick(spot)}
                  onMouseDown={(event) => {
                    if (selectionMode && !drawMode && !isPreview) {
                      event.preventDefault();
                      event.stopPropagation();
                      setSelectedIds((prev) => (prev.includes(spot.id) ? prev.filter((id) => id !== spot.id) : [...prev, spot.id]));
                      setSelectedId(spot.id);
                      return;
                    }
                    if (drawMode) {
                      event.stopPropagation();
                      setDrawMode(false);
                    }
                    selectSingle(spot.id);
                    if (!drawMode && !isPreview) {
                      beginMove(event, spot);
                    }
                  }}
                  className={`absolute z-10 ${shapeClassName(spot.shape)} border-2 ${
                    isHotspotSelected(spot.id) ? 'border-blue-500 bg-blue-100/40' : 'border-amber-400 bg-amber-100/30'
                  }`}
                  style={{
                    left: `${spot.x * 100}%`,
                    top: `${spot.y * 100}%`,
                    width: `${spot.width * 100}%`,
                    height: `${spot.height * 100}%`,
                  }}
                >
                  <span className="absolute left-1 top-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {index + 1}
                  </span>
                  {selectedId === spot.id && !isPreview && !drawMode && !selectionMode ? (
                    <>
                      <button type="button" onMouseDown={(event) => beginResize(event, spot, 'nw')} className="absolute -left-1.5 -top-1.5 h-3 w-3 rounded-full border border-white bg-blue-600" />
                      <button type="button" onMouseDown={(event) => beginResize(event, spot, 'ne')} className="absolute -right-1.5 -top-1.5 h-3 w-3 rounded-full border border-white bg-blue-600" />
                      <button type="button" onMouseDown={(event) => beginResize(event, spot, 'sw')} className="absolute -left-1.5 -bottom-1.5 h-3 w-3 rounded-full border border-white bg-blue-600" />
                      <button type="button" onMouseDown={(event) => beginResize(event, spot, 'se')} className="absolute -right-1.5 -bottom-1.5 h-3 w-3 rounded-full border border-white bg-blue-600" />
                    </>
                  ) : null}
                </div>
              ))}

              {draft ? (
                <div
                  className={`absolute border-2 border-dashed border-blue-400 bg-blue-100/20 ${shapeClassName(draft.shape)}`}
                  style={{
                    left: `${draft.x * 100}%`,
                    top: `${draft.y * 100}%`,
                    width: `${draft.width * 100}%`,
                    height: `${draft.height * 100}%`,
                  }}
                />
              ) : null}

              {selectionDraft ? (
                <div
                  className="absolute border-2 border-dashed border-amber-500 bg-amber-200/20"
                  style={{
                    left: `${normalizeRect(selectionDraft).x * 100}%`,
                    top: `${normalizeRect(selectionDraft).y * 100}%`,
                    width: `${normalizeRect(selectionDraft).width * 100}%`,
                    height: `${normalizeRect(selectionDraft).height * 100}%`,
                  }}
                />
              ) : null}
            </div>
          </div>

          <div className="hide-scrollbar max-h-[70vh] space-y-4 overflow-y-auto pr-2">
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
              <div className="text-xs font-semibold uppercase text-gray-500">Pages</div>
              <div className="mt-3 space-y-2">
                {pages.map((page) => (
                  <button
                    key={page.pageId}
                    type="button"
                    onClick={() => setCurrentPageId(page.pageId)}
                    className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm ${
                      page.pageId === currentPage?.pageId ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-700'
                    }`}
                  >
                    <span className="text-xs font-semibold">{page.index}</span>
                    <span className="truncate">{page.filename}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 p-4">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold uppercase text-gray-500">Hotspots</div>
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  disabled={selectedCount === 0}
                  className="text-xs font-semibold text-red-500 disabled:opacity-40"
                >
                  Delete Selected
                </button>
              </div>
              <div className="mt-2 text-[11px] text-gray-400">{hotspots.length} on this slide</div>
              <div className="mt-3 space-y-3">
                {hotspots.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-gray-200 px-3 py-2 text-xs text-gray-400">
                    No hotspots yet. Use Add Hotspot to draw.
                  </div>
                ) : null}
                {hotspots.map((spot, index) => (
                  <div
                    key={spot.id}
                    className={`rounded-lg border px-3 py-2 text-xs ${
                      isHotspotSelected(spot.id) ? 'border-blue-500 bg-blue-50' : 'border-gray-200'
                    }`}
                  >
                    <button type="button" onClick={() => selectSingle(spot.id)} className="mb-2 text-left font-semibold text-gray-700">
                      Hotspot {index + 1}
                    </button>
                    <label className="block text-[11px] font-medium text-gray-500">Label</label>
                    <input
                      type="text"
                      value={spot.label || ''}
                      onChange={(event) =>
                        updateHotspotsForCurrentPage(
                          hotspots.map((item) => (item.id === spot.id ? { ...item, label: event.target.value } : item))
                        )
                      }
                      className="mt-1 w-full rounded-md border border-gray-200 px-2 py-1 text-xs text-gray-700"
                    />
                    <label className="mt-2 block text-[11px] font-medium text-gray-500">Shape</label>
                    <select
                      value={spot.shape || 'rectangle'}
                      onChange={(event) =>
                        updateHotspotsForCurrentPage(
                          hotspots.map((item) => (item.id === spot.id ? { ...item, shape: event.target.value } : item))
                        )
                      }
                      className="mt-1 w-full rounded-md border border-gray-200 px-2 py-1 text-xs text-gray-700"
                    >
                      <option value="rectangle">Rectangle</option>
                      <option value="round-rectangle">Round rectangle</option>
                      <option value="circle">Circle</option>
                      <option value="pill">Pill</option>
                    </select>
                    <label className="mt-2 block text-[11px] font-medium text-gray-500">Target slide</label>
                    <select
                      value={spot.target_page_id || spot.target_url || ''}
                      onChange={(event) => {
                        const value = event.target.value;
                        updateHotspotsForCurrentPage(
                          hotspots.map((item) =>
                            item.id === spot.id ? { ...item, target_page_id: value, target_url: value } : item
                          )
                        );
                      }}
                      className="mt-1 w-full rounded-md border border-gray-200 px-2 py-1 text-xs text-gray-700"
                    >
                      <option value="">Select target</option>
                      {pages.map((page) => (
                        <option key={page.pageId} value={page.pageId}>
                          Slide {page.index}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Hotspots'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProductDetailsPage({ productId }: ProductDetailsPageProps) {
  const { company } = useAuth();
  const router = useRouter();
  const replaceImageInputRef = useRef<HTMLInputElement>(null);
  const mediaThumbnailInputRef = useRef<HTMLInputElement>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deletingGroupKey, setDeletingGroupKey] = useState('');
  const [deletingItemUrl, setDeletingItemUrl] = useState('');
  const [uploadingGroupKey, setUploadingGroupKey] = useState('');
  const [isReplacingImage, setIsReplacingImage] = useState(false);
  const [replaceImageTargetUrl, setReplaceImageTargetUrl] = useState('');
  const [isSettingMediaThumbnail, setIsSettingMediaThumbnail] = useState(false);
  const [mediaThumbnailTargetUrl, setMediaThumbnailTargetUrl] = useState('');
  const [previewImage, setPreviewImage] = useState<{ url: string; name: string } | null>(null);
  const [reorderingGroupKey, setReorderingGroupKey] = useState('');
  const [draggedItemUrl, setDraggedItemUrl] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [hotspotEditor, setHotspotEditor] = useState<HotspotEditorState>({
    open: false,
    groupKey: '',
    groupLabel: '',
    pages: [],
    initialHotspotsByPage: {},
    initialPageId: '',
  });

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

  const groupedMedia = useMemo(() => groupExistingMedia(product?.attachments || []), [product?.attachments]);

  useEffect(() => {
    setOpenGroups((current) => {
      const next = { ...current };
      groupedMedia.forEach((group, index) => {
        if (next[group.key] === undefined) {
          next[group.key] = index === 0;
        }
      });
      return next;
    });
  }, [groupedMedia]);

  const saveHotspotsForGroup = async (nextHotspotsByPage: Record<string, ProductHotspot[]>) => {
    if (!product) {
      return;
    }

    const nextAttachments = (product.attachments || []).map((item) => {
      const pageHotspots = nextHotspotsByPage[item.url];
      if (!pageHotspots) {
        return item;
      }

      return {
        ...item,
        hotspots: pageHotspots.map((hotspot, index) => ({
          ...hotspot,
          label: hotspot.label || `Hotspot ${index + 1}`,
          shape: hotspot.shape || 'rectangle',
          target_page_id: hotspot.target_page_id || hotspot.target_url || null,
          target_url: hotspot.target_url || hotspot.target_page_id || null,
        })),
      };
    });

    const updated = await api.updateProduct(product.id, {
      attachments: nextAttachments,
      updated_at: new Date().toISOString(),
    });

    setProduct(updated);
  };

  const openHotspotEditor = (group: MediaGroup, item: ProductAttachment) => {
    const pages = buildGroupPages(group);
    if (!pages.length) {
      setError('Add an image or thumbnail first before editing hotspots.');
      return;
    }

    const initialHotspotsByPage = pages.reduce<Record<string, ProductHotspot[]>>((accumulator, page) => {
      const mediaItem = (product?.attachments || []).find((entry) => entry.url === page.pageId);
      accumulator[page.pageId] = Array.isArray(mediaItem?.hotspots)
        ? mediaItem.hotspots.map((hotspot, index) => ({
            ...hotspot,
            label: hotspot.label || `Hotspot ${index + 1}`,
            shape: hotspot.shape || 'rectangle',
            target_page_id: hotspot.target_page_id || hotspot.target_url || '',
            target_url: hotspot.target_url || hotspot.target_page_id || '',
          }))
        : [];
      return accumulator;
    }, {});

    const initialPageId = pages.some((page) => page.pageId === item.url) ? item.url : pages[0]?.pageId || '';

    setHotspotEditor({
      open: true,
      groupKey: group.key,
      groupLabel: group.label,
      pages,
      initialHotspotsByPage,
      initialPageId,
    });
    setError('');
  };

  const handleDeleteMediaGroup = async (group: MediaGroup) => {
    if (!product || deletingGroupKey) {
      return;
    }

    const groupLabel = group.label || 'this media group';
    const promptLabel = isDocumentMediaGroup(group) ? 'Delete this PDF and all converted images?' : 'Delete this media group?';

    if (!window.confirm(`${promptLabel}\n\n${groupLabel}`)) {
      return;
    }

    setDeletingGroupKey(group.key);
    setError('');

    const removedUrls = collectMediaUrls(group.items);
    const removedUrlSet = new Set(removedUrls);
    const nextAttachments = (product.attachments || []).filter(
      (item) => !group.items.some((groupItem) => groupItem.url === item.url)
    );
    const currentThumbnailRemoved =
      !!product.image_url && (removedUrlSet.has(product.image_url) || group.items.some((item) => item.url === product.image_url));
    const nextImageUrl = currentThumbnailRemoved ? getFallbackThumbnailUrl(nextAttachments) : product.image_url;

    try {
      const updated = await api.updateProduct(product.id, {
        attachments: nextAttachments,
        image_url: nextImageUrl,
        updated_at: new Date().toISOString(),
      });

      await Promise.all(removedUrls.map((url) => api.deleteUploadedProductMedia(url).catch(() => undefined)));
      setProduct(updated);
    } catch (deleteError) {
      setError((deleteError as Error).message);
    } finally {
      setDeletingGroupKey('');
    }
  };

  const handleDeleteMediaItem = async (group: MediaGroup, item: ProductAttachment) => {
    if (!product || deletingItemUrl || deletingGroupKey) {
      return;
    }

    if (!window.confirm(`Delete this file?\n\n${item.name}`)) {
      return;
    }

    setDeletingItemUrl(item.url);
    setError('');

    const remainingGroupItems = group.items.filter((groupItem) => groupItem.url !== item.url);
    const reorderedGroupItems = remainingGroupItems.map((groupItem, index) => ({
      ...groupItem,
      page_number: index + 1,
    }));
    const reorderedMap = new Map(reorderedGroupItems.map((groupItem) => [groupItem.url, groupItem]));
    const nextAttachments = (product.attachments || [])
      .filter((attachment) => attachment.url !== item.url)
      .map((attachment) => reorderedMap.get(attachment.url) || attachment);

    const removedUrls = collectMediaUrls([item]);
    const currentThumbnailRemoved =
      !!product.image_url && (product.image_url === item.url || removedUrls.includes(product.image_url));
    const nextImageUrl = currentThumbnailRemoved ? getFallbackThumbnailUrl(nextAttachments) : product.image_url;

    try {
      const updated = await api.updateProduct(product.id, {
        attachments: nextAttachments,
        image_url: nextImageUrl,
        updated_at: new Date().toISOString(),
      });

      await Promise.all(removedUrls.map((url) => api.deleteUploadedProductMedia(url).catch(() => undefined)));
      setProduct(updated);
    } catch (deleteError) {
      setError((deleteError as Error).message);
    } finally {
      setDeletingItemUrl('');
    }
  };

  const handleGroupImageUpload = async (group: MediaGroup, files: FileList | File[]) => {
    if (!product || uploadingGroupKey) {
      return;
    }

    const incoming = Array.from(files);
    if (!incoming.length) {
      return;
    }

    const invalid = incoming.find((file) => !isSupportedGroupMediaFile(file));
    if (invalid) {
      setError('Only image or HTML files can be added here');
      return;
    }

    setUploadingGroupKey(group.key);
    setError('');

    const uploadedUrls: string[] = [];
    const groupId = group.items[0]?.group_id || `group-${Date.now()}`;
    const sourceName = group.items[0]?.source_name || group.label || group.items[0]?.name || 'Image group';
    const groupItemUrls = new Set(group.items.map((item) => item.url));
    const nextPageNumberStart = group.items.length + 1;

    try {
      const attachments = await Promise.all(
        incoming.map(async (file, index) => {
          const url = await api.uploadProductMedia(file);
          uploadedUrls.push(url);

          return {
            name: file.name,
            url,
            group_id: groupId,
            source_name: sourceName,
            type: getGroupMediaType(file),
            size: file.size,
            status: 'uploaded',
            uploaded_at: new Date().toISOString(),
            page_number: nextPageNumberStart + index,
            hotspots: [],
          };
        })
      );

      const nextAttachments = [
        ...(product.attachments || []).map((item) =>
          groupItemUrls.has(item.url)
            ? {
                ...item,
                group_id: groupId,
                source_name: item.source_name || sourceName,
              }
            : item
        ),
        ...attachments,
      ];

      const updated = await api.updateProduct(product.id, {
        attachments: nextAttachments,
        updated_at: new Date().toISOString(),
      });
      setProduct(updated);
    } catch (uploadError) {
      await Promise.all(uploadedUrls.map((url) => api.deleteUploadedProductMedia(url).catch(() => undefined)));
      setError((uploadError as Error).message);
    } finally {
      setUploadingGroupKey('');
    }
  };

  const openReplaceImagePicker = (targetUrl: string) => {
    if (!targetUrl || !replaceImageInputRef.current || isReplacingImage) {
      return;
    }

    setReplaceImageTargetUrl(targetUrl);
    replaceImageInputRef.current.value = '';
    replaceImageInputRef.current.click();
  };

  const handleReplaceImageSelection = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (!product?.id || !replaceImageTargetUrl) {
      setError('Target image is missing');
      event.target.value = '';
      return;
    }

    if (!isSupportedGroupMediaFile(file)) {
      setError('Replacement must be an image or HTML file');
      event.target.value = '';
      return;
    }

    const targetUrl = replaceImageTargetUrl;
    const uploadedUrls: string[] = [];

    setIsReplacingImage(true);
    setError('');

    try {
      const url = await api.uploadProductMedia(file);
      uploadedUrls.push(url);

      let updated = await api.replaceProductMedia(product.id, targetUrl, {
        name: file.name,
        url,
        type: getGroupMediaType(file),
        size: file.size,
        status: 'uploaded',
        uploaded_at: new Date().toISOString(),
      });

      if (updated.image_url === targetUrl) {
        updated = await api.updateProduct(product.id, {
          image_url: url,
          updated_at: new Date().toISOString(),
        });
      }

      if (isManagedUploadUrl(targetUrl)) {
        await api.deleteUploadedProductMedia(targetUrl).catch(() => undefined);
      }

      setProduct(updated);
    } catch (replaceError) {
      await Promise.all(uploadedUrls.map((url) => api.deleteUploadedProductMedia(url).catch(() => undefined)));
      setError((replaceError as Error).message);
    } finally {
      setIsReplacingImage(false);
      setReplaceImageTargetUrl('');
      event.target.value = '';
    }
  };

  const openMediaThumbnailPicker = (targetUrl: string) => {
    if (!targetUrl || !mediaThumbnailInputRef.current || isSettingMediaThumbnail) {
      return;
    }

    setMediaThumbnailTargetUrl(targetUrl);
    mediaThumbnailInputRef.current.value = '';
    mediaThumbnailInputRef.current.click();
  };

  const handleMediaThumbnailSelection = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      setMediaThumbnailTargetUrl('');
      return;
    }

    if (!product?.id || !mediaThumbnailTargetUrl) {
      setError('Target media is missing');
      event.target.value = '';
      return;
    }

    if (!isSupportedGroupImageFile(file)) {
      setError('Thumbnail must be an image file');
      event.target.value = '';
      return;
    }

    const uploadedUrls: string[] = [];
    setIsSettingMediaThumbnail(true);
    setError('');

    try {
      const thumbnailUrl = await api.uploadProductMedia(file);
      uploadedUrls.push(thumbnailUrl);

      const currentItem = (product.attachments || []).find((item) => item.url === mediaThumbnailTargetUrl);
      const previousThumbnailUrl = currentItem?.thumbnail_url || '';
      const nextAttachments = (product.attachments || []).map((item) =>
        item.url === mediaThumbnailTargetUrl
          ? {
              ...item,
              thumbnail_url: thumbnailUrl,
            }
          : item
      );

      const updated = await api.updateProduct(product.id, {
        attachments: nextAttachments,
        updated_at: new Date().toISOString(),
      });

      if (previousThumbnailUrl && previousThumbnailUrl !== thumbnailUrl && isManagedUploadUrl(previousThumbnailUrl)) {
        await api.deleteUploadedProductMedia(previousThumbnailUrl).catch(() => undefined);
      }

      setProduct(updated);
    } catch (thumbnailError) {
      await Promise.all(uploadedUrls.map((url) => api.deleteUploadedProductMedia(url).catch(() => undefined)));
      setError((thumbnailError as Error).message);
    } finally {
      setIsSettingMediaThumbnail(false);
      setMediaThumbnailTargetUrl('');
      event.target.value = '';
    }
  };

  const handleReorderGroupItems = async (group: MediaGroup, fromUrl: string, toUrl: string) => {
    if (!product || reorderingGroupKey || fromUrl === toUrl) {
      return;
    }

    const fromIndex = group.items.findIndex((item) => item.url === fromUrl);
    const toIndex = group.items.findIndex((item) => item.url === toUrl);
    if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) {
      return;
    }

    const reorderedItems = moveAttachment(group.items, fromIndex, toIndex);
    const reorderedMap = new Map(
      reorderedItems.map((item, index) => [
        item.url,
        {
          ...item,
          page_number: index + 1,
        },
      ])
    );

    setReorderingGroupKey(group.key);
    setError('');

    const optimisticProduct: Product = {
      ...product,
      attachments: (product.attachments || []).map((item) => reorderedMap.get(item.url) || item),
      updated_at: new Date().toISOString(),
    };

    setProduct(optimisticProduct);

    try {
      const updated = await api.updateProduct(product.id, {
        attachments: optimisticProduct.attachments,
        updated_at: optimisticProduct.updated_at,
      });
      setProduct(updated);
    } catch (reorderError) {
      setProduct(product);
      setError((reorderError as Error).message);
    } finally {
      setReorderingGroupKey('');
      setDraggedItemUrl('');
    }
  };

  return (
    <DashboardLayout currentPage="products">
      <div className="mx-auto space-y-6">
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
          <div className="space-y-6">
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
                    {product.description ? <p className="mt-4 text-sm leading-6 text-gray-600">{product.description}</p> : null}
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
              </div>

              <div className="bg-white rounded-xl shadow-sm p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-4">Edit Product</h2>
                <ProductEditorForm
                  product={product}
                  submitLabel="Save Changes"
                  savingLabel="Saving Changes..."
                  submitButtonStyle={{ backgroundColor: themeColor }}
                  showCancel={false}
                  onSaved={(updatedProduct) => {
                    setProduct(updatedProduct);
                  }}
                />
              </div>
            </div>

            <div className="rounded-xl bg-white p-6 shadow-sm">
              <div className="mb-4">
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">Existing Media</div>
                <p className="mt-2 text-sm text-gray-500">
                  Browse uploaded files by media group. Image-based slides can be opened in the hotspot editor.
                </p>
              </div>

              {(product.attachments || []).length > 0 ? (
                <div className="space-y-4">
                  {groupedMedia.map((group) => (
                    <div key={group.key} className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                      {(() => {
                        const timeline = getGroupTimeline(group);

                        return (
                      <div className="flex items-center justify-between gap-4 border-b border-gray-200 bg-gray-50 px-5 py-4">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenGroups((current) => ({
                              ...current,
                              [group.key]: !current[group.key],
                            }))
                          }
                          className="flex min-w-0 flex-1 items-center justify-between text-left"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xl font-semibold text-gray-900">{group.label}</div>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              {timeline.hasFailedItem ? (
                                <span className="rounded-full border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700">
                                  Conversion Failed
                                </span>
                              ) : timeline.hasPendingItem ? (
                                <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-700">
                                  Pending Conversion
                                </span>
                              ) : timeline.convertedAt ? (
                                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700">
                                  Converted
                                </span>
                              ) : (
                                <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700">
                                  Uploaded
                                </span>
                              )}

                              {timeline.uploadedAt ? (
                                <span className="rounded-full bg-gray-100 px-2 py-1 text-[11px] font-medium text-gray-700">
                                  Uploaded: {timeline.uploadedAt}
                                </span>
                              ) : null}

                              {timeline.convertedAt ? (
                                <span className="rounded-full bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-700">
                                  Converted: {timeline.convertedAt}
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <div className="ml-4 flex items-center gap-4 text-sm">
                            <span className="text-gray-500">
                              {group.items.length} file{group.items.length === 1 ? '' : 's'}
                            </span>
                            {openGroups[group.key] ? (
                              <ChevronDown className="h-4 w-4 text-gray-500" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-gray-500" />
                            )}
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-2">
                          <label className="cursor-pointer">
                            <input
                              type="file"
                              accept="image/*,.html,.htm,text/html"
                              multiple
                              className="hidden"
                              disabled={!!uploadingGroupKey}
                              onChange={(event) => {
                                if (event.target.files?.length) {
                                  void handleGroupImageUpload(group, event.target.files);
                                }
                                event.target.value = '';
                              }}
                            />
                            <span className="inline-flex rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100">
                              {uploadingGroupKey === group.key ? 'Adding files...' : 'Add files'}
                            </span>
                          </label>

                          {isDocumentMediaGroup(group) ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteMediaGroup(group)}
                              disabled={deletingGroupKey === group.key}
                              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {deletingGroupKey === group.key ? 'Deleting...' : 'Delete PDF'}
                            </button>
                          ) : null}
                        </div>
                      </div>
                        );
                      })()}

                      {openGroups[group.key] ? (
                        <div className="space-y-4 p-4">

                          <div className="space-y-3">
                            {group.items.map((item) => {
                              const previewUrl = getHotspotPreviewUrl(item);
                              const hotspotCount = getHotspotCount(item);
                              const canReplaceMedia = Boolean(previewUrl) || isHtmlAttachment(item);
                              const isHtml = isHtmlAttachment(item);

                              return (
                                <div
                                  key={item.url}
                                  draggable={reorderingGroupKey !== group.key}
                                  onDragStart={(event) => {
                                    setDraggedItemUrl(item.url);
                                    event.dataTransfer.effectAllowed = 'move';
                                    event.dataTransfer.setData('text/plain', item.url);
                                  }}
                                  onDragOver={(event) => {
                                    if (!draggedItemUrl || draggedItemUrl === item.url || reorderingGroupKey) {
                                      return;
                                    }
                                    event.preventDefault();
                                    event.dataTransfer.dropEffect = 'move';
                                  }}
                                  onDrop={(event) => {
                                    event.preventDefault();
                                    const fromUrl = event.dataTransfer.getData('text/plain') || draggedItemUrl;
                                    if (!fromUrl || fromUrl === item.url) {
                                      setDraggedItemUrl('');
                                      return;
                                    }
                                    void handleReorderGroupItems(group, fromUrl, item.url);
                                  }}
                                  onDragEnd={() => {
                                    setDraggedItemUrl('');
                                  }}
                                  className={`flex items-center justify-between gap-4 rounded-xl border bg-white px-3 py-3 transition-colors ${
                                    draggedItemUrl === item.url
                                      ? 'border-blue-300 bg-blue-50/50'
                                      : 'border-gray-200'
                                  }`}
                                >
                                  <div className="flex min-w-0 items-center gap-3">
                                    <div
                                      className={`rounded-md border p-2 text-gray-400 ${
                                        reorderingGroupKey === group.key ? 'cursor-wait' : 'cursor-grab bg-gray-50'
                                      }`}
                                    >
                                      <GripVertical className="h-4 w-4" />
                                    </div>

                                    {previewUrl ? (
                                      <button
                                        type="button"
                                        onClick={() => setPreviewImage({ url: previewUrl, name: item.name })}
                                        className="block rounded border border-gray-200 transition-transform hover:scale-[1.03] focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        title="Preview image"
                                      >
                                        <img
                                          src={previewUrl}
                                          alt={item.name}
                                          className="h-12 w-12 rounded object-cover"
                                        />
                                      </button>
                                    ) : (
                                      <div className="flex h-12 w-12 items-center justify-center rounded border border-gray-200 bg-gray-50">
                                        <FileText className="h-4 w-4 text-gray-400" />
                                      </div>
                                    )}

                                    <div className="min-w-0">
                                      <div className="truncate text-sm font-medium text-gray-900">{item.name}</div>
                                      <div className="mt-1 text-xs text-gray-500">
                                        {getAttachmentType(item)}
                                        {typeof item.size === 'number' ? ` • ${Math.round(item.size / 1024)} KB` : ''}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-2">
                                    {canReplaceMedia ? (
                                      <button
                                        type="button"
                                        onClick={() => openReplaceImagePicker(item.url)}
                                        disabled={isReplacingImage}
                                        className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
                                      >
                                        {isReplacingImage && replaceImageTargetUrl === item.url ? 'Replacing...' : 'Replace image'}
                                      </button>
                                    ) : null}

                                    {previewUrl ? (
                                      <button
                                        type="button"
                                        onClick={() => openHotspotEditor(group, item)}
                                        className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100"
                                      >
                                        Hotspot
                                      </button>
                                    ) : null}

                                    {previewUrl ? (
                                      <div className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">
                                        {hotspotCount} hotspot{hotspotCount === 1 ? '' : 's'}
                                      </div>
                                    ) : null}

                                    {isHtml ? (
                                      <button
                                        type="button"
                                        onClick={() => openMediaThumbnailPicker(item.url)}
                                        disabled={isSettingMediaThumbnail}
                                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
                                      >
                                        {isSettingMediaThumbnail && mediaThumbnailTargetUrl === item.url
                                          ? 'Saving...'
                                          : item.thumbnail_url
                                            ? 'Change thumbnail'
                                            : 'Set thumbnail'}
                                      </button>
                                    ) : null}

                                    <button
                                      type="button"
                                      onClick={() => handleDeleteMediaItem(group, item)}
                                      disabled={deletingItemUrl === item.url}
                                      className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                      {deletingItemUrl === item.url ? 'Deleting...' : 'Delete file'}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500">No media files uploaded for this product.</p>
              )}
            </div>
          </div>
        ) : null}
      </div>

      <input
        ref={replaceImageInputRef}
        type="file"
        accept="image/*,.html,.htm,text/html"
        className="hidden"
        onChange={handleReplaceImageSelection}
      />

      <input
        ref={mediaThumbnailInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleMediaThumbnailSelection}
      />

      {previewImage ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <div className="min-w-0 pr-4 text-sm font-medium text-gray-900">{previewImage.name}</div>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="rounded-md p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex max-h-[80vh] items-center justify-center bg-gray-50 p-4">
              <img
                src={previewImage.url}
                alt={previewImage.name}
                className="max-h-[72vh] w-auto max-w-full rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      ) : null}

      {product ? (
        <HotspotEditor
          open={hotspotEditor.open}
          groupLabel={hotspotEditor.groupLabel}
          pages={hotspotEditor.pages}
          initialHotspotsByPage={hotspotEditor.initialHotspotsByPage}
          initialPageId={hotspotEditor.initialPageId}
          onClose={() =>
            setHotspotEditor({
              open: false,
              groupKey: '',
              groupLabel: '',
              pages: [],
              initialHotspotsByPage: {},
              initialPageId: '',
            })
          }
          onSave={saveHotspotsForGroup}
        />
      ) : null}
    </DashboardLayout>
  );
}
