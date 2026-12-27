import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Link2, Loader2, Lock, ShieldCheck, X } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import type { FileItem } from '../types';
import { copyToClipboard, formatBytes } from '../utils/format';

interface ShareModalProps {
  file: FileItem | null;
  onClose: () => void;
  onCreated?: () => void;
}

type ExpiryOption = '1h' | '24h' | '7d' | '30d' | 'never' | 'custom';

export const ShareModal: React.FC<ShareModalProps> = ({ file, onClose, onCreated }) => {
  const { notify } = useToast();
  const [expiresIn, setExpiresIn] = useState<ExpiryOption>('7d');
  const [customDate, setCustomDate] = useState('');
  const [password, setPassword] = useState('');
  const [maxDownloads, setMaxDownloads] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdUrl, setCreatedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const resetAndClose = () => {
    setExpiresIn('7d');
    setCustomDate('');
    setPassword('');
    setMaxDownloads('');
    setCreatedUrl(null);
    setCopied(false);
    onClose();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;

    setSubmitting(true);
    try {
      const payload = {
        fileId: file.id,
        expiresIn,
        customExpiresAt: expiresIn === 'custom' && customDate ? new Date(customDate).toISOString() : null,
        password: password.trim() ? password.trim() : null,
        maxDownloads: maxDownloads.trim() ? Number(maxDownloads) : null,
      };
      const res = await api.createShare(payload);
      setCreatedUrl(res.shareUrl);
      notify('Secure share link created', 'success', 'Copy the link now — raw tokens are never stored.');
      onCreated?.();
    } catch (err) {
      notify('Could not create share link', 'error', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!createdUrl) return;
    const ok = await copyToClipboard(createdUrl);
    if (ok) {
      setCopied(true);
      notify('Share link copied to clipboard', 'success');
      setTimeout(() => setCopied(false), 2000);
    } else {
      notify('Could not copy automatically', 'error', 'Please select the URL and press Ctrl+C.');
    }
  };

  return (
    <AnimatePresence>
      {file && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={resetAndClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-card w-full max-w-lg p-6 border-white/15"
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                  <Link2 className="w-5 h-5 text-vault-cyan" />
                  Create Secure Share Link
                </h2>
                <p className="text-xs text-slate-400 mt-1 truncate max-w-xs sm:max-w-sm">
                  {file.original_name} • {formatBytes(file.file_size)}
                </p>
              </div>
              <button onClick={resetAndClose} className="text-slate-400 hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            {createdUrl ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-emerald-200">Share link ready</p>
                    <p className="text-xs text-emerald-300/80 mt-0.5">
                      Only a cryptographic hash is stored on our server. Save this link now.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={createdUrl}
                    className="input-vault font-mono text-xs flex-1"
                  />
                  <button onClick={handleCopy} className="btn-primary px-4 py-2.5 shrink-0">
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <div className="flex justify-end pt-2">
                  <button onClick={resetAndClose} className="btn-secondary">
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Link Expiration</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: '1h', label: '1 hour' },
                      { id: '24h', label: '24 hours' },
                      { id: '7d', label: '7 days' },
                      { id: '30d', label: '30 days' },
                      { id: 'never', label: 'Never' },
                      { id: 'custom', label: 'Custom' },
                    ].map((opt) => (
                      <button
                        type="button"
                        key={opt.id}
                        onClick={() => setExpiresIn(opt.id as ExpiryOption)}
                        className={`px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
                          expiresIn === opt.id
                            ? 'bg-vault-violet/25 border-vault-violet/60 text-white shadow-glow'
                            : 'bg-navy-950/60 border-white/10 text-slate-400 hover:text-white hover:border-white/20'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {expiresIn === 'custom' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Expiration Date & Time</label>
                    <input
                      type="datetime-local"
                      required
                      value={customDate}
                      onChange={(e) => setCustomDate(e.target.value)}
                      className="input-vault text-sm"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-vault-cyan" />
                      Password Protection (optional)
                    </label>
                    <input
                      type="password"
                      minLength={4}
                      placeholder="Min 4 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="input-vault text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Max Downloads (optional)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100000}
                      placeholder="Unlimited"
                      value={maxDownloads}
                      onChange={(e) => setMaxDownloads(e.target.value)}
                      className="input-vault text-sm"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button type="button" onClick={resetAndClose} className="btn-secondary">
                    Cancel
                  </button>
                  <button type="submit" disabled={submitting} className="btn-primary">
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    Generate Link
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
