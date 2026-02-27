import { useState, useEffect, useMemo } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineSearch, HiOutlineEye, HiOutlineX } from 'react-icons/hi';
import SortableHeader from '../../components/common/SortableHeader';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import TableSkeleton from '../../components/common/TableSkeleton';
import clsx from 'clsx';

interface Category { id: number; name: string; description?: string; material_count?: number; is_active: boolean; created_at?: string; updated_at?: string; parent_name?: string }
interface CategoryForm { name: string; description: string }

export default function CategoryList() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<Category|null>(null);
  const [form, setForm] = useState<CategoryForm>({ name: '', description: '' });
  const [deleteId, setDeleteId] = useState<number|null>(null);
  const [viewId, setViewId] = useState<number|null>(null);
  const [viewCat, setViewCat] = useState<Category|null>(null);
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

  const fetchCategories = async () => {
    setLoading(true);
    try { const res = await api.get('/categories'); setCategories(res.data); }
    catch { enqueueSnackbar('Failed to load categories', { variant: 'error' }); }
    finally { setLoading(false); }
  };
  useEffect(() => { fetchCategories(); }, []);

  useEffect(() => {
    if (!viewId) { setViewCat(null); return; }
    api.get(`/categories/${viewId}`).then(r => setViewCat(r.data.data || r.data)).catch(() => setViewId(null));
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

  const openDialog = (item: Category|null = null) => {
    setEditItem(item);
    setForm(item ? { name: item.name, description: item.description || '' } : { name: '', description: '' });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    try {
      if (editItem) { await api.put(`/categories/${editItem.id}`, form); enqueueSnackbar('Category updated', { variant: 'success' }); }
      else { await api.post('/categories', form); enqueueSnackbar('Category created', { variant: 'success' }); }
      setDialogOpen(false); fetchCategories();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Operation failed', { variant: 'error' });
    }
  };

  const handleDelete = async () => {
    try { await api.delete(`/categories/${deleteId}`); enqueueSnackbar('Category deleted', { variant: 'success' }); setDeleteId(null); fetchCategories(); }
    catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Delete failed', { variant: 'error' });
    }
  };

  const toggleAll = () => {
    if (selectedIds.size === filtered.length && filtered.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map(c => c.id)));
  };
  const toggleOne = (id: number) => setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const handleBulkDelete = async () => {
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map(id => api.delete(`/categories/${id}`)));
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) enqueueSnackbar(`${ids.length - failed} deleted, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} categories deleted`, { variant: 'success' });
    setSelectedIds(new Set()); setBulkDeleteConfirm(false); fetchCategories();
  };

  return (
    <div>
      <PageHeader title="Categories" subtitle="Organize materials into structured groups"
        action={hasRole('admin','manager') ? (
          <button onClick={() => openDialog()} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600">
            <HiOutlinePlus size={18} /> Add Category
          </button>
        ) : undefined} />

      <div className="mb-4">
        <div className="relative max-w-xs">
          <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" size={16} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search categories..." className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm" />
        </div>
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
                <td className="px-4 py-3 font-medium">{cat.name}</td>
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
                    {hasRole('admin','manager') && <button onClick={() => openDialog(cat)} className="p-1.5 rounded hover:bg-surface-alt" title="Edit"><HiOutlinePencil size={16} /></button>}
                    {selectedIds.size === 0 && hasRole('admin') && <button onClick={() => setDeleteId(cat.id)} className="p-1.5 rounded hover:bg-surface-alt text-error-500" title="Delete"><HiOutlineTrash size={16} /></button>}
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
            <h2 className="text-lg font-semibold mb-4">{editItem ? 'Edit Category' : 'New Category'}</h2>
            <div className="space-y-4">
              <div><label className="block text-xs font-medium text-text-secondary mb-1">Name *</label>
                <input value={form.name} onChange={e => setForm({...form, name: e.target.value})}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm" /></div>
              <div><label className="block text-xs font-medium text-text-secondary mb-1">Description</label>
                <textarea rows={3} value={form.description} onChange={e => setForm({...form, description: e.target.value})}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm resize-none" /></div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setDialogOpen(false)} className="px-4 py-2 rounded-lg border border-border hover:bg-surface-alt text-sm">Cancel</button>
              <button onClick={handleSave} disabled={!form.name} className="px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 text-sm">Save</button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog open={!!deleteId} title="Delete Category" message="Are you sure? Categories with active materials cannot be deleted."
        onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
      <ConfirmDialog open={bulkDeleteConfirm} title={`Delete ${selectedIds.size} Categories`}
        message={`Delete ${selectedIds.size} selected categories? Categories with active materials cannot be deleted.`}
        onConfirm={handleBulkDelete} onCancel={() => setBulkDeleteConfirm(false)} />

      {/* View Modal */}
      {viewId && viewCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setViewId(null)} />
          <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <h2 className="text-base font-semibold">{viewCat.name}</h2>
              <div className="flex items-center gap-2">
                {hasRole('admin','manager') && (
                  <button onClick={() => { setViewId(null); openDialog(viewCat); }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-500 text-white text-sm font-medium hover:bg-primary-600">
                    <HiOutlinePencil size={14} /> Edit
                  </button>
                )}
                <button onClick={() => setViewId(null)} className="p-1 rounded hover:bg-surface-alt"><HiOutlineX size={20} /></button>
              </div>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <div className="flex items-center gap-2">
                <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium', viewCat.is_active ? 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400' : 'bg-gray-100 text-gray-600')}>{viewCat.is_active ? 'Active' : 'Inactive'}</span>
                {viewCat.material_count !== undefined && <span className="text-text-secondary">{viewCat.material_count} material{viewCat.material_count !== 1 ? 's' : ''}</span>}
              </div>
              {viewCat.description && <div><p className="text-xs text-text-secondary mb-1">Description</p><p>{viewCat.description}</p></div>}
              {viewCat.parent_name && <div><p className="text-xs text-text-secondary mb-1">Parent Category</p><p className="font-medium">{viewCat.parent_name}</p></div>}
              <div className="grid grid-cols-2 gap-3 text-xs text-text-secondary">
                {viewCat.created_at && <div>Created: {new Date(viewCat.created_at).toLocaleString()}</div>}
                {viewCat.updated_at && <div>Updated: {new Date(viewCat.updated_at).toLocaleString()}</div>}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
