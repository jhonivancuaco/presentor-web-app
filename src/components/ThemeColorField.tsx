'use client';

import { Palette, Pipette } from 'lucide-react';

const COLOR_PRESETS = [
  '#0f766e',
  '#2563eb',
  '#ea580c',
  '#dc2626',
  '#059669',
  '#7c3aed',
  '#ca8a04',
  '#1f2937',
];

interface ThemeColorFieldProps {
  value: string;
  onChange: (value: string) => void;
  helperText: string;
  previewLabel?: string;
}

export function ThemeColorField({
  value,
  onChange,
  helperText,
  previewLabel = 'Theme Preview',
}: ThemeColorFieldProps) {
  return (
    <div>
      <label htmlFor="themeColor" className="block text-sm font-medium text-gray-700 mb-2">
        Theme Color
      </label>

      <div className="rounded-2xl border border-gray-200 bg-gradient-to-br from-white to-slate-50 p-4">
        <div className="flex flex-col gap-4 lg:flex-row">
          <div className="flex-1 space-y-4">
            <div className="flex items-center gap-3">
              <label
                htmlFor="themeColorPicker"
                className="group flex h-14 w-16 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"
                title="Pick a color"
              >
                <span
                  className="h-full w-full transition-transform group-hover:scale-105"
                  style={{ backgroundColor: value }}
                />
              </label>
              <input
                id="themeColorPicker"
                type="color"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                className="sr-only"
              />

              <div className="relative flex-1">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <Palette className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="themeColor"
                  type="text"
                  value={value}
                  onChange={(event) => onChange(event.target.value)}
                  className="block w-full rounded-xl border border-gray-300 bg-white py-3 pl-10 pr-3 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  placeholder="#007bff"
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                <Pipette className="h-3.5 w-3.5" />
                Quick Picks
              </div>
              <div className="flex flex-wrap gap-2">
                {COLOR_PRESETS.map((preset) => {
                  const active = preset.toLowerCase() === value.toLowerCase();
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onChange(preset)}
                      className={`h-10 w-10 rounded-xl border-2 transition-transform hover:scale-105 ${
                        active ? 'border-gray-900 shadow-md' : 'border-white shadow-sm'
                      }`}
                      style={{ backgroundColor: preset }}
                      title={preset}
                      aria-label={`Use color ${preset}`}
                    />
                  );
                })}
              </div>
            </div>

            <p className="text-sm text-gray-500">{helperText}</p>
          </div>

          <div className="min-w-[220px] rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="mb-3 text-sm font-semibold text-gray-900">{previewLabel}</div>
            <div className="rounded-2xl border border-gray-100 bg-slate-50 p-4">
              <div className="mb-3 flex items-center gap-3">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${value}22` }}
                >
                  <div
                    className="h-5 w-5 rounded-md"
                    style={{ backgroundColor: value }}
                  />
                </div>
                <div>
                  <div className="text-sm font-semibold text-gray-900">Brand Accent</div>
                  <div className="text-xs text-gray-500">{value}</div>
                </div>
              </div>
              <button
                type="button"
                className="w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm"
                style={{ backgroundColor: value }}
              >
                Primary Action
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
