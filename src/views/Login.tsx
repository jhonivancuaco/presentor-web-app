'use client';

import { useState, FormEvent } from 'react';
import { Presentation, Mail, Lock, AlertCircle, Building2, User, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { api } from '../lib/api';
import type { Company } from '../lib/types';

export function Login() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [companyLoading, setCompanyLoading] = useState(false);
  const { signIn, signOut, user, company, loading: authLoading, requiresCompanySelection, selectDeveloperCompany } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const logoutMarker = searchParams.get('logout');

  const getRedirectPath = (companyId?: string | null) => {
    const nextPath = api.normalizeDashboardPath(searchParams.get('next'));
    return nextPath || api.getLastDashboardPath(companyId) || '/dashboard';
  };

  useEffect(() => {
    if (!authLoading && user && !requiresCompanySelection) {
      router.replace(getRedirectPath(company?.id || null));
    }
  }, [authLoading, company?.id, requiresCompanySelection, router, searchParams, user]);

  useEffect(() => {
    if (typeof window === 'undefined' || !logoutMarker) {
      return;
    }

    const reloadKey = `presentor_logout_reload:${logoutMarker}`;
    if (!window.sessionStorage.getItem(reloadKey)) {
      window.sessionStorage.setItem(reloadKey, '1');
      window.location.reload();
      return;
    }

    window.sessionStorage.removeItem(reloadKey);
  }, [logoutMarker]);

  useEffect(() => {
    if (!user || !requiresCompanySelection) {
      setCompanyModalOpen(false);
      return;
    }

    setCompanyModalOpen(true);
    setCompanyLoading(true);
    setError('');

    api.listDeveloperCompanies()
      .then((items) => setCompanies(items))
      .catch((loadError) => setError((loadError as Error).message))
      .finally(() => setCompanyLoading(false));
  }, [requiresCompanySelection, user]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const { error: signInError } = await signIn(identifier, password);

    if (signInError) {
      setError(signInError.message);
      setLoading(false);
    } else {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <a href="/" className="inline-flex items-center space-x-2 mb-6">
            <Presentation className="h-10 w-10 text-blue-600" />
            <span className="text-3xl font-bold text-gray-900">Presentor</span>
          </a>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Welcome Back</h1>
          <p className="text-gray-600">Sign in to your account to continue</p>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-start space-x-2">
                <AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="identifier" className="block text-sm font-medium text-gray-700 mb-2">
                Email or Username
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  {identifier.includes('@') ? (
                    <Mail className="h-5 w-5 text-gray-400" />
                  ) : (
                    <User className="h-5 w-5 text-gray-400" />
                  )}
                </div>
                <input
                  id="identifier"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  placeholder="you@example.com or username"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-12 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-semibold hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-gray-600">
              Don't have an account?{' '}
              <a href="/register" className="text-blue-600 hover:text-blue-700 font-semibold">
                Sign up
              </a>
            </p>
          </div>
        </div>

        <div className="mt-6 text-center">
          <a href="/" className="text-gray-600 hover:text-gray-900">
            &larr; Back to home
          </a>
        </div>
      </div>

      {companyModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-xl font-bold text-gray-900 mb-2">Choose Company</h2>
            <p className="text-sm text-gray-600 mb-5">
              Developer access requires selecting the company you want to open. After selection,
              you will enter that company dashboard with admin-level access.
            </p>

            {companyLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="h-14 rounded-lg bg-gray-100 animate-pulse"></div>
                ))}
              </div>
            ) : companies.length === 0 ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-900">
                No company registered yet due to no user registered yet to create a company.
              </div>
            ) : (
              <div className="space-y-3">
                {companies.map((company) => (
                  <button
                    key={company.id}
                    type="button"
                    onClick={async () => {
                      setCompanyLoading(true);
                      const { error: selectionError } = await selectDeveloperCompany(company.id);
                      setCompanyLoading(false);

                      if (selectionError) {
                        setError(selectionError.message);
                        return;
                      }

                      router.replace(getRedirectPath(company.id));
                    }}
                    className="flex w-full items-center gap-3 rounded-lg border border-gray-200 px-4 py-3 text-left hover:border-blue-400 hover:bg-blue-50 transition-colors"
                  >
                    {company.logo_url ? (
                      <img src={company.logo_url} alt={company.name} className="h-10 w-10 rounded object-cover" />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded bg-gray-100 text-gray-500">
                        <Building2 className="h-5 w-5" />
                      </div>
                    )}
                    <div>
                      <div className="font-medium text-gray-900">{company.name}</div>
                      <div className="text-xs text-gray-500">Open as developer admin</div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className="mt-6">
              <button
                type="button"
                onClick={async () => {
                  await signOut();
                  setCompanies([]);
                  setCompanyModalOpen(false);
                  setIdentifier('');
                  setPassword('');
                  window.location.replace(`/login?logout=${Date.now()}`);
                }}
                className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
