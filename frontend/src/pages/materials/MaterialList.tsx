import { useState, useEffect, useCallback } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineEye, HiOutlineExclamation, HiOutlineDownload, HiOutlineSearch, HiOutlineX } from 'react-icons/hi';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import TableSkeleton from '../../components/common/TableSkeleton';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import MaterialForm from './MaterialForm';
import clsx from 'clsx';

interface Material { id: number; name: string; sku: string; category_name?: string; supplier_name?: string; warehouse_name?: string; quantity: number; unit: string; unit_price: string; is_low_stock: boolean }
interface MaterialDetail extends Material { description?: string; barcode?: string; minimum_stock?: number; maximum_stock?: number; reorder_point?: number; warehouse_location?: string; category_id?: number; supplier_id?: number; warehouse_id?: number; created_at?: string; updated_at?: string }
interface Pagination { total: number; page: number; limit: number }

export default function MaterialList() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 20 });
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [lowStockFilter, setLowStockFilter] = useState(false);
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('desc');
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [viewId, setViewId] = useState<number | null>(null);
  const [viewMaterial, setViewMaterial] = useState<MaterialDetail | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formEditId, setFormEditId] = useState<number | null>(null);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page: pagination.page, limit: pagination.limit, sort_by: sortBy, sort_order: sortOrder };
      if (search) params.search = search;
      if (categoryFilter) params.category_id = categoryFilter;
      if (lowStockFilter) params.low_stock = 'true';
      const res = await api.get('/materials', { params });
      setMaterials(res.data.data);
      setPagination(p => ({ ...p, total: res.data.pagination.total }));
    } catch { enqueueSnackbar('Failed to load materials', { variant: 'error' }); }
    finally { setLoading(false); }
  }, [pagination.page, pagination.limit, search, categoryFilter, lowStockFilter, sortBy, sortOrder, enqueueSnackbar]);

  useEffect(() => { fetchMaterials(); }, [fetchMaterials]);
  useEffect(() => { api.get('/categories').then(r => setCategories(r.data)).catch(() => { }); }, []);
  useEffect(() => {
    if (!viewId) { setViewMaterial(null); return; }
    api.get(`/materials/${viewId}`).then(r => setViewMaterial(r.data)).catch(() => setViewId(null));
  }, [viewId]);

  const handleDelete = async () => {
    if (!deleteId) return;
    try { await api.delete(`/materials/${deleteId}`); enqueueSnackbar('Material deleted', { variant: 'success' }); fetchMaterials(); }
    catch { enqueueSnackbar('Delete failed', { variant: 'error' }); }
    finally { setDeleteId(null); }
  };

  const toggleAll = () => {
    if (selectedIds.size === materials.length && materials.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(materials.map(m => m.id)));
  };
  const toggleOne = (id: number) => setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const handleBulkDelete = async () => {
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map(id => api.delete(`/materials/${id}`)));
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) enqueueSnackbar(`${ids.length - failed} deleted, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} materials deleted`, { variant: 'success' });
    setSelectedIds(new Set()); setBulkDeleteConfirm(false); fetchMaterials();
  };

  const handleExport = async (fmt: string) => {
    try {
      const res = await api.get(`/export/materials/${fmt}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a'); a.href = url;
      a.download = `materials.${fmt === 'excel' ? 'xlsx' : 'csv'}`;
      a.click(); window.URL.revokeObjectURL(url);
    } catch { enqueueSnackbar('Export failed', { variant: 'error' }); }
  };

  const totalPages = Math.ceil(pagination.total / pagination.limit);

  return (
    <div>
      <PageHeader title="Materials" subtitle="Track and manage your inventory items"
        action={hasRole('admin', 'manager') ? (
          <button onClick={() => { setFormEditId(null); setFormOpen(true); }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600">
            <HiOutlinePlus size={18} /> Add Material
          </button>
        ) : undefined} />

      {/* Filters */}
      <div className="bg-surface rounded-xl border border-border p-4 mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" size={18} />
          <input value={search} onChange={e => { setSearch(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
            placeholder="Search materials..." className="w-full pl-10 pr-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm" />
        </div>
        <select value={categoryFilter} onChange={e => { setCategoryFilter(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
          className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
          <option value="">All Categories</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button onClick={() => { setLowStockFilter(!lowStockFilter); setPagination(p => ({ ...p, page: 1 })); }}
          className={clsx('px-3 py-1.5 rounded-full text-sm font-medium border transition',
            lowStockFilter ? 'bg-warning-500 text-white border-warning-500' : 'border-border text-text-secondary hover:bg-surface-alt')}>
          ⚠️ Low Stock
        </button>
        <select value={sortBy} onChange={e => { setSortBy(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
          className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
          <option value="created_at">Date Added</option>
          <option value="name">Name</option>
          <option value="sku">SKU</option>
          <option value="quantity">Quantity</option>
          <option value="unit_price">Price</option>
        </select>
        <select value={sortOrder} onChange={e => { setSortOrder(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
          className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
          <option value="desc">↓ Desc</option>
          <option value="asc">↑ Asc</option>
        </select>
        <button onClick={() => handleExport('excel')} className="p-2 rounded-lg border border-border hover:bg-surface-alt" title="Export Excel">
          <HiOutlineDownload size={18} />
        </button>
      </div>

      {selectedIds.size > 0 && hasRole('admin', 'manager') && (
        <div className="mb-3 flex items-center gap-3 px-4 py-2.5 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded-xl text-sm">
          <span className="font-medium text-error-700 dark:text-error-400">{selectedIds.size} selected</span>
          <button onClick={() => setBulkDeleteConfirm(true)} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-error-500 text-white hover:bg-error-600 text-xs font-medium">
            <HiOutlineTrash size={14} /> Delete Selected
          </button>
          <button onClick={() => setSelectedIds(new Set())} className="ml-auto text-xs text-error-600 dark:text-error-400 hover:underline">Clear</button>
        </div>
      )}

      {/* Table */}
      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt">
              <tr className="border-b border-border">
                <th className="w-10 px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.size === materials.length && materials.length > 0} onChange={toggleAll} /></th>
                <th className="text-left px-4 py-3 font-semibold">Name</th>
                <th className="text-left px-4 py-3 font-semibold">SKU</th>
                <th className="text-left px-4 py-3 font-semibold">Category</th>
                <th className="text-left px-4 py-3 font-semibold">Warehouse</th>
                <th className="text-right px-4 py-3 font-semibold">Qty</th>
                <th className="text-right px-4 py-3 font-semibold">Price</th>
                <th className="text-right px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <TableSkeleton columns={8} />}
              {!loading && materials.map(m => (
                <tr key={m.id} className={clsx('border-b border-border/50 hover:bg-surface-alt/50', selectedIds.has(m.id) && 'bg-primary-50/50 dark:bg-primary-500/5')}>
                  <td className="px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.has(m.id)} onChange={() => toggleOne(m.id)} /></td>
                  <td className="px-4 py-3">
                    <span className="font-medium">{m.name}</span>
                    {m.is_low_stock && <HiOutlineExclamation className="inline ml-1 text-warning-500" size={16} />}
                  </td>
                  <td className="px-4 py-3 text-text-secondary">{m.sku}</td>
                  <td className="px-4 py-3">{m.category_name || '\u2014'}</td>
                  <td className="px-4 py-3">{m.warehouse_name || '\u2014'}</td>
                  <td className="px-4 py-3 text-right">{m.quantity} {m.unit}</td>
                  <td className="px-4 py-3 text-right">₱{parseFloat(m.unit_price).toFixed(2)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => setViewId(m.id)} className="p-1.5 rounded hover:bg-surface-alt" title="View"><HiOutlineEye size={16} /></button>
                      {selectedIds.size === 0 && hasRole('admin', 'manager') && (
                        <>
                          <button onClick={() => { setFormEditId(m.id); setFormOpen(true); }} className="p-1.5 rounded hover:bg-surface-alt" title="Edit"><HiOutlinePencil size={16} /></button>
                          <button onClick={() => setDeleteId(m.id)} className="p-1.5 rounded hover:bg-surface-alt text-error-500" title="Delete"><HiOutlineTrash size={16} /></button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && materials.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-text-secondary">No materials found</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
            <span className="text-text-secondary">Page {pagination.page} of {totalPages} ({pagination.total} items)</span>
            <div className="flex gap-1">
              <button disabled={pagination.page <= 1} onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))}
                className="px-3 py-1 rounded border border-border hover:bg-surface-alt disabled:opacity-40">Prev</button>
              <button disabled={pagination.page >= totalPages} onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))}
                className="px-3 py-1 rounded border border-border hover:bg-surface-alt disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>
      <ConfirmDialog open={!!deleteId} title="Delete Material" message="Are you sure? This action cannot be undone."
        onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
      <ConfirmDialog open={bulkDeleteConfirm} title={`Delete ${selectedIds.size} Materials`}
        message={`Delete ${selectedIds.size} selected materials? This cannot be undone.`}
        onConfirm={handleBulkDelete} onCancel={() => setBulkDeleteConfirm(false)} />

      {/* View Modal */}
      {viewId && viewMaterial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setViewId(null)} />
          <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <div>
                <h2 className="text-base font-semibold">{viewMaterial.name}</h2>
                <p className="text-xs text-text-secondary">SKU: {viewMaterial.sku}</p>
              </div>
              <div className="flex items-center gap-2">
                {hasRole('admin', 'manager') && (
                  <button onClick={() => { setViewId(null); setFormEditId(viewMaterial.id); setFormOpen(true); }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-500 text-white text-sm font-medium hover:bg-primary-600">
                    <HiOutlinePencil size={14} /> Edit
                  </button>
                )}
                <button onClick={() => setViewId(null)} className="p-1 rounded hover:bg-surface-alt"><HiOutlineX size={20} /></button>
              </div>
            </div>
            <div className="p-5 space-y-4">
              {viewMaterial.is_low_stock && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-warning-50 dark:bg-warning-500/10 border border-warning-200 dark:border-warning-500/30 text-warning-700 dark:text-warning-400 text-sm">
                  <HiOutlineExclamation size={18} /> Low stock warning
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 text-sm">
                {[['Category', viewMaterial.category_name],['Supplier', viewMaterial.supplier_name],['Warehouse', viewMaterial.warehouse_name],['Location', viewMaterial.warehouse_location],['Barcode', viewMaterial.barcode],['Unit', viewMaterial.unit]].map(([label, val]) => (
                  <div key={label as string}><p className="text-xs text-text-secondary">{label}</p><p className="font-medium">{val || '—'}</p></div>
                ))}
              </div>
              <hr className="border-border" />
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div><p className="text-xs text-text-secondary">Quantity</p><p className="font-semibold text-lg">{viewMaterial.quantity} {viewMaterial.unit}</p></div>
                <div><p className="text-xs text-text-secondary">Unit Price</p><p className="font-semibold text-lg">₱{parseFloat(viewMaterial.unit_price).toFixed(2)}</p></div>
                <div><p className="text-xs text-text-secondary">Total Value</p><p className="font-semibold text-lg">₱{(viewMaterial.quantity * parseFloat(viewMaterial.unit_price)).toFixed(2)}</p></div>
              </div>
              {(viewMaterial.minimum_stock != null || viewMaterial.maximum_stock != null) && (
                <div className="grid grid-cols-3 gap-3 text-sm">
                  <div><p className="text-xs text-text-secondary">Min Stock</p><p>{viewMaterial.minimum_stock ?? '—'}</p></div>
                  <div><p className="text-xs text-text-secondary">Max Stock</p><p>{viewMaterial.maximum_stock ?? '—'}</p></div>
                  <div><p className="text-xs text-text-secondary">Reorder Point</p><p>{viewMaterial.reorder_point ?? '—'}</p></div>
                </div>
              )}
              {viewMaterial.description && <div className="text-sm"><p className="text-xs text-text-secondary mb-1">Description</p><p>{viewMaterial.description}</p></div>}
              <div className="grid grid-cols-2 gap-3 text-xs text-text-secondary">
                {viewMaterial.created_at && <div>Created: {new Date(viewMaterial.created_at).toLocaleString()}</div>}
                {viewMaterial.updated_at && <div>Updated: {new Date(viewMaterial.updated_at).toLocaleString()}</div>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Form Modal */}
      {formOpen && (
        <MaterialForm
          id={formEditId}
          onClose={() => { setFormOpen(false); setFormEditId(null); }}
          onSaved={() => { setFormOpen(false); setFormEditId(null); fetchMaterials(); }}
        />
      )}
    </div>
  );
}
