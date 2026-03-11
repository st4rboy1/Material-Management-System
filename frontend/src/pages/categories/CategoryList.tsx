import { useState, useEffect, useMemo } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineSearch, HiOutlineEye, HiOutlineX, HiOutlineCheckCircle } from 'react-icons/hi';
import SortableHeader from '../../components/common/SortableHeader';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import TableSkeleton from '../../components/common/TableSkeleton';
import clsx from 'clsx';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';

interface Category { id: number; name: string; description?: string; color?: string; material_count?: number; is_active: boolean; created_at?: string; updated_at?: string; parent_name?: string }
interface CategoryForm { name: string; description: string; color: string }
interface CategoryMaterial {
  id: number; name: string; sku: string; barcode?: string;
  quantity: number; minimum_stock: number; unit: string; unit_price: number;
  is_low_stock: boolean; supplier_name?: string; warehouse_name?: string;
}
interface CategoryDetails {
  id: number; name: string; description?: string; parent_name?: string;
  materials: CategoryMaterial[]; total_items: number; low_stock_count: number;
}

export default function CategoryList() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<Category | null>(null);
  const [form, setForm] = useState<CategoryForm>({ name: '', description: '', color: '' });
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [viewId, setViewId] = useState<number | null>(null);
  const [viewCat, setViewCat] = useState<CategoryDetails | null>(null);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();

  const handleSort = (field: string) => {
    if (sortBy === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortBy(field); setSortDir('asc'); }
  };

  const fetchCategories = async () => {
    setLoading(true);
    try { const res = await api.get('/categories', { params: { show_archived: showArchived ? 'true' : undefined } }); setCategories(res.data); }
    catch { enqueueSnackbar('Failed to load categories', { variant: 'error' }); }
    finally { setLoading(false); }
  };
  useEffect(() => { fetchCategories(); }, [showArchived]);

  useEffect(() => {
    if (!viewId) { setViewCat(null); return; }
    api.get(`/categories/${viewId}/materials`).then(r => setViewCat(r.data)).catch(() => setViewId(null));
  }, [viewId]);

  const filtered = useMemo(() => {
    let result = categories;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(c => c.name.toLowerCase().includes(q) || (c.description && c.description.toLowerCase().includes(q)));
    }
    return [...result].sort((a, b) => {
      const aVal = (a as any)[sortBy] ?? '';
      const bVal = (b as any)[sortBy] ?? '';
      const cmp = typeof aVal === 'number' ? aVal - bVal : String(aVal).localeCompare(String(bVal));
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [categories, search, sortBy, sortDir]);

  const openDialog = (item: Category | null = null) => {
    setEditItem(item);
    setForm(item ? { name: item.name, description: item.description || '', color: item.color || '' } : { name: '', description: '', color: '' });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!await confirm()) return;
    try {
      if (editItem) { await api.put(`/categories/${editItem.id}`, form); enqueueSnackbar('Category updated', { variant: 'success' }); }
      else { await api.post('/categories', form); enqueueSnackbar('Category created', { variant: 'success' }); }
      setDialogOpen(false); fetchCategories();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Operation failed', { variant: 'error' });
    }
  };

  const handleArchive = async () => {
    if (!await confirm()) return;
    try { await api.patch(`/categories/${deleteId}`); enqueueSnackbar('Category archived', { variant: 'success' }); setDeleteId(null); fetchCategories(); }
    catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Archive failed', { variant: 'error' });
    }
  };

  const handleRestore = async (id: number) => {
    if (!await confirm()) return;
    try { await api.put(`/categories/${id}/restore`); enqueueSnackbar('Category restored', { variant: 'success' }); fetchCategories(); }
    catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Restore failed', { variant: 'error' });
    }
  };

  const toggleAll = () => {
    if (selectedIds.size === filtered.length && filtered.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map(c => c.id)));
  };
  const toggleOne = (id: number) => setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const handleBulkArchive = async () => {
    if (!await confirm()) return;
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map(id => api.patch(`/categories/${id}`)));
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) enqueueSnackbar(`${ids.length - failed} archived, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} categories archived`, { variant: 'success' });
    setSelectedIds(new Set()); setBulkDeleteConfirm(false); fetchCategories();
  };

  return (
    <div>
      <PageHeader title="Categories" subtitle="Organize materials into structured groups"
        action={hasRole('admin', 'manager') ? (
          <button onClick={() => openDialog()} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600">
            <HiOutlinePlus size={18} /> Add Category
          </button>
        ) : undefined} />

      <div className="mb-4 flex items-end gap-3">
        <div className="relative flex-1 max-w-xs">
          <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" size={16} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search categories..." className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm" />
        </div>
        <button onClick={() => { setShowArchived(!showArchived); }} className={clsx('px-3 py-1.5 rounded-full text-sm font-medium border transition', showArchived ? 'bg-surface-alt text-text-secondary border-border' : 'border-border text-text-secondary hover:bg-surface-alt')}>📦 Show Archived</button>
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
        <table className="w-full text-sm">
          <thead className="bg-surface-alt">
            <tr className="border-b border-border">
              <th className="w-10 px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.size === filtered.length && filtered.length > 0} onChange={toggleAll} /></th>
              <SortableHeader label="Name" field="name" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <th className="text-left px-4 py-3 font-semibold">Description</th>
              <SortableHeader label="Materials" field="material_count" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} textAlign="center" />
              <SortableHeader label="Status" field="is_active" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <th className="text-right px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && <TableSkeleton columns={6} />}
            {!loading && filtered.map(cat => (
              <tr key={cat.id} className={clsx('border-b border-border/50 hover:bg-surface-alt/50', selectedIds.has(cat.id) && 'bg-primary-50/50 dark:bg-primary-500/5')}>
                <td className="px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.has(cat.id)} onChange={() => toggleOne(cat.id)} /></td>
                <td className="px-4 py-3 font-medium">
                  <span className="inline-flex items-center gap-2">
                    {cat.color && <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />}
                    {cat.name}
                  </span>
                </td>
                <td className="px-4 py-3 text-text-secondary">{cat.description || '\u2014'}</td>
                <td className="px-4 py-3 text-center"><span className="inline-block px-2 py-0.5 rounded-full bg-surface-alt text-xs font-medium">{cat.material_count || 0}</span></td>
                <td className="px-4 py-3">
                  <span className={clsx('inline-block px-2 py-0.5 rounded-full text-xs font-medium', cat.is_active ? 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400')}>
                    {cat.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-1">
                    <button onClick={() => setViewId(cat.id)} className="p-1.5 rounded hover:bg-surface-alt" title="View"><HiOutlineEye size={16} /></button>
                    {hasRole('admin', 'manager') && !showArchived && <button onClick={() => openDialog(cat)} className="p-1.5 rounded hover:bg-surface-alt" title="Edit"><HiOutlinePencil size={16} /></button>}
                    {selectedIds.size === 0 && hasRole('admin') && !showArchived && <button onClick={() => setDeleteId(cat.id)} className="p-1.5 rounded hover:bg-surface-alt text-error-500" title="Delete"><HiOutlineTrash size={16} /></button>}
                    {selectedIds.size === 0 && hasRole('admin') && showArchived && cat.is_active === false && <button onClick={() => handleRestore(cat.id)} className="p-1.5 rounded hover:bg-surface-alt text-success-500" title="Restore"><HiOutlineCheckCircle size={16} /></button>}
                  </div>
                </td>
              </tr>
            ))}
            {!loading && filtered.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-text-secondary">No categories found</td></tr>}
          </tbody>
        </table>
      </div>

      {/* Create/Edit Dialog */}
      {dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDialogOpen(false)} />
          <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">{editItem ? 'Edit Category' : 'New Category'}</h2>
              <button onClick={() => setDialogOpen(false)} className="p-1 rounded hover:bg-surface-alt"><HiOutlineX size={20} /></button>
            </div>
            <div className="space-y-4">
              <div><label className="block text-xs font-medium text-text-secondary mb-1">Name *</label>
                <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm" /></div>
              <div><label className="block text-xs font-medium text-text-secondary mb-1">Description</label>
                <textarea rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm resize-none" /></div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-2">Color Badge</label>
                <div className="flex flex-wrap gap-2">
                  {['#ef4444','#f97316','#eab308','#22c55e','#14b8a6','#3b82f6','#6366f1','#a855f7','#ec4899','#64748b'].map(c => (
                    <button key={c} type="button" onClick={() => setForm({ ...form, color: form.color === c ? '' : c })}
                      className={clsx('w-7 h-7 rounded-full border-2 transition-transform hover:scale-110', form.color === c ? 'border-gray-800 dark:border-white scale-110' : 'border-transparent')}
                      style={{ backgroundColor: c }} title={c} />
                  ))}
                  <button type="button" onClick={() => setForm({ ...form, color: '' })}
                    className={clsx('w-7 h-7 rounded-full border-2 border-dashed border-border flex items-center justify-center text-text-secondary text-xs hover:border-gray-400', !form.color && 'border-gray-800 dark:border-white')}
                    title="No color">✕</button>
                </div>
                {form.color && (
                  <p className="text-xs text-text-secondary mt-1.5">Preview: <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: form.color }} />{form.name || 'Category'}</span></p>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setDialogOpen(false)} className="px-4 py-2 rounded-lg border border-border hover:bg-surface-alt text-sm">Cancel</button>
              <button onClick={handleSave} disabled={!form.name} className="px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 text-sm">{editItem ? 'Update' : 'Create'}</button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog open={!!deleteId} title="Archive Category" message="Are you sure? Categories with active materials cannot be archived."
        onConfirm={handleArchive} onCancel={() => setDeleteId(null)} />
      <ConfirmDialog open={bulkDeleteConfirm} title={`Archive ${selectedIds.size} Categories`}
        message={`Archive ${selectedIds.size} selected categories? Categories with active materials cannot be archived.`}
        onConfirm={handleBulkArchive} onCancel={() => setBulkDeleteConfirm(false)} />

      {/* View Modal */}
      {viewId && viewCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setViewId(null)} />
          <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <div>
                <h2 className="text-base font-semibold">{viewCat.name}</h2>
                {viewCat.parent_name && <p className="text-xs text-text-secondary">Parent: {viewCat.parent_name}</p>}
              </div>
              <div className="flex items-center gap-2">
                {hasRole('admin', 'manager') && (
                  <button onClick={() => {
                    const cat = categories.find(c => c.id === viewId);
                    if (cat) { setViewId(null); openDialog(cat); }
                  }} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-500 text-white text-sm font-medium hover:bg-primary-600">
                    <HiOutlinePencil size={14} /> Edit
                  </button>
                )}
                <button onClick={() => setViewId(null)} className="p-1 rounded hover:bg-surface-alt"><HiOutlineX size={20} /></button>
              </div>
            </div>
            <div className="p-5 space-y-5 text-sm">
              {/* Stats */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-surface-alt p-3 text-center">
                  <p className="text-2xl font-bold">{viewCat.total_items}</p>
                  <p className="text-xs text-text-secondary mt-1">Total Materials</p>
                </div>
                <div className="rounded-lg bg-surface-alt p-3 text-center">
                  <p className={`text-2xl font-bold ${viewCat.low_stock_count > 0 ? 'text-warning-500' : ''}`}>{viewCat.low_stock_count}</p>
                  <p className="text-xs text-text-secondary mt-1">Low Stock</p>
                </div>
              </div>
              {viewCat.description && <p className="text-text-secondary">{viewCat.description}</p>}

              {/* Materials Table */}
              <div>
                <h3 className="font-semibold mb-2">Materials in this Category</h3>
                {viewCat.materials.length === 0 ? (
                  <p className="text-text-secondary">No materials in this category yet.</p>
                ) : (
                  <div className="rounded-lg border border-border overflow-hidden">
                    <table className="w-full text-xs">
                      <thead className="bg-surface-alt">
                        <tr className="border-b border-border">
                          <th className="text-left px-3 py-2 font-semibold">Material</th>
                          <th className="text-left px-3 py-2 font-semibold">SKU</th>
                          <th className="text-left px-3 py-2 font-semibold">Warehouse</th>
                          <th className="text-right px-3 py-2 font-semibold">Stock</th>
                          <th className="text-right px-3 py-2 font-semibold">Unit Price</th>
                          <th className="text-right px-3 py-2 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {viewCat.materials.map(m => (
                          <tr key={m.id} className="border-b border-border/50 hover:bg-surface-alt/50">
                            <td className="px-3 py-2 font-medium">{m.name}</td>
                            <td className="px-3 py-2 font-mono text-text-secondary">{m.sku}</td>
                            <td className="px-3 py-2 text-text-secondary">{m.warehouse_name || '—'}</td>
                            <td className="px-3 py-2 text-right">{m.quantity} {m.unit}</td>
                            <td className="px-3 py-2 text-right">₱{Number(m.unit_price).toLocaleString()}</td>
                            <td className="px-3 py-2 text-right">
                              {m.is_low_stock
                                ? <span className="px-1.5 py-0.5 rounded-full bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400">Low Stock</span>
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
