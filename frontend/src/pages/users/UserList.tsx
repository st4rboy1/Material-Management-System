import { useState, useEffect, useCallback } from 'react';
import { useSnackbar } from 'notistack';
import { UserPlus, SquarePen, Ban, CheckCircle, Eye, EyeOff, Search, X, User } from 'lucide-react';
import SortableHeader from '../../components/common/SortableHeader';
import PasswordPolicyHint from '../../components/common/PasswordPolicyHint';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import TableSkeleton from '../../components/common/TableSkeleton';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { cn } from '@/lib/utils';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';
import { useAuth } from '../../context/AuthContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { formatDate } from '../../lib/date';

const roleBadgeVariant: Record<string, 'destructive' | 'warning' | 'default'> = {
  admin: 'destructive',
  manager: 'warning',
  staff: 'default',
};

interface User {
  id: string;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  avatar_url?: string;
  employee_code?: string;
  company_id?: number | null;
  company_name?: string | null;
  department_id?: number | null;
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
interface UserForm {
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

export default function UserList() {
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'admin';
  // managers cannot touch admin accounts
  const canManageUser = (target: User) => isAdmin || target.role !== 'admin';
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeactivateConfirm, setBulkDeactivateConfirm] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState<UserForm>({
    first_name: '',
    last_name: '',
    email: '',
    employee_code: '',
    company_id: '',
    department_id: '',
    password: '',
    confirm_password: '',
    role_id: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [viewingUser, setViewingUser] = useState<User | null>(null);

  const loadUsers = useCallback(async () => {
    try {
      const params: Record<string, any> = { page, limit, sort_by: sortBy, sort_order: sortDir };
      if (search) params.search = search;
      if (roleFilter) params.role = roleFilter;
      if (statusFilter) params.is_active = statusFilter;
      const res = await api.get('/users', { params });
      setUsers(res.data.data || res.data);
      setTotal(res.data.pagination?.total || res.data.length || 0);
    } catch {
      enqueueSnackbar('Failed to load users', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, roleFilter, statusFilter, sortBy, sortDir, enqueueSnackbar]);

  const handleSort = (field: string) => {
    if (sortBy === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(field);
      setSortDir('asc');
    }
    setPage(1);
  };

  useEffect(() => {
    api
      .get('/users/roles')
      .then((r) => setRoles(r.data))
      .catch(() => {});

    api
      .get('/companies', { params: { limit: 500 } })
      .then((r) => setCompanies(r.data.data || r.data || []))
      .catch(() => {});

    api
      .get('/departments', { params: { limit: 500 } })
      .then((r) => setDepartments(r.data.data || r.data || []))
      .catch(() => {});
  }, []);
  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleOpen = (user: User | null = null) => {
    if (user) {
      setEditing(user);
      setForm({
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        employee_code: user.employee_code || '',
        company_id: user.company_id ? String(user.company_id) : '',
        department_id: user.department_id ? String(user.department_id) : '',
        password: '',
        confirm_password: '',
        role_id: user.role_id || '',
      });
    } else {
      setEditing(null);
      setForm({
        first_name: '',
        last_name: '',
        email: '',
        employee_code: '',
        company_id: '',
        department_id: '',
        password: '',
        confirm_password: '',
        role_id: '',
      });
    }
    setShowPassword(false);
    setShowConfirm(false);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (form.password && form.password !== form.confirm_password) {
      enqueueSnackbar('Passwords do not match', { variant: 'error' });
      return;
    }
    if (!(await confirm())) return;
    try {
      const { confirm_password, ...rest } = form;
      const payload: any = { ...rest };
      if (!payload.password) delete payload.password;
      if (!isAdmin) delete payload.role_id;
      if (!payload.employee_code) delete payload.employee_code;
      if (payload.company_id) payload.company_id = parseInt(payload.company_id, 10);
      else payload.company_id = null;
      if (payload.department_id) payload.department_id = parseInt(payload.department_id, 10);
      else payload.department_id = null;
      // auto-generate username from email if creating
      if (!editing) payload.username = payload.email.split('@')[0];
      if (editing) {
        await api.put(`/users/${editing.id}`, payload);
        enqueueSnackbar('User updated', { variant: 'success' });
      } else {
        await api.post('/users', payload);
        enqueueSnackbar('User created', { variant: 'success' });
      }
      setDialogOpen(false);
      loadUsers();
    } catch (err: unknown) {
      const e = err as any;
      const data = e.response?.data;
      const message = data?.details?.length
        ? data.details.map((d: any) => d.message).join(' | ')
        : data?.error || 'Operation failed';
      enqueueSnackbar(message, { variant: 'error' });
    }
  };

  const toggleStatus = async (user: User) => {
    if (!(await confirm())) return;
    try {
      await api.put(`/users/${user.id}`, { is_active: !user.is_active });
      enqueueSnackbar(`User ${user.is_active ? 'deactivated' : 'activated'}`, {
        variant: 'success',
      });
      loadUsers();
    } catch {
      enqueueSnackbar('Failed to update status', { variant: 'error' });
    }
  };

  const toggleAll = () => {
    const selectable = users.filter((u) => canManageUser(u));
    if (selectedIds.size === selectable.length && selectable.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(selectable.map((u) => String(u.id))));
  };
  const toggleOne = (id: string) =>
    setSelectedIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) {
        n.delete(id);
      } else {
        n.add(id);
      }
      return n;
    });
  const handleBulkDeactivate = async () => {
    if (!(await confirm())) return;
    const ids = [...selectedIds];
    const results = await Promise.allSettled(
      ids.map((id) => api.put(`/users/${id}`, { is_active: false })),
    );
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed)
      enqueueSnackbar(`${ids.length - failed} deactivated, ${failed} failed`, {
        variant: 'warning',
      });
    else enqueueSnackbar(`${ids.length} users deactivated`, { variant: 'success' });
    setSelectedIds(new Set());
    setBulkDeactivateConfirm(false);
    loadUsers();
  };

  const getInitials = (u: User) =>
    `${(u.first_name || '')[0] || ''}${(u.last_name || '')[0] || ''}`.toUpperCase();
  const getAvatarUrl = (u: User) =>
    u.avatar_url || (u.id ? localStorage.getItem(`user_${u.id}_avatar`) || '' : '');
  const totalPages = Math.ceil(total / limit);
  const filteredDepartments = form.company_id
    ? departments.filter((d) => String(d.company_id || '') === form.company_id)
    : departments;

  return (
    <div>
      <PageHeader
        title="User Management"
        subtitle="Manage system users and roles"
        action={
          <Button onClick={() => handleOpen()}>
            <UserPlus className="size-4" /> Add User
          </Button>
        }
      />

      {/* Filters */}
      <Card className="p-4 mb-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name or email..."
              className="pl-9"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">All Roles</option>
            <option value="admin">Admin</option>
            <option value="manager">Manager</option>
            <option value="staff">Staff</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">All Statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
          {(search || roleFilter || statusFilter) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setRoleFilter('');
                setStatusFilter('');
                setPage(1);
              }}
            >
              <X className="size-3.5" /> Clear
            </Button>
          )}
        </div>
      </Card>

      {selectedIds.size > 0 && (
        <div className="mb-3 flex items-center gap-3 px-4 py-2.5 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded-xl text-sm">
          <span className="font-medium text-error-700 dark:text-error-400">
            {selectedIds.size} selected
          </span>
          <Button variant="destructive" size="sm" onClick={() => setBulkDeactivateConfirm(true)}>
            <Ban className="size-3.5" /> Deactivate Selected
          </Button>
          <button
            onClick={() => setSelectedIds(new Set())}
            className="ml-auto text-xs text-error-600 dark:text-error-400 hover:underline"
          >
            Clear
          </button>
        </div>
      )}

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt">
            <tr className="border-b border-border">
              <th className="w-10 px-3 py-3">
                <input
                  type="checkbox"
                  className="rounded border-border cursor-pointer"
                  checked={
                    selectedIds.size === users.filter((u) => canManageUser(u)).length &&
                    users.filter((u) => canManageUser(u)).length > 0
                  }
                  onChange={toggleAll}
                />
              </th>
              <SortableHeader
                label="User"
                field="first_name"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Email"
                field="email"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <th className="text-left px-4 py-3 font-semibold">Role</th>
              <th className="text-left px-4 py-3 font-semibold">Company</th>
              <th className="text-left px-4 py-3 font-semibold">Department</th>
              <th className="text-left px-4 py-3 font-semibold">Status</th>
              <SortableHeader
                label="Joined"
                field="created_at"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <th className="text-right px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && <TableSkeleton columns={9} />}
            {!loading &&
              users.map((user) => (
                <tr
                  key={user.id}
                  className={cn(
                    'border-b border-border/50 hover:bg-surface-alt/50',
                    selectedIds.has(String(user.id)) && 'bg-primary-50/50 dark:bg-primary-500/5',
                  )}
                >
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      className="rounded border-border cursor-pointer disabled:opacity-30"
                      checked={selectedIds.has(String(user.id))}
                      disabled={!canManageUser(user)}
                      onChange={() => canManageUser(user) && toggleOne(String(user.id))}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      {getAvatarUrl(user) ? (
                        <img
                          src={getAvatarUrl(user)}
                          alt={`${user.first_name} ${user.last_name}`}
                          className="w-8 h-8 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-primary-500 text-white flex items-center justify-center text-xs font-medium">
                          {getInitials(user)}
                        </div>
                      )}
                      <span className="font-medium">
                        {user.first_name} {user.last_name}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">{user.email}</td>
                  <td className="px-4 py-3">
                    <Badge variant={roleBadgeVariant[user.role || ''] || 'default'}>
                      {user.role || 'staff'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{user.company_name || '—'}</td>
                  <td className="px-4 py-3 text-muted-foreground">{user.department_name || '—'}</td>
                  <td className="px-4 py-3">
                    {user.is_active ? (
                      <Badge variant="success">Active</Badge>
                    ) : (
                      <Badge variant="secondary">Inactive</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {formatDate(user.created_at, undefined, undefined, '—')}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setViewingUser(user)}
                      title="View Profile"
                    >
                      <User className="size-4" />
                    </Button>
                    {canManageUser(user) && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleOpen(user)}
                        title="Edit"
                      >
                        <SquarePen className="size-4" />
                      </Button>
                    )}
                    {selectedIds.size === 0 && canManageUser(user) && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => toggleStatus(user)}
                        className={cn(user.is_active ? 'text-error-500' : 'text-success-500')}
                        title={user.is_active ? 'Deactivate' : 'Activate'}
                      >
                        {user.is_active ? (
                          <Ban className="size-4" />
                        ) : (
                          <CheckCircle className="size-4" />
                        )}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            {!loading && users.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                  No users
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
            <span className="text-muted-foreground">
              Page {page} of {totalPages} ({total} users)
            </span>
            <div className="flex gap-1">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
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
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs mb-1">Last Name *</Label>
              <Input
                required
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              />
            </div>
            <div className="col-span-2">
              <Label className="text-xs mb-1">Email *</Label>
              <Input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="col-span-2">
              <Label className="text-xs mb-1">Employee Code</Label>
              <Input
                value={form.employee_code}
                onChange={(e) => setForm({ ...form, employee_code: e.target.value })}
                placeholder="e.g. EMP-001"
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
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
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
                    onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                    className={cn(
                      'pr-9',
                      form.confirm_password && form.password !== form.confirm_password
                        ? 'border-error-400 focus:ring-error-400'
                        : '',
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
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
              <Label className="text-xs mb-1">Company</Label>
              <select
                value={form.company_id}
                onChange={(e) =>
                  setForm({ ...form, company_id: e.target.value, department_id: '' })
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
                value={form.department_id}
                onChange={(e) => setForm({ ...form, department_id: e.target.value })}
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
              <Label className="text-xs mb-1">Role *</Label>
              <select
                required
                value={form.role_id}
                onChange={(e) => setForm({ ...form, role_id: e.target.value })}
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
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave}>{editing ? 'Update' : 'Create'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={bulkDeactivateConfirm}
        title={`Deactivate ${selectedIds.size} Users`}
        message={`Deactivate ${selectedIds.size} selected users? They will lose system access.`}
        onConfirm={handleBulkDeactivate}
        onCancel={() => setBulkDeactivateConfirm(false)}
      />
      <PasswordConfirmGate />

      {/* View Profile Modal */}
      <Dialog
        open={!!viewingUser}
        onOpenChange={(open) => {
          if (!open) setViewingUser(null);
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
                  <span className="text-muted-foreground">Employee Code</span>
                  <span className="font-medium">{viewingUser.employee_code || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Company</span>
                  <span className="font-medium text-right">{viewingUser.company_name || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Department</span>
                  <span className="font-medium text-right">{viewingUser.department_name || '—'}</span>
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
                <Button variant="outline" onClick={() => setViewingUser(null)}>
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
