import React, { useState, useRef } from 'react';
import { useSnackbar } from 'notistack';
import {
    Save, Eye, EyeOff, User, ShieldCheck, Camera, Sparkles, Monitor, Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useAuth } from '../context/AuthContext';
import { useThemeContext } from '../context/ThemeContext';
import api from '../services/api';
import PageHeader from '../components/common/PageHeader';
import { formatDate } from '../lib/date';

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
            <Label className="mb-1.5">{label}</Label>
            <div className="relative">
                <Input
                    type={show ? 'text' : 'password'}
                    required={required}
                    minLength={minLength}
                    value={value}
                    placeholder={placeholder}
                    onChange={e => onChange(e.target.value)}
                    className="pr-9"
                />
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    tabIndex={-1}
                    onClick={() => setShow(v => !v)}
                    className="absolute inset-y-0 right-0 my-auto h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-transparent"
                >
                    {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </Button>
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
            const details = e.response?.data?.details;
            const msg = Array.isArray(details) && details.length > 0
                ? details.map((d: { message: string }) => d.message).join(' | ')
                : (e.response?.data?.error || e.response?.data?.errors?.[0]?.msg || 'Failed to change password');
            enqueueSnackbar(msg, { variant: 'error' });
        } finally {
            setLoading(false);
        }
    };

    const roleBadgeVariant = user?.role === 'admin' ? 'destructive' as const
        : user?.role === 'manager' ? 'warning' as const
            : 'default' as const;

    const initials = user ? `${(user.first_name || '')[0] || ''}${(user.last_name || '')[0] || ''}`.toUpperCase() : '?';
    const memberSince = formatDate(
        user?.created_at,
        undefined,
        { year: 'numeric', month: 'long', day: 'numeric' },
        '—'
    );

    return (
        <div>
            <PageHeader title="My Profile" subtitle="Manage your account information and security" />

            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as Tab)}>
                <TabsList className="mb-6">
                    <TabsTrigger value="profile" className="gap-2">
                        <User className="size-4" />
                        Profile Information
                    </TabsTrigger>
                    <TabsTrigger value="security" className="gap-2">
                        <ShieldCheck className="size-4" />
                        Security Settings
                    </TabsTrigger>
                    <TabsTrigger value="preferences" className="gap-2">
                        <Sparkles className="size-4" />
                        Preferences
                    </TabsTrigger>
                </TabsList>

                {/* ── Profile Information Tab ── */}
                <TabsContent value="profile">
                    <div className="max-w-2xl">
                        <Card>
                            <CardHeader>
                                <CardTitle>Profile Information</CardTitle>
                                <p className="text-xs text-muted-foreground">Your personal information and account details</p>
                            </CardHeader>
                            <CardContent>
                                {/* Avatar section */}
                                <div className="flex items-center gap-5 mb-8 pb-6 border-b border-border">
                                    <div className="relative">
                                        <Avatar className="h-20 w-20 cursor-pointer hover:opacity-80 transition-opacity" onClick={() => fileInputRef.current?.click()}>
                                            {avatarUrl && <AvatarImage src={avatarUrl} alt="avatar" />}
                                            <AvatarFallback className="text-2xl font-semibold">{initials}</AvatarFallback>
                                        </Avatar>
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={handleAvatarChange}
                                        />
                                        <Button
                                            type="button"
                                            size="icon-sm"
                                            onClick={() => fileInputRef.current?.click()}
                                            className="absolute -bottom-1 -right-1 rounded-full border-2 border-background shadow-md"
                                            title="Click to upload profile photo"
                                        >
                                            <Camera className="size-3.5" />
                                        </Button>
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-base font-semibold">{user?.first_name} {user?.last_name}</p>
                                        <Badge variant={roleBadgeVariant}>{user?.role}</Badge>
                                        <p className="text-xs text-muted-foreground mt-1">Member since {memberSince}</p>
                                        {avatarUrl && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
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
                                                className="mt-2 text-error-600 border-error-300 dark:border-error-500/50 dark:text-error-400 hover:bg-error-50 dark:hover:bg-error-500/10"
                                            >
                                                Remove Photo
                                            </Button>
                                        )}
                                    </div>
                                </div>

                                {/* Info fields */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    <div>
                                        <Label className="mb-1.5">First Name</Label>
                                        <Input
                                            disabled={!isEditingProfile}
                                            value={profileForm.first_name}
                                            onChange={e => setProfileForm({ ...profileForm, first_name: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <Label className="mb-1.5">Last Name</Label>
                                        <Input
                                            disabled={!isEditingProfile}
                                            value={profileForm.last_name}
                                            onChange={e => setProfileForm({ ...profileForm, last_name: e.target.value })}
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <Label className="mb-1.5">Email Address</Label>
                                        <Input
                                            disabled={!isEditingProfile}
                                            type="email"
                                            value={profileForm.email}
                                            onChange={e => setProfileForm({ ...profileForm, email: e.target.value })}
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <Label className="mb-1.5">Role</Label>
                                        <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-border bg-surface-alt">
                                            <Badge variant={roleBadgeVariant}>{user?.role}</Badge>
                                            <span className="text-xs text-muted-foreground">— Contact an admin to change your role</span>
                                        </div>
                                    </div>
                                </div>

                                {!isEditingProfile && (
                                    <Button
                                        onClick={() => setIsEditingProfile(true)}
                                        className="mt-6"
                                    >
                                        Edit Profile
                                    </Button>
                                )}

                                {isEditingProfile && (
                                    <div className="flex gap-3 mt-6">
                                        <Button
                                            variant="outline"
                                            onClick={() => {
                                                setIsEditingProfile(false);
                                                setProfileForm({ first_name: user?.first_name || '', last_name: user?.last_name || '', email: user?.email || '' });
                                            }}
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            onClick={handleProfileSave}
                                            disabled={loading}
                                        >
                                            {loading ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                                            {loading ? 'Saving...' : 'Save Changes'}
                                        </Button>
                                    </div>
                                )}

                                <Separator className="mt-5" />
                                <p className="text-xs text-muted-foreground mt-4">
                                    Your profile can be updated anytime. {user?.role === 'admin' ? 'You have full control over user roles.' : 'Role changes require admin approval.'}
                                </p>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                {/* ── Security Settings Tab ── */}
                <TabsContent value="security">
                    <div className="max-w-2xl space-y-6">
                        {/* Password section */}
                        <Card>
                            <CardHeader>
                                <CardTitle>Password</CardTitle>
                                <p className="text-xs text-muted-foreground">
                                    Must be at least 8 characters with uppercase, lowercase, number, and symbol.
                                </p>
                            </CardHeader>
                            <CardContent>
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
                                        <Button
                                            type="submit"
                                            disabled={loading || mismatch}
                                        >
                                            {loading ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                                            {loading ? 'Saving…' : 'Update Password'}
                                        </Button>
                                    </div>
                                </form>
                            </CardContent>
                        </Card>

                        {/* Active Sessions */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Monitor className="size-[18px] text-primary-500" />
                                    Active Sessions
                                </CardTitle>
                                <p className="text-xs text-muted-foreground">
                                    Manage where you're signed in. Signing out other sessions will invalidate their tokens.
                                </p>
                            </CardHeader>
                            <CardContent>
                                {/* Current session */}
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between py-3 px-4 rounded-lg border border-border bg-surface-alt">
                                        <div className="flex items-center gap-3">
                                            <Monitor className="size-5 text-muted-foreground shrink-0" />
                                            <div>
                                                <p className="text-sm font-medium">This Browser</p>
                                                <p className="text-xs text-muted-foreground">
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
                                        <Badge variant="success">Active</Badge>
                                    </div>
                                </div>

                                <Separator className="mt-5" />
                                <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                    <p className="text-xs text-muted-foreground">
                                        Your session uses a JWT token stored in this browser. Signing out removes it immediately.
                                    </p>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => {
                                            logout();
                                            enqueueSnackbar('Signed out successfully', { variant: 'info' });
                                        }}
                                        className="shrink-0 border-error-300 text-error-600 dark:border-error-500/50 dark:text-error-400 hover:bg-error-50 dark:hover:bg-error-500/10"
                                    >
                                        Sign Out
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Display mode info */}
                        <Card>
                            <CardHeader>
                                <CardTitle>Display Mode</CardTitle>
                                <p className="text-xs text-muted-foreground">
                                    Toggle between light and dark mode using the sun/moon button in the top navigation bar.
                                </p>
                            </CardHeader>
                            <CardContent>
                                <div className={cn(
                                    'flex items-center gap-3 px-4 py-3 rounded-lg border',
                                    mode === 'dark'
                                        ? 'border-primary-300 bg-primary-50 dark:border-primary-500/40 dark:bg-primary-500/10'
                                        : 'border-border bg-surface-alt'
                                )}>
                                    <span className="text-lg">{mode === 'dark' ? '🌙' : '☀️'}</span>
                                    <div>
                                        <p className="text-sm font-medium capitalize">{mode} Mode</p>
                                        <p className="text-xs text-muted-foreground">Currently active display mode</p>
                                    </div>
                                </div>
                                <p className="text-xs text-muted-foreground mt-4">
                                    To change your color theme, visit the <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => setActiveTab('preferences')}>Preferences</Button> tab.
                                </p>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                {/* ── Preferences Tab ── */}
                <TabsContent value="preferences">
                    <div className="max-w-2xl space-y-6">
                        {/* Color Theme */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Sparkles className="size-[18px] text-primary-500" />
                                    Color Theme
                                </CardTitle>
                                <p className="text-xs text-muted-foreground">
                                    Choose the accent color for the interface. Changes apply immediately and are saved to your browser.
                                </p>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-2 gap-3">
                                    {THEMES.map(theme => (
                                        <button
                                            key={theme.id}
                                            type="button"
                                            onClick={() => setPalette(theme.id as any)}
                                            className={cn(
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
                                                    <Badge className="ml-auto">Active</Badge>
                                                )}
                                            </div>
                                            <p className="text-xs text-muted-foreground">{theme.desc}</p>
                                        </button>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Display Mode */}
                        <Card>
                            <CardHeader>
                                <CardTitle>Display Mode</CardTitle>
                                <p className="text-xs text-muted-foreground">
                                    Toggle between light and dark mode using the sun/moon button in the top navigation bar.
                                </p>
                            </CardHeader>
                            <CardContent>
                                <div className={cn(
                                    'flex items-center gap-3 px-4 py-3 rounded-lg border',
                                    mode === 'dark'
                                        ? 'border-primary-300 bg-primary-50 dark:border-primary-500/40 dark:bg-primary-500/10'
                                        : 'border-border bg-surface-alt'
                                )}>
                                    <span className="text-lg">{mode === 'dark' ? '🌙' : '☀️'}</span>
                                    <div>
                                        <p className="text-sm font-medium capitalize">{mode} Mode</p>
                                        <p className="text-xs text-muted-foreground">Currently active display mode</p>
                                    </div>
                                </div>
                                <p className="text-xs text-muted-foreground mt-4">
                                    Preferences are stored in your browser and apply only to this device.
                                </p>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}
