-- ============================================================================
-- DropVault Initial Database Schema & Security Migration
-- File: 0001_initial_schema.sql
-- ============================================================================

-- Enable pgcrypto for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- TABLE: profiles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  avatar_url TEXT,
  storage_used BIGINT NOT NULL DEFAULT 0 CHECK (storage_used >= 0),
  storage_limit BIGINT NOT NULL DEFAULT 1073741824 CHECK (storage_limit > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- TABLE: files
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  original_name TEXT NOT NULL CHECK (char_length(original_name) BETWEEN 1 AND 255),
  storage_key TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  file_size BIGINT NOT NULL CHECK (file_size > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_files_user_id ON public.files(user_id);
CREATE INDEX IF NOT EXISTS idx_files_created_at ON public.files(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_files_user_created ON public.files(user_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- TABLE: share_links
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.share_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_id UUID NOT NULL REFERENCES public.files(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  password_hash TEXT NULL,
  expires_at TIMESTAMPTZ NULL,
  max_downloads INTEGER NULL CHECK (max_downloads IS NULL OR max_downloads > 0),
  download_count INTEGER NOT NULL DEFAULT 0 CHECK (download_count >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_share_links_user_id ON public.share_links(user_id);
CREATE INDEX IF NOT EXISTS idx_share_links_file_id ON public.share_links(file_id);
CREATE INDEX IF NOT EXISTS idx_share_links_token_hash ON public.share_links(token_hash);
CREATE INDEX IF NOT EXISTS idx_share_links_expires_at ON public.share_links(expires_at) WHERE expires_at IS NOT NULL;

-- ----------------------------------------------------------------------------
-- TABLE: downloads
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.downloads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  share_link_id UUID NOT NULL REFERENCES public.share_links(id) ON DELETE CASCADE,
  downloaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'blocked', 'failed'))
);

CREATE INDEX IF NOT EXISTS idx_downloads_share_link_id ON public.downloads(share_link_id);
CREATE INDEX IF NOT EXISTS idx_downloads_downloaded_at ON public.downloads(downloaded_at DESC);

-- ----------------------------------------------------------------------------
-- TRIGGERS: updated_at & auto-create profile on signup
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data ->> 'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- ATOMIC RPC: adjust_user_storage (service_role only)
-- Prevents race conditions when updating storage_used
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.adjust_user_storage(
  p_user_id UUID,
  p_delta BIGINT
)
RETURNS TABLE(storage_used BIGINT, storage_limit BIGINT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles AS p
  SET storage_used = GREATEST(0, p.storage_used + p_delta),
      updated_at = NOW()
  WHERE p.id = p_user_id
  RETURNING p.storage_used, p.storage_limit
  INTO storage_used, storage_limit;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found for user %', p_user_id;
  END IF;

  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.adjust_user_storage(UUID, BIGINT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_user_storage(UUID, BIGINT) TO service_role;

-- ----------------------------------------------------------------------------
-- ATOMIC RPC: consume_share_link_download (service_role only)
-- Atomically checks active/expiration/max_downloads, increments download_count,
-- and inserts a downloads record to eliminate race conditions.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.consume_share_link_download(
  p_token_hash TEXT
)
RETURNS TABLE(
  share_link_id UUID,
  file_id UUID,
  original_name TEXT,
  storage_key TEXT,
  mime_type TEXT,
  file_size BIGINT,
  download_count INTEGER,
  max_downloads INTEGER,
  outcome TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_link public.share_links%ROWTYPE;
  v_file public.files%ROWTYPE;
BEGIN
  -- Lock the share_link row to prevent concurrent over-downloading
  SELECT * INTO v_link
  FROM public.share_links
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::BIGINT, NULL::INTEGER, NULL::INTEGER, 'not_found'::TEXT;
    RETURN;
  END IF;

  IF NOT v_link.is_active THEN
    INSERT INTO public.downloads (share_link_id, status) VALUES (v_link.id, 'blocked');
    RETURN QUERY SELECT v_link.id, v_link.file_id, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::BIGINT, v_link.download_count, v_link.max_downloads, 'revoked'::TEXT;
    RETURN;
  END IF;

  IF v_link.expires_at IS NOT NULL AND v_link.expires_at <= NOW() THEN
    INSERT INTO public.downloads (share_link_id, status) VALUES (v_link.id, 'blocked');
    RETURN QUERY SELECT v_link.id, v_link.file_id, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::BIGINT, v_link.download_count, v_link.max_downloads, 'expired'::TEXT;
    RETURN;
  END IF;

  IF v_link.max_downloads IS NOT NULL AND v_link.download_count >= v_link.max_downloads THEN
    INSERT INTO public.downloads (share_link_id, status) VALUES (v_link.id, 'blocked');
    RETURN QUERY SELECT v_link.id, v_link.file_id, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::BIGINT, v_link.download_count, v_link.max_downloads, 'limit_reached'::TEXT;
    RETURN;
  END IF;

  SELECT * INTO v_file FROM public.files WHERE id = v_link.file_id;
  IF NOT FOUND THEN
    INSERT INTO public.downloads (share_link_id, status) VALUES (v_link.id, 'failed');
    RETURN QUERY SELECT v_link.id, v_link.file_id, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::BIGINT, v_link.download_count, v_link.max_downloads, 'file_missing'::TEXT;
    RETURN;
  END IF;

  UPDATE public.share_links AS sl
  SET download_count = sl.download_count + 1
  WHERE sl.id = v_link.id
  RETURNING sl.download_count INTO v_link.download_count;

  INSERT INTO public.downloads (share_link_id, status) VALUES (v_link.id, 'completed');

  RETURN QUERY SELECT
    v_link.id,
    v_file.id,
    v_file.original_name,
    v_file.storage_key,
    v_file.mime_type,
    v_file.file_size,
    v_link.download_count,
    v_link.max_downloads,
    'ok'::TEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_share_link_download(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_share_link_download(TEXT) TO service_role;

-- ----------------------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.share_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.downloads ENABLE ROW LEVEL SECURITY;

-- Profiles: users can only read & update their own profile name/avatar.
-- storage_used and storage_limit are protected by column-level update checks via trigger or backend service role.
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Prevent authenticated users from modifying storage_used or storage_limit directly
CREATE OR REPLACE FUNCTION public.protect_profile_quota_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('role', true) = 'authenticated' THEN
    IF NEW.storage_used IS DISTINCT FROM OLD.storage_used OR NEW.storage_limit IS DISTINCT FROM OLD.storage_limit THEN
      RAISE EXCEPTION 'Storage quota columns cannot be modified directly';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_quota ON public.profiles;
CREATE TRIGGER trg_protect_profile_quota
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_quota_columns();

-- Files: users can only access their own files
DROP POLICY IF EXISTS "files_select_own" ON public.files;
CREATE POLICY "files_select_own"
  ON public.files FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "files_insert_own" ON public.files;
CREATE POLICY "files_insert_own"
  ON public.files FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "files_delete_own" ON public.files;
CREATE POLICY "files_delete_own"
  ON public.files FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Share links: users can only manage their own share links
-- Public users have NO direct access to share_links (prevents leaking token_hash or metadata)
DROP POLICY IF EXISTS "share_links_select_own" ON public.share_links;
CREATE POLICY "share_links_select_own"
  ON public.share_links FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "share_links_insert_own" ON public.share_links;
CREATE POLICY "share_links_insert_own"
  ON public.share_links FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.files f WHERE f.id = file_id AND f.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "share_links_update_own" ON public.share_links;
CREATE POLICY "share_links_update_own"
  ON public.share_links FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "share_links_delete_own" ON public.share_links;
CREATE POLICY "share_links_delete_own"
  ON public.share_links FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Downloads: users can only read downloads for their own share links.
-- Inserts are restricted to backend service_role / consume_share_link_download RPC.
DROP POLICY IF EXISTS "downloads_select_own" ON public.downloads;
CREATE POLICY "downloads_select_own"
  ON public.downloads FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.share_links sl
      WHERE sl.id = share_link_id AND sl.user_id = auth.uid()
    )
  );

-- Explicit deny for anon on all tables (defense-in-depth; RLS already denies by default)
REVOKE ALL ON public.profiles FROM anon;
REVOKE ALL ON public.files FROM anon;
REVOKE ALL ON public.share_links FROM anon;
REVOKE ALL ON public.downloads FROM anon;
