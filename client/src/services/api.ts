import { supabase } from './supabase';
import type {
  AnalyticsOverview,
  CreateShareResponse,
  DownloadAnalytics,
  FileItem,
  Profile,
  PublicShareInfo,
  ShareLinkItem,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || '/api';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
}

async function request<T>(path: string, options: RequestInit = {}, includeAuth = true): Promise<T> {
  const baseHeaders = includeAuth ? await getAuthHeaders() : { 'Content-Type': 'application/json' };
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...baseHeaders,
      ...(options.headers || {}),
    },
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    const code = payload?.error?.code || 'REQUEST_FAILED';
    const message = payload?.error?.message || `Request failed (${res.status})`;
    throw new ApiError(res.status, code, message);
  }
  return payload.data as T;
}

export const api = {
  // Auth / Profile
  me: () =>
    request<{
      user: { id: string; email?: string };
      profile: Profile;
      limits: { maxFileSizeBytes: number; defaultStorageLimitBytes: number };
    }>('/auth/me', { method: 'POST' }),

  updateProfile: (fullName: string) =>
    request<Profile>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ fullName }),
    }),

  deleteAccount: () => request<{ deleted: boolean }>('/auth/account', { method: 'DELETE' }),

  // Files
  requestUploadUrl: (fileName: string, mimeType: string, fileSize: number) =>
    request<{ uploadUrl: string; storageKey: string; sanitizedName: string; expiresIn: number }>(
      '/files/upload-url',
      {
        method: 'POST',
        body: JSON.stringify({ fileName, mimeType, fileSize }),
      }
    ),

  confirmUpload: (payload: {
    storageKey: string;
    originalName: string;
    mimeType: string;
    fileSize: number;
  }) =>
    request<FileItem>('/files/confirm-upload', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listFiles: () => request<FileItem[]>('/files'),
  getFile: (id: string) => request<FileItem>(`/files/${id}`),
  deleteFile: (id: string) => request<{ deleted: boolean; id: string }>(`/files/${id}`, { method: 'DELETE' }),

  // Shares
  createShare: (payload: {
    fileId: string;
    expiresIn?: '1h' | '24h' | '7d' | '30d' | 'never' | 'custom';
    customExpiresAt?: string | null;
    password?: string | null;
    maxDownloads?: number | null;
  }) =>
    request<CreateShareResponse>('/shares', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listShares: () => request<ShareLinkItem[]>('/shares'),
  getShare: (id: string) => request<ShareLinkItem>(`/shares/${id}`),
  updateShare: (
    id: string,
    payload: {
      isActive?: boolean;
      expiresAt?: string | null;
      maxDownloads?: number | null;
      password?: string | null;
      removePassword?: boolean;
    }
  ) =>
    request<ShareLinkItem>(`/shares/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteShare: (id: string) => request<{ deleted: boolean; id: string }>(`/shares/${id}`, { method: 'DELETE' }),

  // Public Share
  getPublicShare: (token: string) => request<PublicShareInfo>(`/public/${token}`, {}, false),
  verifyPublicShare: (token: string, password: string) =>
    request<{ verified: boolean }>(
      `/public/${token}/verify`,
      { method: 'POST', body: JSON.stringify({ password }) },
      false
    ),
  downloadPublicShare: (token: string, password?: string) =>
    request<{
      downloadUrl: string;
      expiresIn: number;
      fileName: string;
      fileSize: number;
      downloadCount: number;
      maxDownloads: number | null;
    }>(
      `/public/${token}/download`,
      { method: 'POST', body: JSON.stringify(password ? { password } : {}) },
      false
    ),

  // Analytics
  getAnalyticsOverview: () => request<AnalyticsOverview>('/analytics/overview'),
  getDownloadAnalytics: (days = 14) => request<DownloadAnalytics>(`/analytics/downloads?days=${days}`),
};

/**
 * Direct PUT upload to S3 presigned URL with progress reporting and abort support.
 */
export function uploadFileToS3(
  uploadUrl: string,
  file: File,
  onProgress: (percent: number) => void,
  signal?: AbortSignal
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`Cloud storage upload failed (HTTP ${xhr.status}).`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading to cloud storage.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));

    if (signal) {
      if (signal.aborted) {
        xhr.abort();
        return;
      }
      signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }

    xhr.send(file);
  });
}
