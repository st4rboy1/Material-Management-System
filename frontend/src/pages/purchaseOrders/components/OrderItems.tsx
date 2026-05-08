import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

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

interface OrderItemsProps {
  items: OrderItem[];
}

export default function OrderItems({ items }: OrderItemsProps) {
  return (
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
            {items.map((item) => {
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
                    <div className="font-medium">{item.material_name || '—'}</div>
                    <div className="text-xs text-muted-foreground">{item.material_sku || '—'}</div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">{item.material_sku}</td>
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
  );
}
