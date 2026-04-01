import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import {
  ArrowLeft,
  AlertTriangle,
  SquarePen,
  TrendingUp,
  TrendingDown,
  Clock,
  Link,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import MaterialForm from './MaterialForm';
import { formatDate } from '../../lib/date';

interface MaterialDetail {
  id: number;
  name: string;
  sku: string;
  category_name?: string;
  supplier_name?: string;
  warehouse_name?: string;
  warehouse_location?: string;
  quantity: number | string;
  unit: string;
  unit_price: string | number;
  is_low_stock: boolean;
  is_active?: boolean;
  description?: string;
  barcode?: string;
  minimum_stock?: number;
  maximum_stock?: number;
  reorder_point?: number;
  category_id?: number;
  supplier_id?: number;
  warehouse_id?: number;
  created_at?: string;
  updated_at?: string;
}

interface Transaction {
  id: string;
  reference_number?: string;
  type: string;
  quantity: number;
  unit_price?: number;
  total_price?: number;
  created_at: string;
  performed_by_name: string;
  from_warehouse_name?: string;
  to_warehouse_name?: string;
}

export default function MaterialDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { hasRole } = useAuth();
  const [material, setMaterial] = useState<MaterialDetail | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);

  const fetchMaterial = () => {
    if (!id) return;
    setLoading(true);
    api
      .get(`/materials/${id}`)
      .then((r) => setMaterial(r.data))
      .catch(() => {
        enqueueSnackbar('Material not found', { variant: 'error' });
        navigate('/materials');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchMaterial();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch transaction history for this material
  useEffect(() => {
    if (!material?.sku) return;
    api
      .get(
        `/transactions?search=${encodeURIComponent(material.sku)}&limit=10&sort_by=created_at&sort_order=desc`,
      )
      .then((r) => setTransactions(r.data.data || []))
      .catch(() => setTransactions([]));
  }, [material?.sku]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-muted border-t-primary-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!material) return null;

  const totalValue =
    parseFloat(String(material.quantity)) * parseFloat(String(material.unit_price));
  const stockPercentage = material.maximum_stock
    ? Math.round((parseFloat(String(material.quantity)) / material.maximum_stock) * 100)
    : 0;

  const getTransactionBadgeVariant = (
    type: string,
  ): 'success' | 'destructive' | 'info' | 'purple' | 'warning' => {
    const variants: Record<string, 'success' | 'destructive' | 'info' | 'purple' | 'warning'> = {
      purchase: 'success',
      issue: 'destructive',
      return: 'info',
      transfer: 'purple',
      adjustment: 'warning',
    };
    return variants[type] || ('secondary' as any);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => navigate('/materials')}>
          <ArrowLeft className="size-4" /> Back to Materials
        </Button>
        {hasRole('admin', 'manager') && (
          <Button size="sm" onClick={() => setFormOpen(true)}>
            <SquarePen className="size-3.5" /> Edit
          </Button>
        )}
      </div>

      {/* Title Section */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{material.name}</h1>
          <div className="flex items-center gap-3 mt-2">
            <Badge variant="outline">SKU: {material.sku}</Badge>
            {material.barcode && <Badge variant="outline">Barcode: {material.barcode}</Badge>}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          {material.is_low_stock && (
            <Badge variant="warning" className="h-fit">
              Low Stock
            </Badge>
          )}
          {material.is_active === false && (
            <Badge variant="secondary" className="h-fit">
              Archived
            </Badge>
          )}
        </div>
      </div>

      {/* Low Stock Warning */}
      {material.is_low_stock && (
        <div className="flex items-center gap-3 p-4 rounded-lg bg-warning-50 dark:bg-warning-500/10 border border-warning-200 dark:border-warning-500/30">
          <AlertTriangle className="h-5 w-5 text-warning-600 dark:text-warning-400 shrink-0" />
          <div className="flex-1">
            <p className="font-semibold text-warning-900 dark:text-warning-300">
              Low Stock Warning
            </p>
            <p className="text-sm text-warning-800 dark:text-warning-400">
              Current stock is below minimum reorder point. Consider placing a new purchase order.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-5">
          {/* Key Metrics */}
          <Card className="p-6 space-y-5">
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Stock Levels
              </h2>
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 rounded-lg bg-surface-alt border border-border">
                  <p className="text-xs text-muted-foreground mb-2">Current Stock</p>
                  <p className="text-3xl font-bold text-primary-600 dark:text-primary-400">
                    {material.quantity}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">{material.unit}</p>
                </div>
                <div className="p-4 rounded-lg bg-surface-alt border border-border">
                  <p className="text-xs text-muted-foreground mb-2">Unit Price</p>
                  <p className="text-2xl font-bold">
                    ₱{parseFloat(String(material.unit_price)).toFixed(2)}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-surface-alt border border-primary-200 dark:border-primary-500/30">
                  <p className="text-xs text-muted-foreground mb-2">Total Value</p>
                  <p className="text-2xl font-bold text-primary-600 dark:text-primary-400">
                    ₱{isNaN(totalValue) ? '0.00' : totalValue.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>

            {material.maximum_stock && (
              <>
                <Separator />
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-muted-foreground">
                      Capacity: {stockPercentage}%
                    </h3>
                    <span className="text-xs text-muted-foreground">
                      {material.quantity} / {material.maximum_stock}
                    </span>
                  </div>
                  <div className="w-full h-3 bg-surface-alt rounded-full overflow-hidden border border-border">
                    <div
                      className={`h-full transition-all ${
                        stockPercentage < 25
                          ? 'bg-destructive'
                          : stockPercentage < 50
                            ? 'bg-warning'
                            : stockPercentage < 75
                              ? 'bg-info'
                              : 'bg-success'
                      }`}
                      style={{ width: `${Math.min(stockPercentage, 100)}%` }}
                    />
                  </div>
                </div>
              </>
            )}
          </Card>

          {/* Information Grid */}
          <Card className="p-6 space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
                Details
              </h2>
              <div className="grid grid-cols-2 gap-4 text-sm">
                {[
                  ['Category', material.category_name],
                  ['Supplier', material.supplier_name],
                  ['Warehouse', material.warehouse_name],
                  ['Location', material.warehouse_location],
                ].map(([label, val]) => (
                  <div key={label as string} className="p-3 rounded-lg bg-surface-alt">
                    <p className="text-xs text-muted-foreground mb-1">{label}</p>
                    <p className="font-semibold">{val || '—'}</p>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* Stock Levels (Min/Max/Reorder) */}
          {(material.minimum_stock != null ||
            material.maximum_stock != null ||
            material.reorder_point != null) && (
            <Card className="p-6 space-y-4">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Stock Configuration
              </h2>
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 rounded-lg bg-surface-alt border border-border">
                  <p className="text-xs text-muted-foreground mb-2">Minimum Stock</p>
                  <p className="text-xl font-bold">{material.minimum_stock ?? '—'}</p>
                </div>
                <div className="p-4 rounded-lg bg-surface-alt border border-info-200 dark:border-info-500/30">
                  <p className="text-xs text-muted-foreground mb-2">Reorder Point</p>
                  <p className="text-xl font-bold text-info-600 dark:text-info-400">
                    {material.reorder_point ?? '—'}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-surface-alt border border-border">
                  <p className="text-xs text-muted-foreground mb-2">Maximum Stock</p>
                  <p className="text-xl font-bold">{material.maximum_stock ?? '—'}</p>
                </div>
              </div>
            </Card>
          )}

          {/* Description */}
          {material.description && (
            <Card className="p-6 space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Description
              </h2>
              <p className="text-sm leading-relaxed text-foreground">{material.description}</p>
            </Card>
          )}

          {/* Recent Transactions */}
          {transactions.length > 0 && (
            <Card className="p-6 space-y-4">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Recent Activity
              </h2>
              <div className="space-y-3">
                {transactions.slice(0, 5).map((txn) => (
                  <Button
                    key={txn.id}
                    variant="ghost"
                    className="w-full h-auto justify-start p-3 rounded-lg hover:bg-surface-alt border border-border"
                    onClick={() => navigate(`/transactions/${txn.id}`)}
                  >
                    <div className="flex items-center gap-3 w-full">
                      <Badge variant={getTransactionBadgeVariant(txn.type)} className="shrink-0">
                        {txn.type}
                      </Badge>
                      <div className="flex-1 text-left">
                        <p className="text-sm font-medium">
                          {txn.quantity > 0 ? (
                            <TrendingUp className="inline h-3 w-3 mr-1" />
                          ) : (
                            <TrendingDown className="inline h-3 w-3 mr-1" />
                          )}
                          {txn.quantity > 0 ? '+' : ''}
                          {txn.quantity}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {txn.reference_number || 'No reference'}
                        </p>
                      </div>
                      <div className="text-right text-xs text-muted-foreground shrink-0">
                        <p>{formatDate(txn.created_at, undefined, undefined, '—')}</p>
                      </div>
                    </div>
                  </Button>
                ))}
              </div>
              {transactions.length > 5 && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() =>
                    navigate(`/transactions?search=${encodeURIComponent(material.sku)}`)
                  }
                >
                  <Clock className="size-3.5 mr-2" aria-hidden="true" /> View All Transactions
                </Button>
              )}
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          {/* Quick Info */}
          <Card className="p-5 space-y-4">
            <div>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Status
              </h3>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm p-2 rounded bg-surface-alt">
                  <span className="text-muted-foreground">Stock Status</span>
                  <Badge variant={material.is_low_stock ? 'warning' : 'success'}>
                    {material.is_low_stock ? 'Low' : 'OK'}
                  </Badge>
                </div>
              </div>
            </div>
            <Separator />
            <div>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Timestamps
              </h3>
              <div className="space-y-2 text-xs">
                {material.created_at && (
                  <div>
                    <p className="text-muted-foreground">Created</p>
                    <p className="font-medium">
                      {formatDate(material.created_at, undefined, undefined, '—')}
                    </p>
                  </div>
                )}
                {material.updated_at && (
                  <div>
                    <p className="text-muted-foreground">Last Updated</p>
                    <p className="font-medium">
                      {formatDate(material.updated_at, undefined, undefined, '—')}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Quick Actions */}
          <Card className="p-5 space-y-3">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Quick Actions
            </h3>
            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={() => navigate(`/transactions?search=${encodeURIComponent(material.sku)}`)}
            >
              <Clock className="size-3.5 mr-2" aria-hidden="true" /> View All Transactions
            </Button>
            {hasRole('admin', 'manager') && (
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => navigate(`/purchase-orders?material=${material.id}`)}
              >
                <Link className="size-3.5 mr-2" aria-hidden="true" /> Related Purchase Orders
              </Button>
            )}
          </Card>
        </div>
      </div>

      {formOpen && (
        <MaterialForm
          id={material.id}
          onClose={() => setFormOpen(false)}
          onSaved={() => {
            setFormOpen(false);
            fetchMaterial();
          }}
        />
      )}
    </div>
  );
}
