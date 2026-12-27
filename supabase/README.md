# DropVault Supabase Migrations

## Running the migration

### Option 1: Supabase Dashboard (SQL Editor)
1. Open your Supabase project dashboard.
2. Go to **SQL Editor** -> **New query**.
3. Copy and paste the contents of `migrations/0001_initial_schema.sql`.
4. Click **Run**.

### Option 2: Supabase CLI
```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

## Security notes
- Row Level Security (RLS) is enabled on all four tables: `profiles`, `files`, `share_links`, and `downloads`.
- Anonymous (`anon`) users have **zero** direct access to any table.
- Public share link inspection, password verification, and atomic download counting run exclusively through the Express backend using `SUPABASE_SERVICE_ROLE_KEY`.
- `consume_share_link_download` locks the `share_links` row with `FOR UPDATE` to prevent download-limit race conditions.
- `protect_profile_quota_columns` blocks authenticated clients from modifying `storage_used` or `storage_limit` directly.
