import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load server/.env first, then root .env as fallback
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const parsePositiveInt = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
};

const parseOrigins = (raw: string | undefined): string[] => {
  if (!raw || !raw.trim()) {
    return ['http://localhost:5173', 'http://127.0.0.1:5173'];
  }
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: parsePositiveInt(process.env.PORT, 5000),
  clientOrigins: parseOrigins(process.env.CLIENT_URL),
  publicShareBaseUrl: (process.env.PUBLIC_SHARE_BASE_URL || 'http://localhost:5173').replace(/\/+$/, ''),

  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',

  awsRegion: process.env.AWS_REGION || 'ap-south-1',
  awsAccessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
  awsSecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  awsS3Bucket: process.env.AWS_S3_BUCKET || '',

  s3UploadUrlExpiresIn: parsePositiveInt(process.env.S3_UPLOAD_URL_EXPIRES_IN, 300),
  s3DownloadUrlExpiresIn: parsePositiveInt(process.env.S3_DOWNLOAD_URL_EXPIRES_IN, 120),

  maxFileSizeBytes: parsePositiveInt(process.env.MAX_FILE_SIZE_BYTES, 50 * 1024 * 1024), // 50 MB
  defaultStorageLimitBytes: parsePositiveInt(process.env.DEFAULT_STORAGE_LIMIT_BYTES, 1024 * 1024 * 1024), // 1 GB

  rateLimitWindowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  rateLimitMaxRequests: parsePositiveInt(process.env.RATE_LIMIT_MAX_REQUESTS, 300),
  publicRateLimitMaxRequests: parsePositiveInt(process.env.PUBLIC_RATE_LIMIT_MAX_REQUESTS, 60),

  shareTokenPepper: process.env.SHARE_TOKEN_PEPPER || '',
} as const;

export const isSupabaseConfigured = (): boolean =>
  Boolean(env.supabaseUrl && env.supabaseServiceRoleKey && env.supabaseAnonKey);

export const isS3Configured = (): boolean =>
  Boolean(env.awsS3Bucket && env.awsRegion);
