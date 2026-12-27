import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env, isS3Configured, isSupabaseConfigured } from './config/env.js';
import { apiRateLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { AppError } from './utils/errors.js';
import authRoutes from './routes/authRoutes.js';
import fileRoutes from './routes/fileRoutes.js';
import shareRoutes from './routes/shareRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  // Security headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // Strict CORS configuration (always permits exact same-origin requests behind reverse proxies)
  app.use((req, res, next) => {
    const requestHost = req.get('host');
    cors({
      origin(origin, callback) {
        // Allow server-to-server / curl / health checks with no Origin header
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        if (env.clientOrigins.includes(normalized)) {
          return callback(null, true);
        }
        // Allow same-origin requests (e.g., frontend proxied through Nginx to Express)
        try {
          const originUrl = new URL(normalized);
          if (requestHost && originUrl.host.toLowerCase() === requestHost.toLowerCase()) {
            return callback(null, true);
          }
        } catch {
          // Malformed Origin header falls through to rejection
        }
        return callback(new AppError(403, `Origin ${origin} is not allowed by CORS.`, 'CORS_FORBIDDEN'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })(req, res, next);
  });

  app.use(express.json({ limit: '1mb' }));
  app.use('/api', apiRateLimiter);

  // Health endpoint (safe, exposes zero secrets)
  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'dropvault-api',
      status: 'ok',
      integrations: {
        supabase: isSupabaseConfigured(),
        s3: isS3Configured(),
      },
      limits: {
        maxFileSizeBytes: env.maxFileSizeBytes,
        defaultStorageLimitBytes: env.defaultStorageLimitBytes,
      },
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/files', fileRoutes);
  app.use('/api/shares', shareRoutes);
  app.use('/api/public', publicRoutes);
  app.use('/api/analytics', analyticsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
