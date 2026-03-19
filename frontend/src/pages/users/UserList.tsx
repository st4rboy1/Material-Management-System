import { useState, useEffect, useCallback } from 'react';
import { useSnackbar } from 'notistack';
import { UserPlus, Ban } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';
import { useAuth } from '../../context/AuthContext';
import { Button } from '@/components/ui/button';
import UserFilters from './components/UserFilters';
import UserTable from './components/UserTable';
import UserFormDialog from './components/UserFormDialog';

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

      <UserFilters
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        roleFilter={roleFilter}
        onRoleFilterChange={(value) => {
          setRoleFilter(value);
          setPage(1);
        }}
        statusFilter={statusFilter}
        onStatusFilterChange={(value) => {
          setStatusFilter(value);
          setPage(1);
        }}
        onClearAll={() => {
          setSearch('');
          setRoleFilter('');
          setStatusFilter('');
          setPage(1);
        }}
      />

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

      <UserTable
        loading={loading}
        users={users}
        selectedIds={selectedIds}
        sortBy={sortBy}
        sortDir={sortDir}
        page={page}
        totalPages={totalPages}
        total={total}
        canManageUser={canManageUser}
        getInitials={getInitials}
        getAvatarUrl={getAvatarUrl}
        onToggleAll={toggleAll}
        onToggleOne={toggleOne}
        onSort={handleSort}
        onViewUser={setViewingUser}
        onEditUser={(user) => handleOpen(user)}
        onToggleStatus={toggleStatus}
        onPageChange={setPage}
      />

      <UserFormDialog
        dialogOpen={dialogOpen}
        onDialogOpenChange={setDialogOpen}
        editing={editing}
        form={form}
        onFormChange={setForm}
        showPassword={showPassword}
        onShowPasswordChange={setShowPassword}
        showConfirm={showConfirm}
        onShowConfirmChange={setShowConfirm}
        roles={roles}
        isAdmin={isAdmin}
        onSave={handleSave}
        viewingUser={viewingUser}
        onViewingUserChange={setViewingUser}
        getAvatarUrl={getAvatarUrl}
      />

      <ConfirmDialog
        open={bulkDeactivateConfirm}
        title={`Deactivate ${selectedIds.size} Users`}
        message={`Deactivate ${selectedIds.size} selected users? They will lose system access.`}
        onConfirm={handleBulkDeactivate}
        onCancel={() => setBulkDeactivateConfirm(false)}
      />
      <PasswordConfirmGate />
    </div>
  );
}
