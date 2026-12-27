import { getSupabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/errors.js';
import { deriveShareStatus } from '../utils/fileValidation.js';

export async function getAnalyticsOverview(userId: string) {
  const supabase = getSupabaseAdmin();

  const [profileRes, filesRes, sharesRes] = await Promise.all([
    supabase.from('profiles').select('storage_used, storage_limit').eq('id', userId).maybeSingle(),
    supabase.from('files').select('id, original_name, file_size, mime_type, created_at').eq('user_id', userId),
    supabase
      .from('share_links')
      .select('id, file_id, download_count, is_active, expires_at, max_downloads, created_at')
      .eq('user_id', userId),
  ]);

  if (profileRes.error || filesRes.error || sharesRes.error) {
    throw new AppError(500, 'Failed to compute analytics overview.', 'ANALYTICS_FAILED');
  }

  const files = filesRes.data || [];
  const shares = sharesRes.data || [];

  const totalFiles = files.length;
  const storageUsed = Number(profileRes.data?.storage_used ?? files.reduce((acc, f) => acc + Number(f.file_size), 0));
  const storageLimit = Number(profileRes.data?.storage_limit ?? 1073741824);
  const totalDownloads = shares.reduce((acc, s) => acc + Number(s.download_count ?? 0), 0);
  const activeShareLinks = shares.filter(
    (s) =>
      deriveShareStatus({
        is_active: Boolean(s.is_active),
        expires_at: s.expires_at as string | null,
        max_downloads: s.max_downloads as number | null,
        download_count: Number(s.download_count ?? 0),
      }) === 'active'
  ).length;

  // Map downloads per file
  const fileMap = new Map<string, { id: string; name: string; fileSize: number; mimeType: string; downloads: number }>();
  for (const f of files) {
    fileMap.set(f.id, {
      id: f.id,
      name: f.original_name,
      fileSize: Number(f.file_size),
      mimeType: f.mime_type,
      downloads: 0,
    });
  }
  for (const s of shares) {
    const entry = fileMap.get(s.file_id);
    if (entry) entry.downloads += Number(s.download_count ?? 0);
  }

  const topFiles = Array.from(fileMap.values())
    .sort((a, b) => b.downloads - a.downloads)
    .slice(0, 6);

  return {
    totalFiles,
    storageUsed,
    storageLimit,
    totalDownloads,
    activeShareLinks,
    totalShareLinks: shares.length,
    topFiles,
  };
}

export async function getDownloadAnalytics(userId: string, days = 14) {
  const supabase = getSupabaseAdmin();

  const { data: shares, error: shareError } = await supabase
    .from('share_links')
    .select('id, file_id, download_count, is_active, expires_at, max_downloads, created_at, files(original_name, file_size, mime_type)')
    .eq('user_id', userId);

  if (shareError) {
    throw new AppError(500, 'Failed to fetch share links for analytics.', 'ANALYTICS_FAILED');
  }

  const shareList = shares || [];
  const shareIds = shareList.map((s) => s.id);

  // Build daily buckets initialized to 0
  const safeDays = Math.min(Math.max(days, 1), 90);
  const dailyMap = new Map<string, number>();
  for (let i = safeDays - 1; i >= 0; i--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, 0);
  }

  let recentDownloads: Array<{
    id: string;
    shareLinkId: string;
    fileName: string;
    downloadedAt: string;
    status: string;
  }> = [];

  if (shareIds.length > 0) {
    const since = new Date();
    since.setUTCDate(since.getUTCDate() - safeDays);

    const { data: downloadRows, error: dlError } = await supabase
      .from('downloads')
      .select('id, share_link_id, downloaded_at, status')
      .in('share_link_id', shareIds)
      .gte('downloaded_at', since.toISOString())
      .order('downloaded_at', { ascending: false })
      .limit(100);

    if (dlError) {
      throw new AppError(500, 'Failed to fetch download history.', 'ANALYTICS_FAILED');
    }

    const shareFileName = new Map<string, string>();
    for (const s of shareList) {
      const file = s.files as unknown as { original_name?: string } | null;
      shareFileName.set(s.id, file?.original_name || 'Unknown file');
    }

    for (const row of downloadRows || []) {
      if (row.status === 'completed') {
        const day = String(row.downloaded_at).slice(0, 10);
        if (dailyMap.has(day)) {
          dailyMap.set(day, (dailyMap.get(day) || 0) + 1);
        }
      }
    }

    recentDownloads = (downloadRows || []).slice(0, 20).map((r) => ({
      id: r.id,
      shareLinkId: r.share_link_id,
      fileName: shareFileName.get(r.share_link_id) || 'Unknown file',
      downloadedAt: r.downloaded_at,
      status: r.status,
    }));
  }

  const dailyDownloads = Array.from(dailyMap.entries()).map(([date, downloads]) => ({
    date,
    downloads,
  }));

  const downloadsPerShare = shareList
    .map((s) => {
      const file = s.files as unknown as { original_name?: string } | null;
      return {
        id: s.id,
        fileName: file?.original_name || 'Unknown file',
        downloads: Number(s.download_count ?? 0),
        status: deriveShareStatus({
          is_active: Boolean(s.is_active),
          expires_at: s.expires_at as string | null,
          max_downloads: s.max_downloads as number | null,
          download_count: Number(s.download_count ?? 0),
        }),
        createdAt: s.created_at,
      };
    })
    .sort((a, b) => b.downloads - a.downloads);

  return {
    dailyDownloads,
    downloadsPerShare,
    recentDownloads,
  };
}
