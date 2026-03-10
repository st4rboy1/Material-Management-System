import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineSearch, HiOutlineEye, HiOutlineX, HiOutlineCheck } from 'react-icons/hi';
import SortableHeader from '../../components/common/SortableHeader';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import TableSkeleton from '../../components/common/TableSkeleton';
import clsx from 'clsx';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';

interface Warehouse {
  id: number; name: string; code: string; address?: string; city?: string; state?: string; country?: string;
  manager_id?: string; manager_name?: string; is_active: boolean; capacity?: number; created_at?: string; updated_at?: string;
}
interface WarehouseMaterial {
  id: number; name: string; sku: string; barcode?: string;
  quantity: number; minimum_stock: number; unit: string; unit_price: number;
  warehouse_location?: string; is_low_stock: boolean;
  category_name?: string; supplier_name?: string;
}
interface WarehouseDetails extends Warehouse {
  materials: WarehouseMaterial[];
  total_items: number;
  low_stock_count: number;
}
interface UserOption { id: string; first_name: string; last_name: string; }
interface WarehouseForm {
  name: string; code: string; address: string; city: string; state: string; country: string;
  manager_id: string; capacity: string;
}
const emptyForm: WarehouseForm = { name: '', code: '', address: '', city: '', state: '', country: 'Philippines', manager_id: '', capacity: '' };

export default function WarehouseList() {
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Warehouse | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [form, setForm] = useState<WarehouseForm>(emptyForm);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [viewId, setViewId] = useState<number | null>(null);
  const [viewWh, setViewWh] = useState<WarehouseDetails | null>(null);

  const handleSort = (field: string) => {
    if (sortBy === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortBy(field); setSortDir('asc'); }
  };

  const filtered = useMemo(() => {
    let result = warehouses;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(w => w.name.toLowerCase().includes(q) || w.code.toLowerCase().includes(q) || (w.manager_name && w.manager_name.toLowerCase().includes(q)));
    }
    return [...result].sort((a, b) => {
      const aVal = (a as any)[sortBy] ?? '';
      const bVal = (b as any)[sortBy] ?? '';
      const cmp = typeof aVal === 'number' ? aVal - bVal : String(aVal).localeCompare(String(bVal));
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [warehouses, search, sortBy, sortDir]);

  const loadWarehouses = useCallback(async () => {
    try { const res = await api.get('/warehouses', { params: { show_archived: showArchived ? 'true' : undefined } }); setWarehouses(res.data.data || res.data); }
    catch { enqueueSnackbar('Failed to load warehouses', { variant: 'error' }); }
    finally { setLoading(false); }
  }, [showArchived, enqueueSnackbar]);

  const loadUsers = useCallback(async () => {
    try { const res = await api.get('/users'); setUsers(res.data.data || res.data); }
    catch { /* silent */ }
  }, []);

  useEffect(() => { loadWarehouses(); loadUsers(); }, [loadWarehouses, loadUsers]);

  useEffect(() => {
    if (!viewId) { setViewWh(null); return; }
    api.get(`/warehouses/${viewId}/materials`).then(r => setViewWh(r.data)).catch(() => setViewId(null));
  }, [viewId]);

  const handleOpen = (wh: Warehouse | null = null) => {
    if (wh) { setEditing(wh); setForm({ name: wh.name, code: wh.code || '', address: wh.address || '', city: wh.city || '', state: wh.state || '', country: wh.country || 'Philippines', manager_id: wh.manager_id ? String(wh.manager_id) : '', capacity: wh.capacity ? String(wh.capacity) : '' }); }
    else { setEditing(null); setForm(emptyForm); }
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!await confirm()) return;
    try {
      const payload = { ...form, manager_id: form.manager_id || undefined, capacity: form.capacity ? parseInt(form.capacity) : undefined };
      if (editing) { await api.put(`/warehouses/${editing.id}`, payload); enqueueSnackbar('Warehouse updated', { variant: 'success' }); }
      else { await api.post('/warehouses', payload); enqueueSnackbar('Warehouse created', { variant: 'success' }); }
      setDialogOpen(false); loadWarehouses();
    } catch (err: unknown) { const e = err as any; enqueueSnackbar(e.response?.data?.error || 'Operation failed', { variant: 'error' }); }
  };

  const handleArchive = async () => {
    if (!await confirm()) return;
    try { await api.patch(`/warehouses/${deleteTarget!.id}`); enqueueSnackbar('Warehouse archived', { variant: 'success' }); setDeleteTarget(null); loadWarehouses(); }
    catch (err: unknown) { const e = err as any; enqueueSnackbar(e.response?.data?.error || 'Archive failed', { variant: 'error' }); }
  };

  const handleToggleStatus = async (wh: Warehouse, newStatus: boolean) => {
    if (!await confirm()) return;
    try {
      await api.put(`/warehouses/${wh.id}`, { is_active: newStatus });
      enqueueSnackbar(newStatus ? 'Warehouse activated' : 'Warehouse deactivated', { variant: 'success' });
      loadWarehouses();
    } catch (err: unknown) {
      const e = err as any;
      enqueueSnackbar(e.response?.data?.error || 'Operation failed', { variant: 'error' });
    }
  };

  const handleToggleStatus = async (wh: Warehouse, newStatus: boolean) => {
    if (!await confirm()) return;
    try {
      await api.put(`/warehouses/${wh.id}`, { is_active: newStatus });
      enqueueSnackbar(newStatus ? 'Warehouse activated' : 'Warehouse deactivated', { variant: 'success' });
      loadWarehouses();
    } catch (err: unknown) {
      const e = err as any;
      enqueueSnackbar(e.response?.data?.error || 'Operation failed', { variant: 'error' });
    }
  };

  const toggleAll = () => {
    if (selectedIds.size === filtered.length && filtered.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map(w => w.id)));
  };
  const toggleOne = (id: number) => setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const handleBulkArchive = async () => {
    if (!await confirm()) return;
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map(id => api.patch(`/warehouses/${id}`)));
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) enqueueSnackbar(`${ids.length - failed} archived, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} warehouses archived`, { variant: 'success' });
    setSelectedIds(new Set()); setBulkDeleteConfirm(false); loadWarehouses();
  };

  const canEdit = hasRole('admin', 'manager');
  const inputClass = "w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm";
  const labelClass = "block text-xs font-medium text-text-secondary mb-1";

  return (
    <div>
      <PageHeader title="Warehouses" subtitle="Configure storage locations and capacity"
        action={canEdit ? <button onClick={() => handleOpen()} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 text-sm"><HiOutlinePlus size={18} /> Add Warehouse</button> : undefined} />

      <div className="mb-4 flex items-end gap-3">
        <div className="relative flex-1 max-w-xs">
          <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" size={16} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search warehouses..." className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm" />
        </div>
        <button onClick={() => { setShowArchived(!showArchived); }} className={clsx('px-3 py-1.5 rounded-full text-sm font-medium border transition', showArchived ? 'bg-surface-alt text-text-secondary border-border' : 'border-border text-text-secondary hover:bg-surface-alt')}>📦 Show Archived</button>
      </div>

      {selectedIds.size > 0 && canEdit && (
        <div className="mb-3 flex items-center gap-3 px-4 py-2.5 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded-xl text-sm">
          <span className="font-medium text-error-700 dark:text-error-400">{selectedIds.size} selected</span>
          <button onClick={() => setBulkDeleteConfirm(true)} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-error-500 text-white hover:bg-error-600 text-xs font-medium">
            <HiOutlineTrash size={14} /> Delete Selected
          </button>
          <button onClick={() => setSelectedIds(new Set())} className="ml-auto text-xs text-error-600 dark:text-error-400 hover:underline">Clear</button>
        </div>
      )}

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt"><tr className="border-b border-border">
            <th className="w-10 px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.size === filtered.length && filtered.length > 0} onChange={toggleAll} /></th>
            <SortableHeader label="Name" field="name" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
            <SortableHeader label="Code" field="code" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
            <th className="text-left px-4 py-3 font-semibold">Location</th>
            <th className="text-left px-4 py-3 font-semibold">Manager</th>
            <SortableHeader label="Status" field="is_active" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
            <th className="text-right px-4 py-3 font-semibold">Actions</th>
          </tr></thead>
          <tbody>
            {loading && <TableSkeleton columns={7} />}
            {!loading && filtered.map(wh => (
              <tr key={wh.id} className={clsx('border-b border-border/50 hover:bg-surface-alt/50', selectedIds.has(wh.id) && 'bg-primary-50/50 dark:bg-primary-500/5')}>
                <td className="px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.has(wh.id)} onChange={() => toggleOne(wh.id)} /></td>
                <td className="px-4 py-3 font-medium">{wh.name}</td>
                <td className="px-4 py-3"><span className="px-2 py-0.5 rounded border border-border text-xs">{wh.code}</span></td>
                <td className="px-4 py-3">{[wh.city, wh.state, wh.country].filter(Boolean).join(', ') || '\u2014'}</td>
                <td className="px-4 py-3">{wh.manager_name || '\u2014'}</td>
                <td className="px-4 py-3">
                  <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium', wh.is_active ? 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400')}>{wh.is_active ? 'Active' : 'Inactive'}</span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-1">
                    <button onClick={() => setViewId(wh.id)} className="p-1.5 rounded hover:bg-surface-alt" title="View"><HiOutlineEye size={16} /></button>
                    {canEdit && <button onClick={() => handleOpen(wh)} className="p-1.5 rounded hover:bg-surface-alt" title="Edit"><HiOutlinePencil size={16} /></button>}
                    {selectedIds.size === 0 && canEdit && (wh.is_active ? <button onClick={() => handleToggleStatus(wh, false)} className="p-1.5 rounded hover:bg-surface-alt text-error-500" title="Deactivate"><HiOutlineTrash size={16} /></button> : <button onClick={() => handleToggleStatus(wh, true)} className="p-1.5 rounded hover:bg-surface-alt text-success-500" title="Activate"><HiOutlineCheck size={16} /></button>)}
                  </div>
                </td>
              </tr>
            ))}
            {!loading && filtered.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-text-secondary">No warehouses found</td></tr>}
          </tbody>
        </table>
      </div>

      {/* Dialog */}
      {dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDialogOpen(false)} />
          <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-lg mx-4 p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">{editing ? 'Edit Warehouse' : 'Add Warehouse'}</h2>
              <button onClick={() => setDialogOpen(false)} className="p-1 rounded hover:bg-surface-alt"><HiOutlineX size={20} /></button>
            </div>
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-8"><label className={labelClass}>Name *</label><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={inputClass} /></div>
              <div className="col-span-4"><label className={labelClass}>Code *</label><input value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} className={inputClass} /></div>
              <div className="col-span-12"><label className={labelClass}>Address</label><input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} className={inputClass} /></div>
              <div className="col-span-4"><label className={labelClass}>City</label><input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} className={inputClass} /></div>
              <div className="col-span-4"><label className={labelClass}>State / Region</label><input value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} className={inputClass} /></div>
              <div className="col-span-4"><label className={labelClass}>Country</label><input value={form.country} onChange={e => setForm({ ...form, country: e.target.value })} className={inputClass} /></div>
              <div className="col-span-6">
                <label className={labelClass}>Capacity <span className="text-text-secondary font-normal">(max items)</span></label>
                <input type="number" min={0} value={form.capacity} onChange={e => setForm({ ...form, capacity: e.target.value })} placeholder="e.g. 500" className={inputClass} />
              </div>
              <div className="col-span-6"></div>
              <div className="col-span-12"><p className="text-xs font-medium text-text-secondary mt-2">Manager</p></div>
              <div className="col-span-12"><label className={labelClass}>Assign Manager</label><select value={form.manager_id} onChange={e => setForm({ ...form, manager_id: e.target.value })} className={inputClass}><option value="">— None —</option>{users.map(u => <option key={u.id} value={u.id}>{u.first_name} {u.last_name}</option>)}</select></div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setDialogOpen(false)} className="px-4 py-2 rounded-lg border border-border hover:bg-surface-alt text-sm">Cancel</button>
              <button onClick={handleSave} disabled={!form.name || !form.code} className="px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 text-sm">{editing ? 'Update' : 'Create'}</button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog open={!!deleteTarget} title="Archive Warehouse"
        message={`Archive "${deleteTarget?.name}"? Materials in this warehouse will be preserved.`}
        onConfirm={handleArchive} onCancel={() => setDeleteTarget(null)} />
      <ConfirmDialog open={bulkDeleteConfirm} title={`Archive ${selectedIds.size} Warehouses`}
        message={`Archive ${selectedIds.size} selected warehouses? Materials inside them will be preserved.`}
        onConfirm={handleBulkArchive} onCancel={() => setBulkDeleteConfirm(false)} />

      {/* View Modal */}
      {viewId && viewWh && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setViewId(null)} />
          <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <div>
                <h2 className="text-base font-semibold">{viewWh.name}</h2>
                <p className="text-xs text-text-secondary">Code: {viewWh.code} {viewWh.city ? `• ${viewWh.city}` : ''}</p>
              </div>
              <div className="flex items-center gap-2">
                {canEdit && (
                  <button onClick={() => { setViewId(null); handleOpen(viewWh); }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-500 text-white text-sm font-medium hover:bg-primary-600">
                    <HiOutlinePencil size={14} /> Edit
                  </button>
                )}
                <button onClick={() => setViewId(null)} className="p-1 rounded hover:bg-surface-alt"><HiOutlineX size={20} /></button>
              </div>
            </div>
            <div className="p-5 space-y-5 text-sm">
              {/* Stats row */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg bg-surface-alt p-3 text-center">
                  <p className="text-2xl font-bold">{viewWh.total_items}</p>
                  <p className="text-xs text-text-secondary mt-1">Total Materials</p>
                </div>
                <div className="rounded-lg bg-surface-alt p-3 text-center">
                  <p className={`text-2xl font-bold ${viewWh.low_stock_count > 0 ? 'text-warning-500' : ''}`}>{viewWh.low_stock_count}</p>
                  <p className="text-xs text-text-secondary mt-1">Low Stock</p>
                </div>
                <div className="rounded-lg bg-surface-alt p-3 text-center">
                  <p className="text-2xl font-bold">{viewWh.manager_name ? viewWh.manager_name.split(' ')[0] : '—'}</p>
                  <p className="text-xs text-text-secondary mt-1">Manager</p>
                </div>
              </div>

              {/* Capacity utilization */}
              {viewWh.capacity != null && viewWh.capacity > 0 && (() => {
                const pct = Math.min(100, Math.round((viewWh.total_items / viewWh.capacity) * 100));
                const color = pct >= 90 ? 'bg-error-500' : pct >= 70 ? 'bg-warning-500' : 'bg-success-500';
                return (
                  <div className="rounded-lg bg-surface-alt p-3">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="font-medium">Capacity Utilization</span>
                      <span className="text-text-secondary">{viewWh.total_items} / {viewWh.capacity} items ({pct}%)</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-surface overflow-hidden">
                      <div className={`h-2.5 rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
                    </div>
                    {pct >= 90 && <p className="text-xs text-error-500 mt-1">⚠ Near capacity — consider redistributing stock</p>}
                  </div>
                );
              })()}

              {/* Materials Table */}
              <div>
                <h3 className="font-semibold mb-2">Materials in this Warehouse</h3>
                {viewWh.materials.length === 0 ? (
                  <p className="text-text-secondary">No materials stored in this warehouse.</p>
                ) : (
                  <div className="rounded-lg border border-border overflow-hidden">
                    <table className="w-full text-xs">
                      <thead className="bg-surface-alt">
                        <tr className="border-b border-border">
                          <th className="text-left px-3 py-2 font-semibold">Material</th>
                          <th className="text-left px-3 py-2 font-semibold">SKU</th>
                          <th className="text-left px-3 py-2 font-semibold">Category</th>
                          <th className="text-right px-3 py-2 font-semibold">Stock</th>
                          <th className="text-right px-3 py-2 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {viewWh.materials.map(m => (
                          <tr key={m.id} className="border-b border-border/50 hover:bg-surface-alt/50">
                            <td className="px-3 py-2 font-medium">
                              {m.name}
                              {m.warehouse_location && <span className="ml-1 text-text-secondary">({m.warehouse_location})</span>}
                            </td>
                            <td className="px-3 py-2 font-mono text-text-secondary">{m.sku}</td>
                            <td className="px-3 py-2 text-text-secondary">{m.category_name || '—'}</td>
                            <td className="px-3 py-2 text-right">{m.quantity} {m.unit}</td>
                            <td className="px-3 py-2 text-right">
                              {m.is_low_stock
                                ? <span className="px-1.5 py-0.5 rounded-full bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400">Low</span>
                                : <span className="px-1.5 py-0.5 rounded-full bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400">OK</span>
                              }
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      <PasswordConfirmGate />
    </div>
  );
}
