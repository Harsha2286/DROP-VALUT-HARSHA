import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  CloudUpload,
  Download,
  FolderOpen,
  HardDrive,
  Link2,
  Loader2,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { FileIcon } from '../components/FileIcon';
import { formatBytes, formatDate, getStatusBadgeClasses } from '../utils/format';
import type { AnalyticsOverview, DownloadAnalytics, FileItem, ShareLinkItem } from '../types';

export const DashboardPage: React.FC = () => {
  const { profile } = useAuth();
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [downloads, setDownloads] = useState<DownloadAnalytics | null>(null);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [shares, setShares] = useState<ShareLinkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.getAnalyticsOverview(),
      api.getDownloadAnalytics(14),
      api.listFiles(),
      api.listShares(),
    ])
      .then(([ov, dl, fl, sh]) => {
        if (!active) return;
        setOverview(ov);
        setDownloads(dl);
        setFiles(fl.slice(0, 5));
        setShares(sh.slice(0, 5));
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin text-vault-cyan mr-2.5" />
        Loading your vault...
      </div>
    );
  }

  const storageUsed = overview?.storageUsed ?? profile?.storage_used ?? 0;
  const storageLimit = overview?.storageLimit ?? profile?.storage_limit ?? 1073741824;
  const usedPct = Math.min(100, storageLimit > 0 ? Math.round((storageUsed / storageLimit) * 100) : 0);

  const cards = [
    {
      label: 'Total Files',
      value: overview?.totalFiles ?? 0,
      icon: FolderOpen,
      accent: 'text-violet-300 bg-vault-violet/20 border-vault-violet/35',
    },
    {
      label: 'Storage Used',
      value: formatBytes(storageUsed),
      sub: `of ${formatBytes(storageLimit)} (${usedPct}%)`,
      icon: HardDrive,
      accent: 'text-cyan-300 bg-vault-cyan/15 border-vault-cyan/35',
    },
    {
      label: 'Total Downloads',
      value: overview?.totalDownloads ?? 0,
      icon: Download,
      accent: 'text-blue-300 bg-vault-blue/20 border-vault-blue/35',
    },
    {
      label: 'Active Share Links',
      value: overview?.activeShareLinks ?? 0,
      sub: `${overview?.totalShareLinks ?? 0} total`,
      icon: Link2,
      accent: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/35',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Welcome back{profile?.full_name ? `, ${profile.full_name}` : ''}
          </h1>
          <p className="text-sm text-slate-400 mt-1">Here is an overview of your encrypted cloud storage and links.</p>
        </div>
        <Link to="/files?upload=1" className="btn-primary self-start sm:self-auto">
          <CloudUpload className="w-4 h-4" />
          Upload Files
        </Link>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="glass-card-hover p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-slate-400">{c.label}</span>
              <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${c.accent}`}>
                <c.icon className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-bold text-white">{c.value}</p>
            {c.sub && <p className="text-xs text-slate-400 mt-1">{c.sub}</p>}
          </div>
        ))}
      </div>

      {/* Download activity chart */}
      <div className="glass-card p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-base font-semibold text-white">Download Activity (14 Days)</h2>
            <p className="text-xs text-slate-400">Completed downloads across all your share links</p>
          </div>
          <Link to="/analytics" className="text-xs text-cyan-300 hover:text-cyan-200 flex items-center gap-1">
            Full analytics <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={downloads?.dailyDownloads || []}>
              <defs>
                <linearGradient id="dlGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={(d) => d.slice(5)} />
              <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0b1124',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '12px',
                  color: '#f8fafc',
                }}
              />
              <Area type="monotone" dataKey="downloads" stroke="#06b6d4" strokeWidth={2.5} fill="url(#dlGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent uploads & Recent share links */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-white">Recent Uploads</h2>
            <Link to="/files" className="text-xs text-cyan-300 hover:text-cyan-200">View all</Link>
          </div>
          {files.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">No files uploaded yet.</p>
          ) : (
            <div className="space-y-3">
              {files.map((f) => (
                <div key={f.id} className="flex items-center gap-3 p-3 rounded-xl bg-navy-950/60 border border-white/[0.06]">
                  <div className="w-9 h-9 rounded-lg bg-white/[0.05] flex items-center justify-center shrink-0">
                    <FileIcon mimeType={f.mime_type} name={f.original_name} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-100 truncate">{f.original_name}</p>
                    <p className="text-xs text-slate-400">
                      {formatBytes(f.file_size)} • {formatDate(f.created_at)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-white">Recent Share Links</h2>
            <Link to="/shares" className="text-xs text-cyan-300 hover:text-cyan-200">Manage</Link>
          </div>
          {shares.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">No share links created yet.</p>
          ) : (
            <div className="space-y-3">
              {shares.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-navy-950/60 border border-white/[0.06]">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-100 truncate">{s.file_name || 'Shared file'}</p>
                    <p className="text-xs text-slate-400">
                      {s.download_count} download{s.download_count === 1 ? '' : 's'}
                      {s.max_downloads ? ` / ${s.max_downloads}` : ''} • Expires {formatDate(s.expires_at)}
                    </p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-medium border capitalize shrink-0 ${getStatusBadgeClasses(s.status)}`}>
                    {s.status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
