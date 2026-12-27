export interface Profile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  storage_used: number;
  storage_limit: number;
  created_at: string;
  updated_at: string;
}

export interface FileItem {
  id: string;
  original_name: string;
  mime_type: string;
  file_size: number;
  created_at: string;
  previewUrl?: string | null;
}

export type ShareStatus = 'active' | 'expired' | 'revoked' | 'limit_reached';

export interface ShareLinkItem {
  id: string;
  file_id: string;
  file_name?: string;
  file_size?: number;
  mime_type?: string;
  has_password: boolean;
  expires_at: string | null;
  max_downloads: number | null;
  download_count: number;
  is_active: boolean;
  status: ShareStatus;
  created_at: string;
}

export interface CreateShareResponse {
  share: ShareLinkItem;
  shareUrl: string;
  token: string;
}

export interface PublicShareInfo {
  status: ShareStatus;
  requiresPassword: boolean;
  fileName: string;
  mimeType: string;
  fileSize: number;
  expiresAt: string | null;
  maxDownloads: number | null;
  remainingDownloads: number | null;
}

export interface AnalyticsOverview {
  totalFiles: number;
  storageUsed: number;
  storageLimit: number;
  totalDownloads: number;
  activeShareLinks: number;
  totalShareLinks: number;
  topFiles: Array<{
    id: string;
    name: string;
    fileSize: number;
    mimeType: string;
    downloads: number;
  }>;
}

export interface DownloadAnalytics {
  dailyDownloads: Array<{ date: string; downloads: number }>;
  downloadsPerShare: Array<{
    id: string;
    fileName: string;
    downloads: number;
    status: ShareStatus;
    createdAt: string;
  }>;
  recentDownloads: Array<{
    id: string;
    shareLinkId: string;
    fileName: string;
    downloadedAt: string;
    status: string;
  }>;
}
