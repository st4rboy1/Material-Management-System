import React, { useState } from 'react';
import { useSnackbar } from 'notistack';
import { Lock, Save, Loader2 } from 'lucide-react';
import api from '../services/api';
import PageHeader from '../components/common/PageHeader';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PasswordPolicyHint from '../components/common/PasswordPolicyHint';
import { usePasswordPolicy } from '../hooks/usePasswordPolicy';

export default function ChangePassword() {
  const { enqueueSnackbar } = useSnackbar();
  const { policy } = usePasswordPolicy();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });

  const handleChange = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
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
    <div>
      <PageHeader title="Change Password" />

      <Card className="max-w-md p-6">
        <div className="flex items-center gap-3 mb-6 text-muted-foreground">
          <Lock className="h-5 w-5" />
          <p className="text-sm">
            Update your account password using the current security policy requirements.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Current Password *</Label>
            <Input
              type="password"
              required
              value={form.current_password}
              onChange={handleChange('current_password')}
              className="mt-1"
            />
          </div>
          <div>
            <Label>New Password *</Label>
            <Input
              type="password"
              required
              minLength={policy.min_length}
              value={form.new_password}
              onChange={handleChange('new_password')}
              className="mt-1"
            />
            <PasswordPolicyHint password={form.new_password} compact />
          </div>
          <div>
            <Label>Confirm New Password *</Label>
            <Input
              type="password"
              required
              minLength={policy.min_length}
              value={form.confirm_password}
              onChange={handleChange('confirm_password')}
              className="mt-1"
            />
          </div>
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Changing...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" /> Change Password
              </>
            )}
          </Button>
        </form>
      </Card>
    </div>
  );
}
