import React, { useState, useEffect, useRef } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlineSave, HiOutlineX, HiOutlineRefresh } from 'react-icons/hi';
import api from '../../services/api';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';

interface Props { id?: number | null; onClose: () => void; onSaved: () => void }

const UNITS = ['pcs', 'kg', 'g', 'liters', 'ml', 'meters', 'feet', 'rolls', 'boxes', 'sets', 'bottles', 'gallons', 'cans', 'tubes', 'kits'];

// Unit categories for pricing precision
const DISCRETE_UNITS = new Set(['pcs', 'rolls', 'boxes', 'sets', 'bottles', 'cans', 'tubes', 'kits']); // Whole items
const BULK_UNITS = new Set(['kg', 'liters', 'gallons']); // Can have fractional values
const SMALL_UNITS = new Set(['g', 'ml', 'meters', 'feet']); // Very small increments

function getUnitPriceStep(unit: string): { step: string; hint: string } {
  if (DISCRETE_UNITS.has(unit)) {
    return { step: '1', hint: `Price per ${unit} (whole number)` };
  } else if (BULK_UNITS.has(unit)) {
    return { step: '0.01', hint: `Price per ${unit} (2 decimals)` };
  } else if (SMALL_UNITS.has(unit)) {
    return { step: '0.001', hint: `Price per ${unit} (3 decimals)` };
  }
  return { step: '0.01', hint: 'Unit price' };
}

interface MaterialFormState {
  name: string; description: string; sku: string; barcode: string;
  category_id: string | number; supplier_id: string | number; warehouse_id: string | number;
  quantity: number;
  unit: string; unit_price: number; minimum_stock: number;
  maximum_stock: string | number; reorder_point: string | number; warehouse_location: string; image_url: string;
  purchase_unit: string; conversion_factor: string | number;
}
interface LookupItem { id: number; name: string; code?: string }

export default function MaterialForm({ id, onClose, onSaved }: Props) {
  const isEdit = id != null;
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const [form, setForm] = useState<MaterialFormState>({
    name: '', description: '', sku: '', barcode: '', category_id: '',
    supplier_id: '', warehouse_id: '', quantity: 0, unit: 'pcs',
    unit_price: 0, minimum_stock: 0, maximum_stock: '', reorder_point: '',
    warehouse_location: '', image_url: '', purchase_unit: '', conversion_factor: '',
  });
  const [categories, setCategories] = useState<LookupItem[]>([]);
  const [suppliers, setSuppliers] = useState<LookupItem[]>([]);
  const [warehouses, setWarehouses] = useState<LookupItem[]>([]);
  const [loading, setLoading] = useState(false);
  const barcodeManuallyEdited = useRef(false);

  useEffect(() => {
    Promise.all([api.get('/categories'), api.get('/suppliers'), api.get('/warehouses')])
      .then(([catRes, supRes, whRes]) => {
        setCategories(catRes.data);
        setSuppliers(supRes.data.data || supRes.data);
        setWarehouses(whRes.data);
      });
    if (isEdit) {
      barcodeManuallyEdited.current = true; // Don't auto-update barcode when editing
      api.get(`/materials/${id}`).then(res => {
        const m = res.data;
        setForm({
          name: m.name || '', description: m.description || '', sku: m.sku || '', barcode: m.barcode || '',
          category_id: m.category_id || '', supplier_id: m.supplier_id || '', warehouse_id: m.warehouse_id || '',
          quantity: m.quantity || 0,
          unit: m.unit || 'pcs', unit_price: m.unit_price || 0,
          minimum_stock: m.minimum_stock || 0, maximum_stock: m.maximum_stock || '',
          reorder_point: m.reorder_point || '', warehouse_location: m.warehouse_location || '', image_url: m.image_url || '',
          purchase_unit: m.purchase_unit || '', conversion_factor: m.conversion_factor !== null && m.conversion_factor !== undefined ? m.conversion_factor : '',
        });
      }).catch(() => enqueueSnackbar('Failed to load material', { variant: 'error' }));
    }
  }, [id, isEdit, enqueueSnackbar]);

  const handleChange = (field: keyof MaterialFormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    if (field === 'barcode') barcodeManuallyEdited.current = true;
    if (field === 'sku' && !barcodeManuallyEdited.current) {
      setForm(prev => ({ ...prev, sku: e.target.value, barcode: e.target.value }));
    } else if (field === 'warehouse_id') {
      // Auto-prefix location with warehouse code when warehouse changes
      const selectedWarehouse = warehouses.find(w => w.id === parseInt(e.target.value));
      const warehouseCode = selectedWarehouse?.code || '';
      const locationPrefix = warehouseCode ? `${warehouseCode}-` : '';
      setForm(prev => ({ ...prev, warehouse_id: e.target.value, warehouse_location: locationPrefix }));
    } else {
      setForm({ ...form, [field]: e.target.value });
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!await confirm()) return;
    setLoading(true);
    try {
      const data: Record<string, unknown> = { ...form };
      // Remove quantity from update payload - quantity should only be changed via Transactions
      if (isEdit) delete data.quantity;
      Object.keys(data).forEach(k => { if (data[k] === '') data[k] = null; });
      if (isEdit) { await api.put(`/materials/${id}`, data); enqueueSnackbar('Material updated', { variant: 'success' }); }
      else { await api.post('/materials', data); enqueueSnackbar('Material created', { variant: 'success' }); }
      onSaved();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string; details?: { message: string }[] } } };
      enqueueSnackbar(axiosErr.response?.data?.error || axiosErr.response?.data?.details?.[0]?.message || 'Operation failed', { variant: 'error' });
    } finally { setLoading(false); }
  };

  const inputClass = "w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm";
  const labelClass = "block text-xs font-medium text-text-secondary mb-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <h2 className="text-base font-semibold">{isEdit ? 'Edit Material' : 'New Material'}</h2>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-surface-alt"><HiOutlineX size={20} /></button>
        </div>
        <div className="p-5">
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Basic Information */}
            <div>
              <h3 className="text-base font-semibold mb-3">Basic Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-6"><label className={labelClass}>Material Name *</label><input required value={form.name} onChange={handleChange('name')} className={inputClass} /></div>
                <div className="md:col-span-3"><label className={labelClass}>SKU *</label><input required value={form.sku} onChange={handleChange('sku')} disabled={isEdit} className={inputClass + (isEdit ? ' opacity-60' : '')} /></div>
                <div className="md:col-span-3">
                  <label className={labelClass}>Barcode</label>
                  <div className="relative">
                    <input
                      value={form.barcode}
                      onChange={handleChange('barcode')}
                      placeholder={form.sku || 'Auto-filled from SKU'}
                      className={inputClass + ' pr-8'}
                    />
                    {!isEdit && form.barcode !== form.sku && form.sku && (
                      <button
                        type="button"
                        title="Reset to SKU value"
                        onClick={() => { barcodeManuallyEdited.current = false; setForm(prev => ({ ...prev, barcode: prev.sku })); }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-text-secondary hover:text-primary-500"
                      >
                        <HiOutlineRefresh size={14} />
                      </button>
                    )}
                  </div>
                  {!isEdit && <p className="text-xs text-text-secondary mt-1">
                    {form.barcode !== form.sku && form.sku ? 'Custom barcode — click ↺ to reset to SKU' : 'Auto-generated from SKU'}
                  </p>}
                </div>
                <div className="md:col-span-12"><label className={labelClass}>Description</label><textarea rows={2} value={form.description} onChange={handleChange('description')} className={inputClass + ' resize-none'} /></div>
              </div>
            </div>

            <hr className="border-border" />

            {/* Classification */}
            <div>
              <h3 className="text-base font-semibold mb-3">Classification & Source</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div><label className={labelClass}>Category</label><select value={form.category_id as string} onChange={handleChange('category_id')} className={inputClass}><option value="">None</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
                <div><label className={labelClass}>Supplier</label><select value={form.supplier_id as string} onChange={handleChange('supplier_id')} className={inputClass}><option value="">None</option>{suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
                <div><label className={labelClass}>Warehouse {isEdit ? '(Fixed)' : '*'}</label><select value={form.warehouse_id as string} onChange={handleChange('warehouse_id')} disabled={isEdit} className={inputClass + (isEdit ? ' opacity-60 cursor-not-allowed' : '')}><option value="">None</option>{warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select>{isEdit && <p className="text-xs text-text-secondary mt-1">Warehouse is fixed for existing materials</p>}</div>
              </div>
            </div>

            <hr className="border-border" />

            {/* Stock & Pricing */}
            <div>
              <h3 className="text-base font-semibold mb-3">Stock & Pricing</h3>
              <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                <div><label className={labelClass}>Unit</label><select value={form.unit} onChange={handleChange('unit')} className={inputClass}>{UNITS.map(u => <option key={u} value={u}>{u}</option>)}</select></div>
                <div><label className={labelClass}>Quantity {isEdit ? '(View Only)' : ''}</label><input type="number" min={0} value={form.quantity} onChange={handleChange('quantity')} disabled={isEdit} className={inputClass + (isEdit ? ' opacity-60 cursor-not-allowed' : '')} /></div>
                <div><label className={labelClass}>Unit Price (₱)</label><input type="number" min={0} step={getUnitPriceStep(form.unit).step} value={form.unit_price} onChange={handleChange('unit_price')} className={inputClass} title={getUnitPriceStep(form.unit).hint} /></div>
                <div><label className={labelClass}>Min Stock</label><input type="number" min={0} value={form.minimum_stock} onChange={handleChange('minimum_stock')} className={inputClass} /></div>
                <div><label className={labelClass}>Max Stock</label><input type="number" min={0} value={form.maximum_stock} onChange={handleChange('maximum_stock')} className={inputClass} /></div>
                <div><label className={labelClass}>Reorder Point</label><input type="number" min={0} value={form.reorder_point} onChange={handleChange('reorder_point')} className={inputClass} /></div>
              </div>

              {/* Purchase Unit Conversion */}
              <div className="mt-4 p-3 rounded-lg border border-border bg-surface-alt/50">
                <h4 className="text-xs font-semibold text-text-secondary mb-2 uppercase tracking-wide">Purchase Unit Conversion (optional)</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Purchase Unit</label>
                    <select value={form.purchase_unit} onChange={handleChange('purchase_unit')} className={inputClass}>
                      <option value="">Same as stock unit ({form.unit})</option>
                      {UNITS.filter(u => u !== form.unit).map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                    <p className="text-xs text-text-secondary mt-1">Unit used when ordering from suppliers (e.g. box, case, pallet)</p>
                  </div>
                  <div>
                    <label className={labelClass}>
                      {form.purchase_unit ? `${form.purchase_unit}` : 'Purchase'} → {form.unit} conversion factor
                    </label>
                    <input
                      type="number" min="0.001" step="0.001"
                      value={form.conversion_factor}
                      onChange={handleChange('conversion_factor')}
                      disabled={!form.purchase_unit}
                      placeholder={form.purchase_unit ? `e.g. 50 (1 ${form.purchase_unit} = 50 ${form.unit})` : 'Select purchase unit first'}
                      className={inputClass + (!form.purchase_unit ? ' opacity-50 cursor-not-allowed' : '')}
                    />
                    {form.purchase_unit && form.conversion_factor ? (
                      <p className="text-xs text-success-600 dark:text-success-400 mt-1">✓ 1 {form.purchase_unit} = {form.conversion_factor} {form.unit}</p>
                    ) : form.purchase_unit ? (
                      <p className="text-xs text-warning-600 dark:text-warning-400 mt-1">Enter conversion factor to enable auto-conversion on PO receive</p>
                    ) : null}
                  </div>
                </div>
              </div>
              {isEdit && <p className="text-xs text-warning-600 dark:text-warning-400 mt-2 p-2 bg-warning-50 dark:bg-warning-500/10 border border-warning-200 dark:border-warning-500/30 rounded">⚠️ Quantity is locked. To adjust stock, use Transactions (Purchase, Issue, Return, or Transfer).</p>}
              {!isEdit && <p className="text-xs text-text-secondary mt-2">💡 {getUnitPriceStep(form.unit).hint} | To adjust stock quantity later, use Transactions (Purchase, Issue, Return, or Transfer).</p>}
            </div>

            <hr className="border-border" />

            {/* Location */}
            <div>
              <h3 className="text-base font-semibold mb-3">Location {form.warehouse_id && `in ${warehouses.find(w => w.id === Number(form.warehouse_id))?.name || 'Warehouse'}`}</h3>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-4">
                  <label className={labelClass}>Warehouse Location</label>
                  <div className="relative">
                    <input 
                      value={form.warehouse_location} 
                      onChange={handleChange('warehouse_location')} 
                      placeholder={form.warehouse_id ? `${warehouses.find(w => w.id === Number(form.warehouse_id))?.code || 'Code'}-A-01-01` : 'Select warehouse first'} 
                      disabled={!form.warehouse_id}
                      className={inputClass + (!form.warehouse_id ? ' opacity-50 cursor-not-allowed' : '')} 
                    />
                  </div>
                  {form.warehouse_id && <p className="text-xs text-text-secondary mt-1">Format: {warehouses.find(w => w.id === Number(form.warehouse_id))?.code}-A-01-01 (auto-prefixed with warehouse code)</p>}
                </div>
                <div className="md:col-span-8"><label className={labelClass}>Image URL</label><input value={form.image_url} onChange={handleChange('image_url')} className={inputClass} /></div>
              </div>
              <p className="text-xs text-text-secondary mt-2">💡 Location is auto-prefixed with warehouse code (e.g., JPZ-A-01-01 for J-PLAZA). Just enter the location suffix (A-01-01)</p>
            </div>

            <div className="flex justify-end gap-3 pt-1">
              <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-border hover:bg-surface-alt text-sm">Cancel</button>
              <button type="submit" disabled={loading} className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 text-sm">
                <HiOutlineSave size={16} /> {loading ? 'Saving...' : (isEdit ? 'Update Material' : 'Create Material')}
              </button>
            </div>
          </form>
        </div>
      </div>
      <PasswordConfirmGate />
    </div>
  );
}
