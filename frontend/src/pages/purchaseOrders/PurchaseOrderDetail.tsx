import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { HiOutlineArrowLeft, HiOutlineCheck, HiOutlineX, HiOutlineTruck, HiOutlineBan, HiOutlinePencil } from 'react-icons/hi';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import clsx from 'clsx';

const statusColors: Record<string, string> = {
  pending: 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400',
  approved: 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400',
  rejected: 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400',
  received: 'bg-info-100 text-info-700 dark:bg-info-500/20 dark:text-info-400',
  cancelled: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
};

interface OrderItem { id: number; material_name: string; material_sku: string; quantity: number; unit_price: string; total_price: string; received_quantity?: number }
interface PurchaseOrder {
  id: number; order_number: string; status: string; supplier_name: string; warehouse_name: string;
  expected_delivery?: string; created_by_name: string; notes?: string; total_amount: string;
  items?: OrderItem[]; approved_by_name?: string; approved_at?: string;
}

export default function PurchaseOrderDetail() {
  const { id } = useParams<{id:string}>();
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [order, setOrder] = useState<PurchaseOrder|null>(null);
  const [loading, setLoading] = useState(true);
  const [actionDialog, setActionDialog] = useState<'approve'|'reject'|'receive'|'cancel'|null>(null);

  useEffect(() => {
    api.get(`/purchase-orders/${id}`)
      .then(res => setOrder(res.data))
      .catch(() => enqueueSnackbar('Failed to load order', { variant:'error' }))
      .finally(() => setLoading(false));
  }, [id, enqueueSnackbar]);

  const handleAction = async () => {
    try {
      if (actionDialog === 'approve') {
        await api.put(`/purchase-orders/${id}/approve`);
        enqueueSnackbar('Order approved & stock updated!', { variant:'success' });
      } else if (actionDialog === 'reject') {
        await api.put(`/purchase-orders/${id}/reject`, { reason: 'Rejected by manager' });
        enqueueSnackbar('Order rejected', { variant:'info' });
      } else if (actionDialog === 'receive') {
        await api.put(`/purchase-orders/${id}/receive`);
        enqueueSnackbar('Order marked as received', { variant:'success' });
      } else if (actionDialog === 'cancel') {
        await api.put(`/purchase-orders/${id}/cancel`, { reason: 'Cancelled by manager' });
        enqueueSnackbar('Order cancelled', { variant:'info' });
      }
      setActionDialog(null);
      const res = await api.get(`/purchase-orders/${id}`);
      setOrder(res.data);
    } catch (err: unknown) { const e = err as any; enqueueSnackbar(e.response?.data?.error || 'Action failed', { variant:'error' }); }
  };

  if (loading || !order) return null;

  return (
    <div>
      <PageHeader title={`Purchase Order ${order.order_number}`}
        action={<div className="flex gap-2">
          {order.status === 'pending' && hasRole('admin','manager') && (
            <button onClick={() => navigate(`/purchase-orders/${id}/edit`)} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-border hover:bg-surface-alt"><HiOutlinePencil size={16} /> Edit</button>
          )}
          <button onClick={() => navigate('/purchase-orders')} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-border hover:bg-surface-alt"><HiOutlineArrowLeft size={16} /> Back</button>
        </div>} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        {/* Order Details */}
        <div className="lg:col-span-2 bg-surface rounded-xl border border-border p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold">Order Details</h3>
            <span className={clsx('px-3 py-1 rounded-full text-xs font-semibold uppercase', statusColors[order.status])}>{order.status}</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div><p className="text-xs text-text-secondary">Supplier</p><p className="font-medium">{order.supplier_name}</p></div>
            <div><p className="text-xs text-text-secondary">Warehouse</p><p className="font-medium">{order.warehouse_name}</p></div>
            <div><p className="text-xs text-text-secondary">Expected Delivery</p><p>{order.expected_delivery ? new Date(order.expected_delivery).toLocaleDateString() : '\u2014'}</p></div>
            <div><p className="text-xs text-text-secondary">Created By</p><p>{order.created_by_name}</p></div>
          </div>
          {order.notes && <div className="mt-4"><p className="text-xs text-text-secondary">Notes</p><p>{order.notes}</p></div>}
        </div>

        {/* Summary */}
        <div className="bg-surface rounded-xl border border-border p-6">
          <h3 className="text-base font-semibold mb-3">Summary</h3>
          <p className="text-3xl font-bold text-primary-500">₱{parseFloat(order.total_amount).toFixed(2)}</p>
          <p className="text-sm text-text-secondary mb-4">{order.items?.length || 0} item(s)</p>
          <hr className="border-border my-4" />
          {order.status === 'pending' && hasRole('admin','manager') && (
            <div className="flex gap-2">
              <button onClick={() => setActionDialog('approve')} className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-success-500 text-white font-medium hover:bg-success-600 text-sm"><HiOutlineCheck size={18} /> Approve</button>
              <button onClick={() => setActionDialog('reject')} className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-error-500 text-error-500 font-medium hover:bg-error-50 dark:hover:bg-error-500/10 text-sm"><HiOutlineX size={18} /> Reject</button>
            </div>
          )}
          {order.status === 'pending' && hasRole('admin','manager') && (
            <button onClick={() => setActionDialog('cancel')} className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-gray-400 text-gray-600 dark:text-gray-400 font-medium hover:bg-gray-50 dark:hover:bg-gray-700/30 text-sm"><HiOutlineBan size={18} /> Cancel Order</button>
          )}
          {order.status === 'approved' && hasRole('admin','manager') && (
            <button onClick={() => setActionDialog('receive')} className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-info-500 text-white font-medium hover:bg-info-600 text-sm"><HiOutlineTruck size={18} /> Mark as Received</button>
          )}
          {order.approved_by_name && (
            <p className="text-xs text-text-secondary mt-3">
              {order.status === 'approved' ? 'Approved' : 'Reviewed'} by {order.approved_by_name}
              {order.approved_at && ` on ${new Date(order.approved_at).toLocaleDateString()}`}
            </p>
          )}
        </div>
      </div>

      {/* Items Table */}
      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <div className="p-4 border-b border-border"><h3 className="text-base font-semibold">Order Items</h3></div>
        <table className="w-full text-sm">
          <thead className="bg-surface-alt"><tr className="border-b border-border">
            <th className="text-left px-4 py-3 font-semibold">Material</th>
            <th className="text-left px-4 py-3 font-semibold">SKU</th>
            <th className="text-right px-4 py-3 font-semibold">Qty</th>
            <th className="text-right px-4 py-3 font-semibold">Unit Price</th>
            <th className="text-right px-4 py-3 font-semibold">Total</th>
            <th className="text-right px-4 py-3 font-semibold">Received</th>
          </tr></thead>
          <tbody>
            {order.items?.map(item => (
              <tr key={item.id} className="border-b border-border/50">
                <td className="px-4 py-3 font-medium">{item.material_name}</td>
                <td className="px-4 py-3 text-text-secondary">{item.material_sku}</td>
                <td className="px-4 py-3 text-right">{item.quantity}</td>
                <td className="px-4 py-3 text-right">₱{parseFloat(item.unit_price).toFixed(2)}</td>
                <td className="px-4 py-3 text-right font-medium">₱{parseFloat(item.total_price).toFixed(2)}</td>
                <td className="px-4 py-3 text-right">{item.received_quantity || 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog open={!!actionDialog}
        title={actionDialog === 'approve' ? 'Approve Order' : actionDialog === 'reject' ? 'Reject Order' : actionDialog === 'receive' ? 'Mark as Received' : 'Cancel Order'}
        message={actionDialog === 'approve' ? 'Approving will add all items to inventory. Continue?' : actionDialog === 'reject' ? 'Are you sure you want to reject this order?' : actionDialog === 'receive' ? 'Mark this order as received?' : 'Are you sure you want to cancel this order?'}
        confirmText={actionDialog === 'approve' ? 'Approve' : actionDialog === 'reject' ? 'Reject' : actionDialog === 'receive' ? 'Confirm' : 'Cancel Order'}
        confirmColor={actionDialog === 'approve' || actionDialog === 'receive' ? 'success' : 'error'}
        onConfirm={handleAction} onCancel={() => setActionDialog(null)} />
    </div>
  );
}
