import { Eye, EyeOff } from 'lucide-react';
import PasswordPolicyHint from '../../../components/common/PasswordPolicyHint';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { formatDate } from '../../../lib/date';

const roleBadgeVariant: Record<string, 'destructive' | 'warning' | 'default'> = {
  admin: 'destructive',
  manager: 'warning',
  staff: 'default',
};

interface UserData {
  id: string;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  avatar_url?: string;
  role_id?: string;
  role?: string;
  is_active: boolean;
  created_at: string;
}

interface Role {
  id: number;
  name: string;
}

interface UserFormData {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  confirm_password: string;
  role_id: string | number;
}

interface UserFormDialogProps {
  dialogOpen: boolean;
  onDialogOpenChange: (open: boolean) => void;
  editing: UserData | null;
  form: UserFormData;
  onFormChange: (form: UserFormData) => void;
  showPassword: boolean;
  onShowPasswordChange: (show: boolean) => void;
  showConfirm: boolean;
  onShowConfirmChange: (show: boolean) => void;
  roles: Role[];
  isAdmin: boolean;
  onSave: () => void;
  // View profile dialog
  viewingUser: UserData | null;
  onViewingUserChange: (user: UserData | null) => void;
  getAvatarUrl: (user: UserData) => string;
}

export default function UserFormDialog({
  dialogOpen,
  onDialogOpenChange,
  editing,
  form,
  onFormChange,
  showPassword,
  onShowPasswordChange,
  showConfirm,
  onShowConfirmChange,
  roles,
  isAdmin,
  onSave,
  viewingUser,
  onViewingUserChange,
  getAvatarUrl,
}: UserFormDialogProps) {
  return (
    <>
      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={onDialogOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit User' : 'Create User'}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs mb-1">First Name *</Label>
              <Input
                required
                value={form.first_name}
                onChange={(e) => onFormChange({ ...form, first_name: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs mb-1">Last Name *</Label>
              <Input
                required
                value={form.last_name}
                onChange={(e) => onFormChange({ ...form, last_name: e.target.value })}
              />
            </div>
            <div className="col-span-2">
              <Label className="text-xs mb-1">Email *</Label>
              <Input
                type="email"
                required
                value={form.email}
                onChange={(e) => onFormChange({ ...form, email: e.target.value })}
              />
            </div>
            <div className="col-span-2">
              <Label className="text-xs mb-1">
                {editing ? 'New Password (optional)' : 'Password *'}
              </Label>
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  required={!editing}
                  value={form.password}
                  onChange={(e) => onFormChange({ ...form, password: e.target.value })}
                  className="pr-9"
                />
                <button
                  type="button"
                  onClick={() => onShowPasswordChange(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {form.password && (editing || !editing) ? (
                <PasswordPolicyHint password={form.password} compact />
              ) : (
                !editing && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Password requirements are shown as you type.
                  </p>
                )
              )}
            </div>
            {(!editing || !!form.password) && (
              <div className="col-span-2">
                <Label className="text-xs mb-1">Confirm Password {editing ? '' : '*'}</Label>
                <div className="relative">
                  <Input
                    type={showConfirm ? 'text' : 'password'}
                    required={!editing}
                    value={form.confirm_password}
                    onChange={(e) => onFormChange({ ...form, confirm_password: e.target.value })}
                    className={cn(
                      'pr-9',
                      form.confirm_password && form.password !== form.confirm_password
                        ? 'border-error-400 focus:ring-error-400'
                        : '',
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => onShowConfirmChange(!showConfirm)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showConfirm ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                {form.confirm_password && form.password !== form.confirm_password && (
                  <p className="mt-1 text-[11px] text-error-500">Passwords do not match</p>
                )}
              </div>
            )}
            <div className="col-span-2">
              <Label className="text-xs mb-1">Role *</Label>
              <select
                required
                value={form.role_id}
                onChange={(e) => onFormChange({ ...form, role_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
              >
                <option value="">Select role...</option>
                {roles
                  .filter((r) => isAdmin || r.name !== 'admin')
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => onDialogOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={onSave}>{editing ? 'Update' : 'Create'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Profile Modal */}
      <Dialog
        open={!!viewingUser}
        onOpenChange={(open) => {
          if (!open) onViewingUserChange(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>User Profile</DialogTitle>
          </DialogHeader>
          {viewingUser && (
            <>
              {/* Avatar */}
              <div className="flex flex-col items-center gap-2">
                {getAvatarUrl(viewingUser) ? (
                  <img
                    src={getAvatarUrl(viewingUser)}
                    alt={`${viewingUser.first_name} ${viewingUser.last_name}`}
                    className="w-16 h-16 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-primary-500 text-white flex items-center justify-center text-xl font-semibold select-none">
                    {`${(viewingUser.first_name || '')[0] || ''}${(viewingUser.last_name || '')[0] || ''}`.toUpperCase()}
                  </div>
                )}
                <p className="text-base font-semibold">
                  {viewingUser.first_name} {viewingUser.last_name}
                </p>
                <Badge variant={roleBadgeVariant[viewingUser.role || ''] || 'default'}>
                  {viewingUser.role || 'staff'}
                </Badge>
              </div>
              <Separator />
              {/* Details */}
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Email</span>
                  <span className="font-medium text-right break-all">{viewingUser.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Status</span>
                  {viewingUser.is_active ? (
                    <Badge variant="success">Active</Badge>
                  ) : (
                    <Badge variant="secondary">Inactive</Badge>
                  )}
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Joined</span>
                  <span className="font-medium">
                    {formatDate(
                      viewingUser.created_at,
                      undefined,
                      { year: 'numeric', month: 'long', day: 'numeric' },
                      '—',
                    )}
                  </span>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => onViewingUserChange(null)}>
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
