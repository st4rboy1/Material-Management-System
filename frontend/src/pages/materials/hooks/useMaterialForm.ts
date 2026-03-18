import React, { useState, useEffect, useRef } from 'react';
import { useSnackbar } from 'notistack';
import api from '../../../services/api';
import { usePasswordConfirm } from '../../../hooks/usePasswordConfirm';

export const UNITS = [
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

export function getUnitPriceStep(unit: string): { step: string; hint: string } {
  if (DISCRETE_UNITS.has(unit)) {
    return { step: '1', hint: `Price per ${unit} (whole number)` };
  } else if (BULK_UNITS.has(unit)) {
    return { step: '0.01', hint: `Price per ${unit} (2 decimals)` };
  } else if (SMALL_UNITS.has(unit)) {
    return { step: '0.001', hint: `Price per ${unit} (3 decimals)` };
  }
  return { step: '0.01', hint: 'Unit price' };
}

export interface MaterialFormState {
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

export interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

export function useMaterialForm(id?: number | null, onSaved?: () => void) {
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
      onSaved?.();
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

  const resetBarcode = () => {
    barcodeManuallyEdited.current = false;
    setForm((prev) => ({ ...prev, barcode: prev.sku }));
  };

  return {
    form,
    setForm,
    isEdit,
    loading,
    loadingData,
    loadError,
    categories,
    suppliers,
    warehouses,
    barcodeManuallyEdited,
    handleChange,
    handleSubmit,
    resetBarcode,
    confirm,
    PasswordConfirmGate,
  };
}
