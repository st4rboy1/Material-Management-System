import { useState } from 'react';
import { HiEye, HiEyeOff } from 'react-icons/hi';
import api from '@/services/api';

interface PasswordConfirmDialogProps {
  open: boolean;
  onSuccess: () => void;
  onCancel: () => void;
}

export default function PasswordConfirmDialog({ open, onSuccess, onCancel }: PasswordConfirmDialogProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleConfirm = async () => {
    if (!password) {
      setError('Please enter your password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await api.post('/auth/verify-password', { password });
      setPassword('');
      setShowPassword(false);
      onSuccess();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Incorrect password.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setPassword('');
    setShowPassword(false);
    setError('');
    setLoading(false);
    onCancel();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleConfirm();
    if (e.key === 'Escape') handleCancel();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={handleCancel} />
      <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-sm mx-4 p-6">
        <h3 className="text-lg font-semibold mb-1">Confirm Your Password</h3>
        <p className="text-sm text-text-secondary mb-4">Enter your password to continue with this action.</p>
        <div className="relative mb-1">
          <input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={e => { setPassword(e.target.value); setError(''); }}
            onKeyDown={handleKeyDown}
            placeholder="Your password"
            autoFocus
            className="w-full px-3 py-2 pr-10 rounded-lg border border-border bg-surface-alt text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <button
            type="button"
            onClick={() => setShowPassword(v => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text"
            tabIndex={-1}
          >
            {showPassword ? <HiEyeOff size={16} /> : <HiEye size={16} />}
          </button>
        </div>
        {error && <p className="text-xs text-error-500 mb-3">{error}</p>}
        {!error && <div className="mb-3" />}
        <div className="flex justify-end gap-3">
          <button
            onClick={handleCancel}
            disabled={loading}
            className="px-4 py-2 rounded-lg border border-border hover:bg-surface-alt text-sm disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading}
            className="px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white font-medium text-sm disabled:opacity-60 flex items-center gap-2"
          >
            {loading && (
              <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
            )}
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}
