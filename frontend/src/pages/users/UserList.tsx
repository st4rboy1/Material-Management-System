import { useState, useEffect, useCallback } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlineUserAdd, HiOutlinePencil, HiOutlineBan, HiOutlineCheckCircle, HiOutlineEye, HiOutlineEyeOff, HiOutlineSearch, HiOutlineX } from 'react-icons/hi';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import TableSkeleton from '../../components/common/TableSkeleton';
import clsx from 'clsx';

const roleColors: Record<string, string> = {
  admin: 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400',
  manager: 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400',
  staff: 'bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-400',
};

interface User { id: number; username: string; first_name: string; last_name: string; email: string; role_id?: number; role?: string; is_active: boolean; created_at: string }
interface Role { id: number; name: string }
interface UserForm { first_name: string; last_name: string; email: string; password: string; confirm_password: string; role_id: string | number }

export default function UserList() {
  const { enqueueSnackbar } = useSnackbar();
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState<UserForm>({ first_name: '', last_name: '', email: '', password: '', confirm_password: '', role_id: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const loadUsers = useCallback(async () => {
    try {
      const params: Record<string, any> = { page, limit };
      if (search) params.search = search;
      if (roleFilter) params.role = roleFilter;
      if (statusFilter) params.is_active = statusFilter;
      const res = await api.get('/users', { params });
      setUsers(res.data.data || res.data);
      setTotal(res.data.pagination?.total || res.data.length || 0);
    }
    catch { enqueueSnackbar('Failed to load users', { variant: 'error' }); }
    finally { setLoading(false); }
  }, [page, limit, search, roleFilter, statusFilter, enqueueSnackbar]);

  useEffect(() => { api.get('/users/roles').then(r => setRoles(r.data)).catch(() => { }); }, []);
  useEffect(() => { loadUsers(); }, [loadUsers]);

  const handleOpen = (user: User | null = null) => {
    if (user) { setEditing(user); setForm({ first_name: user.first_name, last_name: user.last_name, email: user.email, password: '', confirm_password: '', role_id: user.role_id || '' }); }
    else { setEditing(null); setForm({ first_name: '', last_name: '', email: '', password: '', confirm_password: '', role_id: '' }); }
    setShowPassword(false);
    setShowConfirm(false);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!editing && form.password !== form.confirm_password) {
      enqueueSnackbar('Passwords do not match', { variant: 'error' });
      return;
    }
    try {
      const { confirm_password, ...rest } = form;
      const payload: any = { ...rest };
      if (!payload.password) delete payload.password;
      // auto-generate username from email if creating
      if (!editing) payload.username = payload.email.split('@')[0];
      if (editing) { await api.put(`/users/${editing.id}`, payload); enqueueSnackbar('User updated', { variant: 'success' }); }
      else { await api.post('/users', payload); enqueueSnackbar('User created', { variant: 'success' }); }
      setDialogOpen(false); loadUsers();
    } catch (err: unknown) {
      const e = err as any;
      const data = e.response?.data;
      const message = data?.details?.length
        ? data.details.map((d: any) => d.message).join(' | ')
        : (data?.error || 'Operation failed');
      enqueueSnackbar(message, { variant: 'error' });
    }
  };

  const toggleStatus = async (user: User) => {
    try { await api.put(`/users/${user.id}`, { is_active: !user.is_active }); enqueueSnackbar(`User ${user.is_active ? 'deactivated' : 'activated'}`, { variant: 'success' }); loadUsers(); }
    catch { enqueueSnackbar('Failed to update status', { variant: 'error' }); }
  };

  const getInitials = (u: User) => `${(u.first_name || '')[0] || ''}${(u.last_name || '')[0] || ''}`.toUpperCase();
  const totalPages = Math.ceil(total / limit);
  const inputClass = "w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm";
  const labelClass = "block text-xs font-medium text-text-secondary mb-1";

  return (
    <div>
      <PageHeader title="User Management" subtitle="Manage system users and roles"
        action={<button onClick={() => handleOpen()} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 text-sm"><HiOutlineUserAdd size={18} /> Add User</button>} />

      {/* Filters */}
      <div className="bg-surface rounded-xl border border-border p-4 mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[180px]">
          <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" size={16} />
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search name or email..." className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
        </div>
        <select value={roleFilter} onChange={e => { setRoleFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
          <option value="">All Roles</option>
          <option value="admin">Admin</option>
          <option value="manager">Manager</option>
          <option value="staff">Staff</option>
        </select>
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
          <option value="">All Statuses</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
        {(search || roleFilter || statusFilter) && (
          <button onClick={() => { setSearch(''); setRoleFilter(''); setStatusFilter(''); setPage(1); }} className="text-xs text-text-secondary hover:text-text-primary flex items-center gap-1">
            <HiOutlineX size={14} /> Clear
          </button>
        )}
      </div>

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt"><tr className="border-b border-border">
            <th className="text-left px-4 py-3 font-semibold">User</th>
            <th className="text-left px-4 py-3 font-semibold">Email</th>
            <th className="text-left px-4 py-3 font-semibold">Role</th>
            <th className="text-left px-4 py-3 font-semibold">Status</th>
            <th className="text-left px-4 py-3 font-semibold">Joined</th>
            <th className="text-right px-4 py-3 font-semibold">Actions</th>
          </tr></thead>
          <tbody>
            {loading && <TableSkeleton columns={6} />}
            {!loading && users.map(user => (
              <tr key={user.id} className="border-b border-border/50 hover:bg-surface-alt/50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-primary-500 text-white flex items-center justify-center text-xs font-medium">{getInitials(user)}</div>
                    <span className="font-medium">{user.first_name} {user.last_name}</span>
                  </div>
                </td>
                <td className="px-4 py-3">{user.email}</td>
                <td className="px-4 py-3"><span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium', roleColors[user.role || ''] || 'bg-gray-100 text-gray-600')}>{user.role || 'staff'}</span></td>
                <td className="px-4 py-3">
                  <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium border', user.is_active ? 'border-success-300 text-success-600 dark:border-success-500/40 dark:text-success-400' : 'border-gray-300 text-gray-500 dark:border-gray-600 dark:text-gray-400')}>{user.is_active ? 'Active' : 'Inactive'}</span>
                </td>
                <td className="px-4 py-3">{new Date(user.created_at).toLocaleDateString()}</td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => handleOpen(user)} className="p-1.5 rounded hover:bg-surface-alt" title="Edit"><HiOutlinePencil size={16} /></button>
                  <button onClick={() => toggleStatus(user)} className={clsx('p-1.5 rounded hover:bg-surface-alt', user.is_active ? 'text-error-500' : 'text-success-500')} title={user.is_active ? 'Deactivate' : 'Activate'}>
                    {user.is_active ? <HiOutlineBan size={16} /> : <HiOutlineCheckCircle size={16} />}
                  </button>
                </td>
              </tr>
            ))}
            {!loading && users.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-text-secondary">No users</td></tr>}
          </tbody>
        </table>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
            <span className="text-text-secondary">Page {page} of {totalPages} ({total} users)</span>
            <div className="flex gap-1">
              <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1 rounded border border-border hover:bg-surface-alt disabled:opacity-40">Prev</button>
              <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="px-3 py-1 rounded border border-border hover:bg-surface-alt disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>

      {/* Dialog */}
      {dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDialogOpen(false)} />
          <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-md mx-4 p-6">
            <h2 className="text-lg font-semibold mb-4">{editing ? 'Edit User' : 'Create User'}</h2>
            <div className="grid grid-cols-2 gap-3">
              <div><label className={labelClass}>First Name *</label><input required value={form.first_name} onChange={e => setForm({ ...form, first_name: e.target.value })} className={inputClass} /></div>
              <div><label className={labelClass}>Last Name *</label><input required value={form.last_name} onChange={e => setForm({ ...form, last_name: e.target.value })} className={inputClass} /></div>
              <div className="col-span-2"><label className={labelClass}>Email *</label><input type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className={inputClass} /></div>
              <div className="col-span-2">
                <label className={labelClass}>{editing ? 'New Password (optional)' : 'Password *'}</label>
                <div className="relative">
                  <input type={showPassword ? 'text' : 'password'} required={!editing} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} className={clsx(inputClass, 'pr-9')} />
                  <button type="button" onClick={() => setShowPassword(v => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary">
                    {showPassword ? <HiOutlineEyeOff size={16} /> : <HiOutlineEye size={16} />}
                  </button>
                </div>
                {!editing && <p className="mt-1 text-[11px] text-text-secondary">Min 8 chars · uppercase · lowercase · number · symbol</p>}
              </div>
              {!editing && (
                <div className="col-span-2">
                  <label className={labelClass}>Confirm Password *</label>
                  <div className="relative">
                    <input type={showConfirm ? 'text' : 'password'} required value={form.confirm_password} onChange={e => setForm({ ...form, confirm_password: e.target.value })} className={clsx(inputClass, 'pr-9', form.confirm_password && form.password !== form.confirm_password ? 'border-error-400 focus:ring-error-400' : '')} />
                    <button type="button" onClick={() => setShowConfirm(v => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary">
                      {showConfirm ? <HiOutlineEyeOff size={16} /> : <HiOutlineEye size={16} />}
                    </button>
                  </div>
                  {form.confirm_password && form.password !== form.confirm_password && (
                    <p className="mt-1 text-[11px] text-error-500">Passwords do not match</p>
                  )}
                </div>
              )}
              <div className="col-span-2"><label className={labelClass}>Role *</label><select required value={form.role_id} onChange={e => setForm({ ...form, role_id: e.target.value })} className={inputClass}><option value="">Select role...</option>{roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setDialogOpen(false)} className="px-4 py-2 rounded-lg border border-border hover:bg-surface-alt text-sm">Cancel</button>
              <button onClick={handleSave} className="px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 text-sm">{editing ? 'Update' : 'Create'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
