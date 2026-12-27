import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { formatDateTime, getStatusBadgeClasses } from '../utils/format';
import type { AnalyticsOverview, DownloadAnalytics } from '../types';

export const AnalyticsPage: React.FC = () => {
  const [days, setDays] = useState(14);
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [downloads, setDownloads] = useState<DownloadAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api.getAnalyticsOverview(), api.getDownloadAnalytics(days)])
      .then(([ov, dl]) => {
        if (!active) return;
        setOverview(ov);
        setDownloads(dl);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load analytics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [days]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Download Analytics</h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time insights into file engagement and share link activity.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {[7, 14, 30].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                days === d
                  ? 'bg-vault-violet/25 border-vault-violet/60 text-white'
                  : 'bg-navy-900/60 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-vault-cyan mr-2.5" />
          Computing analytics...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="glass-card p-5">
              <p className="text-xs text-slate-400">Total Downloads</p>
              <p className="text-3xl font-bold gradient-text mt-1">{overview?.totalDownloads ?? 0}</p>
            </div>
            <div className="glass-card p-5">
              <p className="text-xs text-slate-400">Active Share Links</p>
              <p className="text-3xl font-bold text-white mt-1">{overview?.activeShareLinks ?? 0}</p>
            </div>
            <div className="glass-card p-5">
              <p className="text-xs text-slate-400">Total Files Tracked</p>
              <p className="text-3xl font-bold text-white mt-1">{overview?.totalFiles ?? 0}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card p-6">
              <h2 className="text-base font-semibold text-white mb-4">Daily Downloads ({days} days)</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={downloads?.dailyDownloads || []}>
                    <defs>
                      <linearGradient id="analyticsArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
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
                      }}
                    />
                    <Area type="monotone" dataKey="downloads" stroke="#a855f7" strokeWidth={2.5} fill="url(#analyticsArea)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card p-6">
              <h2 className="text-base font-semibold text-white mb-4">Most Downloaded Files</h2>
              <div className="h-64">
                {(overview?.topFiles || []).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-sm text-slate-500">
                    No download data yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={overview?.topFiles || []} layout="vertical" margin={{ left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis type="number" allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={110}
                        tick={{ fill: '#cbd5e1', fontSize: 11 }}
                        tickFormatter={(v) => (String(v).length > 14 ? `${String(v).slice(0, 14)}…` : String(v))}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0b1124',
                          border: '1px solid rgba(255,255,255,0.12)',
                          borderRadius: '12px',
                        }}
                      />
                      <Bar dataKey="downloads" fill="#06b6d4" radius={[0, 8, 8, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          <div className="glass-card p-6">
            <h2 className="text-base font-semibold text-white mb-4">Recent Download Activity</h2>
            {(downloads?.recentDownloads || []).length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">
                <Download className="w-8 h-8 mx-auto text-slate-600 mb-2" />
                No downloads recorded in the last {days} days.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-xs uppercase text-slate-400">
                      <th className="py-3 pr-4">File</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 pl-4 text-right">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {downloads?.recentDownloads.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3 pr-4 text-white font-medium truncate max-w-xs">{item.fileName}</td>
                        <td className="py-3 px-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border capitalize ${getStatusBadgeClasses(item.status)}`}>
                            {item.status}
                          </span>
                        </td>
                        <td className="py-3 pl-4 text-right text-xs text-slate-400">
                          {formatDateTime(item.downloadedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
