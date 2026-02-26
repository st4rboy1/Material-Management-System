import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineEye, HiOutlineSearch, HiStar } from 'react-icons/hi';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import TableSkeleton from '../../components/common/TableSkeleton';
import ConfirmDialog from '../../components/common/ConfirmDialog';

interface Supplier { id:number; name:string; code:string; contact_person?:string; email?:string; city?:string; state?:string; rating:string; material_count?:number }
interface Pagination { total:number; page:number; limit:number }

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
  const [deleteId, setDeleteId] = useState<number|null>(null);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const navigate = useNavigate();

  const fetchSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string,any> = { page: pagination.page, limit: pagination.limit, ...(search && { search }) };
      const res = await api.get('/suppliers', { params });
      setSuppliers(res.data.data); setPagination(p => ({...p, total: res.data.pagination.total }));
    } catch { enqueueSnackbar('Failed to load suppliers', { variant:'error' }); }
    finally { setLoading(false); }
  }, [pagination.page, pagination.limit, search, enqueueSnackbar]);

  useEffect(() => { fetchSuppliers(); }, [fetchSuppliers]);

  const handleDelete = async () => {
    try { await api.delete(`/suppliers/${deleteId}`); enqueueSnackbar('Supplier deleted', { variant:'success' }); setDeleteId(null); fetchSuppliers(); }
    catch (err: unknown) { const e = err as any; enqueueSnackbar(e.response?.data?.error || 'Delete failed', { variant:'error' }); }
  };

  const totalPages = Math.ceil(pagination.total / pagination.limit);

  return (
    <div>
      <PageHeader title="Suppliers" subtitle={`${pagination.total} suppliers`}
        action={hasRole('admin','manager') ? (
          <button onClick={() => navigate('/suppliers/new')} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600">
            <HiOutlinePlus size={18} /> Add Supplier
          </button>
        ) : undefined} />

      <div className="bg-surface rounded-xl border border-border p-4 mb-4">
        <div className="relative max-w-sm">
          <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" size={18} />
          <input value={search} onChange={e => { setSearch(e.target.value); setPagination(p=>({...p,page:1})); }}
            placeholder="Search suppliers..." className="w-full pl-10 pr-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm" />
        </div>
      </div>

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt"><tr className="border-b border-border">
              <th className="text-left px-4 py-3 font-semibold">Supplier</th>
              <th className="text-left px-4 py-3 font-semibold">Code</th>
              <th className="text-left px-4 py-3 font-semibold">Contact</th>
              <th className="text-left px-4 py-3 font-semibold">Location</th>
              <th className="text-left px-4 py-3 font-semibold">Rating</th>
              <th className="text-center px-4 py-3 font-semibold">Materials</th>
              <th className="text-right px-4 py-3 font-semibold">Actions</th>
            </tr></thead>
            <tbody>
              {loading && <TableSkeleton columns={7} />}
              {!loading && suppliers.map(s => (
                <tr key={s.id} className="border-b border-border/50 hover:bg-surface-alt/50">
                  <td className="px-4 py-3 font-medium">{s.name}</td>
                  <td className="px-4 py-3"><span className="px-2 py-0.5 rounded border border-border text-xs">{s.code}</span></td>
                  <td className="px-4 py-3">
                    {s.contact_person && <div>{s.contact_person}</div>}
                    {s.email && <div className="text-xs text-text-secondary">{s.email}</div>}
                  </td>
                  <td className="px-4 py-3">{[s.city, s.state].filter(Boolean).join(', ') || '\u2014'}</td>
                  <td className="px-4 py-3"><StarRating value={parseFloat(s.rating) || 0} /></td>
                  <td className="px-4 py-3 text-center"><span className="px-2 py-0.5 rounded-full bg-surface-alt text-xs font-medium">{s.material_count || 0}</span></td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => navigate(`/suppliers/${s.id}`)} className="p-1.5 rounded hover:bg-surface-alt" title="View"><HiOutlineEye size={16} /></button>
                    {hasRole('admin','manager') && <button onClick={() => navigate(`/suppliers/${s.id}/edit`)} className="p-1.5 rounded hover:bg-surface-alt" title="Edit"><HiOutlinePencil size={16} /></button>}
                    {hasRole('admin') && <button onClick={() => setDeleteId(s.id)} className="p-1.5 rounded hover:bg-surface-alt text-error-500" title="Delete"><HiOutlineTrash size={16} /></button>}
                  </td>
                </tr>
              ))}
              {!loading && suppliers.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-text-secondary">No suppliers found</td></tr>}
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
      <ConfirmDialog open={!!deleteId} title="Delete Supplier" message="This will deactivate the supplier."
        onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </div>
  );
}
