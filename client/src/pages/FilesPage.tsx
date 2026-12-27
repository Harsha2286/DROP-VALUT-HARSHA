import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CloudUpload,
  Eye,
  FolderOpen,
  LayoutGrid,
  Link2,
  List,
  Loader2,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { FileIcon } from '../components/FileIcon';
import { UploadModal } from '../components/UploadModal';
import { ShareModal } from '../components/ShareModal';
import { formatBytes, formatDate, getFileCategory } from '../utils/format';
import type { FileItem } from '../types';

export const FilesPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { refreshProfile } = useAuth();
  const { notify } = useToast();

  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name' | 'size'>('newest');

  const [uploadOpen, setUploadOpen] = useState(searchParams.get('upload') === '1');
  const [shareFile, setShareFile] = useState<FileItem | null>(null);
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listFiles();
      setFiles(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load files.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  useEffect(() => {
    if (searchParams.get('upload') === '1') {
      setUploadOpen(true);
      searchParams.delete('upload');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files
      .filter((f) => {
        if (q && !f.original_name.toLowerCase().includes(q)) return false;
        if (categoryFilter !== 'all' && getFileCategory(f.mime_type, f.original_name) !== categoryFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'oldest':
            return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          case 'name':
            return a.original_name.localeCompare(b.original_name);
          case 'size':
            return b.file_size - a.file_size;
          default:
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        }
      });
  }, [files, search, categoryFilter, sortBy]);

  const handlePreview = async (file: FileItem) => {
    try {
      const detail = await api.getFile(file.id);
      setPreviewFile(detail);
    } catch (err) {
      notify('Unable to preview file', 'error', err instanceof Error ? err.message : 'Try again.');
    }
  };

  const handleDelete = async (file: FileItem) => {
    if (!window.confirm(`Permanently delete "${file.original_name}" and revoke all its share links?`)) {
      return;
    }
    setDeletingId(file.id);
    try {
      await api.deleteFile(file.id);
      setFiles((prev) => prev.filter((f) => f.id !== file.id));
      await refreshProfile();
      notify('File deleted', 'success', file.original_name);
    } catch (err) {
      notify('Delete failed', 'error', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">My Files</h1>
          <p className="text-sm text-slate-400 mt-1">
            {files.length} encrypted file{files.length === 1 ? '' : 's'} stored privately in AWS S3
          </p>
        </div>
        <button onClick={() => setUploadOpen(true)} className="btn-primary self-start sm:self-auto">
          <CloudUpload className="w-4 h-4" />
          Upload Files
        </button>
      </div>

      {/* Controls */}
      <div className="glass-card p-4 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search files by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-vault pl-10 text-sm py-2"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="input-vault text-sm py-2 w-auto"
          >
            <option value="all">All types</option>
            <option value="image">Images</option>
            <option value="video">Videos</option>
            <option value="pdf">PDFs</option>
            <option value="doc">Documents</option>
            <option value="archive">Archives</option>
            <option value="code">Code</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="input-vault text-sm py-2 w-auto"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name (A-Z)</option>
            <option value="size">Largest first</option>
          </select>
          <div className="flex rounded-xl bg-navy-950/80 border border-white/10 p-1">
            <button
              onClick={() => setView('grid')}
              className={`p-1.5 rounded-lg transition-colors ${view === 'grid' ? 'bg-vault-violet/30 text-white' : 'text-slate-400 hover:text-white'}`}
              aria-label="Grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setView('list')}
              className={`p-1.5 rounded-lg transition-colors ${view === 'list' ? 'bg-vault-violet/30 text-white' : 'text-slate-400 hover:text-white'}`}
              aria-label="List view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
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
          Loading files...
        </div>
      ) : filteredFiles.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <div className="w-14 h-14 rounded-2xl bg-vault-violet/15 border border-vault-violet/30 flex items-center justify-center mx-auto mb-4">
            <FolderOpen className="w-7 h-7 text-violet-300" />
          </div>
          <h3 className="text-base font-semibold text-white">No files found</h3>
          <p className="text-sm text-slate-400 mt-1 mb-5">
            {files.length === 0
              ? 'Upload your first file to start generating secure share links.'
              : 'Try adjusting your search or filter criteria.'}
          </p>
          {files.length === 0 && (
            <button onClick={() => setUploadOpen(true)} className="btn-primary">
              <CloudUpload className="w-4 h-4" />
              Upload Your First File
            </button>
          )}
        </div>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredFiles.map((file) => (
            <div key={file.id} className="glass-card-hover p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-navy-950/80 border border-white/10 flex items-center justify-center shrink-0">
                  <FileIcon mimeType={file.mime_type} name={file.original_name} className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate" title={file.original_name}>
                    {file.original_name}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {formatBytes(file.file_size)} • {formatDate(file.created_at)}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.06]">
                <button
                  onClick={() => setShareFile(file)}
                  className="btn-primary text-xs py-1.5 px-3 flex-1"
                >
                  <Link2 className="w-3.5 h-3.5" /> Share
                </button>
                <button
                  onClick={() => handlePreview(file)}
                  className="btn-secondary text-xs py-1.5 px-2.5"
                  title="Preview"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDelete(file)}
                  disabled={deletingId === file.id}
                  className="btn-danger text-xs py-1.5 px-2.5"
                  title="Delete"
                >
                  {deletingId === file.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="glass-card overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs uppercase text-slate-400">
                <th className="py-3.5 px-5">File</th>
                <th className="py-3.5 px-4">Size</th>
                <th className="py-3.5 px-4">Uploaded</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {filteredFiles.map((file) => (
                <tr key={file.id} className="hover:bg-white/[0.03] transition-colors">
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3 min-w-0">
                      <FileIcon mimeType={file.mime_type} name={file.original_name} />
                      <span className="font-medium text-white truncate max-w-xs">{file.original_name}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-300">{formatBytes(file.file_size)}</td>
                  <td className="py-3.5 px-4 text-slate-400">{formatDate(file.created_at)}</td>
                  <td className="py-3.5 px-5">
                    <div className="flex items-center justify-end gap-2">
                      <button onClick={() => setShareFile(file)} className="btn-primary text-xs py-1.5 px-3">
                        <Link2 className="w-3.5 h-3.5" /> Share
                      </button>
                      <button onClick={() => handlePreview(file)} className="btn-secondary text-xs py-1.5 px-2.5">
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(file)}
                        disabled={deletingId === file.id}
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

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={() => void loadFiles()}
      />
      <ShareModal file={shareFile} onClose={() => setShareFile(null)} />

      {/* Preview Modal */}
      {previewFile && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewFile(null)}
        >
          <div
            className="glass-card w-full max-w-3xl p-5 max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-white truncate">{previewFile.original_name}</h3>
                <p className="text-xs text-slate-400">{formatBytes(previewFile.file_size)} • {previewFile.mime_type}</p>
              </div>
              <button onClick={() => setPreviewFile(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto rounded-xl bg-navy-950/90 border border-white/10 p-4 flex items-center justify-center min-h-[260px]">
              {previewFile.previewUrl && previewFile.mime_type.startsWith('image/') ? (
                <img
                  src={previewFile.previewUrl}
                  alt={previewFile.original_name}
                  className="max-h-[65vh] rounded-lg object-contain"
                />
              ) : previewFile.previewUrl && previewFile.mime_type === 'application/pdf' ? (
                <iframe
                  src={previewFile.previewUrl}
                  title={previewFile.original_name}
                  className="w-full h-[65vh] rounded-lg bg-white"
                />
              ) : (
                <div className="text-center space-y-3 py-8">
                  <FileIcon mimeType={previewFile.mime_type} name={previewFile.original_name} className="w-12 h-12 mx-auto" />
                  <p className="text-sm text-slate-300">Inline preview is not available for this file type.</p>
                  {previewFile.previewUrl && (
                    <a
                      href={previewFile.previewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-primary inline-flex text-sm"
                    >
                      Open Secure File
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
