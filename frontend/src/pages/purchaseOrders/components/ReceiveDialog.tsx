import { Truck } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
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

interface ReceiveDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  status: string;
  items: OrderItem[];
  receiveQtys: Record<number, string>;
  onReceiveQtyChange: (itemId: number, value: string) => void;
  materialStocks: Record<number, number>;
}

export default function ReceiveDialog({
  open,
  onClose,
  onConfirm,
  status,
  items,
  receiveQtys,
  onReceiveQtyChange,
  materialStocks,
}: ReceiveDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>
            {status === 'partial' ? 'Record Remaining Delivery' : 'Confirm Received Items'}
          </DialogTitle>
          <DialogDescription>
            Review the remaining quantities to receive for this purchase order.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-start gap-2 p-3 rounded-lg bg-info-50 dark:bg-info-500/10 border border-info-200 dark:border-info-500/30 text-xs text-info-700 dark:text-info-300">
          <span className="shrink-0 font-semibold">Info</span>
          <span>
            Clicking "Mark as Received" will update material stock. Items with 0 are skipped.
          </span>
        </div>
        {status === 'partial' && (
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
              {items.map((item) => {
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
                      <div className="font-medium">{item.material_name || '—'}</div>
                      <div className="text-xs text-muted-foreground">
                        {item.material_sku || '—'}
                      </div>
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
                        onChange={(e) => onReceiveQtyChange(item.id, e.target.value)}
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
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="success" className="!text-white" onClick={onConfirm}>
            <Truck className="size-4" /> Mark as Received
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
