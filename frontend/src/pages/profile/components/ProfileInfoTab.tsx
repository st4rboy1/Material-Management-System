import React, { useRef, useState } from 'react';
import { useSnackbar } from 'notistack';
import { Save, Camera, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import api from '../../../services/api';

interface User {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  avatar_url?: string;
  created_at?: string;
}

interface ProfileInfoTabProps {
  user: User | null;
  avatarUrl: string;
  setAvatarUrl: (url: string) => void;
  initials: string;
  memberSince: string;
  roleBadgeVariant: 'destructive' | 'warning' | 'default';
}

export default function ProfileInfoTab({
  user,
  avatarUrl,
  setAvatarUrl,
  initials,
  memberSince,
  roleBadgeVariant,
}: ProfileInfoTabProps) {
  const { enqueueSnackbar } = useSnackbar();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    email: user?.email || '',
  });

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

  const handleProfileSave = async () => {
    if (
      !profileForm.first_name.trim() ||
      !profileForm.last_name.trim() ||
      !profileForm.email.trim()
    ) {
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

  return (
    <div className="max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Profile Information</CardTitle>
          <p className="text-xs text-muted-foreground">
            Your personal information and account details
          </p>
        </CardHeader>
        <CardContent>
          {/* Avatar section */}
          <div className="flex items-center gap-5 mb-8 pb-6 border-b border-border">
            <div className="relative">
              <Avatar
                className="h-20 w-20 cursor-pointer hover:opacity-80 transition-opacity"
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label="Upload profile photo"
              >
                {avatarUrl && <AvatarImage src={avatarUrl} alt="avatar" />}
                <AvatarFallback className="text-2xl font-semibold">{initials}</AvatarFallback>
              </Avatar>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                aria-label="Upload profile photo"
                title="Upload profile photo"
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
              <p className="text-base font-semibold">
                {user?.first_name} {user?.last_name}
              </p>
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
                onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
              />
            </div>
            <div>
              <Label className="mb-1.5">Last Name</Label>
              <Input
                disabled={!isEditingProfile}
                value={profileForm.last_name}
                onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="mb-1.5">Email Address</Label>
              <Input
                disabled={!isEditingProfile}
                type="email"
                value={profileForm.email}
                onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="mb-1.5">Role</Label>
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-border bg-surface-alt">
                <Badge variant={roleBadgeVariant}>{user?.role}</Badge>
                <span className="text-xs text-muted-foreground">
                  — Contact an admin to change your role
                </span>
              </div>
            </div>
          </div>

          {!isEditingProfile && (
            <Button onClick={() => setIsEditingProfile(true)} className="mt-6">
              Edit Profile
            </Button>
          )}

          {isEditingProfile && (
            <div className="flex gap-3 mt-6">
              <Button
                variant="outline"
                onClick={() => {
                  setIsEditingProfile(false);
                  setProfileForm({
                    first_name: user?.first_name || '',
                    last_name: user?.last_name || '',
                    email: user?.email || '',
                  });
                }}
              >
                Cancel
              </Button>
              <Button onClick={handleProfileSave} disabled={loading}>
                {loading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                {loading ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          )}

          <Separator className="mt-5" />
          <p className="text-xs text-muted-foreground mt-4">
            Your profile can be updated anytime.{' '}
            {user?.role === 'admin'
              ? 'You have full control over user roles.'
              : 'Role changes require admin approval.'}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
