import React from 'react';
import { cn, formatQuantity } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { TransactionFormState, IssuedMaterial, Material } from '../hooks/useTransactionForm';

interface TransactionQuantityFieldsProps {
  form: TransactionFormState;
  handleChange: (
    field: keyof TransactionFormState,
  ) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  issuedMaterials: IssuedMaterial[];
  selectedMaterial: Material | null;
  issueWarehouseStock: number | null;
  inputClass: string;
  labelClass: string;
}

export default function TransactionQuantityFields({
  form,
  handleChange,
  issuedMaterials,
  selectedMaterial,
  issueWarehouseStock,
  inputClass,
  labelClass,
}: TransactionQuantityFieldsProps) {
  // Only render for non-transfer types (transfer has its own quantity field in TransactionMaterialSelect)
  if (form.type === 'transfer' || !form.type) return null;

  return (
    <div className="md:col-span-6">
      <Label className={labelClass}>Quantity *</Label>
      {(() => {
        const isDisabled = !!(
          form.type === 'return' &&
          form.department_id &&
          form.material_id &&
          (issuedMaterials.find((m) => m.id === parseInt(form.material_id))?.available_to_return ||
            0) < 0
        );

        return (
          <Input
            type="number"
            required
            min={0.001}
            step={0.001}
            value={form.quantity}
            onChange={handleChange('quantity')}
            disabled={isDisabled}
            className={cn(inputClass, isDisabled && 'opacity-50 cursor-not-allowed')}
          />
        );
      })()}
      <p className="text-xs text-muted-foreground mt-1">Amount to add/remove</p>
      {form.type === 'issue' &&
        form.material_id &&
        issueWarehouseStock !== null &&
        (() => {
          const currentQty = parseFloat(form.quantity) || 0;
          const maxQty = issueWarehouseStock;
          const exceedsMax = currentQty > maxQty && maxQty > 0;
          return (
            <p
              className={`text-xs mt-1 font-medium ${exceedsMax ? 'text-error-600' : 'text-success-600'}`}
            >
              {exceedsMax
                ? `Exceeds stock: max ${formatQuantity(maxQty)} ${selectedMaterial?.unit}`
                : `Max available: ${formatQuantity(maxQty)} ${selectedMaterial?.unit}`}
            </p>
          );
        })()}
      {form.type === 'return' &&
        form.material_id &&
        (() => {
          const selectedMat = issuedMaterials.find((m) => m.id === parseInt(form.material_id));
          if (!selectedMat) return null;
          const currentQty = parseFloat(form.quantity) || 0;
          const maxQty = selectedMat.available_to_return;
          const exceedsMax = currentQty > maxQty && maxQty > 0;
          return (
            <p
              className={`text-xs mt-1 font-medium ${exceedsMax ? 'text-error-600' : 'text-success-600'}`}
            >
              {exceedsMax
                ? `Exceeds available: max ${formatQuantity(maxQty)} ${selectedMat.unit}`
                : `Max available: ${formatQuantity(maxQty)} ${selectedMat.unit}`}
            </p>
          );
        })()}
    </div>
  );
}
