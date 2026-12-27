import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, CloudUpload, X } from 'lucide-react';
import { api, uploadFileToS3 } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatBytes } from '../utils/format';

interface UploadTask {
  id: string;
  file: File;
  progress: number;
  status: 'queued' | 'uploading' | 'confirming' | 'done' | 'error' | 'cancelled';
  error?: string;
  controller: AbortController;
}

interface UploadModalProps {
  open: boolean;
  onClose: () => void;
  onUploaded?: () => void;
}

export const UploadModal: React.FC<UploadModalProps> = ({ open, onClose, onUploaded }) => {
  const { maxFileSizeBytes, refreshProfile } = useAuth();
  const { notify } = useToast();
  const [dragging, setDragging] = useState(false);
  const [tasks, setTasks] = useState<UploadTask[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const updateTask = (id: string, patch: Partial<UploadTask>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const processUpload = async (task: UploadTask) => {
    const { id, file, controller } = task;

    if (file.size > maxFileSizeBytes) {
      updateTask(id, {
        status: 'error',
        error: `Exceeds max file size of ${formatBytes(maxFileSizeBytes)}.`,
      });
      return;
    }

    try {
      updateTask(id, { status: 'uploading', progress: 5 });

      const auth = await api.requestUploadUrl(
        file.name,
        file.type || 'application/octet-stream',
        file.size
      );

      await uploadFileToS3(
        auth.uploadUrl,
        file,
        (percent) => updateTask(id, { progress: Math.min(95, Math.max(5, percent)) }),
        controller.signal
      );

      updateTask(id, { status: 'confirming', progress: 98 });

      await api.confirmUpload({
        storageKey: auth.storageKey,
        originalName: auth.sanitizedName,
        mimeType: file.type || 'application/octet-stream',
        fileSize: file.size,
      });

      updateTask(id, { status: 'done', progress: 100 });
      notify('File uploaded securely', 'success', file.name);
      await refreshProfile();
      onUploaded?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed.';
      if (msg === 'Upload cancelled.') {
        updateTask(id, { status: 'cancelled', error: 'Cancelled by user' });
      } else {
        updateTask(id, { status: 'error', error: msg });
        notify('Upload failed', 'error', `${file.name}: ${msg}`);
      }
    }
  };

  const enqueueFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const newTasks: UploadTask[] = Array.from(fileList).map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      progress: 0,
      status: 'queued',
      controller: new AbortController(),
    }));
    setTasks((prev) => [...newTasks, ...prev]);
    newTasks.forEach((t) => {
      void processUpload(t);
    });
  };

  const cancelTask = (id: string) => {
    const task = tasks.find((t) => t.id === id);
    if (task) task.controller.abort();
  };

  const handleClose = () => {
    const active = tasks.some((t) => t.status === 'uploading' || t.status === 'confirming');
    if (!active) {
      setTasks([]);
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={handleClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-card w-full max-w-xl p-6 border-white/15"
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-semibold text-white">Upload to DropVault</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Direct encrypted upload to private AWS S3 • Max {formatBytes(maxFileSizeBytes)} per file
                </p>
              </div>
              <button onClick={handleClose} className="text-slate-400 hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                enqueueFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all duration-200 ${
                dragging
                  ? 'border-vault-cyan bg-vault-cyan/10 shadow-glow-cyan'
                  : 'border-white/15 bg-navy-950/60 hover:border-vault-violet/60 hover:bg-vault-violet/5'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  enqueueFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-vault-violet/30 to-vault-cyan/30 border border-white/10 flex items-center justify-center mx-auto mb-3">
                <CloudUpload className="w-6 h-6 text-cyan-300" />
              </div>
              <p className="text-sm font-medium text-white">Drag & drop files here, or click to browse</p>
              <p className="text-xs text-slate-400 mt-1">Supports multiple files • Executables are automatically blocked</p>
            </div>

            {tasks.length > 0 && (
              <div className="mt-5 max-h-60 overflow-y-auto space-y-2.5 pr-1">
                {tasks.map((task) => (
                  <div key={task.id} className="p-3 rounded-xl bg-navy-950/70 border border-white/[0.08]">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-100 truncate">{task.file.name}</p>
                        <p className="text-xs text-slate-400">{formatBytes(task.file.size)}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {task.status === 'done' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                        {(task.status === 'error' || task.status === 'cancelled') && (
                          <AlertCircle className="w-4 h-4 text-rose-400" />
                        )}
                        {(task.status === 'uploading' || task.status === 'queued') && (
                          <button
                            onClick={() => cancelTask(task.id)}
                            className="text-xs text-rose-300 hover:text-rose-200"
                          >
                            Cancel
                          </button>
                        )}
                        <span className="text-xs font-mono text-slate-300 w-10 text-right">
                          {task.progress}%
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/10 mt-2 overflow-hidden">
                      <motion.div
                        className={`h-full rounded-full ${
                          task.status === 'error' || task.status === 'cancelled'
                            ? 'bg-rose-500'
                            : task.status === 'done'
                            ? 'bg-emerald-400'
                            : 'bg-gradient-to-r from-vault-violet via-vault-blue to-vault-cyan'
                        }`}
                        initial={{ width: 0 }}
                        animate={{ width: `${task.progress}%` }}
                        transition={{ duration: 0.2 }}
                      />
                    </div>
                    {task.error && <p className="text-xs text-rose-300 mt-1.5">{task.error}</p>}
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
