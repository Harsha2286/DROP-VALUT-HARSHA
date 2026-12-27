import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HardDrive, Loader2, LogOut, Save, ShieldAlert, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { supabase } from '../services/supabase';
import { formatBytes } from '../utils/format';

export const SettingsPage: React.FC = () => {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const storageUsed = profile?.storage_used ?? 0;
  const storageLimit = profile?.storage_limit ?? 1073741824;
  const usedPct = Math.min(100, storageLimit > 0 ? Math.round((storageUsed / storageLimit) * 100) : 0);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.updateProfile(fullName.trim());
      await refreshProfile();
      notify('Profile updated', 'success');
    } catch (err) {
      notify('Update failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setSavingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      notify('Password updated successfully', 'success');
    } catch (err) {
      notify('Could not update password', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.prompt('Type DELETE to permanently remove your account, files, and share links.');
    if (confirmed !== 'DELETE') return;
    setDeleting(true);
    try {
      await api.deleteAccount();
      await signOut();
      notify('Account deleted', 'info');
      navigate('/');
    } catch (err) {
      notify('Account deletion failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-white">Settings</h1>
        <p className="text-sm text-slate-400 mt-1">Manage your profile, security credentials, and storage quota.</p>
      </div>

      {/* Profile */}
      <form onSubmit={handleSaveProfile} className="glass-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-white">Profile Information</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Full name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="input-vault text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Email address</label>
            <input type="email" disabled value={user?.email || ''} className="input-vault text-sm opacity-60 cursor-not-allowed" />
          </div>
        </div>
        <button type="submit" disabled={savingProfile} className="btn-primary text-sm">
          {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Changes
        </button>
      </form>

      {/* Password */}
      <form onSubmit={handleChangePassword} className="glass-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-white">Change Password</h2>
        <div className="max-w-sm">
          <label className="block text-xs font-medium text-slate-300 mb-1.5">New password</label>
          <input
            type="password"
            required
            minLength={6}
            placeholder="Minimum 6 characters"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="input-vault text-sm"
          />
        </div>
        <button type="submit" disabled={savingPassword} className="btn-secondary text-sm">
          {savingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
          Update Password
        </button>
      </form>

      {/* Storage */}
      <div className="glass-card p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-vault-cyan" /> Storage Quota
          </h2>
          <span className="font-mono text-sm text-cyan-300">{usedPct}% used</span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-vault-violet via-vault-blue to-vault-cyan transition-all duration-500"
            style={{ width: `${usedPct}%` }}
          />
        </div>
        <p className="text-xs text-slate-400">
          Using {formatBytes(storageUsed)} of your {formatBytes(storageLimit)} private AWS S3 storage allocation.
        </p>
      </div>

      {/* Danger zone */}
      <div className="glass-card p-6 border-rose-500/25 space-y-4">
        <div className="flex items-center gap-2 text-rose-300">
          <ShieldAlert className="w-5 h-5" />
          <h2 className="text-base font-semibold">Danger Zone</h2>
        </div>
        <p className="text-xs text-slate-400">
          Deleting your account permanently removes all uploaded files from AWS S3, revokes every share link, and erases your profile.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleDeleteAccount}
            disabled={deleting}
            className="btn-danger text-sm"
          >
            {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            Delete Account
          </button>
          <button
            onClick={async () => {
              await signOut();
              navigate('/login');
            }}
            className="btn-secondary text-sm"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </div>
    </div>
  );
};
