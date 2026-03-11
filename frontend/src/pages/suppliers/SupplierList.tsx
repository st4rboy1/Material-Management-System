import { useState, useEffect, useCallback } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineEye, HiOutlineSearch, HiStar, HiOutlineX, HiOutlineCheckCircle } from 'react-icons/hi';
import SortableHeader from '../../components/common/SortableHeader';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import TableSkeleton from '../../components/common/TableSkeleton';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import SupplierForm from './SupplierForm';
import clsx from 'clsx';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';

interface Supplier { id:number; name:string; code:string; contact_person?:string; email?:string; phone?:string; city?:string; state?:string; country?:string; address?:string; website?:string; tax_id?:string; payment_terms?:string; rating:string; material_count?:number; is_active?:boolean; notes?:string; created_at?:string; updated_at?:string }
interface Pagination { total:number; page:number; limit:number }
interface SupplierPerformance { total_orders:number; received_orders:number; pending_orders:number; on_time_rate:number|null; avg_lead_days:number|null; total_received_value:number; recent_orders:{ id:string; status:string; total_amount:string; expected_delivery?:string; actual_delivery?:string; on_time?:boolean }[] }

function StarRating({ value }: { value: number }) {
  return (
    <div className="flex gap-0.5">
      {[1,2,3,4,5].map(i => (
        <HiStar key={i} size={16} className={i <= Math.round(value) ? 'text-yellow-400' : 'text-gray-300 dark:text-gray-600'} />
      ))}
    </div>
  );
}

export default function SupplierList() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({ total:0, page:1, limit:20 });
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [deleteId, setDeleteId] = useState<number|null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [viewId, setViewId] = useState<number|null>(null);
  const [viewSupplier, setViewSupplier] = useState<Supplier|null>(null);
  const [supplierPerf, setSupplierPerf] = useState<SupplierPerformance|null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formEditId, setFormEditId] = useState<number|null>(null);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();

  const fetchSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string,any> = { page: pagination.page, limit: pagination.limit, ...(search && { search }), show_archived: showArchived ? 'true' : undefined, sort_by: sortBy, sort_order: sortDir };
      const res = await api.get('/suppliers', { params });
      setSuppliers(res.data.data); setPagination(p => ({...p, total: res.data.pagination.total }));
    } catch { enqueueSnackbar('Failed to load suppliers', { variant:'error' }); }
    finally { setLoading(false); }
  }, [pagination.page, pagination.limit, search, showArchived, sortBy, sortDir, enqueueSnackbar]);

  const handleSort = (field: string) => {
    if (sortBy === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortBy(field); setSortDir('asc'); }
    setPagination(p => ({...p, page: 1}));
  };

  useEffect(() => { fetchSuppliers(); }, [fetchSuppliers]);

  useEffect(() => {
    if (!viewId) { setViewSupplier(null); setSupplierPerf(null); return; }
    api.get(`/suppliers/${viewId}`).then(r => setViewSupplier(r.data)).catch(() => setViewId(null));
    api.get(`/suppliers/${viewId}/performance`).then(r => setSupplierPerf(r.data)).catch(() => setSupplierPerf(null));
  }, [viewId]);

  const handleArchive = async () => {
    if (!await confirm()) return;
    try { await api.patch(`/suppliers/${deleteId}`); enqueueSnackbar('Supplier archived', { variant:'success' }); setDeleteId(null); fetchSuppliers(); }
    catch (err: unknown) { const e = err as any; enqueueSnackbar(e.response?.data?.error || 'Archive failed', { variant:'error' }); }
  };

  const handleRestore = async (id: number) => {
    if (!await confirm()) return;
    try { await api.put(`/suppliers/${id}/restore`); enqueueSnackbar('Supplier restored', { variant:'success' }); fetchSuppliers(); }
    catch (err: unknown) { const e = err as any; enqueueSnackbar(e.response?.data?.error || 'Restore failed', { variant:'error' }); }
  };

  const toggleAll = () => {
    if (selectedIds.size === suppliers.length && suppliers.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(suppliers.map(s => s.id)));
  };
  const toggleOne = (id: number) => setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const handleBulkArchive = async () => {
    if (!await confirm()) return;
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map(id => api.patch(`/suppliers/${id}`)));
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) enqueueSnackbar(`${ids.length - failed} archived, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} suppliers archived`, { variant: 'success' });
    setSelectedIds(new Set()); setBulkDeleteConfirm(false); fetchSuppliers();
  };

  const totalPages = Math.ceil(pagination.total / pagination.limit);

  return (
    <div>
      <PageHeader title="Suppliers" subtitle="Manage vendor and supplier relationships"
        action={hasRole('admin','manager') ? (
          <button onClick={() => { setFormEditId(null); setFormOpen(true); }} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600">
            <HiOutlinePlus size={18} /> Add Supplier
          </button>
        ) : undefined} />

      <div className="bg-surface rounded-xl border border-border p-4 mb-4 flex items-end gap-3">
        <div className="relative flex-1 max-w-sm">
          <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" size={18} />
          <input value={search} onChange={e => { setSearch(e.target.value); setPagination(p=>({...p,page:1})); }}
            placeholder="Search suppliers..." className="w-full pl-10 pr-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm" />
        </div>
        <button onClick={() => { setShowArchived(!showArchived); setPagination(p => ({...p, page: 1})); }} className={clsx('px-3 py-1.5 rounded-full text-sm font-medium border transition', showArchived ? 'bg-surface-alt text-text-secondary border-border' : 'border-border text-text-secondary hover:bg-surface-alt')}>📦 Show Archived</button>
      </div>

      {selectedIds.size > 0 && hasRole('admin') && (
        <div className="mb-3 flex items-center gap-3 px-4 py-2.5 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded-xl text-sm">
          <span className="font-medium text-error-700 dark:text-error-400">{selectedIds.size} selected</span>
          <button onClick={() => setBulkDeleteConfirm(true)} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-error-500 text-white hover:bg-error-600 text-xs font-medium">
            <HiOutlineTrash size={14} /> Delete Selected
          </button>
          <button onClick={() => setSelectedIds(new Set())} className="ml-auto text-xs text-error-600 dark:text-error-400 hover:underline">Clear</button>
        </div>
      )}

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt"><tr className="border-b border-border">
              <th className="w-10 px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.size === suppliers.length && suppliers.length > 0} onChange={toggleAll} /></th>
              <SortableHeader label="Supplier" field="name" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <SortableHeader label="Code" field="code" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <th className="text-left px-4 py-3 font-semibold">Contact</th>
              <th className="text-left px-4 py-3 font-semibold">Location</th>
              <SortableHeader label="Rating" field="rating" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <th className="text-center px-4 py-3 font-semibold">Materials</th>
              <th className="text-left px-4 py-3 font-semibold">Status</th>
              <th className="text-right px-4 py-3 font-semibold">Actions</th>
            </tr></thead>
            <tbody>
              {loading && <TableSkeleton columns={9} />}
              {!loading && suppliers.map(s => (
                <tr key={s.id} className={clsx('border-b border-border/50 hover:bg-surface-alt/50', selectedIds.has(s.id) && 'bg-primary-50/50 dark:bg-primary-500/5')}>
                  <td className="px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.has(s.id)} onChange={() => toggleOne(s.id)} /></td>
                  <td className="px-4 py-3 font-medium">{s.name}</td>
                  <td className="px-4 py-3"><span className="px-2 py-0.5 rounded border border-border text-xs">{s.code}</span></td>
                  <td className="px-4 py-3">
                    {s.contact_person && <div>{s.contact_person}</div>}
                    {s.email && <div className="text-xs text-text-secondary">{s.email}</div>}
                  </td>
                  <td className="px-4 py-3">{[s.city, s.state].filter(Boolean).join(', ') || '\u2014'}</td>
                  <td className="px-4 py-3"><StarRating value={parseFloat(s.rating) || 0} /></td>
                  <td className="px-4 py-3 text-center"><span className="px-2 py-0.5 rounded-full bg-surface-alt text-xs font-medium">{s.material_count || 0}</span></td>
                  <td className="px-4 py-3">
                    <span className={clsx('inline-block px-2 py-0.5 rounded-full text-xs font-medium', s.is_active ? 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400')}>
                      {s.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => setViewId(s.id)} className="p-1.5 rounded hover:bg-surface-alt" title="View"><HiOutlineEye size={16} /></button>
                    {hasRole('admin','manager') && !showArchived && <button onClick={() => { setFormEditId(s.id); setFormOpen(true); }} className="p-1.5 rounded hover:bg-surface-alt" title="Edit"><HiOutlinePencil size={16} /></button>}
                    {selectedIds.size === 0 && hasRole('admin') && !showArchived && <button onClick={() => setDeleteId(s.id)} className="p-1.5 rounded hover:bg-surface-alt text-error-500" title="Delete"><HiOutlineTrash size={16} /></button>}
                    {selectedIds.size === 0 && hasRole('admin') && showArchived && s.is_active === false && <button onClick={() => handleRestore(s.id)} className="p-1.5 rounded hover:bg-surface-alt text-success-500" title="Restore"><HiOutlineCheckCircle size={16} /></button>}
                  </td>
                </tr>
              ))}
              {!loading && suppliers.length === 0 && <tr><td colSpan={9} className="px-4 py-8 text-center text-text-secondary">No suppliers found</td></tr>}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
            <span className="text-text-secondary">Page {pagination.page} of {totalPages} ({pagination.total} items)</span>
            <div className="flex gap-1">
              <button disabled={pagination.page <= 1} onClick={() => setPagination(p=>({...p,page:p.page-1}))} className="px-3 py-1 rounded border border-border hover:bg-surface-alt disabled:opacity-40">Prev</button>
              <button disabled={pagination.page >= totalPages} onClick={() => setPagination(p=>({...p,page:p.page+1}))} className="px-3 py-1 rounded border border-border hover:bg-surface-alt disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>
      <ConfirmDialog open={!!deleteId} title="Archive Supplier" message="This will archive the supplier."
        onConfirm={handleArchive} onCancel={() => setDeleteId(null)} />
      <ConfirmDialog open={bulkDeleteConfirm} title={`Archive ${selectedIds.size} Suppliers`}
        message={`Archive ${selectedIds.size} selected suppliers? They can be restored later.`}
        onConfirm={handleBulkArchive} onCancel={() => setBulkDeleteConfirm(false)} />

      {/* View Modal */}
      {viewId && viewSupplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setViewId(null)} />
          <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <div>
                <h2 className="text-base font-semibold">{viewSupplier.name}</h2>
                <p className="text-xs text-text-secondary">Code: {viewSupplier.code}</p>
              </div>
              <div className="flex items-center gap-2">
                {hasRole('admin','manager') && (
                  <button onClick={() => { setViewId(null); setFormEditId(viewSupplier.id); setFormOpen(true); }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-500 text-white text-sm font-medium hover:bg-primary-600">
                    <HiOutlinePencil size={14} /> Edit
                  </button>
                )}
                <button onClick={() => setViewId(null)} className="p-1 rounded hover:bg-surface-alt"><HiOutlineX size={20} /></button>
              </div>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <div className="flex items-center gap-2">
                <StarRating value={parseFloat(viewSupplier.rating)||0} />
                {viewSupplier.is_active != null && (
                  <span className={viewSupplier.is_active ? 'text-success-600 dark:text-success-400' : 'text-gray-500'}>• {viewSupplier.is_active ? 'Active' : 'Inactive'}</span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[['Contact Person', viewSupplier.contact_person],['Email', viewSupplier.email],['Phone', viewSupplier.phone],['Website', viewSupplier.website],['Tax ID', viewSupplier.tax_id],['Payment Terms', viewSupplier.payment_terms]].map(([label, val]) => (
                  <div key={label as string}><p className="text-xs text-text-secondary">{label}</p><p className="font-medium">{val || '—'}</p></div>
                ))}
              </div>
              {(viewSupplier.address || viewSupplier.city) && (
                <div><p className="text-xs text-text-secondary mb-1">Address</p>
                  <p>{[viewSupplier.address, viewSupplier.city, viewSupplier.state, viewSupplier.country].filter(Boolean).join(', ')}</p>
                </div>
              )}
              {viewSupplier.notes && <div><p className="text-xs text-text-secondary mb-1">Notes</p><p>{viewSupplier.notes}</p></div>}

              {/* Performance analytics */}
              {supplierPerf && (
                <div className="border-t border-border pt-4">
                  <h3 className="font-semibold mb-3">Supplier Performance</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                    <div className="rounded-lg bg-surface-alt p-3 text-center">
                      <p className="text-xl font-bold">{supplierPerf.total_orders}</p>
                      <p className="text-xs text-text-secondary mt-1">Total Orders</p>
                    </div>
                    <div className="rounded-lg bg-surface-alt p-3 text-center">
                      <p className="text-xl font-bold">{supplierPerf.received_orders}</p>
                      <p className="text-xs text-text-secondary mt-1">Received</p>
                    </div>
                    <div className="rounded-lg bg-surface-alt p-3 text-center">
                      <p className={`text-xl font-bold ${supplierPerf.on_time_rate != null && supplierPerf.on_time_rate >= 80 ? 'text-success-500' : supplierPerf.on_time_rate != null ? 'text-warning-500' : ''}`}>
                        {supplierPerf.on_time_rate != null ? `${supplierPerf.on_time_rate}%` : '—'}
                      </p>
                      <p className="text-xs text-text-secondary mt-1">On-Time Rate</p>
                    </div>
                    <div className="rounded-lg bg-surface-alt p-3 text-center">
                      <p className="text-xl font-bold">{supplierPerf.avg_lead_days != null ? `${supplierPerf.avg_lead_days}d` : '—'}</p>
                      <p className="text-xs text-text-secondary mt-1">Avg Lead Time</p>
                    </div>
                  </div>
                  {supplierPerf.recent_orders.length > 0 && (
                    <div className="rounded-lg border border-border overflow-hidden">
                      <div className="px-3 py-2 bg-surface-alt text-xs font-semibold border-b border-border">Recent Orders</div>
                      <table className="w-full text-xs">
                        <thead className="bg-surface-alt">
                          <tr className="border-b border-border">
                            <th className="text-left px-3 py-1.5 font-semibold">Order ID</th>
                            <th className="text-left px-3 py-1.5 font-semibold">Status</th>
                            <th className="text-right px-3 py-1.5 font-semibold">Amount</th>
                            <th className="text-center px-3 py-1.5 font-semibold">On-Time</th>
                          </tr>
                        </thead>
                        <tbody>
                          {supplierPerf.recent_orders.map(o => (
                            <tr key={o.id} className="border-b border-border/50">
                              <td className="px-3 py-1.5 font-mono">{o.id.slice(0,8)}…</td>
                              <td className="px-3 py-1.5">
                                <span className={clsx('px-1.5 py-0.5 rounded-full text-xs font-medium',
                                  o.status === 'received' ? 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400' :
                                  o.status === 'pending' ? 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400' :
                                  'bg-gray-100 text-gray-600 dark:bg-gray-500/20 dark:text-gray-400'
                                )}>{o.status}</span>
                              </td>
                              <td className="px-3 py-1.5 text-right">${parseFloat(o.total_amount).toLocaleString()}</td>
                              <td className="px-3 py-1.5 text-center">
                                {o.on_time == null ? <span className="text-text-secondary">—</span>
                                  : o.on_time ? <span className="text-success-500">✓</span>
                                  : <span className="text-error-500">✗</span>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-xs text-text-secondary">
                {viewSupplier.created_at && <div>Created: {new Date(viewSupplier.created_at).toLocaleString()}</div>}
                {viewSupplier.updated_at && <div>Updated: {new Date(viewSupplier.updated_at).toLocaleString()}</div>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Form Modal */}
      {formOpen && (
        <SupplierForm
          id={formEditId}
          onClose={() => { setFormOpen(false); setFormEditId(null); }}
          onSaved={() => { setFormOpen(false); setFormEditId(null); fetchSuppliers(); }}
        />
      )}
      <PasswordConfirmGate />
    </div>
  );
}
