import React, { useState, useEffect } from 'react';
import { useSnackbar } from 'notistack';
import { Save, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import api from '../../services/api';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';

interface Props {
  id?: string | null;
  onClose: () => void;
  onSaved: () => void;
}

interface Material {
  id: number;
  name: string;
  sku: string;
  quantity: number | string;
  unit: string;
  is_low_stock: boolean;
  warehouse_id: number;
  warehouse_name: string;
}
interface Warehouse {
  id: number;
  name: string;
  code: string;
}
interface Department {
  id: number;
  name: string;
  code: string;
}
interface IssuedMaterial {
  id: number;
  name: string;
  sku: string;
  unit: string;
  issued_quantity: number;
  returned_quantity: number;
  available_to_return: number;
  from_warehouse_id: number | null;
  from_warehouse_name: string | null;
  from_warehouse_code: string | null;
}
interface MaterialHeld {
  id: number;
  name: string;
  sku: string;
  unit: string;
  quantity_held: number;
}
interface TransactionFormState {
  material_id: string;
  type: string;
  quantity: string;
  notes: string;
  from_warehouse_id: string;
  to_warehouse_id: string;
  department_id: string;
  reference_number: string;
  unit_price: string;
}

export default function TransactionForm({ id, onClose, onSaved }: Props) {
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const [loading, setLoading] = useState(false);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [availableMaterials, setAvailableMaterials] = useState<Material[]>([]);
  const [issuedMaterials, setIssuedMaterials] = useState<IssuedMaterial[]>([]);
  const [materialsHeld, setMaterialsHeld] = useState<MaterialHeld[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentsWithIssues, setDepartmentsWithIssues] = useState<number[]>([]);
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);
  const [fromWarehouseStock, setFromWarehouseStock] = useState<number | null>(null);
  const [toWarehouseStock, setToWarehouseStock] = useState<number | null>(null);
  const [issueWarehouseStock, setIssueWarehouseStock] = useState<number | null>(null);
  const [materialsHeldLoading, setMaterialsHeldLoading] = useState(false);
  const [materialsHeldError, setMaterialsHeldError] = useState<string | null>(null);
  const isEdit = !!id;
  const [form, setForm] = useState<TransactionFormState>({
    material_id: '',
    type: '',
    quantity: '',
    notes: '',
    from_warehouse_id: '',
    to_warehouse_id: '',
    department_id: '',
    reference_number: '',
    unit_price: '',
  });

  useEffect(() => {
    const load = async () => {
      try {
        const [matRes, whRes, deptRes] = await Promise.all([
          api.get('/materials', { params: { limit: 1000 } }),
          api.get('/warehouses'),
          api.get('/departments?limit=200'),
        ]);
        setMaterials(matRes.data.data || []);
        setWarehouses(whRes.data || []);
        setDepartments(deptRes.data.data || []);

        // Fetch departments that have received issued materials (for Return type)
        try {
          const txnRes = await api.get('/transactions', { params: { type: 'issue', limit: 1000 } });
          const issuedDeptIds = new Set(
            (txnRes.data.data || [])
              .filter((t: any) => t.department_id)
              .map((t: any) => t.department_id),
          );
          setDepartmentsWithIssues(Array.from(issuedDeptIds) as number[]);
        } catch {
          // If fetch fails, allow all departments
        }

        if (isEdit && id) {
          const txnRes = await api.get(`/transactions/${id}`);
          const txn = txnRes.data;
          const mat = matRes.data.data?.find((m: Material) => m.id === txn.material_id) || null;
          setSelectedMaterial(mat);
          setForm({
            material_id: String(txn.material_id),
            type: txn.type,
            quantity: String(txn.quantity),
            notes: txn.notes || '',
            from_warehouse_id: txn.from_warehouse_id ? String(txn.from_warehouse_id) : '',
            to_warehouse_id: txn.to_warehouse_id ? String(txn.to_warehouse_id) : '',
            department_id: txn.department_id ? String(txn.department_id) : '',
            reference_number: txn.reference_number || '',
            unit_price: txn.unit_price ? String(txn.unit_price) : '',
          });
        }
      } catch (err) {
        enqueueSnackbar('Failed to load data', { variant: 'error' });
      }
    };
    load();
  }, [isEdit, id, enqueueSnackbar]);

  const handleChange =
    (field: keyof TransactionFormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const value = e.target.value;
      const newForm = { ...form, [field]: value };

      // Reset dependent fields when type changes
      if (field === 'type') {
        newForm.from_warehouse_id = '';
        newForm.to_warehouse_id = '';
        newForm.department_id = '';
        newForm.material_id = '';
      }

      setForm(newForm);
      if (field === 'material_id') {
        setSelectedMaterial(availableMaterials.find((m) => m.id === parseInt(value)) || null);
      }
    };

  // Filter materials based on transaction type and warehouse
  React.useEffect(() => {
    const fromWhId = parseInt(form.from_warehouse_id || '0');

    // For transfer or issue: only show materials from the selected warehouse
    if ((form.type === 'transfer' || form.type === 'issue') && fromWhId > 0) {
      const filteredByWarehouse = materials.filter((m) => m.warehouse_id === fromWhId);
      setAvailableMaterials(filteredByWarehouse);
    } else {
      // For other types: consolidate by SKU across all warehouses
      const seenSkus = new Map<string, Material>();
      for (const mat of materials) {
        const qty = parseFloat(String(mat.quantity));
        if (seenSkus.has(mat.sku)) {
          const existing = seenSkus.get(mat.sku)!;
          const existingQty = parseFloat(String(existing.quantity));
          existing.quantity = existingQty + qty;
        } else {
          seenSkus.set(mat.sku, {
            ...mat,
            quantity: qty,
          });
        }
      }
      setAvailableMaterials(Array.from(seenSkus.values()));
    }
  }, [materials, form.type, form.from_warehouse_id]);

  // Fetch stock levels for the selected material in both warehouses
  React.useEffect(() => {
    if (form.type === 'transfer' && form.material_id && selectedMaterial) {
      const fromWhId = parseInt(form.from_warehouse_id || '0');
      const toWhId = parseInt(form.to_warehouse_id || '0');

      // Find stock in from warehouse by SKU + warehouse
      if (fromWhId > 0) {
        const fromStock = materials.find(
          (m) => m.sku === selectedMaterial.sku && m.warehouse_id === fromWhId,
        );
        setFromWarehouseStock(fromStock ? parseFloat(String(fromStock.quantity)) : 0);
      } else {
        setFromWarehouseStock(null);
      }

      // Find stock in to warehouse by SKU + warehouse
      if (toWhId > 0) {
        const toStock = materials.find(
          (m) => m.sku === selectedMaterial.sku && m.warehouse_id === toWhId,
        );
        setToWarehouseStock(toStock ? parseFloat(String(toStock.quantity)) : 0);
      } else {
        setToWarehouseStock(null);
      }
    } else if (form.type === 'issue' && form.material_id && selectedMaterial) {
      // For issue type: selectedMaterial already has warehouse-specific quantity from availableMaterials
      setIssueWarehouseStock(parseFloat(String(selectedMaterial.quantity)));
    } else {
      setFromWarehouseStock(null);
      setToWarehouseStock(null);
      setIssueWarehouseStock(null);
    }
  }, [
    form.material_id,
    form.from_warehouse_id,
    form.to_warehouse_id,
    form.type,
    materials,
    selectedMaterial,
  ]);

  // Fetch materials issued to selected department for return type
  const [issuedMaterialsError, setIssuedMaterialsError] = React.useState<string | null>(null);
  const [issuedMaterialsLoading, setIssuedMaterialsLoading] = React.useState(false);

  React.useEffect(() => {
    if (form.type === 'return' && form.department_id) {
      const deptId = parseInt(form.department_id);
      setIssuedMaterialsLoading(true);
      setIssuedMaterialsError(null);
      api
        .get(`/transactions/materials-issued-to-department/${deptId}`)
        .then((res) => {
          console.log('Issued materials loaded:', res.data);
          setIssuedMaterials(res.data);
          if (!res.data || res.data.length === 0) {
            setIssuedMaterialsError(
              'No transactions found. Check the department has issue/return transactions.',
            );
          }
        })
        .catch((err) => {
          console.error('Failed to load issued materials:', err);
          setIssuedMaterials([]);
          setIssuedMaterialsError(err.response?.data?.error || 'Failed to load materials');
        })
        .finally(() => setIssuedMaterialsLoading(false));
    } else {
      setIssuedMaterials([]);
      setIssuedMaterialsError(null);
    }
  }, [form.type, form.department_id]);

  // Fetch materials held by department for issue type
  React.useEffect(() => {
    if (form.type === 'issue' && form.department_id) {
      const deptId = parseInt(form.department_id);
      setMaterialsHeldLoading(true);
      setMaterialsHeldError(null);
      api
        .get(`/transactions/materials-held-by-department/${deptId}`)
        .then((res) => {
          console.log('Materials held loaded:', res.data);
          setMaterialsHeld(res.data || []);
        })
        .catch((err) => {
          console.error('Failed to load materials held:', err);
          setMaterialsHeld([]);
          setMaterialsHeldError(err.response?.data?.error || 'Failed to load materials held');
        })
        .finally(() => setMaterialsHeldLoading(false));
    } else {
      setMaterialsHeld([]);
      setMaterialsHeldError(null);
    }
  }, [form.type, form.department_id]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!(await confirm())) return;
    if (form.type === 'transfer' && (!form.from_warehouse_id || !form.to_warehouse_id)) {
      enqueueSnackbar('Both warehouses are required for transfers', { variant: 'warning' });
      return;
    }
    if (form.type === 'issue' && !form.department_id) {
      enqueueSnackbar('Department is required when issuing materials', { variant: 'warning' });
      return;
    }
    if (form.type === 'return' && !form.department_id) {
      enqueueSnackbar('Department is required when returning materials', { variant: 'warning' });
      return;
    }
    if (form.type === 'return' && !form.to_warehouse_id) {
      enqueueSnackbar('Please select which warehouse to return the materials to', {
        variant: 'warning',
      });
      return;
    }
    if (form.type === 'issue' && form.material_id && issueWarehouseStock !== null) {
      const issueQty = parseFloat(form.quantity);
      if (issueQty > issueWarehouseStock) {
        enqueueSnackbar(
          `Cannot issue ${issueQty} pcs. Only ${issueWarehouseStock} pcs available in stock.`,
          { variant: 'error' },
        );
        return;
      }
    }
    if (form.type === 'return' && form.material_id) {
      const selectedIssued = issuedMaterials.find((m) => m.id === parseInt(form.material_id));
      if (selectedIssued && selectedIssued.available_to_return < 0) {
        enqueueSnackbar(
          'Cannot return this material: more was already returned than issued. Contact your administrator.',
          { variant: 'error' },
        );
        return;
      }
      // Validate quantity doesn't exceed available
      if (selectedIssued && selectedIssued.available_to_return > 0) {
        const returnQty = parseFloat(form.quantity);
        if (returnQty > selectedIssued.available_to_return) {
          enqueueSnackbar(
            `Cannot return ${returnQty} pcs. Only ${selectedIssued.available_to_return} pcs available to return.`,
            { variant: 'error' },
          );
          return;
        }
      }
    }
    setLoading(true);
    try {
      if (isEdit && id) {
        const payload = { notes: form.notes, type: form.type };
        await api.put(`/transactions/${id}`, payload);
        enqueueSnackbar('Transaction updated successfully', { variant: 'success' });
      } else {
        const payload: Record<string, any> = {
          material_id: parseInt(form.material_id),
          type: form.type,
          quantity: parseFloat(form.quantity),
          notes: form.notes || undefined,
        };
        if (form.from_warehouse_id) payload.from_warehouse_id = parseInt(form.from_warehouse_id);
        if (form.to_warehouse_id) payload.to_warehouse_id = parseInt(form.to_warehouse_id);
        if (form.department_id) payload.department_id = parseInt(form.department_id);
        if (form.reference_number) payload.reference_number = form.reference_number;
        if (form.unit_price) payload.unit_price = parseFloat(form.unit_price);
        await api.post('/transactions', payload);
        enqueueSnackbar('Transaction created successfully', { variant: 'success' });
      }
      onSaved();
    } catch (err: unknown) {
      const e = err as any;
      const errorData = e.response?.data;

      // Handle double-entry conflict (409)
      if (e.response?.status === 409 && errorData?.po_number) {
        enqueueSnackbar(
          `Open PO ${errorData.po_number} is already pending for this material. Receive from that PO to avoid double-counting.`,
          { variant: 'warning', persist: true },
        );
        return;
      }

      enqueueSnackbar(errorData?.error || 'Transaction failed', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm';
  const labelClass = 'text-xs text-muted-foreground mb-1';

  return (
    <Dialog
      open={true}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl w-[min(92vw,56rem)] max-h-[90vh] overflow-hidden bg-surface border-border text-text-primary">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Transaction' : 'New Transaction'}</DialogTitle>
        </DialogHeader>
        <div className="max-h-[calc(90vh-5rem)] overflow-y-auto pr-1">
          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Type selector - always first */}
              <div className="md:col-span-4">
                <Label className={labelClass}>Type *</Label>
                <select
                  required
                  value={form.type}
                  onChange={handleChange('type')}
                  className={inputClass}
                >
                  <option value="">Select type...</option>
                  <option value="issue">Issue (Stock Out)</option>
                  <option value="return">Return (Stock In)</option>
                  <option value="transfer">Transfer</option>
                </select>
              </div>

              {/* For transfers: warehouse-first flow */}
              {form.type === 'transfer' && (
                <>
                  <div className="md:col-span-4">
                    <Label className={labelClass}>From Warehouse *</Label>
                    <select
                      required
                      value={form.from_warehouse_id}
                      onChange={handleChange('from_warehouse_id')}
                      className={inputClass}
                    >
                      <option value="">Select source warehouse...</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({w.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-4">
                    <Label className={labelClass}>Quantity *</Label>
                    <Input
                      type="number"
                      required
                      min={0.001}
                      step={0.001}
                      value={form.quantity}
                      disabled={!form.from_warehouse_id}
                      onChange={handleChange('quantity')}
                      className={cn(
                        inputClass,
                        !form.from_warehouse_id && 'opacity-50 cursor-not-allowed',
                      )}
                    />
                    <p className="text-xs text-muted-foreground mt-1">Amount to transfer</p>
                  </div>

                  <div className="md:col-span-6">
                    <Label className={labelClass}>Material *</Label>
                    <select
                      required
                      disabled={!form.from_warehouse_id}
                      value={form.material_id}
                      onChange={handleChange('material_id')}
                      className={cn(
                        inputClass,
                        !form.from_warehouse_id && 'opacity-50 cursor-not-allowed',
                      )}
                    >
                      <option value="">
                        {!form.from_warehouse_id
                          ? 'Select source warehouse first...'
                          : 'Select material...'}
                      </option>
                      {availableMaterials.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.sku}) — Stock: {m.quantity} {m.unit}
                          {m.is_low_stock ? ' (low stock)' : ''}
                        </option>
                      ))}
                    </select>
                    {form.from_warehouse_id && form.material_id && fromWarehouseStock !== null && (
                      <p className="text-xs mt-2 p-2 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded text-blue-700 dark:text-blue-300">
                        Available:{' '}
                        <span className="font-semibold">
                          {fromWarehouseStock} {selectedMaterial?.unit || 'units'}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="md:col-span-6">
                    <Label className={labelClass}>To Warehouse *</Label>
                    <select
                      required
                      disabled={!form.material_id}
                      value={form.to_warehouse_id}
                      onChange={handleChange('to_warehouse_id')}
                      className={cn(
                        inputClass,
                        !form.material_id && 'opacity-50 cursor-not-allowed',
                      )}
                    >
                      <option value="">
                        {!form.material_id
                          ? 'Select material first...'
                          : 'Select destination warehouse...'}
                      </option>
                      {warehouses
                        .filter((w) => String(w.id) !== form.from_warehouse_id)
                        .map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name} ({w.code})
                          </option>
                        ))}
                    </select>
                    {form.to_warehouse_id && form.material_id && toWarehouseStock !== null && (
                      <p className="text-xs mt-2 p-2 bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/30 rounded text-green-700 dark:text-green-300">
                        Current stock:{' '}
                        <span className="font-semibold">
                          {toWarehouseStock} {selectedMaterial?.unit || 'units'}
                        </span>
                      </p>
                    )}
                  </div>
                </>
              )}
              {/* For issue: select warehouse first */}
              {form.type === 'issue' && (
                <div className="md:col-span-6">
                  <Label className={labelClass}>Warehouse (to issue from) *</Label>
                  <select
                    required
                    value={form.from_warehouse_id}
                    onChange={handleChange('from_warehouse_id')}
                    className={inputClass}
                  >
                    <option value="">Select warehouse...</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* For non-transfer types: standard flow */}
              {form.type !== 'transfer' && form.type && (
                <>
                  <div className="md:col-span-6">
                    <Label className={labelClass}>Material *</Label>
                    <select
                      required
                      disabled={form.type === 'issue' && !form.from_warehouse_id}
                      value={form.material_id}
                      onChange={handleChange('material_id')}
                      className={cn(
                        inputClass,
                        form.type === 'issue' &&
                          !form.from_warehouse_id &&
                          'opacity-50 cursor-not-allowed',
                      )}
                    >
                      <option value="">
                        {form.type === 'return' && form.department_id
                          ? 'Select material from issued list...'
                          : form.type === 'issue' && !form.from_warehouse_id
                            ? 'Select warehouse first...'
                            : `Select material...`}
                      </option>
                      {form.type === 'return' && form.department_id && issuedMaterials.length > 0
                        ? issuedMaterials.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.sku}) — Issued: {m.issued_quantity} {m.unit} | Available:{' '}
                              {m.available_to_return} {m.unit}
                            </option>
                          ))
                        : form.type === 'return' &&
                            form.department_id &&
                            issuedMaterials.length === 0
                          ? [
                              <option key="none" disabled>
                                No materials issued to this department
                              </option>,
                            ]
                          : availableMaterials.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name} ({m.sku}) — Stock: {m.quantity} {m.unit}
                                {m.is_low_stock ? ' (low stock)' : ''}
                              </option>
                            ))}
                    </select>
                    {form.type === 'return' &&
                      form.department_id &&
                      issuedMaterials.length > 0 &&
                      form.material_id &&
                      (() => {
                        const selectedIssued = issuedMaterials.find(
                          (m) => m.id === parseInt(form.material_id),
                        );
                        const availableQty = selectedIssued?.available_to_return || 0;

                        if (availableQty < 0) {
                          return (
                            <div className="text-xs mt-2 p-2 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded text-error-700 dark:text-error-300">
                              <span className="font-semibold">Data issue:</span> More was returned (
                              {selectedIssued?.returned_quantity}) than issued (
                              {selectedIssued?.issued_quantity}). Cannot return this material.
                              Please contact your administrator.
                            </div>
                          );
                        }

                        return (
                          <p
                            className={`text-xs mt-2 p-2 rounded border ${
                              availableQty > 0
                                ? 'bg-green-50 dark:bg-green-500/10 border-green-200 dark:border-green-500/30 text-green-700 dark:text-green-300'
                                : 'bg-warning-50 dark:bg-warning-500/10 border-warning-200 dark:border-warning-500/30 text-warning-700 dark:text-warning-300'
                            }`}
                          >
                            {availableQty > 0
                              ? 'Available to return:'
                              : 'Limited return availability:'}{' '}
                            <span className="font-semibold">
                              {availableQty} {selectedMaterial?.unit}
                            </span>
                          </p>
                        );
                      })()}
                  </div>

                  <div className="md:col-span-6">
                    <Label className={labelClass}>Quantity *</Label>
                    {(() => {
                      const isDisabled = !!(
                        form.type === 'return' &&
                        form.department_id &&
                        form.material_id &&
                        (issuedMaterials.find((m) => m.id === parseInt(form.material_id))
                          ?.available_to_return || 0) < 0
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
                              ? `Exceeds stock: max ${maxQty} ${selectedMaterial?.unit}`
                              : `Max available: ${maxQty} ${selectedMaterial?.unit}`}
                          </p>
                        );
                      })()}
                    {form.type === 'return' &&
                      form.material_id &&
                      (() => {
                        const selectedMat = issuedMaterials.find(
                          (m) => m.id === parseInt(form.material_id),
                        );
                        if (!selectedMat) return null;
                        const currentQty = parseFloat(form.quantity) || 0;
                        const maxQty = selectedMat.available_to_return;
                        const exceedsMax = currentQty > maxQty && maxQty > 0;
                        return (
                          <p
                            className={`text-xs mt-1 font-medium ${exceedsMax ? 'text-error-600' : 'text-success-600'}`}
                          >
                            {exceedsMax
                              ? `Exceeds available: max ${maxQty} ${selectedMat.unit}`
                              : `Max available: ${maxQty} ${selectedMat.unit}`}
                          </p>
                        );
                      })()}
                  </div>
                </>
              )}

              {form.type === 'issue' && (
                <div className="md:col-span-12">
                  <Label className={labelClass}>
                    Department *{' '}
                    <span className="text-muted-foreground font-normal">(required for issues)</span>
                  </Label>
                  <select
                    required
                    value={form.department_id}
                    onChange={handleChange('department_id')}
                    className={inputClass}
                  >
                    <option value="">Select department receiving materials...</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                  </select>

                  {/* Materials currently held by department */}
                  {form.department_id && (
                    <div className="mt-4">
                      {materialsHeldLoading && (
                        <p className="text-xs text-muted-foreground">
                          Loading materials held by department...
                        </p>
                      )}
                      {materialsHeldError && (
                        <p className="text-xs text-error-600">{materialsHeldError}</p>
                      )}
                      {!materialsHeldLoading && materialsHeld.length > 0 && (
                        <div className="bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded p-3">
                          <p className="text-sm font-medium text-blue-900 dark:text-blue-300 mb-2">
                            Materials currently held by this department:
                          </p>
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left text-muted-foreground">
                              <thead>
                                <tr className="border-b border-blue-200 dark:border-blue-500/30">
                                  <th className="px-2 py-1 font-semibold text-blue-900 dark:text-blue-300">
                                    Material
                                  </th>
                                  <th className="px-2 py-1 font-semibold text-blue-900 dark:text-blue-300">
                                    SKU
                                  </th>
                                  <th className="px-2 py-1 font-semibold text-blue-900 dark:text-blue-300 text-right">
                                    Quantity
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {materialsHeld.map((m) => (
                                  <tr
                                    key={m.id}
                                    className="border-b border-blue-200 dark:border-blue-500/20 hover:bg-blue-100/50 dark:hover:bg-blue-500/5"
                                  >
                                    <td className="px-2 py-1">{m.name}</td>
                                    <td className="px-2 py-1">{m.sku}</td>
                                    <td className="px-2 py-1 text-right font-semibold text-blue-700 dark:text-blue-300">
                                      {m.quantity_held} {m.unit}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                      {!materialsHeldLoading &&
                        materialsHeld.length === 0 &&
                        !materialsHeldError && (
                          <p className="text-xs text-muted-foreground mt-2">
                            This department has no materials in stock. This will be their first
                            issue.
                          </p>
                        )}
                    </div>
                  )}
                </div>
              )}

              {form.type === 'return' && (
                <div className="md:col-span-12 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label className={labelClass}>
                      Department *{' '}
                      <span className="text-muted-foreground font-normal">(who is returning)</span>
                    </Label>
                    <select
                      required
                      value={form.department_id}
                      onChange={handleChange('department_id')}
                      className={inputClass}
                    >
                      <option value="">Select department returning materials...</option>
                      {departments
                        .filter((d) => departmentsWithIssues.includes(d.id))
                        .map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} ({d.code})
                          </option>
                        ))}
                    </select>
                    {departmentsWithIssues.length === 0 && (
                      <p className="text-xs text-muted-foreground mt-1">
                        No departments have received issued materials yet.
                      </p>
                    )}
                  </div>

                  <div>
                    <Label className={labelClass}>
                      Return to Warehouse *{' '}
                      <span className="text-muted-foreground font-normal">
                        (where to put materials back)
                      </span>
                    </Label>
                    <select
                      required
                      value={form.to_warehouse_id}
                      onChange={handleChange('to_warehouse_id')}
                      className={inputClass}
                    >
                      <option value="">Select warehouse...</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({w.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Show table of issued materials for selected department */}
                  {form.department_id && issuedMaterials.length > 0 && (
                    <div className="col-span-2 p-3 rounded-lg border border-border bg-surface-alt">
                      <p className="text-xs font-semibold text-muted-foreground mb-3">
                        Materials held by{' '}
                        {departments.find((d) => d.id === parseInt(form.department_id))?.name}
                      </p>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-border">
                              <th className="text-left py-2 px-2 font-semibold">Material</th>
                              <th className="text-left py-2 px-2 font-semibold">Issued From</th>
                              <th className="text-center py-2 px-2 font-semibold">Issued</th>
                              <th className="text-center py-2 px-2 font-semibold">Returned</th>
                              <th className="text-center py-2 px-2 font-semibold">Available</th>
                            </tr>
                          </thead>
                          <tbody>
                            {issuedMaterials.map((m) => (
                              <tr key={m.id} className="border-b border-border hover:bg-surface">
                                <td className="py-2 px-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setForm((prev) => ({ ...prev, material_id: String(m.id) }));
                                      setSelectedMaterial(m as any);
                                    }}
                                    className="text-primary-500 hover:underline text-left font-medium"
                                  >
                                    {m.name}
                                  </button>
                                  <div className="text-muted-foreground">{m.sku}</div>
                                </td>
                                <td className="py-2 px-2 text-muted-foreground">
                                  {m.from_warehouse_name ? (
                                    <span className="font-mono bg-surface px-1.5 py-0.5 rounded border border-border">
                                      {m.from_warehouse_code}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground">—</span>
                                  )}
                                  {m.from_warehouse_name && (
                                    <span className="ml-1">{m.from_warehouse_name}</span>
                                  )}
                                </td>
                                <td className="py-2 px-2 text-center font-medium">
                                  {m.issued_quantity} {m.unit}
                                </td>
                                <td className="py-2 px-2 text-center text-warning-600 dark:text-warning-400">
                                  {m.returned_quantity} {m.unit}
                                </td>
                                <td className="py-2 px-2 text-center font-semibold text-success-600 dark:text-success-400">
                                  {m.available_to_return} {m.unit}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="text-xs text-muted-foreground mt-2">
                        Click a material name to select it for return.
                      </p>
                    </div>
                  )}

                  {/* Loading state */}
                  {form.department_id && issuedMaterialsLoading && (
                    <div className="col-span-2 p-3 rounded-lg border border-info-200 dark:border-info-500/30 bg-info-50 dark:bg-info-500/10">
                      <p className="text-xs text-info-700 dark:text-info-300">
                        Loading materials...
                      </p>
                    </div>
                  )}

                  {/* Error state */}
                  {form.department_id && issuedMaterialsError && !issuedMaterialsLoading && (
                    <div className="col-span-2 p-3 rounded-lg border border-error-200 dark:border-error-500/30 bg-error-50 dark:bg-error-500/10">
                      <p className="text-xs font-semibold text-error-700 dark:text-error-300 mb-1">
                        Issue loading materials
                      </p>
                      <p className="text-xs text-error-600 dark:text-error-300">
                        {issuedMaterialsError}
                      </p>
                    </div>
                  )}

                  {form.department_id &&
                    issuedMaterials.length === 0 &&
                    !issuedMaterialsLoading &&
                    !issuedMaterialsError && (
                      <div className="col-span-2 p-3 rounded-lg border border-warning-200 dark:border-warning-500/30 bg-warning-50 dark:bg-warning-500/10">
                        <p className="text-xs text-warning-700 dark:text-warning-300">
                          No materials found for this department to return.
                        </p>
                      </div>
                    )}
                </div>
              )}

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
                <Label className={labelClass}>Notes</Label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={handleChange('notes')}
                  className={inputClass + ' resize-none'}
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
