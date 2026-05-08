import React, { useState, useEffect } from 'react';
import { useSnackbar } from 'notistack';
import { Save, Plus, Trash2, Info, Loader2 } from 'lucide-react';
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
  DialogDescription,
} from '@/components/ui/dialog';
import { Card } from '@/components/ui/card';
import api from '../../services/api';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';

interface Props {
  id?: string | null;
  onClose: () => void;
  onSaved: () => void;
}

interface LookupItem {
  id: number;
  name: string;
  code?: string;
}
interface Category {
  id: number;
  name: string;
}
interface Material extends LookupItem {
  sku: string;
  unit: string;
  unit_price: string;
  category_id?: number;
  warehouse_id?: number;
  purchase_unit?: string | null;
  conversion_factor?: number | null;
}
interface OrderItem {
  material_id: string;
  quantity: string;
  unit_price: string;
  category_id: string;
}
interface OrderFormState {
  supplier_id: string;
  warehouse_id: string;
  expected_delivery: string;
  notes: string;
}

export default function PurchaseOrderForm({ id, onClose, onSaved }: Props) {
  const isEdit = !!id;
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(isEdit);
  const [suppliers, setSuppliers] = useState<LookupItem[]>([]);
  const [warehouses, setWarehouses] = useState<LookupItem[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [materialWarehouseMap, setMaterialWarehouseMap] = useState<Record<number, Set<number>>>({});
  const [form, setForm] = useState<OrderFormState>({
    supplier_id: '',
    warehouse_id: '',
    expected_delivery: '',
    notes: '',
  });
  const [items, setItems] = useState<OrderItem[]>([
    { material_id: '', quantity: '', unit_price: '', category_id: '' },
  ]);

  useEffect(() => {
    Promise.all([
      api.get('/suppliers'),
      api.get('/warehouses'),
      api.get('/materials', { params: { limit: 1000, grouped: 'true' } }),
      api.get('/categories'),
    ]).then(([supRes, whRes, matRes, catRes]) => {
      setSuppliers(supRes.data.data || supRes.data);
      setWarehouses(whRes.data);
      const matData = matRes.data.data || matRes.data || [];
      setMaterials(matData);
      setCategories(catRes.data.data || catRes.data || []);

      // Build map of material_id -> Set of warehouse_ids with stock
      // Note: matData is flattened (one row per stock), so we deduplicate by material_id
      const warehouseMap: Record<number, Set<number>> = {};
      matData.forEach((row: any) => {
        const matId = row.material_id || row.id;
        const whId = row.warehouse_id;
        if (whId !== null && whId !== undefined) {
          if (!warehouseMap[matId]) {
            warehouseMap[matId] = new Set();
          }
          warehouseMap[matId].add(whId);
        }
      });
      setMaterialWarehouseMap(warehouseMap);
    });
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    api
      .get(`/purchase-orders/${id}`)
      .then((res) => {
        const po = res.data;
        if (po.status !== 'pending') {
          enqueueSnackbar('Only pending orders can be edited', { variant: 'warning' });
          onClose();
          return;
        }
        setForm({
          supplier_id: String(po.supplier_id || ''),
          warehouse_id: String(po.warehouse_id || ''),
          expected_delivery: po.expected_delivery ? po.expected_delivery.slice(0, 10) : '',
          notes: po.notes || '',
        });
        if (po.items && po.items.length > 0) {
          setItems(
            po.items.map((i: any) => ({
              material_id: String(i.material_id),
              quantity: String(i.quantity),
              unit_price: String(i.unit_price),
              category_id: '',
            })),
          );
        }
      })
      .catch(() => enqueueSnackbar('Failed to load order', { variant: 'error' }))
      .finally(() => setLoadingData(false));
  }, [id, isEdit, enqueueSnackbar, onClose]);

  const addItem = () =>
    setItems([...items, { material_id: '', quantity: '', unit_price: '', category_id: '' }]);
  const removeItem = (idx: number) => setItems(items.filter((_, i) => i !== idx));
  const updateItem = (idx: number, field: keyof OrderItem, value: string) => {
    const updated = [...items];
    updated[idx] = { ...updated[idx], [field]: value };
    if (field === 'category_id') {
      updated[idx].material_id = '';
      updated[idx].unit_price = '';
    }
    if (field === 'material_id') {
      const mat = materials.find((m) => m.id === parseInt(value));
      if (mat) updated[idx].unit_price = mat.unit_price;
    }
    setItems(updated);
  };

  const total = items.reduce(
    (sum, i) => sum + parseFloat(i.quantity || '0') * parseFloat(i.unit_price || '0'),
    0,
  );

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!(await confirm())) return;
    if (items.some((i) => !i.material_id || !i.quantity || !i.unit_price)) {
      enqueueSnackbar('All item fields are required', { variant: 'warning' });
      return;
    }
    setLoading(true);
    try {
      const payload = {
        ...form,
        supplier_id: parseInt(form.supplier_id),
        warehouse_id: parseInt(form.warehouse_id),
        items: items.map((i) => ({
          material_id: parseInt(i.material_id),
          quantity: parseFloat(i.quantity),
          unit_price: parseFloat(i.unit_price),
        })),
      };
      if (isEdit) {
        await api.put(`/purchase-orders/${id}`, payload);
        enqueueSnackbar('Purchase order updated', { variant: 'success' });
      } else {
        await api.post('/purchase-orders', payload);
        enqueueSnackbar('Purchase order created', { variant: 'success' });
      }
      onSaved();
    } catch (err: unknown) {
      const e = err as any;
      enqueueSnackbar(e.response?.data?.error || 'Failed to save order', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const selectClass =
    'w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm';
  const detailsComplete = !!(form.supplier_id && form.warehouse_id);

  return (
    <Dialog
      open={true}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-4xl w-[min(95vw,72rem)] max-h-[90vh] overflow-hidden p-0 bg-surface border-border text-text-primary">
        <DialogDescription className="sr-only">
          Form to create or edit a purchase order
        </DialogDescription>
        <DialogHeader className="px-5 pt-5">
          <DialogTitle>{isEdit ? 'Edit Purchase Order' : 'New Purchase Order'}</DialogTitle>
        </DialogHeader>
        <div className="px-5 pb-5 max-h-[calc(90vh-5rem)] overflow-y-auto">
          {loadingData ? (
            <div className="py-8 text-center text-muted-foreground">Loading...</div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start gap-3 p-4 rounded-lg bg-success-50 dark:bg-success-500/10 border border-success-200 dark:border-success-500/30">
                <Info className="text-success-500 shrink-0 mt-0.5 size-5" />
                <div className="text-xs leading-relaxed">
                  <p className="font-semibold text-success-700 dark:text-success-300 mb-1">
                    When to use Purchase Orders
                  </p>
                  <p className="text-success-600 dark:text-success-300">
                    Use POs for <span className="font-medium">formal supplier orders</span> that
                    support tracked receipting. Record the full order, optionally approve it, then
                    receive items at delivery.
                  </p>
                  <p className="text-success-600 dark:text-success-300 mt-1">
                    <span className="font-medium">Important:</span> Receive the same physical items
                    only once to avoid double counting inventory.
                  </p>
                </div>
              </div>
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <h3 className="text-base font-semibold mb-3">Order Details</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <Label className="text-xs">Supplier *</Label>
                      <select
                        aria-label="Supplier"
                        required
                        value={form.supplier_id}
                        onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}
                        className={selectClass}
                      >
                        <option value="">Select supplier...</option>
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label className="text-xs">Warehouse *</Label>
                      <select
                        aria-label="Warehouse"
                        required
                        value={form.warehouse_id}
                        onChange={(e) => {
                          setForm({ ...form, warehouse_id: e.target.value });
                          setItems(items.map((i) => ({ ...i, material_id: '', unit_price: '' })));
                        }}
                        className={selectClass}
                      >
                        <option value="">Select warehouse...</option>
                        {warehouses.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label className="text-xs">Expected Delivery</Label>
                      <Input
                        type="date"
                        value={form.expected_delivery}
                        onChange={(e) => setForm({ ...form, expected_delivery: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-base font-semibold mb-3">Order Items</h3>
                  {!detailsComplete && (
                    <p className="text-xs text-muted-foreground mb-2">
                      Select a supplier and warehouse above first.
                    </p>
                  )}
                  <div
                    className={cn(!detailsComplete && 'opacity-50 pointer-events-none select-none')}
                  >
                    <Card className="overflow-hidden mb-3 py-0 gap-0">
                      <table className="w-full text-sm">
                        <thead className="bg-surface-alt">
                          <tr className="border-b border-border">
                            <th className="text-left px-4 py-2 font-semibold w-36">Category</th>
                            <th className="text-left px-4 py-2 font-semibold">Material</th>
                            <th className="text-left px-4 py-2 font-semibold w-36">Quantity</th>
                            <th className="text-left px-4 py-2 font-semibold w-32">Unit Price</th>
                            <th className="text-right px-4 py-2 font-semibold w-28">Total</th>
                            <th className="w-12" />
                          </tr>
                        </thead>
                        <tbody>
                          {items.map((item, idx) => {
                            const selectedMat = item.material_id
                              ? materials.find((m) => m.id === parseInt(item.material_id))
                              : null;
                            const hasPurchaseUnit = !!selectedMat?.purchase_unit;
                            const convFactor = selectedMat?.conversion_factor ?? 1;
                            const stockImpact =
                              hasPurchaseUnit && convFactor > 1
                                ? parseFloat(item.quantity || '0') * convFactor
                                : null;
                            return (
                              <tr key={idx} className="border-b border-border/50">
                                <td className="px-3 py-2">
                                  <select
                                    aria-label={`Category for item ${idx + 1}`}
                                    value={item.category_id}
                                    onChange={(e) => updateItem(idx, 'category_id', e.target.value)}
                                    className={selectClass}
                                  >
                                    <option value="">All</option>
                                    {categories.map((c) => (
                                      <option key={`${idx}-${c.id}`} value={c.id}>
                                        {c.name}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td className="px-3 py-2">
                                  <select
                                    aria-label={`Material for item ${idx + 1}`}
                                    value={item.material_id}
                                    onChange={(e) => updateItem(idx, 'material_id', e.target.value)}
                                    className={selectClass}
                                  >
                                    <option value="">Select...</option>
                                    {materials
                                      .filter(
                                        (m) =>
                                          (!item.category_id ||
                                            m.category_id === parseInt(item.category_id)) &&
                                          (!form.warehouse_id ||
                                            materialWarehouseMap[m.id]?.has(
                                              parseInt(form.warehouse_id),
                                            )),
                                      )
                                      .filter(
                                        (m, optionIdx, list) =>
                                          list.findIndex((candidate) => candidate.id === m.id) ===
                                          optionIdx,
                                      )
                                      .map((m) => (
                                        <option key={`${idx}-${m.id}`} value={m.id}>
                                          {m.name} ({m.sku})
                                        </option>
                                      ))}
                                  </select>
                                  {hasPurchaseUnit && (
                                    <p className="text-xs text-info-600 dark:text-info-400 mt-0.5">
                                      Ordering in{' '}
                                      <span className="font-medium">
                                        {selectedMat!.purchase_unit}
                                      </span>
                                      {convFactor > 1 && (
                                        <>
                                          {' '}
                                          • 1 {selectedMat!.purchase_unit} = {convFactor}{' '}
                                          {selectedMat!.unit}
                                        </>
                                      )}
                                    </p>
                                  )}
                                </td>
                                <td className="px-3 py-2">
                                  <Input
                                    type="number"
                                    min={0}
                                    value={item.quantity}
                                    onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                                  />
                                  {stockImpact !== null && item.quantity && (
                                    <p className="text-xs text-success-600 dark:text-success-400 mt-0.5">
                                      ⇒ {stockImpact.toFixed(3)} {selectedMat!.unit} added to stock
                                    </p>
                                  )}
                                </td>
                                <td className="px-3 py-2">
                                  <Input
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    value={item.unit_price}
                                    onChange={(e) => updateItem(idx, 'unit_price', e.target.value)}
                                  />
                                </td>
                                <td className="px-3 py-2 text-right font-medium">
                                  ₱
                                  {(
                                    parseFloat(item.quantity || '0') *
                                    parseFloat(item.unit_price || '0')
                                  ).toFixed(2)}
                                </td>
                                <td className="px-3 py-2">
                                  {items.length > 1 && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      onClick={() => removeItem(idx)}
                                      className="text-error-500"
                                    >
                                      <Trash2 className="size-4" />
                                    </Button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </Card>
                    <div className="flex items-center justify-between">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={addItem}
                        className="text-primary-500"
                      >
                        <Plus className="size-4" /> Add Item
                      </Button>
                      <span className="text-lg font-semibold">Total: ₱{total.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <Label className="text-xs">Notes</Label>
                  <textarea
                    aria-label="Notes"
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className={selectClass + ' resize-none'}
                  />
                </div>

                <DialogFooter>
                  <Button type="button" variant="outline" onClick={onClose}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={loading}>
                    {loading ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Save className="size-4" />
                    )}{' '}
                    {loading ? 'Saving...' : isEdit ? 'Update Order' : 'Create Order'}
                  </Button>
                </DialogFooter>
              </form>
            </div>
          )}
        </div>
        <PasswordConfirmGate />
      </DialogContent>
    </Dialog>
  );
}
