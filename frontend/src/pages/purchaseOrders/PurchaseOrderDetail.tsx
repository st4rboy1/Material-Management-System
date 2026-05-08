import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { downloadPurchaseOrderPDF, triggerPrint } from '../../lib/exportUtils';
import { formatDate } from '../../lib/date';
import '../../styles/print.css';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';
import PurchaseOrderForm from './PurchaseOrderForm';
import OrderHeader from './components/OrderHeader';
import OrderItems from './components/OrderItems';
import OrderActions from './components/OrderActions';
import ReceiveDialog from './components/ReceiveDialog';
import CancelDialog from './components/CancelDialog';

interface OrderItem {
  id: number;
  material_id: number;
  material_name: string | null;
  material_sku: string | null;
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
  const [cancelReason, setCancelReason] = useState('');
  const [materialStocks, setMaterialStocks] = useState<Record<number, number>>({});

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
    fetchOrder();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.body.classList.add('po-print-scope');

    return () => {
      document.body.classList.remove('po-print-scope');
    };
  }, []);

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
        await api.put(`/purchase-orders/${id}/cancel`, { reason: cancelReason || undefined });
        enqueueSnackbar('Order cancelled', { variant: 'info' });
      }
      setActionDialog(null);
      setCancelReason('');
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
  const handlePreview = () => {
    // Get the base API URL from environment, removing /api suffix to get backend origin
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
    const backendOrigin = apiUrl.replace('/api', '');

    // Get JWT token from localStorage to pass as query parameter
    const token = localStorage.getItem('mms_token');
    const tokenParam = token ? `?token=${encodeURIComponent(token)}` : '';
    const previewUrl = `${backendOrigin}/api/export/purchase-orders/${order.id}/preview${tokenParam}`;

    // Open in new tab without popup restrictions
    const link = document.createElement('a');
    link.href = previewUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPDF = async () => {
    try {
      await downloadPurchaseOrderPDF(order.id);
    } catch {
      enqueueSnackbar('Failed to export purchase order PDF', { variant: 'error' });
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div id="print-area" className="space-y-6">
        <OrderHeader
          order={order}
          onBack={() => navigate('/purchase-orders')}
          onPreview={handlePreview}
          onPrint={handlePrint}
          onExportPDF={hasRole('admin', 'manager') ? handleExportPDF : undefined}
          actions={
            <OrderActions
              status={order.status}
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

        {/* Print-only footer */}
        <div className="hidden print:block text-center text-xs text-muted-foreground border-t border-border pt-2 mt-8">
          Printed from Material Management System · {order.order_number} ·{' '}
          {formatDate(order.created_at, 'en-PH', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </div>
      </div>

      {/* Confirmation Dialogs */}

      {/* Approve / Reject / Cancel confirm dialogs */}
      <ConfirmDialog
        open={!!actionDialog && actionDialog !== 'receive' && actionDialog !== 'cancel'}
        title={
          actionDialog === 'approve'
            ? 'Approve Order'
            : actionDialog === 'reject'
              ? 'Reject Order'
              : 'Confirm Action'
        }
        message={
          actionDialog === 'approve'
            ? 'Order will be marked as approved. Stock will be updated when items are received. Continue?'
            : actionDialog === 'reject'
              ? 'Are you sure you want to reject this order?'
              : 'Are you sure?'
        }
        confirmText={
          actionDialog === 'approve' ? 'Approve' : actionDialog === 'reject' ? 'Reject' : 'Confirm'
        }
        confirmColor={
          actionDialog === 'approve' ? 'success' : actionDialog === 'reject' ? 'error' : 'warning'
        }
        onConfirm={handleAction}
        onCancel={() => setActionDialog(null)}
      />

      {/* Cancel dialog with reason field */}
      <CancelDialog
        open={actionDialog === 'cancel'}
        onConfirm={handleAction}
        onCancel={() => {
          setActionDialog(null);
          setCancelReason('');
        }}
        reason={cancelReason}
        onReasonChange={setCancelReason}
        isPartial={order?.status === 'partial'}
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
