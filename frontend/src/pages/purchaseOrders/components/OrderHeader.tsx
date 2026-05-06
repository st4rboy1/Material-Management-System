import {
  ArrowLeft,
  Calendar,
  AlertCircle,
  DollarSign,
  Package,
  Check,
  Printer,
  FileText,
  Eye,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '../../../lib/date';

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(value);

const formatStatusLabel = (status: string): string => {
  if (status === 'cancelled_partial') return 'CANCELLED (PARTIAL)';
  return status.toUpperCase();
};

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
  cancelled_partial: 'secondary',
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
  cancelled_partial: {
    bg: 'bg-muted',
    text: 'text-muted-foreground',
    border: 'border-border',
    icon: 'text-muted-foreground',
  },
};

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

interface OrderHeaderProps {
  order: PurchaseOrder;
  onBack: () => void;
  onPreview?: () => void;
  onPrint?: () => void;
  onExportPDF?: () => void;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}

export default function OrderHeader({
  order,
  onBack,
  onPreview,
  onPrint,
  onExportPDF,
  actions,
  children,
}: OrderHeaderProps) {
  const totalAmount = parseFloat(order.total_amount);
  const receivedAmount =
    order.items?.reduce((sum, item) => {
      return sum + (item.received_quantity || 0) * parseFloat(item.unit_price);
    }, 0) ?? 0;
  const pendingAmount = totalAmount - receivedAmount;
  const totalItems = order.items?.length ?? 0;
  const fullyReceived =
    order.items?.filter((i) => (i.received_quantity || 0) >= i.quantity).length ?? 0;
  const receivedItems = order.items?.filter((i) => (i.received_quantity || 0) > 0).length ?? 0;

  const colors = statusColor[order.status] || statusColor.pending;

  return (
    <>
      {/* Header */}
      <div className="flex items-center gap-3 print:hidden">
        <Button variant="ghost" size="sm" onClick={onBack}>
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
        <div className="flex items-start gap-3">
          <Badge
            variant={statusVariant[order.status] || 'secondary'}
            className="h-fit text-sm px-3 py-1"
          >
            {formatStatusLabel(order.status)}
          </Badge>
          <div className="flex gap-2 print:hidden flex-wrap justify-end">
            {onPreview && (
              <Button
                variant="outline"
                size="sm"
                onClick={onPreview}
                title="Open a dedicated print preview in a new tab"
                className="flex items-center gap-2"
              >
                <Eye className="size-4" />
                Preview
              </Button>
            )}
            {onPrint && (
              <Button
                variant="outline"
                size="sm"
                onClick={onPrint}
                title="Print Purchase Order"
                className="flex items-center gap-2"
              >
                <Printer className="size-4" />
                Print
              </Button>
            )}
            {onExportPDF && (
              <Button
                variant="outline"
                size="sm"
                onClick={onExportPDF}
                title="Download server-generated PDF"
                className="flex items-center gap-2"
              >
                <FileText className="size-4" />
                PDF
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Status Alert Banner */}
      <div
        className={`flex items-start gap-3 p-4 rounded-lg ${colors.bg} border ${colors.border} print:hidden`}
      >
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

      <div className="print:hidden">{actions}</div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 print:grid-cols-1">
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
                <span className="text-2xl font-bold">{formatCurrency(totalAmount)}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center justify-between p-3 rounded-lg bg-success-50 dark:bg-success-500/10 border border-success-200 dark:border-success-500/30">
                  <span className="text-xs font-medium text-success-700 dark:text-success-300">
                    Received Value
                  </span>
                  <span className="font-bold text-success-700 dark:text-success-300">
                    {formatCurrency(receivedAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-warning-50 dark:bg-warning-500/10 border border-warning-200 dark:border-warning-500/30">
                  <span className="text-xs font-medium text-warning-700 dark:text-warning-300">
                    Pending Value
                  </span>
                  <span className="font-bold text-warning-700 dark:text-warning-300">
                    {formatCurrency(pendingAmount)}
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

          {children}
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          {/* Order Timeline */}
          <Card className="p-5 space-y-4 po-timeline-card">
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
          <Card className="p-5 space-y-3 po-summary-card">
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
                <span className="font-semibold">{formatCurrency(totalAmount)}</span>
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
    </>
  );
}
