import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineEye, HiOutlineExclamation, HiOutlineDownload, HiOutlineSearch } from 'react-icons/hi';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import TableSkeleton from '../../components/common/TableSkeleton';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import clsx from 'clsx';

interface Material { id: number; name: string; sku: string; category_name?: string; supplier_name?: string; warehouse_name?: string; quantity: number; unit: string; unit_price: string; is_low_stock: boolean }
interface Pagination { total: number; page: number; limit: number }

export default function MaterialList() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 20 });
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [lowStockFilter, setLowStockFilter] = useState(false);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const navigate = useNavigate();

  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page: pagination.page, limit: pagination.limit };
      if (search) params.search = search;
      if (categoryFilter) params.category_id = categoryFilter;
      if (lowStockFilter) params.low_stock = 'true';
      const res = await api.get('/materials', { params });
      setMaterials(res.data.data);
      setPagination(p => ({ ...p, total: res.data.pagination.total }));
    } catch { enqueueSnackbar('Failed to load materials', { variant: 'error' }); }
    finally { setLoading(false); }
  }, [pagination.page, pagination.limit, search, categoryFilter, lowStockFilter, enqueueSnackbar]);

  useEffect(() => { fetchMaterials(); }, [fetchMaterials]);
  useEffect(() => { api.get('/categories').then(r => setCategories(r.data)).catch(() => { }); }, []);

  const handleDelete = async () => {
    if (!deleteId) return;
    try { await api.delete(`/materials/${deleteId}`); enqueueSnackbar('Material deleted', { variant: 'success' }); fetchMaterials(); }
    catch { enqueueSnackbar('Delete failed', { variant: 'error' }); }
    finally { setDeleteId(null); }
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
      <PageHeader title="Materials" subtitle={`${pagination.total} total materials`}
        action={hasRole('admin', 'manager') ? (
          <button onClick={() => navigate('/materials/new')}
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
        <button onClick={() => handleExport('excel')} className="p-2 rounded-lg border border-border hover:bg-surface-alt" title="Export Excel">
          <HiOutlineDownload size={18} />
        </button>
      </div>

      {/* Table */}
      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt">
              <tr className="border-b border-border">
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
              {loading && <TableSkeleton columns={7} />}
              {!loading && materials.map(m => (
                <tr key={m.id} className="border-b border-border/50 hover:bg-surface-alt/50">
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
                      <button onClick={() => navigate(`/materials/${m.id}`)} className="p-1.5 rounded hover:bg-surface-alt" title="View"><HiOutlineEye size={16} /></button>
                      {hasRole('admin', 'manager') && (
                        <>
                          <button onClick={() => navigate(`/materials/${m.id}/edit`)} className="p-1.5 rounded hover:bg-surface-alt" title="Edit"><HiOutlinePencil size={16} /></button>
                          <button onClick={() => setDeleteId(m.id)} className="p-1.5 rounded hover:bg-surface-alt text-error-500" title="Delete"><HiOutlineTrash size={16} /></button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && materials.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-text-secondary">No materials found</td></tr>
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
    </div>
  );
}
