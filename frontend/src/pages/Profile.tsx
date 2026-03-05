import React, { useState } from 'react';
import { useSnackbar } from 'notistack';
import clsx from 'clsx';
import {
    HiOutlineLockClosed, HiOutlineSave, HiOutlineEye, HiOutlineEyeOff,
    HiOutlineUser, HiOutlineMail, HiOutlineShieldCheck, HiOutlineCalendar,
    HiOutlineSparkles,
} from 'react-icons/hi';
import { useAuth } from '../context/AuthContext';
import { useThemeContext } from '../context/ThemeContext';
import api from '../services/api';
import PageHeader from '../components/common/PageHeader';

/* ─── Password field with eye toggle ─────────────────────────── */
function PasswordInput({
    label, value, onChange, required = true, minLength,
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    required?: boolean;
    minLength?: number;
}) {
    const [show, setShow] = useState(false);
    return (
        <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">{label} {required && '*'}</label>
            <div className="relative">
                <input
                    type={show ? 'text' : 'password'}
                    required={required}
                    minLength={minLength}
                    value={value}
                    onChange={e => onChange(e.target.value)}
                    className="w-full px-3 py-2 pr-9 rounded-lg border border-border bg-surface-alt focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                />
                <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShow(v => !v)}
                    className="absolute inset-y-0 right-0 px-2.5 flex items-center text-text-secondary hover:text-text-primary"
                >
                    {show ? <HiOutlineEyeOff size={16} /> : <HiOutlineEye size={16} />}
                </button>
            </div>
        </div>
    );
}

/* ─── Main page ───────────────────────────────────────────────── */
export default function Profile() {
    const { user } = useAuth();
    const { palette, setPalette } = useThemeContext();
    const { enqueueSnackbar } = useSnackbar();
    const [loading, setLoading] = useState(false);
    const [form, setForm] = useState({ current_password: '', new_password: '', confirm_password: '' });

    const set = (field: string) => (v: string) => setForm(prev => ({ ...prev, [field]: v }));

    const mismatch = form.confirm_password.length > 0 && form.new_password !== form.confirm_password;

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (mismatch) { enqueueSnackbar('New passwords do not match', { variant: 'warning' }); return; }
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

    const roleBadge = clsx(
        'inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium',
        user?.role === 'admin' ? 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400'
            : user?.role === 'manager' ? 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400'
                : 'bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-400',
    );

    const initials = user ? (user.first_name[0] + user.last_name[0]).toUpperCase() : '?';
    const memberSince = user?.created_at
        ? new Date(user.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
        : '—';

    return (
        <div>
            <PageHeader title="Profile Settings" subtitle="Manage your account information and security" />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-4xl">

                {/* ── Account Info ── */}
                <div className="bg-surface rounded-xl border border-border p-6">
                    <h2 className="text-sm font-semibold mb-5 flex items-center gap-2">
                        <HiOutlineUser size={18} className="text-primary-500" />
                        Account Information
                    </h2>

                    {/* Avatar */}
                    <div className="flex items-center gap-4 mb-6 pb-6 border-b border-border">
                        <div className="w-16 h-16 rounded-full bg-primary-500 text-white flex items-center justify-center text-xl font-semibold shrink-0">
                            {initials}
                        </div>
                        <div>
                            <p className="text-base font-semibold">{user?.first_name} {user?.last_name}</p>
                            <span className={roleBadge}>{user?.role}</span>
                        </div>
                    </div>

                    {/* Info rows */}
                    <div className="space-y-4">
                        <div className="flex items-start gap-3">
                            <HiOutlineUser size={16} className="text-text-secondary mt-0.5 shrink-0" />
                            <div>
                                <p className="text-xs text-text-secondary mb-0.5">Full Name</p>
                                <p className="text-sm font-medium">{user?.first_name} {user?.last_name}</p>
                            </div>
                        </div>
                        <div className="flex items-start gap-3">
                            <HiOutlineMail size={16} className="text-text-secondary mt-0.5 shrink-0" />
                            <div>
                                <p className="text-xs text-text-secondary mb-0.5">Email Address</p>
                                <p className="text-sm font-medium">{user?.email}</p>
                            </div>
                        </div>
                        <div className="flex items-start gap-3">
                            <HiOutlineShieldCheck size={16} className="text-text-secondary mt-0.5 shrink-0" />
                            <div>
                                <p className="text-xs text-text-secondary mb-0.5">Role</p>
                                <span className={roleBadge}>{user?.role}</span>
                            </div>
                        </div>
                        <div className="flex items-start gap-3">
                            <HiOutlineCalendar size={16} className="text-text-secondary mt-0.5 shrink-0" />
                            <div>
                                <p className="text-xs text-text-secondary mb-0.5">Member Since</p>
                                <p className="text-sm font-medium">{memberSince}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── Change Password ── */}
                <div className="bg-surface rounded-xl border border-border p-6">
                    <h2 className="text-sm font-semibold mb-2 flex items-center gap-2">
                        <HiOutlineLockClosed size={18} className="text-primary-500" />
                        Change Password
                    </h2>
                    <p className="text-xs text-text-secondary mb-5">
                        Must be at least 8 characters with uppercase, lowercase, number, and symbol.
                    </p>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <PasswordInput
                            label="Current Password"
                            value={form.current_password}
                            onChange={set('current_password')}
                        />
                        <PasswordInput
                            label="New Password"
                            value={form.new_password}
                            onChange={set('new_password')}
                            minLength={8}
                        />
                        <div>
                            <PasswordInput
                                label="Confirm New Password"
                                value={form.confirm_password}
                                onChange={set('confirm_password')}
                                minLength={8}
                            />
                            {mismatch && (
                                <p className="text-xs text-error-500 mt-1">Passwords do not match</p>
                            )}
                        </div>

                        <button
                            type="submit"
                            disabled={loading || mismatch}
                            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 text-sm transition-colors"
                        >
                            <HiOutlineSave size={16} />
                            {loading ? 'Saving…' : 'Update Password'}
                        </button>
                    </form>
                </div>

                {/* ── Theme Selection ── */}
                <div className="bg-surface rounded-xl border border-border p-6">
                    <h2 className="text-sm font-semibold mb-5 flex items-center gap-2">
                        <HiOutlineSparkles size={18} className="text-primary-500" />
                        Color Theme
                    </h2>

                    <div className="space-y-3">
                        <div>
                            <label className="block text-xs font-medium text-text-secondary mb-2">Choose your preferred color theme</label>
                            <div className="grid grid-cols-2 gap-3">
                                {[
                                    { id: 'default', name: 'Default', color: '#1976d2' },
                                    { id: 'slate', name: 'Slate', color: '#475569' },
                                    { id: 'ocean', name: 'Ocean', color: '#0369a1' },
                                    { id: 'warm', name: 'Warm', color: '#d97706' },
                                ].map(theme => (
                                    <button
                                        key={theme.id}
                                        onClick={() => setPalette(theme.id as any)}
                                        className={clsx(
                                            'p-3 rounded-lg border-2 transition-all text-sm font-medium',
                                            palette === theme.id
                                                ? 'border-primary-500 bg-primary-50 dark:bg-primary-500/20'
                                                : 'border-border hover:border-primary-300'
                                        )}
                                    >
                                        <div className="flex items-center gap-2">
                                            <div
                                                className="w-4 h-4 rounded-full border-2 border-white shadow-sm"
                                                style={{ backgroundColor: theme.color }}
                                            />
                                            {theme.name}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
}
