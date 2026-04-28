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
  employee_code?: string;
  company_name?: string | null;
  department_name?: string | null;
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
  employee_code: string;
  company_id: string;
  department_id: string;
  password: string;
  confirm_password: string;
  role_id: string | number;
}

interface CompanyOption {
  id: number;
  name: string;
  code: string;
}

interface DepartmentOption {
  id: number;
  name: string;
  code: string;
  company_id?: number | null;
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
  companies: CompanyOption[];
  departments: DepartmentOption[];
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
  companies,
  departments,
  isAdmin,
  onSave,
  viewingUser,
  onViewingUserChange,
  getAvatarUrl,
}: UserFormDialogProps) {
  const filteredDepartments = form.company_id
    ? departments.filter((d) => String(d.company_id || '') === form.company_id)
    : departments;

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
                autoComplete="given-name"
                value={form.first_name}
                onChange={(e) => onFormChange({ ...form, first_name: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs mb-1">Last Name *</Label>
              <Input
                required
                autoComplete="family-name"
                value={form.last_name}
                onChange={(e) => onFormChange({ ...form, last_name: e.target.value })}
              />
            </div>
            <div className="col-span-2">
              <Label className="text-xs mb-1">Email *</Label>
              <Input
                type="email"
                required
                autoComplete="email"
                spellCheck={false}
                value={form.email}
                onChange={(e) => onFormChange({ ...form, email: e.target.value })}
              />
            </div>
            <div className="col-span-2">
              <Label className="text-xs mb-1">Employee Code</Label>
              <Input
                value={form.employee_code}
                onChange={(e) => onFormChange({ ...form, employee_code: e.target.value })}
                placeholder="e.g. EMP-001"
              />
            </div>
            <div className="col-span-2">
              <Label className="text-xs mb-1">Company</Label>
              <select
                title="Select a company"
                value={form.company_id}
                onChange={(e) =>
                  onFormChange({ ...form, company_id: e.target.value, department_id: '' })
                }
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
              >
                <option value="">Select company...</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <Label className="text-xs mb-1">Department</Label>
              <select
                title="Select a department"
                value={form.department_id}
                onChange={(e) => onFormChange({ ...form, department_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                disabled={filteredDepartments.length === 0}
              >
                <option value="">Select department...</option>
                {filteredDepartments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <Label className="text-xs mb-1">
                {editing ? 'New Password (optional)' : 'Password *'}
              </Label>
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  required={!editing}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(e) => onFormChange({ ...form, password: e.target.value })}
                  className="pr-9"
                />
                <button
                  type="button"
                  onClick={() => onShowPasswordChange(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="Toggle password visibility"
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
                    autoComplete="new-password"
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
                    aria-label="Toggle password visibility"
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
                title="Select a role"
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
                    width={64}
                    height={64}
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
