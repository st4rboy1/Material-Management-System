import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { HiOutlinePlus, HiOutlineEye, HiOutlinePencil, HiOutlineTrash } from 'react-icons/hi';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import TableSkeleton from '../../components/common/TableSkeleton';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import clsx from 'clsx';

const statusColors: Record<string, string> = {
  pending: 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400',
  approved: 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400',
  rejected: 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400',
  received: 'bg-info-100 text-info-700 dark:bg-info-500/20 dark:text-info-400',
  cancelled: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
};

interface PurchaseOrder {
  id: number; order_number: string; supplier_name?: string; warehouse_name?: string;
  item_count: number; total_amount: string; status: string; created_by_name: string; created_at: string;
}
interface Pagination { total: number; page: number; limit: number }

export default function PurchaseOrderList() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 20 });
  const [statusFilter, setStatusFilter] = useState('');
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const navigate = useNavigate();

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string,any> = { page: pagination.page, limit: pagination.limit, ...(statusFilter && { status: statusFilter }) };
      const res = await api.get('/purchase-orders', { params });
      setOrders(res.data.data); setPagination(p => ({...p, total: res.data.pagination.total }));
    } catch { enqueueSnackbar('Failed to load purchase orders', { variant:'error' }); }
    finally { setLoading(false); }
  }, [pagination.page, pagination.limit, statusFilter, enqueueSnackbar]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/purchase-orders/${id}`);
      enqueueSnackbar('Purchase order deleted', { variant: 'success' });
      setDeleteId(null);
      fetchOrders();
    } catch (err: any) {
      enqueueSnackbar(err.response?.data?.error || 'Delete failed', { variant: 'error' });
    }
  };

  const totalPages = Math.ceil(pagination.total / pagination.limit);

  return (
    <div>
      <PageHeader title="Purchase Orders" subtitle={`${pagination.total} orders`}
        action={hasRole('admin','manager') ? (
          <button onClick={() => navigate('/purchase-orders/new')} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 text-sm">
            <HiOutlinePlus size={18} /> New Order
          </button>
        ) : undefined} />

      <div className="bg-surface rounded-xl border border-border p-4 mb-4">
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPagination(p=>({...p,page:1})); }}
          className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 min-w-[200px]">
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="received">Received</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt"><tr className="border-b border-border">
              <th className="text-left px-4 py-3 font-semibold">Order #</th>
              <th className="text-left px-4 py-3 font-semibold">Supplier</th>
              <th className="text-left px-4 py-3 font-semibold">Warehouse</th>
              <th className="text-center px-4 py-3 font-semibold">Items</th>
              <th className="text-right px-4 py-3 font-semibold">Total</th>
              <th className="text-left px-4 py-3 font-semibold">Status</th>
              <th className="text-left px-4 py-3 font-semibold">Created By</th>
              <th className="text-left px-4 py-3 font-semibold">Date</th>
              <th className="text-right px-4 py-3 font-semibold">Actions</th>
            </tr></thead>
            <tbody>
              {loading && <TableSkeleton columns={9} />}
              {!loading && orders.map(po => (
                <tr key={po.id} className="border-b border-border/50 hover:bg-surface-alt/50">
                  <td className="px-4 py-3 font-semibold">{po.order_number}</td>
                  <td className="px-4 py-3">{po.supplier_name || '\u2014'}</td>
                  <td className="px-4 py-3">{po.warehouse_name || '\u2014'}</td>
                  <td className="px-4 py-3 text-center"><span className="px-2 py-0.5 rounded-full bg-surface-alt text-xs font-medium">{po.item_count}</span></td>
                  <td className="px-4 py-3 text-right font-medium">₱{parseFloat(po.total_amount).toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium', statusColors[po.status] || 'bg-gray-100 text-gray-600')}>{po.status}</span>
                  </td>
                  <td className="px-4 py-3">{po.created_by_name}</td>
                  <td className="px-4 py-3">{new Date(po.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => navigate(`/purchase-orders/${po.id}`)} className="p-1.5 rounded hover:bg-surface-alt" title="View"><HiOutlineEye size={16} /></button>
                    {po.status === 'pending' && hasRole('admin','manager') && <button onClick={() => navigate(`/purchase-orders/${po.id}/edit`)} className="p-1.5 rounded hover:bg-surface-alt" title="Edit"><HiOutlinePencil size={16} /></button>}
                    {po.status === 'pending' && hasRole('admin') && <button onClick={() => setDeleteId(po.id)} className="p-1.5 rounded hover:bg-error-100 text-error-500" title="Delete"><HiOutlineTrash size={16} /></button>}
                  </td>
                </tr>
              ))}
              {!loading && orders.length === 0 && <tr><td colSpan={9} className="px-4 py-8 text-center text-text-secondary">No purchase orders found</td></tr>}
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

      <ConfirmDialog open={deleteId !== null}
        title="Delete Purchase Order" message="Are you sure you want to delete this pending purchase order?"
        onConfirm={() => deleteId && handleDelete(deleteId)}
        onCancel={() => setDeleteId(null)} />
    </div>
  );
}
