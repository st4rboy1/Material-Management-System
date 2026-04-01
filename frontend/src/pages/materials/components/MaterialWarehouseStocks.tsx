import { useState } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import type { WarehouseStock, LookupItem } from '../hooks/useMaterialForm';

interface MaterialWarehouseStocksProps {
  warehouse_stocks: WarehouseStock[];
  isEdit: boolean;
  warehouses: LookupItem[];
  onAddWarehouseStock: (warehouse_id: number) => void;
  onRemoveWarehouseStock: (index: number) => void;
  onWarehouseStockChange: (index: number, field: keyof WarehouseStock, value: any) => void;
}

export default function MaterialWarehouseStocks({
  warehouse_stocks,
  isEdit,
  warehouses,
  onAddWarehouseStock,
  onRemoveWarehouseStock,
  onWarehouseStockChange,
}: MaterialWarehouseStocksProps) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedWarehouse, setSelectedWarehouse] = useState<string>('');
  const [initialQuantity, setInitialQuantity] = useState<string>('0');

  const getWarehouseName = (warehouseId: number) => {
    return warehouses.find((w) => w.id === warehouseId)?.name || `Warehouse #${warehouseId}`;
  };

  const getWarehouseCode = (warehouseId: number) => {
    return warehouses.find((w) => w.id === warehouseId)?.code || '???';
  };

  const isWarehouseAlreadyAdded = (warehouseId: number) => {
    return warehouse_stocks.some((stock) => stock.warehouse_id === warehouseId);
  };

  const handleAddWarehouse = () => {
    if (selectedWarehouse) {
      const warehouseId = parseInt(selectedWarehouse);
      // Auto-prefix location with warehouse code
      const warehouseCode = getWarehouseCode(warehouseId);
      const locationPrefix = warehouseCode ? `${warehouseCode}-` : '';

      onAddWarehouseStock(warehouseId);
      // Update the last added stock with quantity and location
      const newStocks = [...warehouse_stocks];
      const lastIdx = newStocks.length - 1;
      if (lastIdx >= 0) {
        newStocks[lastIdx].quantity = parseFloat(initialQuantity) || 0;
        newStocks[lastIdx].warehouse_location = locationPrefix;
      }
      // Trigger update for the newly added stock
      onWarehouseStockChange(warehouse_stocks.length, 'quantity', parseFloat(initialQuantity) || 0);
      onWarehouseStockChange(warehouse_stocks.length, 'warehouse_location', locationPrefix);

      setShowAddModal(false);
      setSelectedWarehouse('');
      setInitialQuantity('0');
    }
  };

  const labelClass = 'text-xs font-medium text-muted-foreground mb-1';
  const selectClass =
    'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50';
  const inputClass =
    'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] disabled:opacity-50';

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-base font-semibold">Warehouse Stock Distribution</h3>
        {!isEdit && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowAddModal(true)}
            disabled={isEdit}
            className="flex gap-1"
          >
            <Plus size={16} />
            Add Warehouse Stock
          </Button>
        )}
      </div>

      {isEdit && warehouse_stocks.length > 0 && (
        <div className="mb-3 p-3 rounded-lg border border-info-200 dark:border-info-500/30 bg-info-50 dark:bg-info-500/10 text-xs text-info-900 dark:text-info-200">
          Stock details are managed separately. To modify quantities and thresholds, use the Stock
          Management interface or Transactions.
        </div>
      )}

      {warehouse_stocks.length === 0 ? (
        <div className="p-6 rounded-lg border border-dashed border-border text-center text-muted-foreground">
          <p className="text-sm">
            {isEdit
              ? 'No warehouse stocks assigned to this material yet.'
              : 'No warehouses added yet. Click "Add Warehouse Stock" to begin.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto border border-border rounded-lg">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-alt">
                <th className="px-4 py-2 text-left font-semibold">Warehouse</th>
                <th className="px-4 py-2 text-right font-semibold">Quantity</th>
                <th className="px-4 py-2 text-right font-semibold">Min Stock</th>
                <th className="px-4 py-2 text-right font-semibold">Max Stock</th>
                <th className="px-4 py-2 text-right font-semibold">Reorder Point</th>
                <th className="px-4 py-2 text-left font-semibold">Location</th>
                {!isEdit && <th className="px-4 py-2 text-center font-semibold">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {warehouse_stocks.map((stock, idx) => (
                <tr key={idx} className="border-b border-border hover:bg-surface-alt/50">
                  <td className="px-4 py-2">{getWarehouseName(stock.warehouse_id)}</td>
                  <td className="px-4 py-2 text-right">
                    {!isEdit ? (
                      <input
                        type="number"
                        min={0}
                        step="0.001"
                        value={stock.quantity}
                        onChange={(e) =>
                          onWarehouseStockChange(idx, 'quantity', parseFloat(e.target.value) || 0)
                        }
                        className={cn(inputClass, 'text-right')}
                      />
                    ) : (
                      <span>{stock.quantity}</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right">
                    {!isEdit ? (
                      <input
                        type="number"
                        min={0}
                        step="0.001"
                        value={stock.minimum_stock}
                        onChange={(e) =>
                          onWarehouseStockChange(
                            idx,
                            'minimum_stock',
                            parseFloat(e.target.value) || 0,
                          )
                        }
                        className={cn(inputClass, 'text-right')}
                      />
                    ) : (
                      <span>{stock.minimum_stock}</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right">
                    {!isEdit ? (
                      <input
                        type="number"
                        min={0}
                        step="0.001"
                        value={stock.maximum_stock ?? ''}
                        onChange={(e) =>
                          onWarehouseStockChange(
                            idx,
                            'maximum_stock',
                            e.target.value ? parseFloat(e.target.value) : null,
                          )
                        }
                        className={cn(inputClass, 'text-right')}
                        placeholder="Optional"
                      />
                    ) : (
                      <span>{stock.maximum_stock ?? '—'}</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right">
                    {!isEdit ? (
                      <input
                        type="number"
                        min={0}
                        step="0.001"
                        value={stock.reorder_point ?? ''}
                        onChange={(e) =>
                          onWarehouseStockChange(
                            idx,
                            'reorder_point',
                            e.target.value ? parseFloat(e.target.value) : null,
                          )
                        }
                        className={cn(inputClass, 'text-right')}
                        placeholder="Optional"
                      />
                    ) : (
                      <span>{stock.reorder_point ?? '—'}</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-left">
                    {!isEdit ? (
                      <input
                        type="text"
                        value={stock.warehouse_location}
                        onChange={(e) =>
                          onWarehouseStockChange(idx, 'warehouse_location', e.target.value)
                        }
                        placeholder={`${getWarehouseCode(stock.warehouse_id)}-A-01-01`}
                        className={inputClass}
                      />
                    ) : (
                      <span className="text-muted-foreground">
                        {stock.warehouse_location || '—'}
                      </span>
                    )}
                  </td>
                  {!isEdit && (
                    <td className="px-4 py-2 text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onRemoveWarehouseStock(idx)}
                        className="h-auto w-auto p-1 text-error-600 hover:text-error-700 hover:bg-error-100/20 dark:text-error-400 dark:hover:text-error-300 dark:hover:bg-error-500/10"
                        aria-label="Remove"
                      >
                        <Trash2 size={16} />
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Warehouse Stock Modal */}
      <Dialog open={showAddModal && !isEdit} onOpenChange={setShowAddModal}>
        <DialogContent className="sm:max-w-md w-[min(92vw,28rem)] bg-surface border-border text-text-primary">
          <DialogHeader>
            <DialogTitle>Add Warehouse Stock</DialogTitle>
            <DialogDescription>
              Select a warehouse and set the initial stock balance for this material
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <Label className={labelClass}>Warehouse</Label>
              <select
                value={selectedWarehouse}
                onChange={(e) => setSelectedWarehouse(e.target.value)}
                className={selectClass}
              >
                <option value="">Select a warehouse...</option>
                {warehouses
                  .filter((w) => !isWarehouseAlreadyAdded(w.id))
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
              </select>
              {warehouses.filter((w) => !isWarehouseAlreadyAdded(w.id)).length === 0 && (
                <p className="text-xs text-warning-600 dark:text-warning-400 mt-1">
                  All warehouses have been added.
                </p>
              )}
            </div>

            <div>
              <Label className={labelClass}>Initial Quantity</Label>
              <Input
                type="number"
                min={0}
                step="0.001"
                value={initialQuantity}
                onChange={(e) => setInitialQuantity(e.target.value)}
                placeholder="0"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Initial stock balance when creating this material in a warehouse. After creation,
                use Transactions to adjust quantities and maintain audit trail.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowAddModal(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleAddWarehouse}
              disabled={!selectedWarehouse}
              variant="default"
            >
              Add Warehouse
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
