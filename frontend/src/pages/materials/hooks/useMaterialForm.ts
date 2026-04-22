import { useState, useEffect, useRef } from 'react';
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

export interface WarehouseStock {
  id?: number;
  warehouse_id: number;
  quantity: number | string;
  minimum_stock: number | string;
  maximum_stock: number | string | null;
  reorder_point: number | string | null;
  warehouse_location: string;
}

interface NormalizedWarehouseStock {
  id?: number;
  warehouse_id: number;
  quantity: number;
  minimum_stock: number;
  maximum_stock: number | null;
  reorder_point: number | null;
  warehouse_location: string;
}

interface StockThresholdSnapshot {
  minimum_stock: number;
  maximum_stock: number | null;
  reorder_point: number | null;
}

export interface MaterialFormState {
  name: string;
  description: string;
  sku: string;
  barcode: string;
  category_id: string | number;
  supplier_id: string | number;
  unit: string;
  unit_price: number;
  image_url: string;
  purchase_unit: string;
  conversion_factor: string | number;
  warehouse_stocks: WarehouseStock[];
}

export interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

interface MaterialFormContext {
  focusStockId?: number | null;
  focusWarehouseId?: number | null;
}

const toNumberOr = (value: number | string | null | undefined, fallback = 0) => {
  const parsed = Number.parseFloat(String(value));
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toNullableNumber = (value: number | string | null | undefined) => {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number.parseFloat(String(value));
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeWarehouseStocks = (stocks: WarehouseStock[]): NormalizedWarehouseStock[] =>
  stocks.map((stock) => ({
    id: stock.id,
    warehouse_id: stock.warehouse_id,
    quantity: toNumberOr(stock.quantity, 0),
    minimum_stock: toNumberOr(stock.minimum_stock, 0),
    maximum_stock: toNullableNumber(stock.maximum_stock),
    reorder_point: toNullableNumber(stock.reorder_point),
    warehouse_location: stock.warehouse_location,
  }));

export function useMaterialForm(
  id?: number | null,
  onSaved?: () => void,
  context: MaterialFormContext = {},
) {
  const isEdit = id != null;
  const focusStockId = context.focusStockId ?? null;
  const focusWarehouseId = context.focusWarehouseId ?? null;
  const isLocationScopedEdit = isEdit && (focusStockId != null || focusWarehouseId != null);
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const [form, setForm] = useState<MaterialFormState>({
    name: '',
    description: '',
    sku: '',
    barcode: '',
    category_id: '',
    supplier_id: '',
    unit: 'pcs',
    unit_price: 0,
    image_url: '',
    purchase_unit: '',
    conversion_factor: '',
    warehouse_stocks: [],
  });
  const [categories, setCategories] = useState<LookupItem[]>([]);
  const [suppliers, setSuppliers] = useState<LookupItem[]>([]);
  const [warehouses, setWarehouses] = useState<LookupItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(isEdit);
  const [loadError, setLoadError] = useState<string | null>(null);
  const barcodeManuallyEdited = useRef(false);
  const initialWarehouseStocks = useRef<Record<number, StockThresholdSnapshot>>({});

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/categories'), api.get('/suppliers'), api.get('/warehouses')])
      .then(([catRes, supRes, whRes]) => {
        if (!active) return;
        setCategories(catRes.data);
        setSuppliers(supRes.data.data || supRes.data);
        // Filter warehouses: only show sub-warehouses (exclude parent buildings with no parent_warehouse_id)
        const subWarehouses = whRes.data.filter(
          (w: any) => w.parent_warehouse_id !== null || w.warehouse_type === 'subwarehouse',
        );
        setWarehouses(subWarehouses);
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
          const allStockRows: WarehouseStock[] = Array.isArray(m.stocks) ? m.stocks : [];
          const stockRows = isLocationScopedEdit
            ? allStockRows.filter((stock) => {
                if (focusStockId != null) return stock.id === focusStockId;
                if (focusWarehouseId != null) return stock.warehouse_id === focusWarehouseId;
                return true;
              })
            : allStockRows;

          if (isLocationScopedEdit && stockRows.length === 0) {
            enqueueSnackbar('Selected storage location was not found. Showing all locations.', {
              variant: 'warning',
            });
          }

          const rowsForForm =
            isLocationScopedEdit && stockRows.length === 0 ? allStockRows : stockRows;

          initialWarehouseStocks.current = rowsForForm.reduce(
            (acc, stock) => {
              if (stock.id == null) return acc;
              acc[stock.id] = {
                minimum_stock: Number(stock.minimum_stock) || 0,
                maximum_stock:
                  stock.maximum_stock === null || stock.maximum_stock === undefined
                    ? null
                    : Number(stock.maximum_stock),
                reorder_point:
                  stock.reorder_point === null || stock.reorder_point === undefined
                    ? null
                    : Number(stock.reorder_point),
              };
              return acc;
            },
            {} as Record<number, StockThresholdSnapshot>,
          );

          setForm({
            name: m.name || '',
            description: m.description || '',
            sku: m.sku || '',
            barcode: m.barcode || '',
            category_id: m.category_id || '',
            supplier_id: m.supplier_id || '',
            unit: m.unit || 'pcs',
            unit_price: m.unit_price || 0,
            image_url: m.image_url || '',
            purchase_unit: m.purchase_unit || '',
            conversion_factor:
              m.conversion_factor !== null && m.conversion_factor !== undefined
                ? m.conversion_factor
                : '',
            warehouse_stocks: rowsForForm,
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
  }, [id, isEdit, focusStockId, focusWarehouseId, isLocationScopedEdit, enqueueSnackbar]);

  const handleChange =
    (field: keyof MaterialFormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      if (field === 'barcode') barcodeManuallyEdited.current = true;
      if (field === 'sku' && !barcodeManuallyEdited.current) {
        setForm((prev) => ({ ...prev, sku: e.target.value, barcode: e.target.value }));
      } else {
        setForm({ ...form, [field]: e.target.value });
      }
    };

  const handleAddWarehouseStock = (warehouseId: number) => {
    setForm((prev) => ({
      ...prev,
      warehouse_stocks: [
        ...prev.warehouse_stocks,
        {
          warehouse_id: warehouseId,
          quantity: 0,
          minimum_stock: 0,
          maximum_stock: null,
          reorder_point: null,
          warehouse_location: '',
        },
      ],
    }));
  };

  const handleRemoveWarehouseStock = (index: number) => {
    setForm((prev) => ({
      ...prev,
      warehouse_stocks: prev.warehouse_stocks.filter((_, i) => i !== index),
    }));
  };

  const handleWarehouseStockChange = (index: number, field: keyof WarehouseStock, value: any) => {
    setForm((prev) => ({
      ...prev,
      warehouse_stocks: prev.warehouse_stocks.map((stock, i) =>
        i === index ? { ...stock, [field]: value } : stock,
      ),
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!(await confirm())) return;
    setLoading(true);
    try {
      const normalizedWarehouseStocks = normalizeWarehouseStocks(form.warehouse_stocks);
      const data: Record<string, unknown> = {
        ...form,
        warehouse_stocks: normalizedWarehouseStocks,
      };
      const warehouseStocks = normalizedWarehouseStocks;
      // For edit mode, exclude warehouse_stocks (stock updates via separate endpoint)
      if (isEdit) delete data.warehouse_stocks;
      Object.keys(data).forEach((k) => {
        if (data[k] === '') data[k] = null;
      });
      if (isEdit) {
        await api.put(`/materials/${id}`, data);

        const stocksToUpdate = warehouseStocks.filter(
          (stock): stock is NormalizedWarehouseStock & { id: number } => {
            if (stock.id == null) return false;

            const initial = initialWarehouseStocks.current[stock.id];
            if (!initial) return true;

            const minimum = toNumberOr(stock.minimum_stock, 0);
            const maximum = toNullableNumber(stock.maximum_stock);
            const reorder = toNullableNumber(stock.reorder_point);

            return (
              minimum !== initial.minimum_stock ||
              maximum !== initial.maximum_stock ||
              reorder !== initial.reorder_point
            );
          },
        );

        if (stocksToUpdate.length > 0) {
          await Promise.all(
            stocksToUpdate.map((stock) =>
              api.patch(`/materials/${id}/stock/${stock.id}`, {
                minimum_stock: toNumberOr(stock.minimum_stock, 0),
                maximum_stock: toNullableNumber(stock.maximum_stock),
                reorder_point: toNullableNumber(stock.reorder_point),
              }),
            ),
          );

          const nextSnapshot = { ...initialWarehouseStocks.current };
          stocksToUpdate.forEach((stock) => {
            nextSnapshot[stock.id] = {
              minimum_stock: toNumberOr(stock.minimum_stock, 0),
              maximum_stock: toNullableNumber(stock.maximum_stock),
              reorder_point: toNullableNumber(stock.reorder_point),
            };
          });
          initialWarehouseStocks.current = nextSnapshot;
        }

        enqueueSnackbar(
          stocksToUpdate.length > 0 ? 'Material and stock settings updated' : 'Material updated',
          { variant: 'success' },
        );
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
    isLocationScopedEdit,
    loading,
    loadingData,
    loadError,
    categories,
    suppliers,
    warehouses,
    barcodeManuallyEdited,
    handleChange,
    handleAddWarehouseStock,
    handleRemoveWarehouseStock,
    handleWarehouseStockChange,
    handleSubmit,
    resetBarcode,
    confirm,
    PasswordConfirmGate,
  };
}
