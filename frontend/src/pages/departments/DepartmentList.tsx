import { useState, useEffect, useMemo } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineSearch, HiOutlineX } from 'react-icons/hi';
import SortableHeader from '../../components/common/SortableHeader';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import TableSkeleton from '../../components/common/TableSkeleton';
import clsx from 'clsx';

interface Department {
  id: number;
  name: string;
  code: string;
  description?: string;
  is_active: boolean;
  transaction_count?: number;
  created_at?: string;
  updated_at?: string;
}
interface DeptForm { name: string; code: string; description: string; }

export default function DepartmentList() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<Department | null>(null);
  const [form, setForm] = useState<DeptForm>({ name: '', code: '', description: '' });
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const handleSort = (field: string) => {
    if (sortBy === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortBy(field); setSortDir('asc'); }
  };

  const fetchDepartments = async () => {
    setLoading(true);
    try {
      const res = await api.get('/departments?limit=200&include_inactive=true');
      setDepartments(res.data.data || res.data);
    } catch {
      enqueueSnackbar('Failed to load departments', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDepartments(); }, []);

  const filtered = useMemo(() => {
    let result = departments;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(d =>
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        (d.description && d.description.toLowerCase().includes(q))
      );
    }
    return [...result].sort((a, b) => {
      const aVal = (a as any)[sortBy] ?? '';
      const bVal = (b as any)[sortBy] ?? '';
      const cmp = typeof aVal === 'number' ? aVal - bVal : String(aVal).localeCompare(String(bVal));
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [departments, search, sortBy, sortDir]);

  const openDialog = (item: Department | null = null) => {
    setEditItem(item);
    setForm(item
      ? { name: item.name, code: item.code, description: item.description || '' }
      : { name: '', code: '', description: '' }
    );
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.code.trim()) {
      enqueueSnackbar('Name and code are required', { variant: 'warning' });
      return;
    }
    try {
      if (editItem) {
        await api.put(`/departments/${editItem.id}`, form);
        enqueueSnackbar('Department updated', { variant: 'success' });
      } else {
        await api.post('/departments', form);
        enqueueSnackbar('Department created', { variant: 'success' });
      }
      setDialogOpen(false);
      fetchDepartments();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(e.response?.data?.error || 'Operation failed', { variant: 'error' });
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/departments/${deleteId}`);
      enqueueSnackbar('Department deactivated', { variant: 'success' });
      setDeleteId(null);
      fetchDepartments();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(e.response?.data?.error || 'Delete failed', { variant: 'error' });
    }
  };

  const toggleAll = () => {
    if (selectedIds.size === filtered.length && filtered.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map(d => d.id)));
  };
  const toggleOne = (id: number) => setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const handleBulkDelete = async () => {
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map(id => api.delete(`/departments/${id}`)));
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) enqueueSnackbar(`${ids.length - failed} deactivated, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} departments deactivated`, { variant: 'success' });
    setSelectedIds(new Set()); setBulkDeleteConfirm(false); fetchDepartments();
  };

  const inputClass = 'w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm';
  const labelClass = 'block text-xs font-medium text-text-secondary mb-1';

  return (
    <div>
      <PageHeader
        title="Departments"
        subtitle="Manage departments for tracking material issuance destinations"
        action={hasRole('admin', 'manager') ? (
          <button
            onClick={() => openDialog()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600"
          >
            <HiOutlinePlus size={18} /> Add Department
          </button>
        ) : undefined}
      />

      <div className="mb-4">
        <div className="relative max-w-xs">
          <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" size={16} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search departments..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
          />
        </div>
      </div>

      {selectedIds.size > 0 && hasRole('admin') && (
        <div className="mb-3 flex items-center gap-3 px-4 py-2.5 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded-xl text-sm">
          <span className="font-medium text-error-700 dark:text-error-400">{selectedIds.size} selected</span>
          <button onClick={() => setBulkDeleteConfirm(true)} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-error-500 text-white hover:bg-error-600 text-xs font-medium">
            <HiOutlineTrash size={14} /> Deactivate Selected
          </button>
          <button onClick={() => setSelectedIds(new Set())} className="ml-auto text-xs text-error-600 dark:text-error-400 hover:underline">Clear</button>
        </div>
      )}

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt">
            <tr className="border-b border-border">
              <th className="w-10 px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.size === filtered.length && filtered.length > 0} onChange={toggleAll} /></th>
              <SortableHeader label="Name" field="name" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <SortableHeader label="Code" field="code" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <th className="text-left px-4 py-3 font-semibold">Description</th>
              <SortableHeader label="Issues" field="transaction_count" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} textAlign="center" />
              <SortableHeader label="Status" field="is_active" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              {hasRole('admin', 'manager') && <th className="text-right px-4 py-3 font-semibold">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {loading && <TableSkeleton columns={hasRole('admin', 'manager') ? 7 : 6} />}
            {!loading && filtered.map(dept => (
              <tr key={dept.id} className={clsx('border-b border-border/50 hover:bg-surface-alt/50', selectedIds.has(dept.id) && 'bg-primary-50/50 dark:bg-primary-500/5')}>
                <td className="px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.has(dept.id)} onChange={() => toggleOne(dept.id)} /></td>
                <td className="px-4 py-3 font-medium">{dept.name}</td>
                <td className="px-4 py-3">
                  <span className="font-mono text-xs bg-surface-alt px-2 py-0.5 rounded">{dept.code}</span>
                </td>
                <td className="px-4 py-3 text-text-secondary">{dept.description || '—'}</td>
                <td className="px-4 py-3 text-center">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-surface-alt text-xs font-medium">
                    {dept.transaction_count ?? 0}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={clsx(
                    'inline-block px-2 py-0.5 rounded-full text-xs font-medium',
                    dept.is_active
                      ? 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400'
                      : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400'
                  )}>
                    {dept.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                {hasRole('admin', 'manager') && (
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => openDialog(dept)} className="p-1.5 rounded hover:bg-surface-alt" title="Edit">
                        <HiOutlinePencil size={16} />
                      </button>
                      {selectedIds.size === 0 && hasRole('admin') && (
                        <button onClick={() => setDeleteId(dept.id)} className="p-1.5 rounded hover:bg-surface-alt text-error-500" title="Deactivate">
                          <HiOutlineTrash size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {!loading && filtered.length === 0 && (
              <tr><td colSpan={hasRole('admin', 'manager') ? 7 : 6} className="px-4 py-8 text-center text-text-secondary">No departments found</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Dialog */}
      {dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDialogOpen(false)} />
          <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">{editItem ? 'Edit Department' : 'New Department'}</h2>
              <button onClick={() => setDialogOpen(false)} className="p-1 rounded hover:bg-surface-alt">
                <HiOutlineX size={20} />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className={labelClass}>Name *</label>
                <input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Information Technology"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Code *</label>
                <input
                  value={form.code}
                  onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  placeholder="e.g. IT"
                  maxLength={50}
                  className={inputClass + ' font-mono'}
                />
                <p className="text-xs text-text-secondary mt-1">Short unique identifier (auto-uppercased)</p>
              </div>
              <div>
                <label className={labelClass}>Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                  className={inputClass + ' resize-none'}
                />
              </div>
              {editItem && (
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="dept-active"
                    checked={(form as DeptForm & { is_active?: boolean }).is_active ?? editItem.is_active}
                    onChange={e => setForm({ ...form, ...(e.target.checked ? { is_active: true } : { is_active: false }) })}
                    className="rounded"
                  />
                  <label htmlFor="dept-active" className="text-sm">Active</label>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setDialogOpen(false)} className="px-4 py-2 rounded-lg border border-border hover:bg-surface-alt text-sm">
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!form.name || !form.code}
                className="px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 text-sm"
              >
                {editItem ? 'Save Changes' : 'Create Department'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteId}
        title="Deactivate Department"
        message="Are you sure? Departments with linked transactions cannot be deleted — they will be deactivated instead."
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
      <ConfirmDialog
        open={bulkDeleteConfirm}
        title={`Deactivate ${selectedIds.size} Departments`}
        message={`Deactivate ${selectedIds.size} selected departments? Departments with transactions will be deactivated instead of deleted.`}
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkDeleteConfirm(false)}
      />
    </div>
  );
}
