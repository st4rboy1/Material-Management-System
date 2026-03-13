import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { ArrowLeft, SquarePen, Check, X, Truck, Ban } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';
import PurchaseOrderForm from './PurchaseOrderForm';

const statusVariant: Record<string, 'secondary' | 'warning' | 'info' | 'success' | 'destructive' | 'purple'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'destructive',
  received: 'info',
  partial: 'purple',
  cancelled: 'secondary',
};

interface OrderItem {
  id: number; material_id: number; material_name: string; material_sku: string;
  quantity: number; unit_price: string; total_price: string; received_quantity?: number;
  purchase_unit?: string | null; conversion_factor?: number | null; material_unit?: string | null;
}

interface PurchaseOrder {
  id: string; order_number: string; supplier_name?: string; warehouse_name?: string;
  item_count: number; total_amount: string; status: string; created_by_name: string; created_at: string;
  notes?: string; expected_delivery?: string; items?: OrderItem[];
  approved_by_name?: string; approved_at?: string;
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
  const [actionDialog, setActionDialog] = useState<'approve' | 'reject' | 'receive' | 'cancel' | null>(null);
  const [receiveQtys, setReceiveQtys] = useState<Record<number, string>>({});
  const [materialStocks, setMaterialStocks] = useState<Record<number, number>>({});

  const fetchOrder = () => {
    if (!id) return;
    setLoading(true);
    api.get(`/purchase-orders/${id}`)
      .then(r => setOrder(r.data))
      .catch(() => {
        enqueueSnackbar('Purchase order not found', { variant: 'error' });
        navigate('/purchase-orders');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchOrder(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pre-fill receive quantities and fetch material stocks when receive dialog opens
  useEffect(() => {
    if (actionDialog === 'receive' && order?.items) {
      const initial: Record<number, string> = {};
      const stocks: Record<number, number> = {};
      order.items.forEach(item => {
        const alreadyReceived = item.received_quantity || 0;
        const remaining = Math.max(0, item.quantity - alreadyReceived);
        initial[item.id] = String(remaining);
      });
      setReceiveQtys(initial);
      api.get('/materials', { params: { limit: 500 } }).then(res => {
        const materials = res.data?.data || [];
        order.items?.forEach(item => {
          const mat = materials.find((m: any) => m.id === item.material_id);
          if (mat) stocks[item.id] = parseFloat(mat.quantity);
        });
        setMaterialStocks(stocks);
      }).catch(() => { });
    }
  }, [actionDialog, order]);

  const handleAction = async () => {
    if (!id || !actionDialog) return;
    if (!await confirm()) return;
    try {
      if (actionDialog === 'approve') {
        await api.put(`/purchase-orders/${id}/approve`);
        enqueueSnackbar('Order approved!', { variant: 'success' });
      } else if (actionDialog === 'reject') {
        await api.put(`/purchase-orders/${id}/reject`, { reason: 'Rejected by manager' });
        enqueueSnackbar('Order rejected', { variant: 'info' });
      } else if (actionDialog === 'receive') {
        const received_items = Object.entries(receiveQtys)
          .map(([item_id, qty]) => ({ item_id: parseInt(item_id), received_quantity: parseFloat(qty) || 0 }))
          .filter(i => i.received_quantity > 0);
        const res = await api.put(`/purchase-orders/${id}/receive`, { received_items });
        const newStatus = res.data?.status;
        enqueueSnackbar(
          newStatus === 'partial' ? 'Partial delivery recorded.' : 'Order fully received and stock updated.',
          { variant: newStatus === 'partial' ? 'info' : 'success' }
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

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => navigate('/purchase-orders')}>
          <ArrowLeft className="size-4" /> Back to Purchase Orders
        </Button>
        {order.status === 'pending' && hasRole('admin', 'manager') && (
          <Button variant="outline" size="sm" onClick={() => setFormOpen(true)}>
            <SquarePen className="size-3.5" /> Edit
          </Button>
        )}
      </div>

      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{order.order_number}</h1>
          <p className="text-sm text-muted-foreground mt-1">{new Date(order.created_at).toLocaleDateString()}</p>
        </div>
        <Badge variant={statusVariant[order.status] || 'secondary'} className="uppercase text-sm">{order.status}</Badge>
      </div>

      {/* Action Buttons */}
      {order.status === 'pending' && hasRole('admin', 'manager') && (
        <div className="flex flex-wrap gap-2">
          <Button variant="success" onClick={() => setActionDialog('approve')}><Check className="size-4" /> Approve</Button>
          <Button variant="destructive" onClick={() => setActionDialog('reject')}><X className="size-4" /> Reject</Button>
          <Button variant="outline" onClick={() => setActionDialog('cancel')}><Ban className="size-4" /> Cancel</Button>
        </div>
      )}
      {(order.status === 'approved' || order.status === 'partial') && hasRole('admin', 'manager') && (
        <Button className="bg-info-500 hover:bg-info-600 text-white" onClick={() => setActionDialog('receive')}>
          <Truck className="size-4" /> {order.status === 'partial' ? 'Record Remaining Delivery' : 'Mark as Received'}
        </Button>
      )}
      {order.approved_by_name && (
        <p className="text-xs text-muted-foreground">
          {order.status === 'approved' ? 'Approved' : 'Reviewed'} by {order.approved_by_name}
          {order.approved_at && ` on ${new Date(order.approved_at).toLocaleDateString()}`}
        </p>
      )}

      <Card className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div><p className="text-xs text-muted-foreground">Supplier</p><p className="font-medium">{order.supplier_name || '—'}</p></div>
          <div><p className="text-xs text-muted-foreground">Warehouse</p><p className="font-medium">{order.warehouse_name || '—'}</p></div>
          <div><p className="text-xs text-muted-foreground">Expected Delivery</p><p className="font-medium">{order.expected_delivery ? new Date(order.expected_delivery).toLocaleDateString() : '—'}</p></div>
          <div><p className="text-xs text-muted-foreground">Created By</p><p className="font-medium">{order.created_by_name}</p></div>
        </div>

        {order.notes && <p className="text-sm p-3 rounded-lg bg-surface-alt">{order.notes}</p>}

        {/* Order Items */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">Order Items</h3>
            <span className="text-lg font-bold text-primary-500">₱{parseFloat(order.total_amount).toFixed(2)}</span>
          </div>
          <Card className="overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-surface-alt">
                <tr className="border-b border-border">
                  <th className="text-left px-4 py-2 font-semibold">Material</th>
                  <th className="text-left px-4 py-2 font-semibold">SKU</th>
                  <th className="text-right px-4 py-2 font-semibold">Qty</th>
                  <th className="text-right px-4 py-2 font-semibold">Unit Price</th>
                  <th className="text-right px-4 py-2 font-semibold">Total</th>
                  <th className="text-right px-4 py-2 font-semibold">Received</th>
                </tr>
              </thead>
              <tbody>
                {order.items?.map(item => (
                  <tr key={item.id} className="border-b border-border/50">
                    <td className="px-4 py-2 font-medium">{item.material_name}</td>
                    <td className="px-4 py-2 text-muted-foreground">{item.material_sku}</td>
                    <td className="px-4 py-2 text-right">{item.quantity}</td>
                    <td className="px-4 py-2 text-right">₱{parseFloat(item.unit_price).toFixed(2)}</td>
                    <td className="px-4 py-2 text-right font-medium">₱{parseFloat(item.total_price).toFixed(2)}</td>
                    <td className="px-4 py-2 text-right">
                      <span className={
                        item.received_quantity && item.received_quantity >= item.quantity
                          ? 'text-success-600 dark:text-success-400 font-medium'
                          : item.received_quantity && item.received_quantity > 0
                            ? 'text-purple-600 dark:text-purple-400 font-medium'
                            : ''
                      }>
                        {item.received_quantity || 0}
                      </span>
                      {item.received_quantity !== undefined && item.received_quantity > 0 && item.received_quantity < item.quantity && (
                        <div className="text-xs text-purple-500 dark:text-purple-400">{item.quantity - item.received_quantity} remaining</div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      </Card>

      {/* Approve / Reject / Cancel confirm dialogs */}
      <ConfirmDialog
        open={!!actionDialog && actionDialog !== 'receive'}
        title={actionDialog === 'approve' ? 'Approve Order' : actionDialog === 'reject' ? 'Reject Order' : 'Cancel Order'}
        message={
          actionDialog === 'approve'
            ? 'Order will be marked as approved. Stock will be updated when items are received. Continue?'
            : actionDialog === 'reject'
              ? 'Are you sure you want to reject this order?'
              : 'Are you sure you want to cancel this order?'
        }
        confirmText={actionDialog === 'approve' ? 'Approve' : actionDialog === 'reject' ? 'Reject' : 'Cancel Order'}
        confirmColor={actionDialog === 'approve' ? 'success' : actionDialog === 'reject' ? 'error' : 'warning'}
        onConfirm={handleAction}
        onCancel={() => setActionDialog(null)}
      />

      {/* Per-item receive dialog */}
      <Dialog open={actionDialog === 'receive' && !!order} onOpenChange={(open) => { if (!open) setActionDialog(null); }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>{order.status === 'partial' ? 'Record Remaining Delivery' : 'Confirm Received Items'}</DialogTitle>
          </DialogHeader>
          <div className="flex items-start gap-2 p-3 rounded-lg bg-info-50 dark:bg-info-500/10 border border-info-200 dark:border-info-500/30 text-xs text-info-700 dark:text-info-300">
            <span className="shrink-0 font-semibold">Info</span>
            <span>Clicking "Mark as Received" will update material stock. Items with 0 are skipped.</span>
          </div>
          {order.status === 'partial' && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/30 text-xs text-purple-700 dark:text-purple-300">
              <span className="shrink-0 font-semibold">Note</span>
              <span>Quantities below show <strong>remaining items to receive</strong>. Already-received items are shown for reference.</span>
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
                  <th className="text-right px-3 py-2 font-semibold text-success-600 dark:text-success-400">Impact</th>
                  <th className="text-right px-3 py-2 font-semibold text-success-600 dark:text-success-400">New Total</th>
                </tr>
              </thead>
              <tbody>
                {(order.items ?? []).map(item => {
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
                    <tr key={item.id} className={`border-b border-border/50 ${isAlreadyDone ? 'opacity-50' : ''}`}>
                      <td className="px-3 py-2">
                        <div className="font-medium">{item.material_name}</div>
                        <div className="text-xs text-muted-foreground">{item.material_sku}</div>
                        {item.purchase_unit && convFactor > 1 && (
                          <div className="text-xs text-info-600 dark:text-info-400">{item.purchase_unit} × {convFactor} = {item.material_unit ?? 'units'}</div>
                        )}
                        {alreadyReceived > 0 && (
                          <div className="text-xs text-purple-600 dark:text-purple-400 mt-0.5">Already received: {alreadyReceived} / {item.quantity}</div>
                        )}
                        {isAlreadyDone && <div className="text-xs text-success-600 dark:text-success-400 font-semibold">✓ Fully received</div>}
                      </td>
                      <td className="px-3 py-2 text-right text-muted-foreground">{currentStock}</td>
                      <td className="px-3 py-2">
                        <Input
                          type="number" min={0} max={remaining} step="any"
                          disabled={isAlreadyDone}
                          value={receiveQtys[item.id] ?? remaining}
                          onChange={e => setReceiveQtys(prev => ({ ...prev, [item.id]: e.target.value }))}
                          className={cn('w-20 ml-auto block text-right', isOverReceiving && 'border-error-500 bg-error-100/50 dark:bg-error-500/10')}
                        />
                        {item.purchase_unit && <div className="text-xs text-muted-foreground text-right mt-0.5">{item.purchase_unit}</div>}
                        {isOverReceiving && <div className="text-xs text-error-500 text-right mt-0.5">Exceeds remaining ({remaining})</div>}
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
            <Button variant="outline" onClick={() => setActionDialog(null)}>Cancel</Button>
            <Button variant="success" onClick={handleAction}>
              <Truck className="size-4" /> Mark as Received
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {formOpen && (
        <PurchaseOrderForm
          id={order.id}
          onClose={() => setFormOpen(false)}
          onSaved={() => { setFormOpen(false); fetchOrder(); }}
        />
      )}

      <PasswordConfirmGate />
    </div>
  );
}
