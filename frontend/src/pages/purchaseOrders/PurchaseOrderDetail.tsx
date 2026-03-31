import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { exportToPDF, triggerPrint } from '../../lib/exportUtils';
import '../../styles/print.css';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';
import PurchaseOrderForm from './PurchaseOrderForm';
import OrderHeader from './components/OrderHeader';
import OrderItems from './components/OrderItems';
import OrderActions from './components/OrderActions';
import ReceiveDialog from './components/ReceiveDialog';

interface OrderItem {
  id: number;
  material_id: number;
  material_name: string;
  material_sku: string;
  quantity: number;
  unit_price: string;
  total_price: string;
  received_quantity?: number;
  purchase_unit?: string | null;
  conversion_factor?: number | null;
  material_unit?: string | null;
}

interface PurchaseOrder {
  id: string;
  order_number: string;
  supplier_name?: string;
  warehouse_name?: string;
  item_count: number;
  total_amount: string;
  status: string;
  created_by_name: string;
  created_at: string;
  notes?: string;
  expected_delivery?: string;
  items?: OrderItem[];
  approved_by_name?: string;
  approved_at?: string;
}

export default function PurchaseOrderDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { hasRole } = useAuth();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();

  const [order, setOrder] = useState<PurchaseOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [actionDialog, setActionDialog] = useState<
    'approve' | 'reject' | 'receive' | 'cancel' | null
  >(null);
  const [receiveQtys, setReceiveQtys] = useState<Record<number, string>>({});
  const [materialStocks, setMaterialStocks] = useState<Record<number, number>>({});
  const [demoStatus, setDemoStatus] = useState<string | null>(null);

  const fetchOrder = () => {
    if (!id) return;
    setLoading(true);
    api
      .get(`/purchase-orders/${id}`)
      .then((r) => setOrder(r.data))
      .catch(() => {
        enqueueSnackbar('Purchase order not found', { variant: 'error' });
        navigate('/purchase-orders');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchOrder();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pre-fill receive quantities and fetch material stocks when receive dialog opens
  useEffect(() => {
    if (actionDialog === 'receive' && order?.items) {
      const initial: Record<number, string> = {};
      const stocks: Record<number, number> = {};
      order.items.forEach((item) => {
        const alreadyReceived = item.received_quantity || 0;
        const remaining = Math.max(0, item.quantity - alreadyReceived);
        initial[item.id] = String(remaining);
      });
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setReceiveQtys(initial);
      api
        .get('/materials', { params: { limit: 500 } })
        .then((res) => {
          const materials = res.data?.data || [];
          order.items?.forEach((item) => {
            const mat = materials.find((m: any) => m.id === item.material_id);
            if (mat) stocks[item.id] = parseFloat(mat.quantity);
          });
          setMaterialStocks(stocks);
        })
        .catch(() => {});
    }
  }, [actionDialog, order]);

  const handleAction = async () => {
    if (!id || !actionDialog) return;
    if (!(await confirm())) return;
    try {
      if (actionDialog === 'approve') {
        await api.put(`/purchase-orders/${id}/approve`);
        enqueueSnackbar('Order approved!', { variant: 'success' });
      } else if (actionDialog === 'reject') {
        await api.put(`/purchase-orders/${id}/reject`, { reason: 'Rejected by manager' });
        enqueueSnackbar('Order rejected', { variant: 'info' });
      } else if (actionDialog === 'receive') {
        const received_items = Object.entries(receiveQtys)
          .map(([item_id, qty]) => ({
            item_id: parseInt(item_id),
            received_quantity: parseFloat(qty) || 0,
          }))
          .filter((i) => i.received_quantity > 0);
        const res = await api.put(`/purchase-orders/${id}/receive`, { received_items });
        const newStatus = res.data?.status;
        enqueueSnackbar(
          newStatus === 'partial'
            ? 'Partial delivery recorded.'
            : 'Order fully received and stock updated.',
          { variant: newStatus === 'partial' ? 'info' : 'success' },
        );
      } else if (actionDialog === 'cancel') {
        await api.put(`/purchase-orders/${id}/cancel`, { reason: 'Cancelled by manager' });
        enqueueSnackbar('Order cancelled', { variant: 'info' });
      }
      setActionDialog(null);
      fetchOrder();
    } catch (err: unknown) {
      const e = err as any;
      enqueueSnackbar(e.response?.data?.error || 'Action failed', { variant: 'error' });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-muted border-t-primary-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!order) return null;

  const handlePrint = () => triggerPrint();
  const handleExportPDF = () => exportToPDF('po-content', order.order_number);

  // Create a display order that uses demo status if set
  const displayOrder = demoStatus ? { ...order, status: demoStatus } : order;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Demo Status Toggle */}
      <div className="flex items-center gap-3 p-3 rounded-lg bg-info-50 dark:bg-info-500/10 border border-info-200 dark:border-info-500/30 print:hidden">
        <span className="text-sm font-medium text-info-700 dark:text-info-300">Demo Mode:</span>
        <select
          value={demoStatus || 'live'}
          onChange={(e) => setDemoStatus(e.target.value === 'live' ? null : e.target.value)}
          className="px-3 py-1.5 text-sm border rounded-md bg-white dark:bg-slate-900 dark:border-slate-700 dark:text-white"
        >
          <option value="live">Live Status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="partial">Partial</option>
          <option value="received">Received</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <span className="text-xs text-info-600 dark:text-info-400">
          Currently showing: <strong>{displayOrder.status.toUpperCase()}</strong>
        </span>
      </div>

      <div className="max-w-6xl mx-auto space-y-6" id="po-content">
        <OrderHeader
          order={displayOrder}
          onBack={() => navigate('/purchase-orders')}
          onPrint={handlePrint}
          onExportPDF={handleExportPDF}
          actions={
            <OrderActions
              status={displayOrder.status}
              hasRole={hasRole}
              onApprove={() => setActionDialog('approve')}
              onReject={() => setActionDialog('reject')}
              onCancel={() => setActionDialog('cancel')}
              onReceive={() => setActionDialog('receive')}
              onEdit={() => setFormOpen(true)}
            />
          }
        >
          <OrderItems items={order.items ?? []} />
        </OrderHeader>
      </div>

      {/* Confirmation Dialogs */}

      {/* Approve / Reject / Cancel confirm dialogs */}
      <ConfirmDialog
        open={!!actionDialog && actionDialog !== 'receive'}
        title={
          actionDialog === 'approve'
            ? 'Approve Order'
            : actionDialog === 'reject'
              ? 'Reject Order'
              : 'Cancel Order'
        }
        message={
          actionDialog === 'approve'
            ? 'Order will be marked as approved. Stock will be updated when items are received. Continue?'
            : actionDialog === 'reject'
              ? 'Are you sure you want to reject this order?'
              : 'Are you sure you want to cancel this order?'
        }
        confirmText={
          actionDialog === 'approve'
            ? 'Approve'
            : actionDialog === 'reject'
              ? 'Reject'
              : 'Cancel Order'
        }
        confirmColor={
          actionDialog === 'approve' ? 'success' : actionDialog === 'reject' ? 'error' : 'warning'
        }
        onConfirm={handleAction}
        onCancel={() => setActionDialog(null)}
      />

      {/* Per-item receive dialog */}
      <ReceiveDialog
        open={actionDialog === 'receive' && !!order}
        onClose={() => setActionDialog(null)}
        onConfirm={handleAction}
        status={order.status}
        items={order.items ?? []}
        receiveQtys={receiveQtys}
        onReceiveQtyChange={(itemId, value) =>
          setReceiveQtys((prev) => ({ ...prev, [itemId]: value }))
        }
        materialStocks={materialStocks}
      />

      {formOpen && (
        <PurchaseOrderForm
          id={order.id}
          onClose={() => setFormOpen(false)}
          onSaved={() => {
            setFormOpen(false);
            fetchOrder();
          }}
        />
      )}

      <PasswordConfirmGate />
    </div>
  );
}
