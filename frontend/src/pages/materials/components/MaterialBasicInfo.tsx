import React from 'react';
import { RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { MaterialFormState, LookupItem } from '../hooks/useMaterialForm';

interface MaterialBasicInfoProps {
  form: MaterialFormState;
  isEdit: boolean;
  categories: LookupItem[];
  suppliers: LookupItem[];
  warehouses: LookupItem[];
  handleChange: (
    field: keyof MaterialFormState,
  ) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  resetBarcode: () => void;
  selectClass: string;
  labelClass: string;
}

export default function MaterialBasicInfo({
  form,
  isEdit,
  categories,
  suppliers,
  warehouses,
  handleChange,
  resetBarcode,
  selectClass,
  labelClass,
}: MaterialBasicInfoProps) {
  return (
    <>
      {/* Basic Information */}
      <div>
        <h3 className="text-base font-semibold mb-3">Basic Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6">
            <Label className={labelClass}>Material Name *</Label>
            <Input required value={form.name} onChange={handleChange('name')} />
          </div>
          <div className="md:col-span-3">
            <Label className={labelClass}>SKU *</Label>
            <Input
              required
              value={form.sku}
              onChange={handleChange('sku')}
              disabled={isEdit}
              className={cn(isEdit && 'opacity-60')}
            />
          </div>
          <div className="md:col-span-3">
            <Label className={labelClass}>Barcode</Label>
            <div className="relative">
              <Input
                value={form.barcode}
                onChange={handleChange('barcode')}
                placeholder={form.sku || 'Auto-filled from SKU'}
                className="pr-8"
              />
              {!isEdit && form.barcode !== form.sku && form.sku && (
                <Button
                  type="button"
                  variant="ghost"
                  title="Reset to SKU value"
                  onClick={resetBarcode}
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-auto w-auto p-0 text-muted-foreground hover:text-primary-500"
                >
                  <RotateCcw size={14} />
                </Button>
              )}
            </div>
            {!isEdit && (
              <p className="text-xs text-muted-foreground mt-1">
                {form.barcode !== form.sku && form.sku
                  ? 'Custom barcode — click ↺ to reset to SKU'
                  : 'Auto-generated from SKU'}
              </p>
            )}
          </div>
          <div className="md:col-span-12">
            <Label className={labelClass}>Description</Label>
            <textarea
              rows={2}
              value={form.description}
              onChange={handleChange('description')}
              className={cn(selectClass, 'h-auto py-2 resize-none')}
            />
          </div>
        </div>
      </div>

      <hr className="border-border" />

      {/* Classification */}
      <div>
        <h3 className="text-base font-semibold mb-3">Classification & Source</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <Label className={labelClass}>Category</Label>
            <select
              value={form.category_id as string}
              onChange={handleChange('category_id')}
              className={selectClass}
            >
              <option value="">None</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label className={labelClass}>Supplier</Label>
            <select
              value={form.supplier_id as string}
              onChange={handleChange('supplier_id')}
              className={selectClass}
            >
              <option value="">None</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label className={labelClass}>Warehouse {isEdit ? '(Fixed)' : '*'}</Label>
            <select
              value={form.warehouse_id as string}
              onChange={handleChange('warehouse_id')}
              disabled={isEdit}
              className={cn(selectClass, isEdit && 'opacity-60 cursor-not-allowed')}
            >
              <option value="">None</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            {isEdit && (
              <p className="text-xs text-muted-foreground mt-1">
                Warehouse is fixed for existing materials
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
