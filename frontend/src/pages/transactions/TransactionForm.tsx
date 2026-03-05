import React, { useState, useEffect } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlineSave, HiOutlineInformationCircle, HiOutlineX } from 'react-icons/hi';
import clsx from 'clsx';
import api from '../../services/api';

interface Props { id?: string | null; onClose: () => void; onSaved: () => void }

interface Material { id: number; name: string; sku: string; quantity: number | string; unit: string; is_low_stock: boolean; warehouse_id: number; warehouse_name: string }
interface Warehouse { id: number; name: string; code: string }
interface Department { id: number; name: string; code: string }
interface TransactionFormState { material_id: string; type: string; quantity: string; notes: string; from_warehouse_id: string; to_warehouse_id: string; department_id: string; reference_number: string; unit_price: string }

export default function TransactionForm({ id, onClose, onSaved }: Props) {
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(false);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [availableMaterials, setAvailableMaterials] = useState<Material[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentsWithIssues, setDepartmentsWithIssues] = useState<number[]>([]);
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);
  const [fromWarehouseStock, setFromWarehouseStock] = useState<number | null>(null);
  const [toWarehouseStock, setToWarehouseStock] = useState<number | null>(null);
  const isEdit = !!id;
  const [form, setForm] = useState<TransactionFormState>({ material_id: '', type: '', quantity: '', notes: '', from_warehouse_id: '', to_warehouse_id: '', department_id: '', reference_number: '', unit_price: '' });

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
              .map((t: any) => t.department_id)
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

  const handleChange = (field: keyof TransactionFormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const value = e.target.value;
    setForm(prev => ({ ...prev, [field]: value }));
    if (field === 'material_id') { 
      setSelectedMaterial(availableMaterials.find(m => m.id === parseInt(value)) || null); 
    }
  };

  // Filter materials based on transaction type and warehouse
  React.useEffect(() => {
    const fromWhId = parseInt(form.from_warehouse_id || '0');
    
    // For transfer with from_warehouse selected: only show materials from that warehouse
    // Otherwise: consolidate by SKU across all warehouses
    if (form.type === 'transfer' && fromWhId > 0) {
      const filteredByWarehouse = materials.filter(m => m.warehouse_id === fromWhId);
      setAvailableMaterials(filteredByWarehouse);
    } else {
      // Consolidate by SKU across all warehouses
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
            quantity: qty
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
        const fromStock = materials.find(m => m.sku === selectedMaterial.sku && m.warehouse_id === fromWhId);
        setFromWarehouseStock(fromStock ? parseFloat(String(fromStock.quantity)) : 0);
      } else {
        setFromWarehouseStock(null);
      }

      // Find stock in to warehouse by SKU + warehouse
      if (toWhId > 0) {
        const toStock = materials.find(m => m.sku === selectedMaterial.sku && m.warehouse_id === toWhId);
        setToWarehouseStock(toStock ? parseFloat(String(toStock.quantity)) : 0);
      } else {
        setToWarehouseStock(null);
      }
    } else {
      setFromWarehouseStock(null);
      setToWarehouseStock(null);
    }
  }, [form.material_id, form.from_warehouse_id, form.to_warehouse_id, form.type, materials, selectedMaterial]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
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
          `⚠️ Open PO: ${errorData.po_number} already pending for this material. Receiving from that PO is recommended to avoid double-counting.`,
          { variant: 'warning', persist: true }
        );
        return;
      }
      
      enqueueSnackbar(errorData?.error || 'Transaction failed', { variant: 'error' });
    }
    finally { setLoading(false); }
  };

  const inputClass = "w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm";
  const labelClass = "block text-xs font-medium text-text-secondary mb-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <h2 className="text-base font-semibold">{isEdit ? `Edit Transaction` : 'New Transaction'}</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-surface-alt"><HiOutlineX size={20} /></button>
        </div>
        <div className="p-5">
          {selectedMaterial && (
            <div className="flex items-start gap-3 p-4 rounded-lg bg-info-50 dark:bg-info-500/10 border border-info-200 dark:border-info-500/30 mb-6">
              <HiOutlineInformationCircle className="text-info-500 shrink-0 mt-0.5" size={20} />
              <div>
                <span className="font-medium">{selectedMaterial.name}</span> — Current Stock: {selectedMaterial.quantity} {selectedMaterial.unit}
                {selectedMaterial.is_low_stock && <span className="ml-2 text-warning-500 font-medium">⚠️ LOW STOCK</span>}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Type selector - always first */}
              <div className="md:col-span-4">
                <label className={labelClass}>Type *</label>
                <select required value={form.type} onChange={handleChange('type')} className={inputClass}>
                  <option value="">Select type...</option>
                  <option value="purchase">Purchase (Stock In)</option>
                  <option value="issue">Issue (Stock Out)</option>
                  <option value="return">Return (Stock In)</option>
                  <option value="adjustment">Adjustment</option>
                  <option value="transfer">Transfer</option>
                </select>
              </div>

              {/* Guidance for Purchase type */}
              {form.type === 'purchase' && (
                <div className="md:col-span-8">
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-warning-50 dark:bg-warning-500/10 border border-warning-200 dark:border-warning-500/30">
                    <HiOutlineInformationCircle className="text-warning-500 shrink-0 mt-0.5" size={18} />
                    <div className="text-xs leading-relaxed">
                      <p className="font-semibold text-warning-700 dark:text-warning-300 mb-1">📋 Tip: When to use Purchase Transactions</p>
                      <p className="text-warning-600 dark:text-warning-300">
                        <span className="font-medium">Use POs</span> for formal supplier orders (planned stock). 
                        <span className="font-medium block mt-1">Use Transactions</span> for ad-hoc purchases or manual adjustments only.
                      </p>
                      <p className="text-warning-600 dark:text-warning-300 mt-1">
                        ⚠️ <span className="font-medium">Check for POs first:</span> If you have a pending/planned PO for this material, you'll get a warning. Either receive that PO or cancel it first.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* For transfers: warehouse-first flow */}
              {form.type === 'transfer' && (
                <>
                  <div className="md:col-span-4">
                    <label className={labelClass}>From Warehouse *</label>
                    <select required value={form.from_warehouse_id} onChange={handleChange('from_warehouse_id')} className={inputClass}>
                      <option value="">Select source warehouse...</option>
                      {warehouses.map(w => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
                    </select>
                  </div>

                  <div className="md:col-span-4">
                    <label className={labelClass}>Quantity *</label>
                    <input type="number" required min={0.001} step="0.001" value={form.quantity} disabled={!form.from_warehouse_id} onChange={handleChange('quantity')} className={clsx(inputClass, !form.from_warehouse_id && 'opacity-50 cursor-not-allowed')} />
                    <p className="text-xs text-text-secondary mt-1">Amount to transfer</p>
                  </div>

                  <div className="md:col-span-6">
                    <label className={labelClass}>Material *</label>
                    <select required disabled={!form.from_warehouse_id} value={form.material_id} onChange={handleChange('material_id')} className={clsx(inputClass, !form.from_warehouse_id && 'opacity-50 cursor-not-allowed')}>
                      <option value="">{!form.from_warehouse_id ? 'Select source warehouse first...' : 'Select material...'}</option>
                      {availableMaterials.map(m => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.sku}) — Stock: {m.quantity} {m.unit}
                          {m.is_low_stock ? ' ⚠️' : ''}
                        </option>
                      ))}
                    </select>
                    {form.from_warehouse_id && form.material_id && fromWarehouseStock !== null && (
                      <p className="text-xs mt-2 p-2 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded text-blue-700 dark:text-blue-300">
                        📦 Available: <span className="font-semibold">{fromWarehouseStock} {selectedMaterial?.unit || 'units'}</span>
                      </p>
                    )}
                  </div>

                  <div className="md:col-span-6">
                    <label className={labelClass}>To Warehouse *</label>
                    <select required disabled={!form.material_id} value={form.to_warehouse_id} onChange={handleChange('to_warehouse_id')} className={clsx(inputClass, !form.material_id && 'opacity-50 cursor-not-allowed')}>
                      <option value="">{!form.material_id ? 'Select material first...' : 'Select destination warehouse...'}</option>
                      {warehouses.filter(w => String(w.id) !== form.from_warehouse_id).map(w => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
                    </select>
                    {form.to_warehouse_id && form.material_id && toWarehouseStock !== null && (
                      <p className="text-xs mt-2 p-2 bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/30 rounded text-green-700 dark:text-green-300">
                        📦 Current stock: <span className="font-semibold">{toWarehouseStock} {selectedMaterial?.unit || 'units'}</span>
                      </p>
                    )}
                  </div>
                </>
              )}

              {/* For non-transfer types: standard flow */}
              {form.type !== 'transfer' && form.type && (
                <>
                  <div className="md:col-span-6">
                    <label className={labelClass}>Material *</label>
                    <select required value={form.material_id} onChange={handleChange('material_id')} className={inputClass}>
                      <option value="">Select material...</option>
                      {availableMaterials.map(m => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.sku}) — Stock: {m.quantity} {m.unit}
                          {m.is_low_stock ? ' ⚠️' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-6">
                    <label className={labelClass}>Quantity *</label>
                    <input type="number" required min={0.001} step="0.001" value={form.quantity} onChange={handleChange('quantity')} className={inputClass} />
                    <p className="text-xs text-text-secondary mt-1">{form.type === 'adjustment' ? 'Sets absolute quantity' : 'Amount to add/remove'}</p>
                  </div>
                </>
              )}

              {form.type === 'issue' && (
                <div className="md:col-span-12">
                  <label className={labelClass}>Department * <span className="text-text-secondary font-normal">(required for issues)</span></label>
                  <select
                    required
                    value={form.department_id}
                    onChange={handleChange('department_id')}
                    className={inputClass}
                  >
                    <option value="">Select department receiving materials...</option>
                    {departments.map(d => (
                      <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                    ))}
                  </select>
                </div>
              )}

              {form.type === 'return' && (
                <div className="md:col-span-12">
                  <label className={labelClass}>Department * <span className="text-text-secondary font-normal">(departments that received issued materials)</span></label>
                  <select
                    required
                    value={form.department_id}
                    onChange={handleChange('department_id')}
                    className={inputClass}
                  >
                    <option value="">Select department returning materials...</option>
                    {departments
                      .filter(d => departmentsWithIssues.includes(d.id))
                      .map(d => (
                        <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                      ))}
                  </select>
                  {departmentsWithIssues.length === 0 && (
                    <p className="text-xs text-text-secondary mt-1">⚠️ No departments have received issued materials yet.</p>
                  )}
                </div>
              )}

              <div className="md:col-span-6">
                <label className={labelClass}>Reference Number</label>
                <input type="text" value={form.reference_number} onChange={handleChange('reference_number')} placeholder="Auto-generated if empty" className={inputClass} />
              </div>
              <div className="md:col-span-6">
                <label className={labelClass}>Unit Price</label>
                <input type="number" min={0} step="0.01" value={form.unit_price} onChange={handleChange('unit_price')} placeholder="Uses material price if empty" className={inputClass} />
              </div>

              <div className="md:col-span-12">
                <label className={labelClass}>Notes</label>
                <textarea rows={3} value={form.notes} onChange={handleChange('notes')} className={inputClass + ' resize-none'} />
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-border hover:bg-surface-alt text-sm">Cancel</button>
              <button type="submit" disabled={loading} className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 text-sm">
                <HiOutlineSave size={16} /> {loading ? 'Processing...' : (isEdit ? 'Update Transaction' : 'Create Transaction')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
