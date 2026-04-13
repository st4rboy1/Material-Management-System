import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { useMaterialForm } from './hooks/useMaterialForm';
import MaterialBasicInfo from './components/MaterialBasicInfo';
import MaterialStockPricing from './components/MaterialStockPricing';
import MaterialWarehouseStocks from './components/MaterialWarehouseStocks';

interface Props {
  id?: number | null;
  focusStockId?: number | null;
  focusWarehouseId?: number | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function MaterialForm({
  id,
  focusStockId = null,
  focusWarehouseId = null,
  onClose,
  onSaved,
}: Props) {
  const {
    form,
    isEdit,
    isLocationScopedEdit,
    loading,
    loadingData,
    loadError,
    categories,
    suppliers,
    warehouses,
    handleChange,
    handleAddWarehouseStock,
    handleRemoveWarehouseStock,
    handleWarehouseStockChange,
    handleSubmit,
    resetBarcode,
    PasswordConfirmGate,
  } = useMaterialForm(id, onSaved, {
    focusStockId,
    focusWarehouseId,
  });

  const selectClass =
    'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50';
  const labelClass = 'text-xs font-medium text-muted-foreground mb-1';

  return (
    <Dialog
      open={true}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl w-[min(92vw,56rem)] max-h-[90vh] overflow-hidden bg-surface border-border text-text-primary">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Material' : 'New Material'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? isLocationScopedEdit
                ? 'Update material details and stock settings for the selected storage location'
                : 'Update material details and warehouse stock assignments'
              : 'Create a new material and assign it to warehouses'}
          </DialogDescription>
        </DialogHeader>
        {loadingData ? (
          <div className="max-h-[calc(90vh-5rem)] overflow-y-auto pr-1 py-8 text-center text-muted-foreground">
            Loading material details...
          </div>
        ) : loadError ? (
          <div className="max-h-[calc(90vh-5rem)] overflow-y-auto pr-1 space-y-4">
            <p className="text-sm text-error-600 dark:text-error-400">{loadError}</p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                Close
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="max-h-[calc(90vh-5rem)] overflow-y-auto pr-1">
            <form onSubmit={handleSubmit} className="space-y-5 pb-2">
              <MaterialBasicInfo
                form={form}
                isEdit={isEdit}
                categories={categories}
                suppliers={suppliers}
                handleChange={handleChange}
                resetBarcode={resetBarcode}
                selectClass={selectClass}
                labelClass={labelClass}
              />

              <hr className="border-border" />

              <MaterialWarehouseStocks
                warehouse_stocks={form.warehouse_stocks}
                isEdit={isEdit}
                warehouses={warehouses}
                onAddWarehouseStock={handleAddWarehouseStock}
                onRemoveWarehouseStock={handleRemoveWarehouseStock}
                onWarehouseStockChange={handleWarehouseStockChange}
              />

              <hr className="border-border" />

              <MaterialStockPricing
                form={form}
                handleChange={handleChange}
                selectClass={selectClass}
                labelClass={labelClass}
              />

              <DialogFooter>
                <Button type="button" variant="outline" onClick={onClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  <Save size={16} />{' '}
                  {loading ? 'Saving...' : isEdit ? 'Update Material' : 'Create Material'}
                </Button>
              </DialogFooter>
            </form>
          </div>
        )}
      </DialogContent>
      <PasswordConfirmGate />
    </Dialog>
  );
}
