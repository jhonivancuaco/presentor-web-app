'use client';

import { useState, FormEvent, useEffect } from 'react';
import { Building2, AlertCircle, CheckCircle } from 'lucide-react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';
import { LogoUploadField } from '../../components/LogoUploadField';
import { ThemeColorField } from '../../components/ThemeColorField';

export function CompanySettings() {
  const { company, refreshProfile } = useAuth();
  const [companyName, setCompanyName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [themeColor, setThemeColor] = useState('#007bff');
  const [productGridColumns, setProductGridColumns] = useState('3');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (company) {
      setCompanyName(company.name);
      setLogoUrl(company.logo_url || '');
      setLogoFile(null);
      setThemeColor(company.theme_color);
      setProductGridColumns(String(company.product_grid_columns || 3));
    }
  }, [company]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);

    if (!company) {
      setError('Company not found');
      setSaving(false);
      return;
    }
    let nextLogoUrl = logoUrl;

    if (logoFile) {
      try {
        nextLogoUrl = await api.uploadLogo(logoFile);
      } catch (uploadError) {
        setError((uploadError as Error).message);
        setSaving(false);
        return;
      }
    }

    try {
      const updatedCompany = await api.updateCompany({
        name: companyName,
        logo_url: nextLogoUrl || null,
        theme_color: themeColor,
        product_grid_columns: Number(productGridColumns || 3),
      });

      setLogoUrl(updatedCompany.logo_url || '');
      setLogoFile(null);
      setSuccess('Company settings updated successfully!');
      await refreshProfile();
      setTimeout(() => setSuccess(''), 3000);
    } catch (updateError) {
      if (logoFile && nextLogoUrl) {
        await api.deleteUploadedLogo(nextLogoUrl).catch(() => undefined);
      }
      setError((updateError as Error).message);
    }

    setSaving(false);
  };

  return (
    <DashboardLayout currentPage="settings">
      <div className="max-w-3xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Company Settings</h1>
          <p className="text-gray-600">Manage your company information and branding</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-start space-x-2">
                <AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg flex items-start space-x-2">
                <CheckCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
                <span>{success}</span>
              </div>
            )}

            <div>
              <label htmlFor="companyName" className="block text-sm font-medium text-gray-700 mb-2">
                Company Name
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Building2 className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="companyName"
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  placeholder="Acme Corporation"
                />
              </div>
            </div>

            <LogoUploadField
              label="Company Logo"
              value={logoUrl}
              hasPendingFile={Boolean(logoFile)}
              onChange={(file, previewUrl) => {
                setLogoFile(file);
                setLogoUrl(previewUrl);
              }}
            />

            <ThemeColorField
              value={themeColor}
              onChange={setThemeColor}
              helperText="This color will be used throughout your dashboard interface."
            />

            <div>
              <label htmlFor="productGridColumns" className="mb-2 block text-sm font-medium text-gray-700">
                Product Grid Columns
              </label>
              <select
                id="productGridColumns"
                value={productGridColumns}
                onChange={(event) => setProductGridColumns(event.target.value)}
                className="block w-full rounded-lg border border-gray-300 px-3 py-2.5 focus:border-transparent focus:ring-2 focus:ring-blue-500"
              >
                <option value="2">2 columns</option>
                <option value="3">3 columns</option>
                <option value="4">4 columns</option>
              </select>
              <p className="mt-2 text-sm text-gray-500">
                Controls how many product cards are shown per row on the Products page for larger screens.
              </p>
            </div>

            <div className="pt-4 border-t border-gray-200">
              <button
                type="submit"
                disabled={saving}
                className="w-full text-white py-2.5 rounded-lg font-semibold hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-offset-2 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                style={{
                  backgroundColor: themeColor,
                  boxShadow: `0 0 0 2px ${themeColor}26`,
                }}
              >
                {saving ? 'Saving Changes...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>

        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <p className="text-sm text-blue-800">
            <strong>Note:</strong> Changes to your company logo and theme color will be reflected
            immediately after saving. You may need to refresh the page to see all changes applied.
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
}
