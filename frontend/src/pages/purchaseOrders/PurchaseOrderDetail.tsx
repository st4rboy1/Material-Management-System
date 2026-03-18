import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import {
  ArrowLeft,
  SquarePen,
  Check,
  X,
  Truck,
  Ban,
  Calendar,
  AlertCircle,
  DollarSign,
  Package,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';
import PurchaseOrderForm from './PurchaseOrderForm';
import { formatDate } from '../../lib/date';

const statusVariant: Record<
  string,
  'secondary' | 'warning' | 'info' | 'success' | 'destructive' | 'purple'
> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'destructive',
  received: 'info',
  partial: 'purple',
  cancelled: 'secondary',
};

const statusColor: Record<string, { bg: string; text: string; border: string; icon: string }> = {
  pending: {
    bg: 'bg-warning-50 dark:bg-warning-500/10',
    text: 'text-warning-700 dark:text-warning-300',
    border: 'border-warning-200 dark:border-warning-500/30',
    icon: 'text-warning-600 dark:text-warning-400',
  },
  approved: {
    bg: 'bg-success-50 dark:bg-success-500/10',
    text: 'text-success-700 dark:text-success-300',
    border: 'border-success-200 dark:border-success-500/30',
    icon: 'text-success-600 dark:text-success-400',
  },
  received: {
    bg: 'bg-info-50 dark:bg-info-500/10',
    text: 'text-info-700 dark:text-info-300',
    border: 'border-info-200 dark:border-info-500/30',
    icon: 'text-info-600 dark:text-info-400',
  },
  partial: {
    bg: 'bg-purple-50 dark:bg-purple-500/10',
    text: 'text-purple-700 dark:text-purple-300',
    border: 'border-purple-200 dark:border-purple-500/30',
    icon: 'text-purple-600 dark:text-purple-400',
  },
  rejected: {
    bg: 'bg-destructive-50 dark:bg-destructive-500/10',
    text: 'text-destructive-700 dark:text-destructive-300',
    border: 'border-destructive-200 dark:border-destructive-500/30',
    icon: 'text-destructive-600 dark:text-destructive-400',
  },
  cancelled: {
    bg: 'bg-muted',
    text: 'text-muted-foreground',
    border: 'border-border',
    icon: 'text-muted-foreground',
  },
};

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

  const totalAmount = parseFloat(order.total_amount);
  const receivedAmount =
    order.items?.reduce((sum, item) => {
      return sum + (item.received_quantity || 0) * parseFloat(item.unit_price);
    }, 0) ?? 0;
  const pendingAmount = totalAmount - receivedAmount;
  const receivedItems = order.items?.filter((i) => (i.received_quantity || 0) > 0).length ?? 0;
  const totalItems = order.items?.length ?? 0;
  const fullyReceived =
    order.items?.filter((i) => (i.received_quantity || 0) >= i.quantity).length ?? 0;

  const colors = statusColor[order.status] || statusColor.pending;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate('/purchase-orders')}>
          <ArrowLeft className="size-4" /> Back to Purchase Orders
        </Button>
      </div>

      {/* Title & Status */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{order.order_number}</h1>
          <p className="text-sm text-muted-foreground mt-2">
            {formatDate(
              order.created_at,
              'en-PH',
              { year: 'numeric', month: 'long', day: 'numeric' },
              '—',
            )}
          </p>
        </div>
        <Badge
          variant={statusVariant[order.status] || 'secondary'}
          className="h-fit text-sm px-3 py-1"
        >
          {order.status.toUpperCase()}
        </Badge>
      </div>

      {/* Status Alert Banner */}
      <div className={`flex items-start gap-3 p-4 rounded-lg ${colors.bg} border ${colors.border}`}>
        <AlertCircle className={`h-5 w-5 shrink-0 mt-0.5 ${colors.icon}`} />
        <div className={colors.text}>
          {order.status === 'pending' && <p className="font-semibold">Awaiting Approval</p>}
          {order.status === 'approved' && (
            <p className="font-semibold">Approved - Ready to Receive</p>
          )}
          {order.status === 'partial' && (
            <p className="font-semibold">
              Partially Received - {fullyReceived} of {totalItems} items complete
            </p>
          )}
          {order.status === 'received' && (
            <p className="font-semibold">Fully Received - All items accounted for</p>
          )}
          {order.status === 'rejected' && <p className="font-semibold">Order Rejected</p>}
          {order.status === 'cancelled' && <p className="font-semibold">Order Cancelled</p>}
        </div>
      </div>

      {/* Action Buttons */}
      {order.status === 'pending' && hasRole('admin', 'manager') && (
        <div className="flex flex-wrap gap-3">
          <Button
            className="bg-success-600 hover:bg-success-700 text-white"
            onClick={() => setActionDialog('approve')}
          >
            <Check className="size-4 mr-2" /> Approve Order
          </Button>
          <Button variant="destructive" onClick={() => setActionDialog('reject')}>
            <X className="size-4 mr-2" /> Reject Order
          </Button>
          <Button variant="outline" onClick={() => setActionDialog('cancel')}>
            <Ban className="size-4 mr-2" /> Cancel Order
          </Button>
          {hasRole('admin', 'manager') && (
            <Button variant="outline" onClick={() => setFormOpen(true)}>
              <SquarePen className="size-3.5 mr-2" /> Edit
            </Button>
          )}
        </div>
      )}
      {(order.status === 'approved' || order.status === 'partial') &&
        hasRole('admin', 'manager') && (
          <Button
            className="bg-info-500 hover:bg-info-700 text-white"
            onClick={() => setActionDialog('receive')}
          >
            <Truck className="size-4 mr-2" />{' '}
            {order.status === 'partial' ? 'Record Remaining Delivery' : 'Mark as Received'}
          </Button>
        )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-5">
          {/* Supplier & Delivery Info */}
          <Card className="p-6 space-y-4">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Order Details
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 rounded-lg bg-surface-alt">
                <p className="text-xs text-muted-foreground mb-1">Supplier</p>
                <p className="font-semibold">{order.supplier_name || '—'}</p>
              </div>
              <div className="p-3 rounded-lg bg-surface-alt">
                <p className="text-xs text-muted-foreground mb-1">Destination Warehouse</p>
                <p className="font-semibold">{order.warehouse_name || '—'}</p>
              </div>
              <div className="p-3 rounded-lg bg-surface-alt">
                <p className="text-xs text-muted-foreground mb-1">Expected Delivery</p>
                <p className="font-semibold flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  {order.expected_delivery
                    ? formatDate(order.expected_delivery, 'en-PH', undefined, '—')
                    : '—'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-surface-alt">
                <p className="text-xs text-muted-foreground mb-1">Total Items</p>
                <p className="font-semibold text-lg">{totalItems}</p>
              </div>
            </div>
          </Card>

          {/* Cost Summary */}
          <Card className="p-6 space-y-4">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Financial Summary
            </h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-4 rounded-lg bg-surface-alt border border-border">
                <span className="text-sm font-medium text-muted-foreground">Total Order Value</span>
                <span className="text-2xl font-bold">₱{totalAmount.toFixed(2)}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center justify-between p-3 rounded-lg bg-success-50 dark:bg-success-500/10 border border-success-200 dark:border-success-500/30">
                  <span className="text-xs font-medium text-success-700 dark:text-success-300">
                    Received Value
                  </span>
                  <span className="font-bold text-success-700 dark:text-success-300">
                    ₱{receivedAmount.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-warning-50 dark:bg-warning-500/10 border border-warning-200 dark:border-warning-500/30">
                  <span className="text-xs font-medium text-warning-700 dark:text-warning-300">
                    Pending Value
                  </span>
                  <span className="font-bold text-warning-700 dark:text-warning-300">
                    ₱{pendingAmount.toFixed(2)}
                  </span>
                </div>
              </div>
              {order.status !== 'rejected' && order.status !== 'cancelled' && (
                <div className="pt-2 border-t border-border">
                  <p className="text-xs text-muted-foreground mb-2">Fulfillment Progress</p>
                  <div className="w-full h-2 bg-surface-alt rounded-full overflow-hidden border border-border">
                    <div
                      className="h-full bg-success-500"
                      style={{ width: `${(receivedAmount / totalAmount) * 100}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-2 text-right">
                    {fullyReceived} of {totalItems} items fully received
                  </p>
                </div>
              )}
            </div>
          </Card>

          {/* Order Notes */}
          {order.notes && (
            <Card className="p-6 space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Notes
              </h2>
              <p className="text-sm leading-relaxed p-4 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30">
                {order.notes}
              </p>
            </Card>
          )}

          {/* Order Items Table */}
          <Card className="p-6 space-y-4">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Order Items
            </h2>
            <div className="overflow-x-auto border border-border rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-surface-alt border-b border-border">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold">Material</th>
                    <th className="text-left px-4 py-3 font-semibold">SKU</th>
                    <th className="text-right px-4 py-3 font-semibold">Quantity</th>
                    <th className="text-right px-4 py-3 font-semibold">Unit Price</th>
                    <th className="text-right px-4 py-3 font-semibold">Total</th>
                    <th className="text-center px-4 py-3 font-semibold">Received</th>
                    <th className="text-center px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items?.map((item) => {
                    const received = item.received_quantity || 0;
                    const isComplete = received >= item.quantity;
                    const isPartial = received > 0 && received < item.quantity;
                    return (
                      <tr
                        key={item.id}
                        className={cn(
                          'border-b border-border/50 hover:bg-surface-alt/50',
                          isComplete && 'opacity-75',
                        )}
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium">{item.material_name}</div>
                          <div className="text-xs text-muted-foreground">{item.material_sku}</div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground text-xs">
                          {item.material_sku}
                        </td>
                        <td className="px-4 py-3 text-right font-medium">{item.quantity}</td>
                        <td className="px-4 py-3 text-right">
                          ₱{parseFloat(item.unit_price).toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">
                          ₱{parseFloat(item.total_price).toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={cn(
                              'font-semibold',
                              isComplete && 'text-success-600 dark:text-success-400',
                              isPartial && 'text-purple-600 dark:text-purple-400',
                            )}
                          >
                            {received}
                          </span>
                          {isPartial && (
                            <div className="text-xs text-muted-foreground">of {item.quantity}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {isComplete && (
                            <Badge variant="success" className="text-xs">
                              Complete
                            </Badge>
                          )}
                          {isPartial && (
                            <Badge className="bg-purple-500 text-white text-xs">Partial</Badge>
                          )}
                          {received === 0 && (
                            <Badge variant="outline" className="text-xs">
                              Pending
                            </Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          {/* Order Timeline */}
          <Card className="p-5 space-y-4">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Timeline
            </h3>
            <div className="space-y-4">
              <div className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div className="h-3 w-3 rounded-full bg-primary-500" />
                  <div className="w-0.5 h-8 bg-border mt-1" />
                </div>
                <div className="pb-6">
                  <p className="text-xs font-medium text-muted-foreground">Created</p>
                  <p className="text-sm font-semibold">
                    {formatDate(order.created_at, 'en-PH', undefined, '—')}
                  </p>
                  <p className="text-xs text-muted-foreground">by {order.created_by_name}</p>
                </div>
              </div>

              {order.approved_at && (
                <div className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div
                      className={`h-3 w-3 rounded-full ${order.approved_by_name ? 'bg-success-500' : 'bg-border'}`}
                    />
                    {order.status === 'received' && <div className="w-0.5 h-8 bg-border mt-1" />}
                  </div>
                  <div className="pb-6">
                    <p className="text-xs font-medium text-muted-foreground">Approved</p>
                    <p className="text-sm font-semibold">
                      {formatDate(order.approved_at, 'en-PH', undefined, '—')}
                    </p>
                    {order.approved_by_name && (
                      <p className="text-xs text-muted-foreground">by {order.approved_by_name}</p>
                    )}
                  </div>
                </div>
              )}

              {order.status === 'received' && (
                <div className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div className="h-3 w-3 rounded-full bg-info-500" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Received</p>
                    <p className="text-sm font-semibold">All items delivered</p>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Order Stats */}
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Summary
            </h3>
            <div className="space-y-2">
              <div className="flex items-center justify-between p-2 rounded bg-surface-alt">
                <span className="text-xs text-muted-foreground flex items-center gap-2">
                  <Package className="h-3.5 w-3.5" /> Items
                </span>
                <span className="font-semibold">{totalItems}</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded bg-surface-alt">
                <span className="text-xs text-muted-foreground flex items-center gap-2">
                  <DollarSign className="h-3.5 w-3.5" /> Total Amount
                </span>
                <span className="font-semibold">₱{totalAmount.toFixed(2)}</span>
              </div>
              {order.status === 'partial' || order.status === 'approved' ? (
                <>
                  <div className="flex items-center justify-between p-2 rounded bg-success-50 dark:bg-success-500/10">
                    <span className="text-xs text-success-700 dark:text-success-300 flex items-center gap-2">
                      <Check className="h-3.5 w-3.5" /> Received
                    </span>
                    <span className="font-semibold text-success-700 dark:text-success-300">
                      {receivedItems}/{totalItems}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded bg-warning-50 dark:bg-warning-500/10">
                    <span className="text-xs text-warning-700 dark:text-warning-300">
                      Remaining
                    </span>
                    <span className="font-semibold text-warning-700 dark:text-warning-300">
                      {totalItems - receivedItems}/{totalItems}
                    </span>
                  </div>
                </>
              ) : null}
            </div>
          </Card>
        </div>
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
      <Dialog
        open={actionDialog === 'receive' && !!order}
        onOpenChange={(open) => {
          if (!open) setActionDialog(null);
        }}
      >
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>
              {order.status === 'partial' ? 'Record Remaining Delivery' : 'Confirm Received Items'}
            </DialogTitle>
          </DialogHeader>
          <div className="flex items-start gap-2 p-3 rounded-lg bg-info-50 dark:bg-info-500/10 border border-info-200 dark:border-info-500/30 text-xs text-info-700 dark:text-info-300">
            <span className="shrink-0 font-semibold">Info</span>
            <span>
              Clicking "Mark as Received" will update material stock. Items with 0 are skipped.
            </span>
          </div>
          {order.status === 'partial' && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/30 text-xs text-purple-700 dark:text-purple-300">
              <span className="shrink-0 font-semibold">Note</span>
              <span>
                Quantities below show <strong>remaining items to receive</strong>. Already-received
                items are shown for reference.
              </span>
            </div>
          )}
          <p className="text-sm text-muted-foreground">Adjust quantities for this delivery.</p>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-alt">
                <tr className="border-b border-border">
                  <th className="text-left px-3 py-2 font-semibold">Material</th>
                  <th className="text-right px-3 py-2 font-semibold">Stock</th>
                  <th className="text-right px-3 py-2 font-semibold">Receive qty</th>
                  <th className="text-right px-3 py-2 font-semibold text-success-600 dark:text-success-400">
                    Impact
                  </th>
                  <th className="text-right px-3 py-2 font-semibold text-success-600 dark:text-success-400">
                    New Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {(order.items ?? []).map((item) => {
                  const currentStock = materialStocks[item.id] ?? 0;
                  const alreadyReceived = item.received_quantity || 0;
                  const remaining = Math.max(0, item.quantity - alreadyReceived);
                  const receivedQty = parseFloat(receiveQtys[item.id] ?? String(remaining)) || 0;
                  const convFactor = item.conversion_factor ?? 1;
                  const stockImpact = receivedQty * convFactor;
                  const newTotal = currentStock + stockImpact;
                  const isOverReceiving = receivedQty > remaining + 0.0001;
                  const isAlreadyDone = remaining <= 0;
                  return (
                    <tr
                      key={item.id}
                      className={`border-b border-border/50 ${isAlreadyDone ? 'opacity-50' : ''}`}
                    >
                      <td className="px-3 py-2">
                        <div className="font-medium">{item.material_name}</div>
                        <div className="text-xs text-muted-foreground">{item.material_sku}</div>
                        {item.purchase_unit && convFactor > 1 && (
                          <div className="text-xs text-info-600 dark:text-info-400">
                            {item.purchase_unit} × {convFactor} = {item.material_unit ?? 'units'}
                          </div>
                        )}
                        {alreadyReceived > 0 && (
                          <div className="text-xs text-purple-600 dark:text-purple-400 mt-0.5">
                            Already received: {alreadyReceived} / {item.quantity}
                          </div>
                        )}
                        {isAlreadyDone && (
                          <div className="text-xs text-success-600 dark:text-success-400 font-semibold">
                            ✓ Fully received
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right text-muted-foreground">{currentStock}</td>
                      <td className="px-3 py-2">
                        <Input
                          type="number"
                          min={0}
                          max={remaining}
                          step="any"
                          disabled={isAlreadyDone}
                          value={receiveQtys[item.id] ?? remaining}
                          onChange={(e) =>
                            setReceiveQtys((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          className={cn(
                            'w-20 ml-auto block text-right',
                            isOverReceiving &&
                              'border-error-500 bg-error-100/50 dark:bg-error-500/10',
                          )}
                        />
                        {item.purchase_unit && (
                          <div className="text-xs text-muted-foreground text-right mt-0.5">
                            {item.purchase_unit}
                          </div>
                        )}
                        {isOverReceiving && (
                          <div className="text-xs text-error-500 text-right mt-0.5">
                            Exceeds remaining ({remaining})
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <span className="font-medium text-info-600 dark:text-info-400">
                          +{stockImpact % 1 === 0 ? stockImpact : stockImpact.toFixed(3)}
                          {item.material_unit ? ` ${item.material_unit}` : ''}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-success-600 dark:text-success-400">
                        {newTotal % 1 === 0 ? newTotal : newTotal.toFixed(3)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionDialog(null)}>
              Cancel
            </Button>
            <Button variant="success" className="!text-white" onClick={handleAction}>
              <Truck className="size-4" /> Mark as Received
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
