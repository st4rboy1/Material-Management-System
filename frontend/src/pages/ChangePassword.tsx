import React, { useState } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlineSave, HiOutlineLockClosed } from 'react-icons/hi';
import api from '../services/api';
import PageHeader from '../components/common/PageHeader';

export default function ChangePassword() {
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ current_password: '', new_password: '', confirm_password: '' });

  const handleChange = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm(prev => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (form.new_password !== form.confirm_password) {
      enqueueSnackbar('New passwords do not match', { variant: 'warning' });
      return;
    }
    setLoading(true);
    try {
      await api.put('/auth/change-password', {
        current_password: form.current_password,
        new_password: form.new_password,
      });
      enqueueSnackbar('Password changed successfully', { variant: 'success' });
      setForm({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err: unknown) {
      const e = err as any;
      const msg = e.response?.data?.error || e.response?.data?.errors?.[0]?.msg || 'Failed to change password';
      enqueueSnackbar(msg, { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const inputClass = "w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm";
  const labelClass = "block text-xs font-medium text-text-secondary mb-1";

  return (
    <div>
      <PageHeader title="Change Password" />

      <div className="max-w-md bg-surface rounded-xl border border-border p-6">
        <div className="flex items-center gap-3 mb-6 text-text-secondary">
          <HiOutlineLockClosed size={24} />
          <p className="text-sm">Update your account password. Your new password must be at least 8 characters with uppercase, lowercase, number, and symbol.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={labelClass}>Current Password *</label>
            <input type="password" required value={form.current_password} onChange={handleChange('current_password')} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>New Password *</label>
            <input type="password" required minLength={8} value={form.new_password} onChange={handleChange('new_password')} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Confirm New Password *</label>
            <input type="password" required minLength={8} value={form.confirm_password} onChange={handleChange('confirm_password')} className={inputClass} />
          </div>
          <button type="submit" disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 text-sm">
            <HiOutlineSave size={16} /> {loading ? 'Changing...' : 'Change Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
