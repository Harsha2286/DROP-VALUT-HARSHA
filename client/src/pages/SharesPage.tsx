import React, { useCallback, useEffect, useState } from 'react';
import { Ban, CheckCircle2, Link2, Loader2, Lock, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatDateTime, getStatusBadgeClasses } from '../utils/format';
import type { ShareLinkItem } from '../types';

export const SharesPage: React.FC = () => {
  const { notify } = useToast();
  const [shares, setShares] = useState<ShareLinkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadShares = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listShares();
      setShares(data);
    } catch (err) {
      notify('Failed to load share links', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadShares();
  }, [loadShares]);

  const toggleActive = async (share: ShareLinkItem) => {
    setBusyId(share.id);
    try {
      const updated = await api.updateShare(share.id, { isActive: !share.is_active });
      setShares((prev) => prev.map((s) => (s.id === share.id ? updated : s)));
      notify(updated.is_active ? 'Share link re-enabled' : 'Share link revoked', 'success');
    } catch (err) {
      notify('Update failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Permanently delete this share link? Recipients will lose access immediately.')) {
      return;
    }
    setBusyId(id);
    try {
      await api.deleteShare(id);
      setShares((prev) => prev.filter((s) => s.id !== id));
      notify('Share link deleted', 'success');
    } catch (err) {
      notify('Delete failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Share Links</h1>
        <p className="text-sm text-slate-400 mt-1">
          Control expiration, revocation, and download caps for all issued links.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-vault-cyan mr-2.5" />
          Loading share links...
        </div>
      ) : shares.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <Link2 className="w-10 h-10 text-violet-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-white">No share links yet</h3>
          <p className="text-sm text-slate-400 mt-1">
            Open <span className="text-slate-200">My Files</span> and click <span className="text-slate-200">Share</span> on any file.
          </p>
        </div>
      ) : (
        <div className="glass-card overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs uppercase text-slate-400">
                <th className="py-3.5 px-5">File</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Protection</th>
                <th className="py-3.5 px-4">Downloads</th>
                <th className="py-3.5 px-4">Expires</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {shares.map((s) => (
                <tr key={s.id} className="hover:bg-white/[0.03] transition-colors">
                  <td className="py-3.5 px-5 font-medium text-white max-w-xs truncate">
                    {s.file_name || 'Shared file'}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-medium border capitalize ${getStatusBadgeClasses(s.status)}`}>
                      {s.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-300">
                    {s.has_password ? (
                      <span className="inline-flex items-center gap-1 text-cyan-300 text-xs">
                        <Lock className="w-3.5 h-3.5" /> Password
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">None</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-200">
                    {s.download_count} {s.max_downloads ? `/ ${s.max_downloads}` : '/ ∞'}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-400">{formatDateTime(s.expires_at)}</td>
                  <td className="py-3.5 px-5">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => toggleActive(s)}
                        disabled={busyId === s.id}
                        className="btn-secondary text-xs py-1.5 px-3"
                      >
                        {s.is_active ? (
                          <>
                            <Ban className="w-3.5 h-3.5 text-amber-300" /> Revoke
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" /> Enable
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => handleDelete(s.id)}
                        disabled={busyId === s.id}
                        className="btn-danger text-xs py-1.5 px-2.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
