import { Save, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { useTransactionForm } from './hooks/useTransactionForm';
import type { TransactionFormInitialValues } from './hooks/useTransactionForm';
import TransactionTypeSelect from './components/TransactionTypeSelect';
import TransactionMaterialSelect from './components/TransactionMaterialSelect';
import TransactionQuantityFields from './components/TransactionQuantityFields';

interface Props {
  id?: string | null;
  onClose: () => void;
  onSaved: () => void;
  initialValues?: TransactionFormInitialValues;
  lockContext?: boolean;
}

export default function TransactionForm({
  id,
  onClose,
  onSaved,
  initialValues,
  lockContext = false,
}: Props) {
  const {
    form,
    setForm,
    loading,
    isEdit,
    availableMaterials,
    issuedMaterials,
    materialsHeld,
    warehouses,
    companies,
    departments,
    employees,
    departmentsWithIssues,
    selectedMaterial,
    setSelectedMaterial,
    fromWarehouseStock,
    toWarehouseStock,
    issueWarehouseStock,
    materialsHeldLoading,
    materialsHeldError,
    issuedMaterialsError,
    issuedMaterialsLoading,
    handleChange,
    handleSubmit,
    PasswordConfirmGate,
  } = useTransactionForm(id, onSaved, initialValues);

  const contextLocked = lockContext && !isEdit;

  const inputClass =
    'w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm';
  const labelClass = 'text-xs text-muted-foreground mb-1';

  return (
    <Dialog
      open={true}
      onOpenChange={(open: boolean) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl w-[min(92vw,56rem)] max-h-[90vh] overflow-hidden bg-surface border-border text-text-primary">
        <DialogDescription className="sr-only">
          Form to create or edit a transaction
        </DialogDescription>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Transaction' : 'New Transaction'}</DialogTitle>
        </DialogHeader>
        <div className="max-h-[calc(90vh-5rem)] overflow-y-auto pr-1">
          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Type selector - always first */}
              <TransactionTypeSelect
                form={form}
                handleChange={handleChange}
                inputClass={inputClass}
                labelClass={labelClass}
                disabled={contextLocked && !!form.type}
              />

              {/* Material selection with warehouse filtering */}
              <TransactionMaterialSelect
                form={form}
                setForm={setForm}
                handleChange={handleChange}
                availableMaterials={availableMaterials}
                issuedMaterials={issuedMaterials}
                materialsHeld={materialsHeld}
                warehouses={warehouses}
                companies={companies}
                departments={departments}
                employees={employees}
                departmentsWithIssues={departmentsWithIssues}
                selectedMaterial={selectedMaterial}
                setSelectedMaterial={setSelectedMaterial}
                fromWarehouseStock={fromWarehouseStock}
                toWarehouseStock={toWarehouseStock}
                materialsHeldLoading={materialsHeldLoading}
                materialsHeldError={materialsHeldError}
                issuedMaterialsError={issuedMaterialsError}
                issuedMaterialsLoading={issuedMaterialsLoading}
                inputClass={inputClass}
                labelClass={labelClass}
                lockContext={contextLocked}
              />

              {/* Quantity input, stock display, warnings (non-transfer types) */}
              <TransactionQuantityFields
                form={form}
                handleChange={handleChange}
                issuedMaterials={issuedMaterials}
                selectedMaterial={selectedMaterial}
                issueWarehouseStock={issueWarehouseStock}
                inputClass={inputClass}
                labelClass={labelClass}
              />

              <div className="md:col-span-6">
                <Label className={labelClass}>Reference Number</Label>
                <Input
                  type="text"
                  value={form.reference_number}
                  onChange={handleChange('reference_number')}
                  placeholder="Auto-generated if empty"
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-6">
                <Label className={labelClass}>Unit Price</Label>
                <Input
                  type="number"
                  min={0}
                  step={0.01}
                  value={form.unit_price}
                  onChange={handleChange('unit_price')}
                  placeholder="Uses material price if empty"
                  className={inputClass}
                />
              </div>

              <div className="md:col-span-12">
                <Label htmlFor="transaction-notes" className={labelClass}>
                  Notes
                </Label>
                <textarea
                  id="transaction-notes"
                  rows={3}
                  value={form.notes}
                  onChange={handleChange('notes')}
                  className={inputClass + ' resize-none'}
                  aria-label="Transaction notes"
                  title="Transaction notes"
                />
              </div>
            </div>

            <DialogFooter className="mt-6">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                {loading ? 'Processing...' : isEdit ? 'Update Transaction' : 'Create Transaction'}
              </Button>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
      <PasswordConfirmGate />
    </Dialog>
  );
}
