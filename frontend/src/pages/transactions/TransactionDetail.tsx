import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { ArrowLeft, TrendingDown, TrendingUp, Package } from 'lucide-react';
import api from '../../services/api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { formatDateTime } from '../../lib/date';

const typeBadgeVariant: Record<string, 'success' | 'destructive' | 'info' | 'purple' | 'warning'> =
  {
    purchase: 'success',
    issue: 'destructive',
    return: 'info',
    transfer: 'purple',
    adjustment: 'warning',
  };

const typeActionMap: Record<string, string> = {
  purchase: 'Stock Received',
  issue: 'Stock Issued',
  return: 'Stock Returned',
  transfer: 'Stock Transferred',
  adjustment: 'Stock Adjusted',
};

interface Transaction {
  id: string;
  reference_number?: string;
  material_name: string;
  material_sku: string;
  type: string;
  quantity: number;
  previous_quantity: number;
  new_quantity: number;
  total_price?: number;
  performed_by_name: string;
  created_at: string;
  notes?: string;
  from_warehouse_name?: string;
  to_warehouse_name?: string;
  unit_price?: number;
  department_id?: number;
  department_name?: string;
  department_code?: string;
  employee_id?: number;
  employee_name?: string;
  employee_code?: string;
  company_id?: number;
  company_name?: string;
  company_code?: string;
}

interface WarehouseStock {
  warehouse_id: number;
  warehouse_name: string;
  current_quantity: number;
  warehouse_location?: string;
}

export default function TransactionDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [warehouseStocks, setWarehouseStocks] = useState<WarehouseStock[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    api
      .get(`/transactions/${id}`)
      .then((r) => {
        setTransaction(r.data);
        // Fetch warehouse stock for the material after getting transaction
        if (r.data.material_sku) {
          api
            .get(`/materials/search?sku=${encodeURIComponent(r.data.material_sku)}`)
            .then((res) => {
              if (res.data.data && res.data.data.length > 0) {
                const material = res.data.data[0];
                // Fetch all warehouse stocks for this material
                api
                  .get(`/materials/${material.id}`)
                  .then((matRes) => {
                    if (matRes.data.warehouse_stocks) {
                      setWarehouseStocks(matRes.data.warehouse_stocks);
                    }
                  })
                  .catch(() => {});
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {
        enqueueSnackbar('Transaction not found', { variant: 'error' });
        navigate('/transactions');
      })
      .finally(() => setLoading(false));
  }, [id, enqueueSnackbar, navigate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-muted border-t-primary-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!transaction) return null;

  const quantityChange = transaction.new_quantity - transaction.previous_quantity;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/transactions')}
          aria-label="Go back"
        >
          <ArrowLeft className="size-4" /> Back to Transactions
        </Button>
      </div>

      {/* Title & Reference */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold">{transaction.material_name}</h1>
          <p className="text-sm text-muted-foreground mt-2">
            {transaction.reference_number
              ? `Reference: ${transaction.reference_number}`
              : 'No reference number'}
          </p>
        </div>
        <Badge
          variant={typeBadgeVariant[transaction.type] || 'secondary'}
          className="h-fit text-base px-3 py-1"
        >
          {typeActionMap[transaction.type] || transaction.type}
        </Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Main Details Card */}
        <Card className="lg:col-span-2 p-6 space-y-6">
          {/* Material & SKU */}
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Material Information
            </h2>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-surface-alt">
              <Package className="h-5 w-5 text-primary-500" />
              <div>
                <p className="font-semibold">{transaction.material_sku}</p>
                <p className="text-xs text-muted-foreground">{transaction.material_name}</p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Stock Impact Visualization */}
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Stock Impact
            </h2>
            <div className="grid grid-cols-3 gap-3">
              <div className="p-4 rounded-lg bg-surface-alt border border-border">
                <p className="text-xs text-muted-foreground mb-1">Previous Stock</p>
                <p className="text-2xl font-bold text-orange-600 dark:text-orange-400">
                  {transaction.previous_quantity}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-surface-alt border border-primary-200 dark:border-primary-500/50 flex flex-col items-center justify-center">
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center mb-2 ${quantityChange < 0 ? 'bg-destructive/20' : 'bg-success/20'}`}
                >
                  {quantityChange < 0 ? (
                    <TrendingDown
                      className={`h-5 w-5 ${quantityChange < 0 ? 'text-destructive' : 'text-success'}`}
                      aria-hidden="true"
                    />
                  ) : (
                    <TrendingUp
                      className={`h-5 w-5 ${quantityChange < 0 ? 'text-destructive' : 'text-success'}`}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <p
                  className={`text-xl font-bold ${quantityChange < 0 ? 'text-destructive' : 'text-success'}`}
                >
                  {quantityChange > 0 ? '+' : ''}
                  {quantityChange}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-surface-alt border border-border">
                <p className="text-xs text-muted-foreground mb-1">New Stock</p>
                <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {transaction.new_quantity}
                </p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Transaction Details */}
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Transaction Details
            </h2>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="p-3 rounded-lg bg-surface-alt">
                <p className="text-xs text-muted-foreground mb-1">Quantity Moved</p>
                <p className="font-semibold text-lg">{transaction.quantity}</p>
              </div>
              <div className="p-3 rounded-lg bg-surface-alt">
                <p className="text-xs text-muted-foreground mb-1">Unit Price</p>
                <p className="font-semibold text-lg">
                  ₱{parseFloat(String(transaction.unit_price || 0)).toFixed(2)}
                </p>
              </div>
              {transaction.total_price != null && (
                <div className="p-3 rounded-lg bg-surface-alt border border-primary-200 dark:border-primary-500/30 lg:col-span-2">
                  <p className="text-xs text-muted-foreground mb-1">Total Value</p>
                  <p className="font-bold text-xl text-primary-600 dark:text-primary-400">
                    ₱{parseFloat(String(transaction.total_price)).toFixed(2)}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Warehouse Movement */}
          {(transaction.from_warehouse_name || transaction.to_warehouse_name) && (
            <>
              <Separator />
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Warehouse Movement
                </h2>
                <div className="flex items-center gap-3 p-4 rounded-lg bg-surface-alt border border-border">
                  {transaction.from_warehouse_name ? (
                    <>
                      <div className="flex-1">
                        <p className="text-xs text-muted-foreground mb-1">From</p>
                        <p className="font-semibold">{transaction.from_warehouse_name}</p>
                      </div>
                      <div className="text-muted-foreground">→</div>
                    </>
                  ) : null}
                  {transaction.to_warehouse_name ? (
                    <div className="flex-1 text-right">
                      <p className="text-xs text-muted-foreground mb-1">To</p>
                      <p className="font-semibold">{transaction.to_warehouse_name}</p>
                    </div>
                  ) : null}
                </div>
              </div>
            </>
          )}

          {/* Department */}
          {transaction.department_name && (
            <>
              <Separator />
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Org Context
                </h2>
                <div className="space-y-2 p-3 rounded-lg bg-surface-alt">
                  {transaction.company_name && (
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{transaction.company_code || '-'}</Badge>
                      <span className="font-medium">{transaction.company_name}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{transaction.department_code}</Badge>
                    <span className="font-medium">{transaction.department_name}</span>
                  </div>
                  {transaction.employee_name && (
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{transaction.employee_code || '-'}</Badge>
                      <span className="font-medium">{transaction.employee_name}</span>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Notes */}
          {transaction.notes && (
            <>
              <Separator />
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Notes
                </h2>
                <p className="p-4 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 text-sm leading-relaxed">
                  {transaction.notes}
                </p>
              </div>
            </>
          )}
        </Card>

        {/* Sidebar: Metadata & Warehouse Stock */}
        <div className="space-y-5">
          {/* Transaction Metadata */}
          <Card className="p-5 space-y-4">
            <div>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Performed By
              </h3>
              <p className="font-semibold">{transaction.performed_by_name}</p>
            </div>
            <Separator />
            <div>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                Date & Time
              </h3>
              <p className="text-sm font-medium">
                {formatDateTime(
                  transaction.created_at,
                  'en-PH',
                  {
                    year: 'numeric',
                    month: 'short',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  },
                  'Not available',
                )}
              </p>
            </div>
          </Card>

          {/* Current Warehouse Stock */}
          {warehouseStocks.length > 0 && (
            <Card className="p-5 space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                  Stock by Warehouse
                </h3>
                <div className="space-y-3">
                  {warehouseStocks.map((ws) => (
                    <div
                      key={ws.warehouse_id}
                      className="p-3 rounded-lg bg-surface-alt border border-border"
                    >
                      <p className="text-xs text-muted-foreground mb-1">{ws.warehouse_name}</p>
                      <p className="text-lg font-bold text-primary-600 dark:text-primary-400">
                        {ws.current_quantity}
                      </p>
                      {ws.warehouse_location && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Loc: {ws.warehouse_location}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
