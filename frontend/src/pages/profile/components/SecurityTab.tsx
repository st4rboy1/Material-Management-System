import React, { useState } from 'react';
import { useSnackbar } from 'notistack';
import { Save, Eye, EyeOff, Monitor, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import api from '../../../services/api';
import PasswordPolicyHint from '../../../components/common/PasswordPolicyHint';
import { usePasswordPolicy } from '../../../hooks/usePasswordPolicy';

/* ─── Password field with eye toggle ─────────────────────────── */
function PasswordInput({
  label,
  value,
  onChange,
  placeholder,
  required = true,
  minLength,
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
          onChange={(e) => onChange(e.target.value)}
          className="pr-9"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          tabIndex={-1}
          onClick={() => setShow((v) => !v)}
          className="absolute inset-y-0 right-0 my-auto h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-transparent"
          aria-label="Toggle password visibility"
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </Button>
      </div>
    </div>
  );
}

interface SecurityTabProps {
  logout: () => void;
  mode: string;
  setActiveTab: (tab: 'profile' | 'security' | 'preferences') => void;
}

export default function SecurityTab({ logout, mode, setActiveTab }: SecurityTabProps) {
  const { policy } = usePasswordPolicy();
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(false);
  const [pwForm, setPwForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });

  const setPw = (field: string) => (v: string) => setPwForm((prev) => ({ ...prev, [field]: v }));

  const mismatch =
    pwForm.confirm_password.length > 0 && pwForm.new_password !== pwForm.confirm_password;

  const handlePasswordSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (mismatch) {
      enqueueSnackbar('New passwords do not match', { variant: 'warning' });
      return;
    }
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
      const msg =
        Array.isArray(details) && details.length > 0
          ? details.map((d: { message: string }) => d.message).join(' | ')
          : e.response?.data?.error ||
            e.response?.data?.errors?.[0]?.msg ||
            'Failed to change password';
      enqueueSnackbar(msg, { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      {/* Password section */}
      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
          <p className="text-xs text-muted-foreground">
            Password requirements are enforced by the active security policy.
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
              minLength={policy.min_length}
            />
            <PasswordPolicyHint password={pwForm.new_password} compact />
            <div>
              <PasswordInput
                label="Confirm New Password"
                placeholder="Confirm new password"
                value={pwForm.confirm_password}
                onChange={setPw('confirm_password')}
                minLength={policy.min_length}
              />
              {mismatch && <p className="text-xs text-error-500 mt-1">Passwords do not match</p>}
            </div>
            <div className="pt-1">
              <Button type="submit" disabled={loading || mismatch}>
                {loading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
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
                    })()}{' '}
                    · Current session
                  </p>
                </div>
              </div>
              <Badge variant="success">Active</Badge>
            </div>
          </div>

          <Separator className="mt-5" />
          <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              Your session uses a JWT token stored in this browser. Signing out removes it
              immediately.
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
          <div
            className={cn(
              'flex items-center gap-3 px-4 py-3 rounded-lg border',
              mode === 'dark'
                ? 'border-primary-300 bg-primary-50 dark:border-primary-500/40 dark:bg-primary-500/10'
                : 'border-border bg-surface-alt',
            )}
          >
            <span className="text-lg">{mode === 'dark' ? '🌙' : '☀️'}</span>
            <div>
              <p className="text-sm font-medium capitalize">{mode} Mode</p>
              <p className="text-xs text-muted-foreground">Currently active display mode</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            To change your color theme, visit the{' '}
            <Button
              type="button"
              variant="link"
              className="h-auto p-0 text-xs"
              onClick={() => setActiveTab('preferences')}
            >
              Preferences
            </Button>{' '}
            tab.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
