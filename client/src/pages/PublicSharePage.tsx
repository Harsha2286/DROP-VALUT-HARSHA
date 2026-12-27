import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Clock,
  Download,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { FileIcon } from '../components/FileIcon';
import { api } from '../services/api';
import { formatBytes, formatDateTime } from '../utils/format';
import type { PublicShareInfo } from '../types';

export const PublicSharePage: React.FC = () => {
  const { token = '' } = useParams();
  const [info, setInfo] = useState<PublicShareInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [password, setPassword] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getPublicShare(token)
      .then((data) => {
        if (!active) return;
        setInfo(data);
        setUnlocked(!data.requiresPassword);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'This share link is invalid or unavailable.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setVerifying(true);
    try {
      await api.verifyPublicShare(token, password);
      setUnlocked(true);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Incorrect password.');
    } finally {
      setVerifying(false);
    }
  };

  const handleDownload = async () => {
    setActionError(null);
    setDownloading(true);
    try {
      const res = await api.downloadPublicShare(token, info?.requiresPassword ? password : undefined);
      // Trigger direct download from short-lived S3 presigned URL
      window.location.assign(res.downloadUrl);
      setInfo((prev) =>
        prev
          ? {
              ...prev,
              remainingDownloads:
                prev.maxDownloads !== null
                  ? Math.max(0, prev.maxDownloads - res.downloadCount)
                  : null,
            }
          : prev
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-navy-950 bg-grid-pattern bg-[length:44px_44px]">
      <Link to="/" className="mb-8">
        <Logo size="lg" />
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card w-full max-w-md p-7 text-center"
      >
        {loading ? (
          <div className="py-10 text-slate-400 flex flex-col items-center gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-vault-cyan" />
            <span className="text-sm">Validating secure link...</span>
          </div>
        ) : error || !info ? (
          <div className="py-6 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6 text-rose-400" />
            </div>
            <h1 className="text-lg font-bold text-white">Link Unavailable</h1>
            <p className="text-sm text-slate-400">{error || 'This share link could not be found.'}</p>
          </div>
        ) : info.status !== 'active' ? (
          <div className="py-6 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto">
              <Clock className="w-6 h-6 text-amber-400" />
            </div>
            <h1 className="text-lg font-bold text-white capitalize">
              Link {info.status.replace('_', ' ')}
            </h1>
            <p className="text-sm text-slate-400">
              {info.status === 'expired' && 'This link has passed its expiration time.'}
              {info.status === 'revoked' && 'The owner has revoked access to this file.'}
              {info.status === 'limit_reached' && 'This link has reached its maximum number of downloads.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-navy-950/90 border border-white/10 flex items-center justify-center mx-auto">
              <FileIcon mimeType={info.mimeType} name={info.fileName} className="w-7 h-7" />
            </div>

            <div>
              <h1 className="text-lg font-bold text-white break-words">{info.fileName}</h1>
              <p className="text-xs text-slate-400 mt-1">
                {formatBytes(info.fileSize)} • {info.mimeType}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2 text-[11px] text-slate-300">
              <span className="px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/10">
                Expires: {formatDateTime(info.expiresAt)}
              </span>
              {info.remainingDownloads !== null && (
                <span className="px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/10">
                  {info.remainingDownloads} download{info.remainingDownloads === 1 ? '' : 's'} left
                </span>
              )}
            </div>

            {actionError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs">
                {actionError}
              </div>
            )}

            {!unlocked ? (
              <form onSubmit={handleVerify} className="space-y-3 text-left">
                <label className="block text-xs font-medium text-slate-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-vault-cyan" /> Password required
                </label>
                <input
                  type="password"
                  required
                  placeholder="Enter link password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-vault text-sm"
                />
                <button type="submit" disabled={verifying} className="btn-primary w-full">
                  {verifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                  Unlock File
                </button>
              </form>
            ) : (
              <button
                onClick={handleDownload}
                disabled={downloading}
                className="btn-primary w-full py-3"
              >
                {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                Download Securely
              </button>
            )}

            <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Short-lived AWS S3 presigned URL issued after verification
            </p>
          </div>
        )}
      </motion.div>
    </div>
  );
};
