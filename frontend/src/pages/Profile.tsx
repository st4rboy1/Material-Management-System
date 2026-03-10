import React, { useState } from 'react';
import { useSnackbar } from 'notistack';
import clsx from 'clsx';
import {
    HiOutlineSave, HiOutlineEye, HiOutlineEyeOff,
    HiOutlineUser, HiOutlineShieldCheck, HiOutlineCamera,
} from 'react-icons/hi';
import { useAuth } from '../context/AuthContext';
import { useThemeContext } from '../context/ThemeContext';
import api from '../services/api';
import PageHeader from '../components/common/PageHeader';

type Tab = 'profile' | 'security';

/* ─── Password field with eye toggle ─────────────────────────── */
function PasswordInput({
    label, value, onChange, placeholder, required = true, minLength,
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    required?: boolean;
    minLength?: number;
}) {
    const [show, setShow] = useState(false);
    return (
        <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">{label}</label>
            <div className="relative">
                <input
                    type={show ? 'text' : 'password'}
                    required={required}
                    minLength={minLength}
                    value={value}
                    placeholder={placeholder}
                    onChange={e => onChange(e.target.value)}
                    className="w-full px-3 py-2.5 pr-9 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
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
    const { mode } = useThemeContext();
    const { enqueueSnackbar } = useSnackbar();
    const [activeTab, setActiveTab] = useState<Tab>('profile');
    const [loading, setLoading] = useState(false);
    const [isEditingProfile, setIsEditingProfile] = useState(false);
    const [profileForm, setProfileForm] = useState({ first_name: user?.first_name || '', last_name: user?.last_name || '', email: user?.email || '' });
    const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm_password: '' });

    const setPw = (field: string) => (v: string) => setPwForm(prev => ({ ...prev, [field]: v }));

    const handleProfileSave = async () => {
        if (!profileForm.first_name.trim() || !profileForm.last_name.trim() || !profileForm.email.trim()) {
            enqueueSnackbar('All fields are required', { variant: 'warning' });
            return;
        }
        setLoading(true);
        try {
            await api.put(`/users/${user?.id}`, {
                first_name: profileForm.first_name,
                last_name: profileForm.last_name,
                email: profileForm.email,
            });
            enqueueSnackbar('Profile updated successfully', { variant: 'success' });
            setIsEditingProfile(false);
        } catch (err: unknown) {
            const e = err as any;
            const msg = e.response?.data?.error || 'Failed to update profile';
            enqueueSnackbar(msg, { variant: 'error' });
        } finally {
            setLoading(false);
        }
    };

    const mismatch = pwForm.confirm_password.length > 0 && pwForm.new_password !== pwForm.confirm_password;

    const handlePasswordSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (mismatch) { enqueueSnackbar('New passwords do not match', { variant: 'warning' }); return; }
        setLoading(true);
        try {
            await api.put('/auth/change-password', {
                current_password: pwForm.current_password,
                new_password: pwForm.new_password,
            });
            enqueueSnackbar('Password changed successfully', { variant: 'success' });
            setPwForm({ current_password: '', new_password: '', confirm_password: '' });
        } catch (err: unknown) {
            const e = err as any;
            const msg = e.response?.data?.error || e.response?.data?.errors?.[0]?.msg || 'Failed to change password';
            enqueueSnackbar(msg, { variant: 'error' });
        } finally {
            setLoading(false);
        }
    };

    const roleBadgeClass = clsx(
        'inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium',
        user?.role === 'admin' ? 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400'
            : user?.role === 'manager' ? 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400'
                : 'bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-400',
    );

    const initials = user ? `${(user.first_name || '')[0] || ''}${(user.last_name || '')[0] || ''}`.toUpperCase() : '?';
    const memberSince = user?.created_at
        ? new Date(user.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
        : '—';

    const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
        { id: 'profile', label: 'Profile Information', icon: <HiOutlineUser size={16} /> },
        { id: 'security', label: 'Security Settings', icon: <HiOutlineShieldCheck size={16} /> },
    ];

    return (
        <div>
            <PageHeader title="My Profile" subtitle="Manage your account information and security" />

            {/* Tab bar */}
            <div className="flex gap-1 mb-6 border-b border-border">
                {tabs.map(t => (
                    <button
                        key={t.id}
                        onClick={() => setActiveTab(t.id)}
                        className={clsx(
                            'inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors',
                            activeTab === t.id
                                ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                                : 'border-transparent text-text-secondary hover:text-text-primary'
                        )}
                    >
                        {t.icon}
                        {t.label}
                    </button>
                ))}
            </div>

            {/* ── Profile Information Tab ── */}
            {activeTab === 'profile' && (
                <div className="max-w-2xl">
                    <div className="bg-surface rounded-xl border border-border p-6">
                        <h2 className="text-base font-semibold mb-1">Profile Information</h2>
                        <p className="text-xs text-text-secondary mb-6">Your personal information and account details</p>

                        {/* Avatar section */}
                        <div className="flex items-center gap-5 mb-8 pb-6 border-b border-border">
                            <div className="relative">
                                <div className="w-20 h-20 rounded-full bg-primary-500 text-white flex items-center justify-center text-2xl font-semibold shrink-0 select-none">
                                    {initials}
                                </div>
                                <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-surface border-2 border-border flex items-center justify-center text-text-secondary cursor-not-allowed" title="Photo upload not available">
                                    <HiOutlineCamera size={13} />
                                </div>
                            </div>
                            <div>
                                <p className="text-base font-semibold">{user?.first_name} {user?.last_name}</p>
                                <span className={roleBadgeClass}>{user?.role}</span>
                                <p className="text-xs text-text-secondary mt-1">Member since {memberSince}</p>
                            </div>
                        </div>

                        {/* Info fields */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            <div>
                                <label className="block text-sm font-medium text-text-primary mb-1.5">First Name</label>
                                <input
                                    disabled={!isEditingProfile}
                                    value={profileForm.first_name}
                                    onChange={e => setProfileForm({ ...profileForm, first_name: e.target.value })}
                                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-surface-alt disabled:text-text-secondary disabled:cursor-default"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-text-primary mb-1.5">Last Name</label>
                                <input
                                    disabled={!isEditingProfile}
                                    value={profileForm.last_name}
                                    onChange={e => setProfileForm({ ...profileForm, last_name: e.target.value })}
                                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-surface-alt disabled:text-text-secondary disabled:cursor-default"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block text-sm font-medium text-text-primary mb-1.5">Email Address</label>
                                <input
                                    disabled={!isEditingProfile}
                                    type="email"
                                    value={profileForm.email}
                                    onChange={e => setProfileForm({ ...profileForm, email: e.target.value })}
                                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-surface-alt disabled:text-text-secondary disabled:cursor-default"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block text-sm font-medium text-text-primary mb-1.5">Role</label>
                                <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-border bg-surface-alt">
                                    <span className={roleBadgeClass}>{user?.role}</span>
                                    <span className="text-xs text-text-secondary">— Contact an admin to change your role</span>
                                </div>
                            </div>
                        </div>

                        {!isEditingProfile && (
                            <button
                                onClick={() => setIsEditingProfile(true)}
                                className="mt-6 px-5 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 text-sm transition-colors"
                            >
                                Edit Profile
                            </button>
                        )}

                        {isEditingProfile && (
                            <div className="flex gap-3 mt-6">
                                <button
                                    onClick={() => {
                                        setIsEditingProfile(false);
                                        setProfileForm({ first_name: user?.first_name || '', last_name: user?.last_name || '', email: user?.email || '' });
                                    }}
                                    className="px-4 py-2 rounded-lg border border-border hover:bg-surface-alt text-sm"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleProfileSave}
                                    disabled={loading}
                                    className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 text-sm transition-colors"
                                >
                                    <HiOutlineSave size={16} />
                                    {loading ? 'Saving...' : 'Save Changes'}
                                </button>
                            </div>
                        )}

                        <p className="text-xs text-text-secondary mt-5 pt-4 border-t border-border">
                            Your profile can be updated anytime. Role changes require admin approval.
                        </p>
                    </div>
                </div>
            )}

            {/* ── Security Settings Tab ── */}
            {activeTab === 'security' && (
                <div className="max-w-2xl space-y-6">
                    {/* Password section */}
                    <div className="bg-surface rounded-xl border border-border p-6">
                        <h2 className="text-base font-semibold mb-1">Password</h2>
                        <p className="text-xs text-text-secondary mb-6">
                            Must be at least 8 characters with uppercase, lowercase, number, and symbol.
                        </p>
                        <form onSubmit={handlePasswordSubmit} className="space-y-4">
                            <PasswordInput
                                label="Current Password"
                                placeholder="Enter current password"
                                value={pwForm.current_password}
                                onChange={setPw('current_password')}
                            />
                            <PasswordInput
                                label="New Password"
                                placeholder="Enter new password"
                                value={pwForm.new_password}
                                onChange={setPw('new_password')}
                                minLength={8}
                            />
                            <div>
                                <PasswordInput
                                    label="Confirm New Password"
                                    placeholder="Confirm new password"
                                    value={pwForm.confirm_password}
                                    onChange={setPw('confirm_password')}
                                    minLength={8}
                                />
                                {mismatch && (
                                    <p className="text-xs text-error-500 mt-1">Passwords do not match</p>
                                )}
                            </div>
                            <div className="pt-1">
                                <button
                                    type="submit"
                                    disabled={loading || mismatch}
                                    className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 text-sm transition-colors"
                                >
                                    <HiOutlineSave size={16} />
                                    {loading ? 'Saving…' : 'Update Password'}
                                </button>
                            </div>
                        </form>
                    </div>

                    {/* Display mode info */}
                    <div className="bg-surface rounded-xl border border-border p-6">
                        <h2 className="text-base font-semibold mb-1">Display Mode</h2>
                        <p className="text-xs text-text-secondary mb-4">
                            Toggle between light and dark mode using the sun/moon button in the top navigation bar.
                        </p>
                        <div className={clsx(
                            'flex items-center gap-3 px-4 py-3 rounded-lg border',
                            mode === 'dark'
                                ? 'border-primary-300 bg-primary-50 dark:border-primary-500/40 dark:bg-primary-500/10'
                                : 'border-border bg-surface-alt'
                        )}>
                            <span className="text-lg">{mode === 'dark' ? '🌙' : '☀️'}</span>
                            <div>
                                <p className="text-sm font-medium capitalize">{mode} Mode</p>
                                <p className="text-xs text-text-secondary">Currently active display mode</p>
                            </div>
                        </div>
                        <p className="text-xs text-text-secondary mt-4">
                            To change the color theme, go to <strong>Settings → Preferences</strong> (admin only).
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
