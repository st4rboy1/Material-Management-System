import { AlertTriangle, Bell, Boxes, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatQuantity } from '@/lib/utils';

interface LowStockAlert {
  id: number;
  name: string;
  sku: string;
  quantity: string;
  unit: string;
  minimum_stock: number;
  stock_percentage?: number;
  warehouse_name?: string;
  warehouse_location?: string;
}

interface ReorderAlert {
  id: number;
  name: string;
  sku: string;
  quantity: number;
  reorder_point: number;
  minimum_stock: number;
  unit: string;
  supplier_name?: string;
  warehouse_name?: string;
  warehouse_location?: string;
  stock_percentage: number;
  pending_pos: number;
}

interface OverstockAlert {
  id: number;
  name: string;
  sku: string;
  quantity: number;
  maximum_stock: number;
  unit: string;
  warehouse_name?: string;
  warehouse_location?: string;
  excess: number;
}

interface AlertsSectionProps {
  lowStockAlerts: LowStockAlert[];
  reorderAlerts: ReorderAlert[];
  overstockAlerts: OverstockAlert[];
}

export default function AlertsSection({
  lowStockAlerts,
  reorderAlerts,
  overstockAlerts,
}: AlertsSectionProps) {
  return (
    <>
      {/* Low Stock Alerts */}
      <Card className="overflow-hidden">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2 text-foreground">
            <AlertTriangle className="size-4 text-error-500" />
            Low Stock ({lowStockAlerts.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted/40">
              <tr className="border-b border-border">
                <th className="text-left px-4 py-2 font-semibold">Material</th>
                <th className="text-left px-4 py-2 font-semibold">Location</th>
                <th className="text-left px-4 py-2 font-semibold">Stock</th>
                <th className="text-left px-4 py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {lowStockAlerts.slice(0, 8).map((item) => (
                <tr key={item.id} className="border-b border-border/50">
                  <td className="px-4 py-2">
                    <div className="font-medium">{item.name}</div>
                    <div className="text-xs text-muted-foreground">{item.sku}</div>
                  </td>
                  <td className="px-4 py-2 text-sm">
                    <div className="font-medium">{item.warehouse_name || '—'}</div>
                    {item.warehouse_location && (
                      <div className="text-xs text-muted-foreground">{item.warehouse_location}</div>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {formatQuantity(item.quantity)} {item.unit}
                  </td>
                  <td className="px-4 py-2">
                    <Badge variant={parseFloat(item.quantity) === 0 ? 'destructive' : 'warning'}>
                      {parseFloat(item.quantity) === 0
                        ? 'Out of Stock'
                        : `${item.stock_percentage || 0}%`}
                    </Badge>
                  </td>
                </tr>
              ))}
              {lowStockAlerts.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-6 text-center text-success-600 dark:text-success-500"
                  >
                    <span className="inline-flex items-center gap-2">
                      <CheckCircle2 className="size-4" />
                      All materials stocked
                    </span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Reorder Alerts */}
      <Card className="overflow-hidden">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2 text-foreground">
            <Bell className="size-4 text-warning-500" />
            Reorder Alerts ({reorderAlerts.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted/40">
              <tr className="border-b border-border">
                <th className="text-left px-4 py-2 font-semibold">Material</th>
                <th className="text-left px-4 py-2 font-semibold">Location</th>
                <th className="text-left px-4 py-2 font-semibold">Stock</th>
                <th className="text-left px-4 py-2 font-semibold">Open POs</th>
              </tr>
            </thead>
            <tbody>
              {reorderAlerts.slice(0, 8).map((item) => (
                <tr key={item.id} className="border-b border-border/50">
                  <td className="px-4 py-2">
                    <div className="font-medium">{item.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {item.supplier_name || item.sku}
                    </div>
                  </td>
                  <td className="px-4 py-2 text-sm">
                    <div className="font-medium">{item.warehouse_name || '—'}</div>
                    {item.warehouse_location && (
                      <div className="text-xs text-muted-foreground">{item.warehouse_location}</div>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {formatQuantity(item.quantity)} {item.unit}
                    <div className="text-xs text-muted-foreground">
                      Reorder: {formatQuantity(item.reorder_point)}
                    </div>
                  </td>
                  <td className="px-4 py-2">
                    {item.pending_pos > 0 ? (
                      <Badge variant="info">{item.pending_pos} PO</Badge>
                    ) : (
                      <Badge variant="destructive">None</Badge>
                    )}
                  </td>
                </tr>
              ))}
              {reorderAlerts.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-6 text-center text-success-600 dark:text-success-500"
                  >
                    <span className="inline-flex items-center gap-2">
                      <CheckCircle2 className="size-4" />
                      No reorder needed
                    </span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {overstockAlerts.length > 0 && (
            <>
              <div className="p-4 border-t border-b border-border">
                <h3 className="text-base font-semibold text-foreground inline-flex items-center gap-2">
                  <Boxes className="size-4 text-purple-500" />
                  Overstocked ({overstockAlerts.length})
                </h3>
              </div>
              <table className="w-full text-sm">
                <tbody>
                  {overstockAlerts.slice(0, 4).map((item) => (
                    <tr key={item.id} className="border-b border-border/50">
                      <td className="px-4 py-2 font-medium">{item.name}</td>
                      <td className="px-4 py-2 text-sm">
                        <div className="font-medium">{item.warehouse_name || '—'}</div>
                        {item.warehouse_location && (
                          <div className="text-xs text-muted-foreground">
                            {item.warehouse_location}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {formatQuantity(item.quantity)} / max {formatQuantity(item.maximum_stock)}{' '}
                        {item.unit}
                      </td>
                      <td className="px-4 py-2">
                        <Badge variant="purple">+{formatQuantity(item.excess)}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
