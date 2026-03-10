import { useState, useEffect, useMemo } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineSearch, HiOutlineX, HiOutlineEye, HiOutlineCheck } from 'react-icons/hi';
import SortableHeader from '../../components/common/SortableHeader';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import TableSkeleton from '../../components/common/TableSkeleton';
import clsx from 'clsx';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';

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
interface IssuedMaterial {
  material_id: number; material_name: string; material_sku: string;
  unit: string; total_issued: number; transaction_count: number; last_issued: string;
}
interface DeptRecentTxn {
  id: string; quantity: number; created_at: string;
  material_name?: string; material_sku?: string; unit?: string;
  performer_name?: string; performer_email?: string;
}
interface DeptDetails {
  id: number; name: string; code: string; description?: string;
  is_active: boolean; transaction_count: number;
  issued_materials: IssuedMaterial[];
  recent_transactions: DeptRecentTxn[];
}

export default function DepartmentList() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<Department | null>(null);
  const [form, setForm] = useState<DeptForm>({ name: '', code: '', description: '' });
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [viewId, setViewId] = useState<number | null>(null);
  const [viewDept, setViewDept] = useState<DeptDetails | null>(null);
  const [viewLoading, setViewLoading] = useState(false);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();

  const handleSort = (field: string) => {
    if (sortBy === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortBy(field); setSortDir('asc'); }
  };

  const fetchDepartments = async () => {
    setLoading(true);
    try {
      const res = await api.get('/departments', { params: { limit: 200, show_archived: showArchived ? 'true' : undefined } });
      setDepartments(res.data.data || res.data);
    } catch {
      enqueueSnackbar('Failed to load departments', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDepartments(); }, [showArchived]);

  useEffect(() => {
    if (!viewId) { setViewDept(null); return; }
    setViewLoading(true);
    api.get(`/departments/${viewId}/details`)
      .then(r => setViewDept(r.data))
      .catch(() => { enqueueSnackbar('Failed to load department details', { variant: 'error' }); setViewId(null); })
      .finally(() => setViewLoading(false));
  }, [viewId]);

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
    if (!await confirm()) return;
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

  const handleArchive = async () => {
    if (!await confirm()) return;
    try {
      await api.patch(`/departments/${deleteId}`);
      enqueueSnackbar('Department archived', { variant: 'success' });
      setDeleteId(null);
      fetchDepartments();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(e.response?.data?.error || 'Archive failed', { variant: 'error' });
    }
  };

  const handleToggleStatus = async (dept: Department, newStatus: boolean) => {
    if (!await confirm()) return;
    try {
      await api.put(`/departments/${dept.id}`, { is_active: newStatus });
      enqueueSnackbar(newStatus ? 'Department activated' : 'Department deactivated', { variant: 'success' });
      fetchDepartments();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(e.response?.data?.error || 'Operation failed', { variant: 'error' });
    }
  };

  const handleToggleStatus = async (dept: Department, newStatus: boolean) => {
    if (!await confirm()) return;
    try {
      await api.put(`/departments/${dept.id}`, { is_active: newStatus });
      enqueueSnackbar(newStatus ? 'Department activated' : 'Department deactivated', { variant: 'success' });
      fetchDepartments();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(e.response?.data?.error || 'Operation failed', { variant: 'error' });
    }
  };

  const toggleAll = () => {
    if (selectedIds.size === filtered.length && filtered.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map(d => d.id)));
  };
  const toggleOne = (id: number) => setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const handleBulkArchive = async () => {
    if (!await confirm()) return;
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map(id => api.patch(`/departments/${id}`)));
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) enqueueSnackbar(`${ids.length - failed} archived, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} departments archived`, { variant: 'success' });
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

      <div className="mb-4 flex items-end gap-3">
        <div className="relative flex-1 max-w-xs">
          <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" size={16} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search departments..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
          />
        </div>
        <button onClick={() => { setShowArchived(!showArchived); }} className={clsx('px-3 py-1.5 rounded-full text-sm font-medium border transition', showArchived ? 'bg-surface-alt text-text-secondary border-border' : 'border-border text-text-secondary hover:bg-surface-alt')}>📦 Show Archived</button>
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
              <th className="text-right px-4 py-3 font-semibold">Actions</th>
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
                      <button onClick={() => setViewId(dept.id)} className="p-1.5 rounded hover:bg-surface-alt" title="View details">
                        <HiOutlineEye size={16} />
                      </button>
                      <button onClick={() => openDialog(dept)} className="p-1.5 rounded hover:bg-surface-alt" title="Edit">
                        <HiOutlinePencil size={16} />
                      </button>
                      {selectedIds.size === 0 && hasRole('admin') && (dept.is_active ? <button onClick={() => handleToggleStatus(dept, false)} className="p-1.5 rounded hover:bg-surface-alt text-error-500" title="Deactivate"><HiOutlineTrash size={16} /></button> : <button onClick={() => handleToggleStatus(dept, true)} className="p-1.5 rounded hover:bg-surface-alt text-success-500" title="Activate"><HiOutlineCheck size={16} /></button>)}
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {!loading && filtered.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-text-secondary">No departments found</td></tr>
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
                {editItem ? 'Update Department' : 'Create Department'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteId}
        title="Archive Department"
        message="Are you sure? Departments with linked transactions cannot be archived. They will be archived instead."
        onConfirm={handleArchive}
        onCancel={() => setDeleteId(null)}
      />
      <ConfirmDialog
        open={bulkDeleteConfirm}
        title={`Archive ${selectedIds.size} Departments`}
        message={`Archive ${selectedIds.size} selected departments? Departments with transactions will be archived instead of deleted.`}
        onConfirm={handleBulkArchive}
        onCancel={() => setBulkDeleteConfirm(false)}
      />

      {/* Department View Modal */}
      {viewId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setViewId(null)} />
          <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <div>
                <h2 className="text-base font-semibold">{viewDept?.name || 'Department Details'}</h2>
                <p className="text-xs text-text-secondary">Code: {viewDept?.code}</p>
              </div>
              <button onClick={() => setViewId(null)} className="p-1 rounded hover:bg-surface-alt"><HiOutlineX size={20} /></button>
            </div>

            {viewLoading && (
              <div className="p-8 text-center text-text-secondary text-sm">Loading details...</div>
            )}

            {!viewLoading && viewDept && (
              <div className="p-5 space-y-5 text-sm">
                {/* Header stats */}
                <div className="flex items-center gap-3 flex-wrap">
                  <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium', viewDept.is_active ? 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400' : 'bg-gray-100 text-gray-600')}>
                    {viewDept.is_active ? 'Active' : 'Inactive'}
                  </span>
                  <span className="text-text-secondary">{viewDept.transaction_count} total issue(s)</span>
                  {viewDept.description && <span className="text-text-secondary">{viewDept.description}</span>}
                </div>

                {/* Issued Materials */}
                <div>
                  <h3 className="font-semibold mb-2">Materials Issued to this Department</h3>
                  {viewDept.issued_materials.length === 0 ? (
                    <p className="text-text-secondary">No materials have been issued to this department yet.</p>
                  ) : (
                    <div className="rounded-lg border border-border overflow-hidden">
                      <table className="w-full text-xs">
                        <thead className="bg-surface-alt">
                          <tr className="border-b border-border">
                            <th className="text-left px-3 py-2 font-semibold">Material</th>
                            <th className="text-left px-3 py-2 font-semibold">SKU</th>
                            <th className="text-right px-3 py-2 font-semibold">Total Issued</th>
                            <th className="text-right px-3 py-2 font-semibold">Transactions</th>
                            <th className="text-right px-3 py-2 font-semibold">Last Issued</th>
                          </tr>
                        </thead>
                        <tbody>
                          {viewDept.issued_materials.map((m, i) => (
                            <tr key={i} className="border-b border-border/50 hover:bg-surface-alt/50">
                              <td className="px-3 py-2 font-medium">{m.material_name || '—'}</td>
                              <td className="px-3 py-2 font-mono text-text-secondary">{m.material_sku}</td>
                              <td className="px-3 py-2 text-right">{m.total_issued} {m.unit}</td>
                              <td className="px-3 py-2 text-right">{m.transaction_count}</td>
                              <td className="px-3 py-2 text-right text-text-secondary">{m.last_issued ? new Date(m.last_issued).toLocaleDateString() : '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Recent Transactions */}
                {viewDept.recent_transactions.length > 0 && (
                  <div>
                    <h3 className="font-semibold mb-2">Recent Issue Transactions (last 20)</h3>
                    <div className="rounded-lg border border-border overflow-hidden">
                      <table className="w-full text-xs">
                        <thead className="bg-surface-alt">
                          <tr className="border-b border-border">
                            <th className="text-left px-3 py-2 font-semibold">Material</th>
                            <th className="text-right px-3 py-2 font-semibold">Qty</th>
                            <th className="text-left px-3 py-2 font-semibold">Performed By</th>
                            <th className="text-right px-3 py-2 font-semibold">Date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {viewDept.recent_transactions.map(t => (
                            <tr key={t.id} className="border-b border-border/50 hover:bg-surface-alt/50">
                              <td className="px-3 py-2">{t.material_name || '—'}</td>
                              <td className="px-3 py-2 text-right">{t.quantity} {t.unit}</td>
                              <td className="px-3 py-2">{t.performer_name || t.performer_email || '—'}</td>
                              <td className="px-3 py-2 text-right text-text-secondary">{new Date(t.created_at).toLocaleDateString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      <PasswordConfirmGate />
    </div>
  );
}
