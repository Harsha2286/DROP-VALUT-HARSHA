import { createApp } from './app.js';
import { env, isS3Configured, isSupabaseConfigured } from './config/env.js';

const app = createApp();

app.listen(env.port, () => {
  console.log(`DropVault API listening on port ${env.port} (${env.nodeEnv})`);
  if (!isSupabaseConfigured()) {
    console.warn('[config] Supabase env vars missing. Set SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.');
  }
  if (!isS3Configured()) {
    console.warn('[config] AWS S3 bucket missing. Set AWS_S3_BUCKET and AWS_REGION.');
  }
});
