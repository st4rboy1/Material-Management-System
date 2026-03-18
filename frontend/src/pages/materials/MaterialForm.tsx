import React, { useState, useEffect, useRef } from 'react';
import { useSnackbar } from 'notistack';
import { Save, RotateCcw } from 'lucide-react';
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
  id?: number | null;
  onClose: () => void;
  onSaved: () => void;
}

const UNITS = [
  'pcs',
  'kg',
  'g',
  'liters',
  'ml',
  'meters',
  'feet',
  'rolls',
  'boxes',
  'sets',
  'bottles',
  'gallons',
  'cans',
  'tubes',
  'kits',
];

// Unit categories for pricing precision
const DISCRETE_UNITS = new Set([
  'pcs',
  'rolls',
  'boxes',
  'sets',
  'bottles',
  'cans',
  'tubes',
  'kits',
]); // Whole items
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
  name: string;
  description: string;
  sku: string;
  barcode: string;
  category_id: string | number;
  supplier_id: string | number;
  warehouse_id: string | number;
  quantity: number;
  unit: string;
  unit_price: number;
  minimum_stock: number;
  maximum_stock: string | number;
  reorder_point: string | number;
  warehouse_location: string;
  image_url: string;
  purchase_unit: string;
  conversion_factor: string | number;
}
interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

export default function MaterialForm({ id, onClose, onSaved }: Props) {
  const isEdit = id != null;
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const [form, setForm] = useState<MaterialFormState>({
    name: '',
    description: '',
    sku: '',
    barcode: '',
    category_id: '',
    supplier_id: '',
    warehouse_id: '',
    quantity: 0,
    unit: 'pcs',
    unit_price: 0,
    minimum_stock: 0,
    maximum_stock: '',
    reorder_point: '',
    warehouse_location: '',
    image_url: '',
    purchase_unit: '',
    conversion_factor: '',
  });
  const [categories, setCategories] = useState<LookupItem[]>([]);
  const [suppliers, setSuppliers] = useState<LookupItem[]>([]);
  const [warehouses, setWarehouses] = useState<LookupItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(isEdit);
  const [loadError, setLoadError] = useState<string | null>(null);
  const barcodeManuallyEdited = useRef(false);

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/categories'), api.get('/suppliers'), api.get('/warehouses')])
      .then(([catRes, supRes, whRes]) => {
        if (!active) return;
        setCategories(catRes.data);
        setSuppliers(supRes.data.data || supRes.data);
        setWarehouses(whRes.data);
      })
      .catch(() => {
        if (!active) return;
        enqueueSnackbar('Failed to load form options', { variant: 'error' });
      });
    if (isEdit) {
      barcodeManuallyEdited.current = true; // Don't auto-update barcode when editing
      api
        .get(`/materials/${id}`)
        .then((res) => {
          if (!active) return;
          const m = res.data;
          setForm({
            name: m.name || '',
            description: m.description || '',
            sku: m.sku || '',
            barcode: m.barcode || '',
            category_id: m.category_id || '',
            supplier_id: m.supplier_id || '',
            warehouse_id: m.warehouse_id || '',
            quantity: m.quantity || 0,
            unit: m.unit || 'pcs',
            unit_price: m.unit_price || 0,
            minimum_stock: m.minimum_stock || 0,
            maximum_stock: m.maximum_stock || '',
            reorder_point: m.reorder_point || '',
            warehouse_location: m.warehouse_location || '',
            image_url: m.image_url || '',
            purchase_unit: m.purchase_unit || '',
            conversion_factor:
              m.conversion_factor !== null && m.conversion_factor !== undefined
                ? m.conversion_factor
                : '',
          });
        })
        .catch(() => {
          if (!active) return;
          setLoadError('Failed to load material details.');
          enqueueSnackbar('Failed to load material', { variant: 'error' });
        })
        .finally(() => {
          if (!active) return;
          setLoadingData(false);
        });
    } else {
      setLoadingData(false);
    }

    return () => {
      active = false;
    };
  }, [id, isEdit, enqueueSnackbar]);

  const handleChange =
    (field: keyof MaterialFormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      if (field === 'barcode') barcodeManuallyEdited.current = true;
      if (field === 'sku' && !barcodeManuallyEdited.current) {
        setForm((prev) => ({ ...prev, sku: e.target.value, barcode: e.target.value }));
      } else if (field === 'warehouse_id') {
        // Auto-prefix location with warehouse code when warehouse changes
        const selectedWarehouse = warehouses.find((w) => w.id === parseInt(e.target.value));
        const warehouseCode = selectedWarehouse?.code || '';
        const locationPrefix = warehouseCode ? `${warehouseCode}-` : '';
        setForm((prev) => ({
          ...prev,
          warehouse_id: e.target.value,
          warehouse_location: locationPrefix,
        }));
      } else {
        setForm({ ...form, [field]: e.target.value });
      }
    };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!(await confirm())) return;
    setLoading(true);
    try {
      const data: Record<string, unknown> = { ...form };
      // Remove quantity from update payload - quantity should only be changed via Transactions
      if (isEdit) delete data.quantity;
      Object.keys(data).forEach((k) => {
        if (data[k] === '') data[k] = null;
      });
      if (isEdit) {
        await api.put(`/materials/${id}`, data);
        enqueueSnackbar('Material updated', { variant: 'success' });
      } else {
        await api.post('/materials', data);
        enqueueSnackbar('Material created', { variant: 'success' });
      }
      onSaved();
    } catch (err: unknown) {
      const axiosErr = err as {
        response?: { data?: { error?: string; details?: { message: string }[] } };
      };
      enqueueSnackbar(
        axiosErr.response?.data?.error ||
          axiosErr.response?.data?.details?.[0]?.message ||
          'Operation failed',
        { variant: 'error' },
      );
    } finally {
      setLoading(false);
    }
  };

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
                          onClick={() => {
                            barcodeManuallyEdited.current = false;
                            setForm((prev) => ({ ...prev, barcode: prev.sku }));
                          }}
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

              <hr className="border-border" />

              {/* Stock & Pricing */}
              <div>
                <h3 className="text-base font-semibold mb-3">Stock & Pricing</h3>
                <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                  <div>
                    <Label className={labelClass}>Unit</Label>
                    <select
                      value={form.unit}
                      onChange={handleChange('unit')}
                      className={selectClass}
                    >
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
                        {form.purchase_unit ? `${form.purchase_unit}` : 'Purchase'} → {form.unit}{' '}
                        conversion factor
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
                    Quantity is locked. To adjust stock, use Transactions (Purchase, Issue, Return,
                    or Transfer).
                  </p>
                )}
                {!isEdit && (
                  <p className="text-xs text-muted-foreground mt-2">
                    {getUnitPriceStep(form.unit).hint} | To adjust stock quantity later, use
                    Transactions (Purchase, Issue, Return, or Transfer).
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
                  Location is auto-prefixed with warehouse code (e.g., JPZ-A-01-01 for J-PLAZA).
                  Just enter the location suffix (A-01-01).
                </p>
              </div>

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
