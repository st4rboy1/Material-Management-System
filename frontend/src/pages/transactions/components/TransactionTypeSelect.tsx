import React from 'react';
import { Label } from '@/components/ui/label';
import type { TransactionFormState } from '../hooks/useTransactionForm';

interface TransactionTypeSelectProps {
  form: TransactionFormState;
  handleChange: (
    field: keyof TransactionFormState,
  ) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  inputClass: string;
  labelClass: string;
  disabled?: boolean;
}

export default function TransactionTypeSelect({
  form,
  handleChange,
  inputClass,
  labelClass,
  disabled = false,
}: TransactionTypeSelectProps) {
  const typeSelectId = React.useId();

  return (
    <div className="md:col-span-4">
      <Label htmlFor={typeSelectId} className={labelClass}>
        Type *
      </Label>
      <select
        id={typeSelectId}
        required
        value={form.type}
        onChange={handleChange('type')}
        className={inputClass}
        disabled={disabled}
        aria-label="Transaction type"
        title="Transaction type"
      >
        <option value="">Select type...</option>
        <option value="issue">Issue (Stock Out)</option>
        <option value="return">Return (Stock In)</option>
        <option value="transfer">Transfer</option>
      </select>
      {disabled && (
        <p className="text-xs text-muted-foreground mt-1">
          Transaction type is locked from the selected floor-plan seat action.
        </p>
      )}
    </div>
  );
}
