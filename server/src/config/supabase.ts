import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { env } from './env.js';

let adminClient: SupabaseClient | null = null;

/**
 * Service-role Supabase client for trusted server-side operations ONLY.
 * NEVER expose SUPABASE_SERVICE_ROLE_KEY or this client to the frontend.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
    throw new Error('Supabase server credentials are not configured (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY).');
  }
  if (!adminClient) {
    adminClient = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return adminClient;
}

/**
 * Creates a short-lived anon client used solely for server-side JWT verification via auth.getUser(token).
 */
export function getSupabaseAuthClient(): SupabaseClient {
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    throw new Error('Supabase auth credentials are not configured (SUPABASE_URL, SUPABASE_ANON_KEY).');
  }
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
