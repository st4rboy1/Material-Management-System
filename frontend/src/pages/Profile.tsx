import React, { useState, useRef } from 'react';
import { useSnackbar } from 'notistack';
import clsx from 'clsx';
import {
    HiOutlineSave, HiOutlineEye, HiOutlineEyeOff,
    HiOutlineUser, HiOutlineShieldCheck, HiOutlineCamera,
    HiOutlineSparkles, HiOutlineDesktopComputer,
} from 'react-icons/hi';
import { useAuth } from '../context/AuthContext';
import { useThemeContext } from '../context/ThemeContext';
import api from '../services/api';
import PageHeader from '../components/common/PageHeader';

type Tab = 'profile' | 'security' | 'preferences';

const THEMES = [
    { id: 'default', name: 'Default', color: '#1976d2', desc: 'Classic blue' },
    { id: 'slate', name: 'Slate', color: '#475569', desc: 'Professional grey' },
    { id: 'ocean', name: 'Ocean', color: '#0369a1', desc: 'Deep teal' },
    { id: 'warm', name: 'Warm', color: '#d97706', desc: 'Amber accent' },
];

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
    const { user, logout } = useAuth();
    const { mode, palette, setPalette } = useThemeContext();
    const { enqueueSnackbar } = useSnackbar();
    const [activeTab, setActiveTab] = useState<Tab>('profile');
    const [loading, setLoading] = useState(false);
    const [isEditingProfile, setIsEditingProfile] = useState(false);
    const [profileForm, setProfileForm] = useState({ first_name: user?.first_name || '', last_name: user?.last_name || '', email: user?.email || '' });
    const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm_password: '' });

    // Avatar — read from user object (stored on backend), or use localStorage as fallback for old data
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [avatarUrl, setAvatarUrl] = useState<string>(() =>
        user?.avatar_url || (user?.id ? (localStorage.getItem(`user_${user.id}_avatar`) || '') : '')
    );

    const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
            enqueueSnackbar('Image must be under 2 MB', { variant: 'warning' });
            return;
        }
        const reader = new FileReader();
        reader.onload = async () => {
            const dataUrl = reader.result as string;
            try {
                // Send to backend
                await api.put(`/users/${user?.id}`, { avatar_url: dataUrl });
                setAvatarUrl(dataUrl);
                // Also keep in localStorage as backup
                if (user?.id) localStorage.setItem(`user_${user.id}_avatar`, dataUrl);
                enqueueSnackbar('Profile photo updated', { variant: 'success' });
            } catch (err: unknown) {
                const e = err as any;
                const msg = e.response?.data?.error || 'Failed to upload photo';
                enqueueSnackbar(msg, { variant: 'error' });
            }
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    };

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
        { id: 'preferences', label: 'Preferences', icon: <HiOutlineSparkles size={16} /> },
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
                                {avatarUrl
                                    ? <img src={avatarUrl} alt="avatar" className="w-20 h-20 rounded-full object-cover shrink-0 cursor-pointer hover:opacity-80 transition-opacity" onClick={() => fileInputRef.current?.click()} />
                                    : <div className="w-20 h-20 rounded-full bg-primary-500 text-white flex items-center justify-center text-2xl font-semibold shrink-0 select-none cursor-pointer hover:bg-primary-600 transition-colors" onClick={() => fileInputRef.current?.click()}>{initials}</div>
                                }
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={handleAvatarChange}
                                />
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-primary-500 border-2 border-white flex items-center justify-center text-white hover:bg-primary-600 transition-colors shadow-md cursor-pointer"
                                    title="Click to upload profile photo"
                                >
                                    <HiOutlineCamera size={14} />
                                </button>
                            </div>
                            <div className="flex-1">
                                <p className="text-base font-semibold">{user?.first_name} {user?.last_name}</p>
                                <span className={roleBadgeClass}>{user?.role}</span>
                                <p className="text-xs text-text-secondary mt-1">Member since {memberSince}</p>
                                {avatarUrl && (
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            try {
                                                await api.put(`/users/${user?.id}`, { avatar_url: null });
                                                if (user?.id) localStorage.removeItem(`user_${user.id}_avatar`);
                                                setAvatarUrl('');
                                                enqueueSnackbar('Profile photo removed', { variant: 'success' });
                                            } catch (err: unknown) {
                                                const e = err as any;
                                                const msg = e.response?.data?.error || 'Failed to remove photo';
                                                enqueueSnackbar(msg, { variant: 'error' });
                                            }
                                        }}
                                        className="mt-2 text-xs px-3 py-1 rounded-lg border border-error-300 text-error-600 dark:border-error-500/50 dark:text-error-400 hover:bg-error-50 dark:hover:bg-error-500/10 transition-colors"
                                    >
                                        Remove Photo
                                    </button>
                                )}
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
                            Your profile can be updated anytime. {user?.role === 'admin' ? 'You have full control over user roles.' : 'Role changes require admin approval.'}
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

                    {/* Active Sessions */}
                    <div className="bg-surface rounded-xl border border-border p-6">
                        <h2 className="text-base font-semibold mb-1 flex items-center gap-2">
                            <HiOutlineDesktopComputer size={18} className="text-primary-500" />
                            Active Sessions
                        </h2>
                        <p className="text-xs text-text-secondary mb-5">
                            Manage where you're signed in. Signing out other sessions will invalidate their tokens.
                        </p>

                        {/* Current session */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between py-3 px-4 rounded-lg border border-border bg-surface-alt">
                                <div className="flex items-center gap-3">
                                    <HiOutlineDesktopComputer size={20} className="text-text-secondary shrink-0" />
                                    <div>
                                        <p className="text-sm font-medium">This Browser</p>
                                        <p className="text-xs text-text-secondary">
                                            {(() => {
                                                const ua = navigator.userAgent;
                                                if (/Edg/.test(ua)) return 'Microsoft Edge';
                                                if (/Chrome/.test(ua)) return 'Google Chrome';
                                                if (/Firefox/.test(ua)) return 'Mozilla Firefox';
                                                if (/Safari/.test(ua)) return 'Safari';
                                                return 'Web Browser';
                                            })()} · Current session
                                        </p>
                                    </div>
                                </div>
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400">
                                    Active
                                </span>
                            </div>
                        </div>

                        <div className="mt-5 pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <p className="text-xs text-text-secondary">
                                Your session uses a JWT token stored in this browser. Signing out removes it immediately.
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    logout();
                                    enqueueSnackbar('Signed out successfully', { variant: 'info' });
                                }}
                                className="shrink-0 px-4 py-2 rounded-lg border border-error-300 text-error-600 dark:border-error-500/50 dark:text-error-400 text-sm font-medium hover:bg-error-50 dark:hover:bg-error-500/10 transition-colors"
                            >
                                Sign Out
                            </button>
                        </div>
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
                            To change your color theme, visit the <button type="button" onClick={() => setActiveTab('preferences')} className="text-primary-600 dark:text-primary-400 underline underline-offset-2 hover:no-underline">Preferences</button> tab.
                        </p>
                    </div>
                </div>
            )}

            {/* ── Preferences Tab ── */}
            {activeTab === 'preferences' && (
                <div className="max-w-2xl space-y-6">
                    {/* Color Theme */}
                    <div className="bg-surface rounded-xl border border-border p-6">
                        <h2 className="text-base font-semibold mb-1 flex items-center gap-2">
                            <HiOutlineSparkles size={18} className="text-primary-500" />
                            Color Theme
                        </h2>
                        <p className="text-xs text-text-secondary mb-6">
                            Choose the accent color for the interface. Changes apply immediately and are saved to your browser.
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                            {THEMES.map(theme => (
                                <button
                                    key={theme.id}
                                    type="button"
                                    onClick={() => setPalette(theme.id as any)}
                                    className={clsx(
                                        'p-4 rounded-xl border-2 transition-all text-left',
                                        palette === theme.id
                                            ? 'border-primary-500 bg-primary-50 dark:bg-primary-500/10'
                                            : 'border-border hover:border-primary-300 hover:bg-surface-alt'
                                    )}
                                >
                                    <div className="flex items-center gap-3 mb-2">
                                        <div
                                            className="w-6 h-6 rounded-full border-2 border-white shadow"
                                            style={{ backgroundColor: theme.color }}
                                        />
                                        <span className="text-sm font-semibold">{theme.name}</span>
                                        {palette === theme.id && (
                                            <span className="ml-auto text-xs px-2 py-0.5 rounded-full bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-400 font-medium">Active</span>
                                        )}
                                    </div>
                                    <p className="text-xs text-text-secondary">{theme.desc}</p>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Display Mode */}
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
                            Preferences are stored in your browser and apply only to this device.
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
