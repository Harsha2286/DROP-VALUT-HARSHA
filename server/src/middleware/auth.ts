import { Request, Response, NextFunction } from 'express';
import { getSupabaseAuthClient } from '../config/supabase.js';
import { AppError } from '../utils/errors.js';
import type { AuthenticatedUser } from '../types/index.js';

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      accessToken?: string;
    }
  }
}

/**
 * Verifies Supabase JWT access token server-side via Supabase Auth.
 * Never trusts user IDs supplied in request body/query/params.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Authentication required. Missing Bearer token.', 'UNAUTHORIZED');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError(401, 'Authentication required. Empty token.', 'UNAUTHORIZED');
    }

    const authClient = getSupabaseAuthClient();
    const { data, error } = await authClient.auth.getUser(token);

    if (error || !data?.user) {
      throw new AppError(401, 'Invalid or expired session token.', 'INVALID_TOKEN');
    }

    req.user = {
      id: data.user.id,
      email: data.user.email,
    };
    req.accessToken = token;
    next();
  } catch (err) {
    next(err);
  }
}
