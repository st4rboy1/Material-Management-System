import React from 'react';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { UNITS, getUnitPriceStep } from '../hooks/useMaterialForm';
import type { MaterialFormState, LookupItem } from '../hooks/useMaterialForm';

interface MaterialStockPricingProps {
  form: MaterialFormState;
  isEdit: boolean;
  warehouses: LookupItem[];
  handleChange: (
    field: keyof MaterialFormState,
  ) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  selectClass: string;
  labelClass: string;
}

export default function MaterialStockPricing({
  form,
  isEdit,
  warehouses,
  handleChange,
  selectClass,
  labelClass,
}: MaterialStockPricingProps) {
  return (
    <>
      {/* Stock & Pricing */}
      <div>
        <h3 className="text-base font-semibold mb-3">Stock & Pricing</h3>
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          <div>
            <Label className={labelClass}>Unit</Label>
            <select value={form.unit} onChange={handleChange('unit')} className={selectClass}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label className={labelClass}>Quantity {isEdit ? '(View Only)' : ''}</Label>
            <Input
              type="number"
              min={0}
              value={form.quantity}
              onChange={handleChange('quantity')}
              disabled={isEdit}
              className={cn(isEdit && 'opacity-60 cursor-not-allowed')}
            />
          </div>
          <div>
            <Label className={labelClass}>Unit Price (₱)</Label>
            <Input
              type="number"
              min={0}
              step={getUnitPriceStep(form.unit).step}
              value={form.unit_price}
              onChange={handleChange('unit_price')}
              title={getUnitPriceStep(form.unit).hint}
            />
          </div>
          <div>
            <Label className={labelClass}>Min Stock</Label>
            <Input
              type="number"
              min={0}
              value={form.minimum_stock}
              onChange={handleChange('minimum_stock')}
            />
          </div>
          <div>
            <Label className={labelClass}>Max Stock</Label>
            <Input
              type="number"
              min={0}
              value={form.maximum_stock}
              onChange={handleChange('maximum_stock')}
            />
          </div>
          <div>
            <Label className={labelClass}>Reorder Point</Label>
            <Input
              type="number"
              min={0}
              value={form.reorder_point}
              onChange={handleChange('reorder_point')}
            />
          </div>
        </div>

        {/* Purchase Unit Conversion */}
        <div className="mt-4 p-3 rounded-lg border border-border bg-surface-alt/50">
          <h4 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">
            Purchase Unit Conversion (optional)
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className={labelClass}>Purchase Unit</Label>
              <select
                value={form.purchase_unit}
                onChange={handleChange('purchase_unit')}
                className={selectClass}
              >
                <option value="">Same as stock unit ({form.unit})</option>
                {UNITS.filter((u) => u !== form.unit).map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground mt-1">
                Unit used when ordering from suppliers (e.g. box, case, pallet)
              </p>
            </div>
            <div>
              <Label className={labelClass}>
                {form.purchase_unit ? `${form.purchase_unit}` : 'Purchase'} → {form.unit} conversion
                factor
              </Label>
              <Input
                type="number"
                min="0.001"
                step="0.001"
                value={form.conversion_factor}
                onChange={handleChange('conversion_factor')}
                disabled={!form.purchase_unit}
                placeholder={
                  form.purchase_unit
                    ? `e.g. 50 (1 ${form.purchase_unit} = 50 ${form.unit})`
                    : 'Select purchase unit first'
                }
                className={cn(!form.purchase_unit && 'opacity-50 cursor-not-allowed')}
              />
              {form.purchase_unit && form.conversion_factor ? (
                <p className="text-xs text-success-600 dark:text-success-400 mt-1">
                  ✓ 1 {form.purchase_unit} = {form.conversion_factor} {form.unit}
                </p>
              ) : form.purchase_unit ? (
                <p className="text-xs text-warning-600 dark:text-warning-400 mt-1">
                  Enter conversion factor to enable auto-conversion on PO receive
                </p>
              ) : null}
            </div>
          </div>
        </div>
        {isEdit && (
          <p className="text-xs text-warning-600 dark:text-warning-400 mt-2 p-2 bg-warning-50 dark:bg-warning-500/10 border border-warning-200 dark:border-warning-500/30 rounded">
            Quantity is locked. To adjust stock, use Transactions (Purchase, Issue, Return, or
            Transfer).
          </p>
        )}
        {!isEdit && (
          <p className="text-xs text-muted-foreground mt-2">
            {getUnitPriceStep(form.unit).hint} | To adjust stock quantity later, use Transactions
            (Purchase, Issue, Return, or Transfer).
          </p>
        )}
      </div>

      <hr className="border-border" />

      {/* Location */}
      <div>
        <h3 className="text-base font-semibold mb-3">
          Location{' '}
          {form.warehouse_id &&
            `in ${warehouses.find((w) => w.id === Number(form.warehouse_id))?.name || 'Warehouse'}`}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-4">
            <Label className={labelClass}>Warehouse Location</Label>
            <div className="relative">
              <Input
                value={form.warehouse_location}
                onChange={handleChange('warehouse_location')}
                placeholder={
                  form.warehouse_id
                    ? `${warehouses.find((w) => w.id === Number(form.warehouse_id))?.code || 'Code'}-A-01-01`
                    : 'Select warehouse first'
                }
                disabled={!form.warehouse_id}
                className={cn(!form.warehouse_id && 'opacity-50 cursor-not-allowed')}
              />
            </div>
            {form.warehouse_id && (
              <p className="text-xs text-muted-foreground mt-1">
                Format: {warehouses.find((w) => w.id === Number(form.warehouse_id))?.code}
                -A-01-01 (auto-prefixed with warehouse code)
              </p>
            )}
          </div>
          <div className="md:col-span-8">
            <Label className={labelClass}>Image URL</Label>
            <Input value={form.image_url} onChange={handleChange('image_url')} />
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Location is auto-prefixed with warehouse code (e.g., JPZ-A-01-01 for J-PLAZA). Just enter
          the location suffix (A-01-01).
        </p>
      </div>
    </>
  );
}
