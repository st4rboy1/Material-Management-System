import React, { useId } from 'react';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { UNITS, getUnitPriceStep } from '../hooks/useMaterialForm';
import type { MaterialFormState } from '../hooks/useMaterialForm';

interface MaterialStockPricingProps {
  form: MaterialFormState;
  handleChange: (
    field: keyof MaterialFormState,
  ) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  selectClass: string;
  labelClass: string;
}

export default function MaterialStockPricing({
  form,
  handleChange,
  selectClass,
  labelClass,
}: MaterialStockPricingProps) {
  const idPrefix = useId().replace(/:/g, '');
  const unitSelectId = `material-stock-unit-${idPrefix}`;
  const purchaseUnitSelectId = `material-purchase-unit-${idPrefix}`;

  return (
    <>
      {/* Stock & Pricing */}
      <div>
        <h3 className="text-base font-semibold mb-3">Stock & Pricing</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div>
            <Label htmlFor={unitSelectId} className={labelClass}>
              Unit
            </Label>
            <select
              id={unitSelectId}
              value={form.unit}
              onChange={handleChange('unit')}
              className={selectClass}
              aria-label="Unit"
              title="Unit"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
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
        </div>

        {/* Purchase Unit Conversion */}
        <div className="mt-4 p-3 rounded-lg border border-border bg-surface-alt/50">
          <h4 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">
            Purchase Unit Conversion (optional)
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor={purchaseUnitSelectId} className={labelClass}>
                Purchase Unit
              </Label>
              <select
                id={purchaseUnitSelectId}
                value={form.purchase_unit}
                onChange={handleChange('purchase_unit')}
                className={selectClass}
                aria-label="Purchase unit"
                title="Purchase unit"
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

          {/* Examples Section */}
          <div className="mt-3 p-3 rounded-lg border border-info-200 dark:border-info-500/30 bg-info-50 dark:bg-info-500/10">
            <p className="text-xs font-semibold text-info-900 dark:text-info-200 mb-2">
              📋 Real-world Examples
            </p>
            <div className="space-y-1 text-xs text-info-800 dark:text-info-300">
              <div>
                <strong>Example 1:</strong> You store semiconductor components in pieces but your
                supplier sells in reels.
                <br />→ Purchase Unit:{' '}
                <code className="bg-info-100 dark:bg-info-500/20 px-1 rounded">reels</code>,
                Conversion Factor:{' '}
                <code className="bg-info-100 dark:bg-info-500/20 px-1 rounded">500</code> (1 reel =
                500 pcs)
              </div>
              <div className="mt-1">
                <strong>Example 2:</strong> You stock paint in liters but normally order in buckets.
                <br />→ Purchase Unit:{' '}
                <code className="bg-info-100 dark:bg-info-500/20 px-1 rounded">buckets</code>,
                Conversion Factor:{' '}
                <code className="bg-info-100 dark:bg-info-500/20 px-1 rounded">20</code> (1 bucket =
                20 liters)
              </div>
            </div>
          </div>
        </div>
      </div>

      <hr className="border-border" />

      {/* Image & Media */}
      <div>
        <h3 className="text-base font-semibold mb-3">Image & Media</h3>
        <div className="grid grid-cols-1 gap-4">
          <div>
            <Label className={labelClass}>Image URL</Label>
            <Input value={form.image_url} onChange={handleChange('image_url')} />
          </div>
        </div>
      </div>
    </>
  );
}
