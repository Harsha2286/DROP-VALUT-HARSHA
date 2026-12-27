import { z } from 'zod';

export const uploadUrlSchema = z.object({
  fileName: z.string().trim().min(1, 'File name is required').max(255),
  mimeType: z.string().trim().min(1, 'MIME type is required').max(150),
  fileSize: z.number().int().positive('File size must be positive'),
});

export const confirmUploadSchema = z.object({
  storageKey: z.string().trim().min(1, 'Storage key is required').max(512),
  originalName: z.string().trim().min(1, 'File name is required').max(255),
  mimeType: z.string().trim().min(1, 'MIME type is required').max(150),
  fileSize: z.number().int().positive('File size must be positive'),
});

export const createShareSchema = z.object({
  fileId: z.string().uuid('Invalid file ID'),
  expiresIn: z.enum(['1h', '24h', '7d', '30d', 'never', 'custom']).optional(),
  customExpiresAt: z.string().datetime({ offset: true }).optional().nullable(),
  password: z.string().min(4, 'Password must be at least 4 characters').max(128).optional().nullable(),
  maxDownloads: z.number().int().positive().max(100000).optional().nullable(),
});

export const updateShareSchema = z.object({
  isActive: z.boolean().optional(),
  expiresAt: z.string().datetime({ offset: true }).optional().nullable(),
  maxDownloads: z.number().int().positive().max(100000).optional().nullable(),
  password: z.string().min(4, 'Password must be at least 4 characters').max(128).optional().nullable(),
  removePassword: z.boolean().optional(),
});

export const verifySharePasswordSchema = z.object({
  password: z.string().min(1, 'Password is required').max(128),
});

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid identifier'),
});

export const tokenParamSchema = z.object({
  token: z
    .string()
    .trim()
    .min(20, 'Invalid share token')
    .max(128, 'Invalid share token')
    .regex(/^[A-Za-z0-9_-]+$/, 'Invalid share token format'),
});
