-- Additive non-payment migration: Web Editor projects, persistent uploaded assets, and AI usage monitoring.
-- Preserves all existing tables and data. Never modifies payment or subscription records.

CREATE TABLE IF NOT EXISTS public.web_editor_projects (
  id TEXT PRIMARY KEY,
  owner_actor_key TEXT NOT NULL,
  owner_user_id TEXT,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  published_slug TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'draft',
  document_json JSONB NOT NULL,
  published_document_json JSONB,
  versions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.uploaded_assets (
  id TEXT PRIMARY KEY,
  owner_actor_key TEXT NOT NULL,
  owner_user_id TEXT,
  purpose TEXT NOT NULL DEFAULT 'website-image',
  original_name TEXT NOT NULL,
  stored_name TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0 AND size_bytes <= 10485760),
  public_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_usage_logs (
  id TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  model TEXT NOT NULL,
  status TEXT NOT NULL,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  actor_key TEXT,
  user_role TEXT,
  error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_web_editor_owner ON public.web_editor_projects(owner_actor_key, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_web_editor_user ON public.web_editor_projects(owner_user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_web_editor_published ON public.web_editor_projects(status, published_slug);
CREATE INDEX IF NOT EXISTS idx_uploaded_assets_owner ON public.uploaded_assets(owner_actor_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_uploaded_assets_purpose ON public.uploaded_assets(purpose, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_usage_created ON public.ai_usage_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_usage_action ON public.ai_usage_logs(action, status);

ALTER TABLE public.web_editor_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uploaded_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;

-- Public read access ONLY for published websites; all writes happen strictly through server-side service role.
DROP POLICY IF EXISTS "public_read_published_sites" ON public.web_editor_projects;
CREATE POLICY "public_read_published_sites"
  ON public.web_editor_projects
  FOR SELECT
  USING (status = 'published' AND published_document_json IS NOT NULL);

DROP POLICY IF EXISTS "server_only_assets" ON public.uploaded_assets;
CREATE POLICY "server_only_assets"
  ON public.uploaded_assets
  FOR ALL
  USING (FALSE)
  WITH CHECK (FALSE);

DROP POLICY IF EXISTS "server_only_ai_usage" ON public.ai_usage_logs;
CREATE POLICY "server_only_ai_usage"
  ON public.ai_usage_logs
  FOR ALL
  USING (FALSE)
  WITH CHECK (FALSE);
