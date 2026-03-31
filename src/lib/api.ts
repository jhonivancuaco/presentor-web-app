'use client';

import type { ActivityLog, Company, LoginSession, Product, SessionData, UserProfile } from './types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api';
const TOKEN_KEY = 'presentor_token';
const ACTING_COMPANY_KEY = 'presentor_acting_company';
const LAST_DASHBOARD_PATH_KEY = 'presentor_last_dashboard_path';
const LAST_COMPANY_DASHBOARD_PATH_PREFIX = 'presentor_last_dashboard_path:';

function getStorageValue(storage: Storage | null, key: string): string | null {
  if (!storage) {
    return null;
  }

  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function setStorageValue(storage: Storage | null, key: string, value: string) {
  if (!storage) {
    return;
  }

  try {
    storage.setItem(key, value);
  } catch {
    // ignore storage write failures
  }
}

function removeStorageValue(storage: Storage | null, key: string) {
  if (!storage) {
    return;
  }

  try {
    storage.removeItem(key);
  } catch {
    // ignore storage remove failures
  }
}

function getLocalStorage() {
  if (typeof window === 'undefined') {
    return null;
  }

  return window.localStorage;
}

function getSessionStorage() {
  if (typeof window === 'undefined') {
    return null;
  }

  return window.sessionStorage;
}

function normalizeDashboardPath(value: string | null | undefined) {
  const normalized = String(value || '').trim();
  if (!normalized.startsWith('/dashboard')) {
    return '';
  }
  if (normalized.startsWith('//')) {
    return '';
  }
  return normalized;
}

function getCompanyDashboardPathKey(companyId?: string | null) {
  return companyId ? `${LAST_COMPANY_DASHBOARD_PATH_PREFIX}${companyId}` : LAST_DASHBOARD_PATH_KEY;
}

function getToken(): string | null {
  return getStorageValue(getLocalStorage(), TOKEN_KEY);
}

function setToken(token: string) {
  setStorageValue(getLocalStorage(), TOKEN_KEY, token);
}

function clearToken() {
  removeStorageValue(getLocalStorage(), TOKEN_KEY);
}

function getActingCompanyId(): string | null {
  const sessionValue = getStorageValue(getSessionStorage(), ACTING_COMPANY_KEY);
  if (sessionValue) {
    return sessionValue;
  }

  const legacyValue = getStorageValue(getLocalStorage(), ACTING_COMPANY_KEY);
  if (legacyValue) {
    setStorageValue(getSessionStorage(), ACTING_COMPANY_KEY, legacyValue);
    removeStorageValue(getLocalStorage(), ACTING_COMPANY_KEY);
  }

  return legacyValue;
}

function setActingCompanyId(companyId: string) {
  setStorageValue(getSessionStorage(), ACTING_COMPANY_KEY, companyId);
}

function clearActingCompanyId() {
  removeStorageValue(getSessionStorage(), ACTING_COMPANY_KEY);
  removeStorageValue(getLocalStorage(), ACTING_COMPANY_KEY);
}

function clearLastDashboardPaths() {
  const localStorage = getLocalStorage();
  if (!localStorage) {
    return;
  }

  removeStorageValue(localStorage, LAST_DASHBOARD_PATH_KEY);

  try {
    const keysToRemove: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key?.startsWith(LAST_COMPANY_DASHBOARD_PATH_PREFIX)) {
        keysToRemove.push(key);
      }
    }

    keysToRemove.forEach((key) => removeStorageValue(localStorage, key));
  } catch {
    // ignore storage iteration failures
  }
}

async function requestRaw(path: string, init: RequestInit = {}): Promise<Response> {
  const token = getToken();
  const headers = new Headers(init.headers);
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;

  if (!isFormData && !headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const actingCompanyId = getActingCompanyId();
  if (actingCompanyId) {
    headers.set('x-acting-company-id', actingCompanyId);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    let message = 'Request failed';

    try {
      const payload = await response.json();
      if (payload?.error) {
        message = payload.error;
      }
    } catch {
      // ignore parsing errors and fallback to default message
    }

    throw new Error(message);
  }

  if (response.status === 204) {
    return response;
  }

  return response;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await requestRaw(path, init);

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

interface AuthResponse extends SessionData {
  token: string;
}

export const api = {
  async getReportsOverview<T>(): Promise<T> {
    return request<T>('/reports/overview');
  },

  async uploadLogo(file: File): Promise<string> {
    const form = new FormData();
    form.append('logo', file);

    const { url } = await request<{ url: string }>('/uploads/logo', {
      method: 'POST',
      body: form,
    });

    return url;
  },

  async deleteUploadedLogo(url: string): Promise<void> {
    await request<void>('/uploads/logo', {
      method: 'DELETE',
      body: JSON.stringify({ url }),
    });
  },

  async uploadProductMedia(file: File): Promise<string> {
    const form = new FormData();
    form.append('file', file);

    const { url } = await request<{ url: string }>('/uploads/product-media', {
      method: 'POST',
      body: form,
    });

    return url;
  },

  async deleteUploadedProductMedia(url: string): Promise<void> {
    await request<void>('/uploads/product-media', {
      method: 'DELETE',
      body: JSON.stringify({ url }),
    });
  },

  async signIn(identifier: string, password: string): Promise<SessionData> {
    const normalizedIdentifier = identifier.trim();
    const looksLikeEmail = normalizedIdentifier.includes('@');
    const data = await request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        identifier: normalizedIdentifier,
        email: looksLikeEmail ? normalizedIdentifier : '',
        username: looksLikeEmail ? '' : normalizedIdentifier,
        password,
      }),
    });

    setToken(data.token);
    return {
      user: data.user,
      profile: data.profile,
      company: data.company,
    };
  },

  async signUp(payload: {
    username: string;
    email: string;
    password: string;
    name: string;
    companyName: string;
    companyLogo?: string;
    themeColor?: string;
  }): Promise<SessionData> {
    const data = await request<AuthResponse>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    setToken(data.token);
    return {
      user: data.user,
      profile: data.profile,
      company: data.company,
    };
  },

  async getSession(): Promise<SessionData> {
    if (!getToken()) {
      throw new Error('No active session');
    }
    return request<SessionData>('/auth/me');
  },

  async refreshSession(): Promise<SessionData> {
    const data = await request<AuthResponse>('/auth/refresh', {
      method: 'POST',
    });

    setToken(data.token);
    return {
      user: data.user,
      profile: data.profile,
      company: data.company,
    };
  },

  async changePassword(payload: { currentPassword: string; newPassword: string }): Promise<void> {
    await request<void>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async signOut() {
    if (getToken()) {
      try {
        await request<void>('/auth/logout', { method: 'POST' });
      } catch {
        // keep clearing the local session even if the server-side logout request fails
      }
    }

    clearToken();
    clearActingCompanyId();
    clearLastDashboardPaths();
  },

  getActingCompanyId,

  normalizeDashboardPath,

  getLastDashboardPath(companyId?: string | null) {
    const localStorage = getLocalStorage();
    const companyPath = normalizeDashboardPath(
      getStorageValue(localStorage, getCompanyDashboardPathKey(companyId))
    );
    if (companyPath) {
      return companyPath;
    }

    return normalizeDashboardPath(getStorageValue(localStorage, LAST_DASHBOARD_PATH_KEY));
  },

  setLastDashboardPath(path: string, companyId?: string | null) {
    const normalizedPath = normalizeDashboardPath(path);
    if (!normalizedPath) {
      return;
    }

    const localStorage = getLocalStorage();
    setStorageValue(localStorage, LAST_DASHBOARD_PATH_KEY, normalizedPath);

    if (companyId) {
      setStorageValue(localStorage, getCompanyDashboardPathKey(companyId), normalizedPath);
    }
  },

  setActingCompany(companyId: string) {
    setActingCompanyId(companyId);
  },

  clearActingCompany() {
    clearActingCompanyId();
  },

  async selectDeveloperCompany(companyId: string): Promise<SessionData> {
    setActingCompanyId(companyId);
    return request<SessionData>('/auth/select-company', {
      method: 'POST',
      body: JSON.stringify({ companyId }),
    });
  },

  async listDeveloperCompanies(): Promise<Company[]> {
    const { companies } = await request<{ companies: Company[] }>('/companies');
    return companies;
  },

  async listUsers(): Promise<UserProfile[]> {
    const { users } = await request<{ users: UserProfile[] }>('/users');
    return users;
  },

  async createStaffUser(payload: {
    username?: string;
    email: string;
    password: string;
    name: string;
    oppi?: string;
    team?: string;
    role: UserProfile['role'];
  }): Promise<UserProfile> {
    const { user } = await request<{ user: UserProfile }>('/users/staff', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return user;
  },

  async updateUser(id: string, payload: {
    username?: string;
    email?: string;
    password?: string;
    name?: string;
    oppi?: string;
    team?: string;
    reissueSecretPassword?: boolean;
    role?: UserProfile['role'];
  }): Promise<UserProfile> {
    const { user } = await request<{ user: UserProfile }>(`/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return user;
  },

  async listProducts(): Promise<Product[]> {
    const { products } = await request<{ products: Product[] }>('/products');
    return products;
  },

  async getProduct(id: string): Promise<Product> {
    const { product } = await request<{ product: Product }>(`/products/${id}`);
    return product;
  },

  async createProduct(payload: {
    name: string;
    brand: string | null;
    category: string | null;
    description: string | null;
    image_url: string | null;
    attachments: Product['attachments'];
  }): Promise<Product> {
    const { product } = await request<{ product: Product }>('/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return product;
  },

  async updateProduct(id: string, updates: Partial<Product>): Promise<Product> {
    const { product } = await request<{ product: Product }>(`/products/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    return product;
  },

  async deleteProduct(id: string): Promise<void> {
    await request<void>(`/products/${id}`, { method: 'DELETE' });
  },

  async updateCompany(updates: Partial<Company>): Promise<Company> {
    const { company } = await request<{ company: Company }>('/companies/me', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    return company;
  },

  async getDashboardStats(): Promise<{
    totalUsers: number;
    totalProducts: number;
    recentActivity: number;
    recentActivities: Array<{
      id: string;
      title: string;
      description: string;
      created_at: string;
      kind: 'session' | 'user' | 'product';
    }>;
  }> {
    return request('/dashboard/stats');
  },

  async listLoginSessions(): Promise<LoginSession[]> {
    const { logs } = await request<{ logs: LoginSession[] }>('/login-events');
    return logs;
  },

  async listActivityLogs(limit = 200): Promise<ActivityLog[]> {
    const { logs } = await request<{ logs: ActivityLog[] }>(`/activity-logs?limit=${limit}`);
    return logs;
  },

  async listUserActivityLogs(userId: string, limit = 200): Promise<ActivityLog[]> {
    const { logs } = await request<{ logs: ActivityLog[] }>(`/users/${userId}/activity-logs?limit=${limit}`);
    return logs;
  },

  async download(path: string, filename: string) {
    const response = await requestRaw(path);
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async exportReports(format: 'csv' | 'excel') {
    const extension = format === 'excel' ? 'xls' : 'csv';
    await this.download(`/reports/overview/export?format=${format}`, `presentor-reports-overview.${extension}`);
  },

  async exportLoginEvents(format: 'csv' | 'excel') {
    const extension = format === 'excel' ? 'xls' : 'csv';
    await this.download(`/login-events/export?format=${format}`, `presentor-login-events.${extension}`);
  },

  async appendProductMedia(id: string, attachments: Product['attachments']): Promise<Product> {
    const { product } = await request<{ product: Product }>(`/products/${id}/media`, {
      method: 'POST',
      body: JSON.stringify({ attachments }),
    });
    return product;
  },

  async replaceProductMedia(
    id: string,
    targetUrl: string,
    replacement: Product['attachments'][number]
  ): Promise<Product> {
    const { product } = await request<{ product: Product }>(`/products/${id}/media/replace`, {
      method: 'POST',
      body: JSON.stringify({ targetUrl, replacement }),
    });
    return product;
  },

  async setProductThumbnail(id: string, payload: { attachmentUrl?: string; thumbnailUrl?: string }): Promise<Product> {
    const { product } = await request<{ product: Product }>(`/products/${id}/media/thumbnail`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return product;
  },
};
