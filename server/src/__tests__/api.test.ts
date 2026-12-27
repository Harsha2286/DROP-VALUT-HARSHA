import { describe, expect, it, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';

// Mock Supabase auth client so we can test JWT & authorization boundaries cleanly
vi.mock('../config/supabase.js', () => {
  return {
    getSupabaseAuthClient: () => ({
      auth: {
        getUser: async (token: string) => {
          if (token === 'valid-token-user-a') {
            return { data: { user: { id: '11111111-1111-1111-1111-111111111111', email: 'a@example.com' } }, error: null };
          }
          if (token === 'valid-token-user-b') {
            return { data: { user: { id: '22222222-2222-2222-2222-222222222222', email: 'b@example.com' } }, error: null };
          }
          return { data: { user: null }, error: new Error('Invalid JWT') };
        },
      },
    }),
    getSupabaseAdmin: () => ({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
                user_id: '11111111-1111-1111-1111-111111111111',
                original_name: 'secret.pdf',
                storage_key: 'users/11111111-1111-1111-1111-111111111111/abc.pdf',
                mime_type: 'application/pdf',
                file_size: 2048,
                created_at: new Date().toISOString(),
              },
              error: null,
            }),
          }),
        }),
      }),
    }),
  };
});

describe('DropVault API integration tests', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /api/health returns service status without leaking secrets', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.service).toBe('dropvault-api');
    expect(JSON.stringify(res.body)).not.toContain('SECRET');
  });

  it('rejects unauthorized access to private endpoints with 401', async () => {
    const endpoints = [
      { method: 'post', path: '/api/auth/me' },
      { method: 'get', path: '/api/files' },
      { method: 'post', path: '/api/files/upload-url' },
      { method: 'get', path: '/api/shares' },
      { method: 'get', path: '/api/analytics/overview' },
    ] as const;

    for (const ep of endpoints) {
      const res = await request(app)[ep.method](ep.path);
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    }
  });

  it('rejects invalid JWT tokens with 401', async () => {
    const res = await request(app)
      .get('/api/files')
      .set('Authorization', 'Bearer forged-token');
    expect(res.status).toBe(401);
  });

  it('blocks cross-user IDOR file access with 403', async () => {
    const res = await request(app)
      .get('/api/files/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')
      .set('Authorization', 'Bearer valid-token-user-b');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('blocks executable uploads via Zod/validation before reaching S3', async () => {
    const res = await request(app)
      .post('/api/files/upload-url')
      .set('Authorization', 'Bearer valid-token-user-a')
      .send({
        fileName: 'malware.exe',
        mimeType: 'application/octet-stream',
        fileSize: 1024,
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_FILE_TYPE');
  });

  it('rejects malformed public share tokens with 400', async () => {
    const res = await request(app).get('/api/public/short');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects non-UUID file IDs on protected routes with 400', async () => {
    const res = await request(app)
      .delete('/api/files/not-a-uuid')
      .set('Authorization', 'Bearer valid-token-user-a');
    expect(res.status).toBe(400);
  });
});
