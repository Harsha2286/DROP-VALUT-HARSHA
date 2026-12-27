export interface ProfileRecord {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  storage_used: number;
  storage_limit: number;
  created_at: string;
  updated_at: string;
}

export interface FileRecord {
  id: string;
  user_id: string;
  original_name: string;
  storage_key: string;
  mime_type: string;
  file_size: number;
  created_at: string;
}

/**
 * Public-safe file DTO (never exposes internal storage_key).
 */
export interface PublicFileDTO {
  id: string;
  original_name: string;
  mime_type: string;
  file_size: number;
  created_at: string;
}

export interface ShareLinkRecord {
  id: string;
  file_id: string;
  user_id: string;
  token_hash: string;
  password_hash: string | null;
  expires_at: string | null;
  max_downloads: number | null;
  download_count: number;
  is_active: boolean;
  created_at: string;
}

/**
 * Safe share link DTO (never exposes token_hash or password_hash).
 */
export interface ShareLinkDTO {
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
  status: 'active' | 'expired' | 'revoked' | 'limit_reached';
  created_at: string;
}

export interface AuthenticatedUser {
  id: string;
  email: string | undefined;
}
