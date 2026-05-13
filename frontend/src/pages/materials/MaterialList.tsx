import { useState, useEffect, useCallback } from 'react';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import MaterialForm from './MaterialForm';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';
import { Button } from '@/components/ui/button';
import MaterialFilters from './components/MaterialFilters';
import MaterialActions from './components/MaterialActions';
import MaterialTable from './components/MaterialTable';

interface Material {
  id: number;
  material_id?: number;
  stock_id?: number | null;
  warehouse_id?: number | null;
  name: string;
  sku: string;
  category_name?: string;
  supplier_name?: string;
  warehouse_name?: string;
  warehouse_location?: string;
  quantity: number | string;
  unit: string;
  unit_price: string | number;
  is_low_stock: boolean;
  is_active?: boolean;
}
interface Pagination {
  total: number;
  page: number;
  limit: number;
}
interface MaterialGroup {
  sku: string;
  name: string;
  category_name?: string;
  supplier_name?: string;
  unit: string;
  unit_price: string | number;
  total_quantity: number;
  total_value: number;
  locations: Material[];
  is_low_stock: boolean;
  expanded?: boolean;
}

interface ArchiveContext {
  stockId?: number | null;
  warehouseId?: number | null;
}

export default function MaterialList() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [groupedMaterials, setGroupedMaterials] = useState<MaterialGroup[]>([]);
  const [viewMode, setViewMode] = useState<'grouped' | 'detailed'>('grouped');
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 20 });
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [lowStockFilter, setLowStockFilter] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('desc');
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; context?: ArchiveContext } | null>(
    null,
  );
  const [restoreTarget, setRestoreTarget] = useState<{
    id: number;
    context?: ArchiveContext;
  } | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number | string>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [bulkRestoreConfirm, setBulkRestoreConfirm] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formEditId, setFormEditId] = useState<number | null>(null);
  const [formFocusStockId, setFormFocusStockId] = useState<number | null>(null);
  const [formFocusWarehouseId, setFormFocusWarehouseId] = useState<number | null>(null);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const navigate = useNavigate();

  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = {
        page: pagination.page,
        limit: pagination.limit,
        sort_by: sortBy,
        sort_order: sortOrder,
      };
      if (viewMode === 'grouped') params.grouped = 'true';
      if (search) params.search = search;
      if (categoryFilter) params.category_id = categoryFilter;
      if (lowStockFilter) params.low_stock = 'true';
      if (showArchived) params.show_archived = 'true';
      const res = await api.get('/materials', { params });
      const materialData = res.data.data;
      setMaterials(materialData);

      // Group materials by SKU/ID for the grouped view, preserving sort order
      const groupMap = new Map<string, MaterialGroup>();
      const groupOrder: string[] = []; // Track insertion order

      materialData.forEach((material: Material) => {
        const key = String(material.material_id ?? material.id ?? material.sku);

        if (!groupMap.has(key)) {
          groupOrder.push(key);
          groupMap.set(key, {
            sku: material.sku,
            name: material.name,
            category_name: material.category_name,
            supplier_name: material.supplier_name,
            unit: material.unit,
            unit_price: material.unit_price,
            total_quantity: 0,
            total_value: 0,
            locations: [],
            is_low_stock: false,
          });
        }

        const group = groupMap.get(key)!;
        group.locations.push(material);
        group.total_quantity += parseFloat(String(material.quantity));
        group.total_value +=
          parseFloat(String(material.quantity)) * parseFloat(String(material.unit_price));
        if (material.is_low_stock) group.is_low_stock = true;
      });

      // Convert to array in insertion order (preserves backend sort)
      let grouped = groupOrder.map((key) => groupMap.get(key)!);

      // In grouped mode, apply client-side sorting for total_value if requested
      if (viewMode === 'grouped' && sortBy === 'total_value') {
        grouped = grouped.sort((a, b) => {
          const diff = a.total_value - b.total_value;
          return sortOrder === 'asc' ? diff : -diff;
        });
      }

      setGroupedMaterials(grouped);
      setPagination((p) => ({ ...p, total: res.data.pagination.total }));
    } catch {
      enqueueSnackbar('Failed to load materials', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [
    pagination.page,
    pagination.limit,
    search,
    categoryFilter,
    lowStockFilter,
    showArchived,
    viewMode,
    sortBy,
    sortOrder,
    enqueueSnackbar,
  ]);

  useEffect(() => {
    fetchMaterials();
  }, [fetchMaterials]);
  useEffect(() => {
    api
      .get('/categories')
      .then((r) => setCategories(r.data))
      .catch(() => {});
  }, []);

  const handleArchive = async () => {
    if (!deleteTarget) return;
    if (!(await confirm())) return;
    try {
      const params = deleteTarget.context?.stockId
        ? { stock_id: deleteTarget.context.stockId }
        : deleteTarget.context?.warehouseId
          ? { warehouse_id: deleteTarget.context.warehouseId }
          : undefined;
      await api.patch(`/materials/${deleteTarget.id}`, undefined, params ? { params } : undefined);
      enqueueSnackbar(params ? 'Location archived' : 'Material archived', { variant: 'success' });
      fetchMaterials();
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || err?.message || 'Archive failed';
      enqueueSnackbar(errorMsg, { variant: 'error' });
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleRestore = (id: number, context?: ArchiveContext) => {
    setRestoreTarget({ id, context });
  };

  const confirmRestore = async () => {
    if (!restoreTarget) return;
    if (!(await confirm())) return;
    try {
      const params = restoreTarget.context?.stockId
        ? { stock_id: restoreTarget.context.stockId }
        : restoreTarget.context?.warehouseId
          ? { warehouse_id: restoreTarget.context.warehouseId }
          : undefined;
      await api.put(
        `/materials/${restoreTarget.id}/restore`,
        undefined,
        params ? { params } : undefined,
      );
      enqueueSnackbar(params ? 'Location restored' : 'Material restored', { variant: 'success' });
      setRestoreTarget(null);
      fetchMaterials();
    } catch (err: unknown) {
      const e = err as any;
      enqueueSnackbar(e.response?.data?.error || 'Restore failed', { variant: 'error' });
    }
  };

  const toggleGroupExpanded = (sku: string) => {
    setExpandedGroups((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(sku)) {
        newSet.delete(sku);
      } else {
        newSet.add(sku);
      }
      return newSet;
    });
  };

  const toggleAll = () => {
    const currentItems = viewMode === 'grouped' ? groupedMaterials : materials;
    if (selectedIds.size === currentItems.length && currentItems.length > 0)
      setSelectedIds(new Set());
    else {
      const ids = new Set<number>();
      currentItems.forEach((item: any) => {
        if (viewMode === 'grouped') {
          item.locations.forEach((loc: Material) => ids.add(loc.id));
        } else {
          ids.add(item.id);
        }
      });
      setSelectedIds(ids);
    }
  };
  const toggleOne = (id: number | string) =>
    setSelectedIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) {
        n.delete(id);
      } else {
        n.add(id);
      }
      return n;
    });
  const handleBulkArchive = async () => {
    if (!(await confirm())) return;
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map((id) => api.patch(`/materials/${id}`)));
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed)
      enqueueSnackbar(`${ids.length - failed} archived, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} materials archived`, { variant: 'success' });
    setSelectedIds(new Set());
    setBulkDeleteConfirm(false);
    fetchMaterials();
  };

  const handleBulkRestore = async () => {
    if (!(await confirm())) return;
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map((id) => api.put(`/materials/${id}/restore`)));
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed)
      enqueueSnackbar(`${ids.length - failed} restored, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} materials restored`, { variant: 'success' });
    setSelectedIds(new Set());
    setBulkRestoreConfirm(false);
    fetchMaterials();
  };

  const handleClearFilters = () => {
    setSearch('');
    setCategoryFilter('');
    setLowStockFilter(false);
    setShowArchived(false);
    setSortBy('created_at');
    setSortOrder('desc');
    setPagination((p) => ({ ...p, page: 1 }));
  };

  const handleExport = async (fmt: string) => {
    try {
      const res = await api.get(`/export/materials/${fmt}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `materials.${fmt === 'excel' ? 'xlsx' : 'csv'}`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      enqueueSnackbar('Export failed', { variant: 'error' });
    }
  };

  const totalPages = Math.ceil(pagination.total / pagination.limit);

  return (
    <div>
      <PageHeader
        title="Materials"
        subtitle="Track and manage your inventory items"
        action={
          hasRole('admin', 'manager') ? (
            <Button
              onClick={() => {
                setFormEditId(null);
                setFormFocusStockId(null);
                setFormFocusWarehouseId(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Add Material
            </Button>
          ) : undefined
        }
      />

      <MaterialFilters
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPagination((p) => ({ ...p, page: 1 }));
        }}
        categoryFilter={categoryFilter}
        onCategoryFilterChange={(value) => {
          setCategoryFilter(value);
          setPagination((p) => ({ ...p, page: 1 }));
        }}
        categories={categories}
        lowStockFilter={lowStockFilter}
        onLowStockFilterChange={() => {
          setLowStockFilter(!lowStockFilter);
          setPagination((p) => ({ ...p, page: 1 }));
        }}
        viewMode={viewMode}
        onViewModeToggle={() => {
          setViewMode(viewMode === 'grouped' ? 'detailed' : 'grouped');
          setPagination((p) => ({ ...p, page: 1 }));
        }}
        sortBy={sortBy}
        onSortByChange={(value) => {
          setSortBy(value);
          setPagination((p) => ({ ...p, page: 1 }));
        }}
        sortOrder={sortOrder}
        onSortOrderChange={(value) => {
          setSortOrder(value);
          setPagination((p) => ({ ...p, page: 1 }));
        }}
        showArchived={showArchived}
        onShowArchivedChange={() => {
          setShowArchived(!showArchived);
          setPagination((p) => ({ ...p, page: 1 }));
        }}
        onExport={handleExport}
        onClearFilters={handleClearFilters}
      />

      <MaterialActions
        selectedCount={selectedIds.size}
        hasRole={hasRole}
        showArchived={showArchived}
        onBulkArchive={() => setBulkDeleteConfirm(true)}
        onBulkRestore={() => setBulkRestoreConfirm(true)}
        onClearSelection={() => setSelectedIds(new Set())}
      />

      <MaterialTable
        loading={loading}
        viewMode={viewMode}
        materials={materials}
        groupedMaterials={groupedMaterials}
        selectedIds={selectedIds}
        expandedGroups={expandedGroups}
        showArchived={showArchived}
        pagination={pagination}
        totalPages={totalPages}
        hasRole={hasRole}
        onToggleAll={toggleAll}
        onToggleOne={toggleOne}
        onToggleGroupExpanded={toggleGroupExpanded}
        onSetSelectedIds={setSelectedIds}
        onNavigate={(path) => navigate(path)}
        onEdit={(id, context) => {
          setFormEditId(id);
          setFormFocusStockId(context?.stockId ?? null);
          setFormFocusWarehouseId(context?.warehouseId ?? null);
          setFormOpen(true);
        }}
        onDelete={(id, context) => setDeleteTarget({ id, context })}
        onRestore={handleRestore}
        onPageChange={(page) => setPagination((p) => ({ ...p, page }))}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={deleteTarget?.context ? 'Archive Location' : 'Archive Material'}
        message={
          deleteTarget?.context
            ? 'Archive this warehouse location? Only this location will be archived.'
            : 'Archive this material? It can be restored later.'
        }
        onConfirm={handleArchive}
        onCancel={() => setDeleteTarget(null)}
      />
      <ConfirmDialog
        open={!!restoreTarget}
        title={restoreTarget?.context ? 'Restore Location' : 'Restore Material'}
        message={
          restoreTarget?.context
            ? 'Are you sure you want to restore this warehouse location?'
            : 'Are you sure you want to restore this material?'
        }
        onConfirm={confirmRestore}
        onCancel={() => setRestoreTarget(null)}
        confirmText="Restore"
        confirmColor="success"
      />
      <ConfirmDialog
        open={bulkDeleteConfirm}
        title={`Archive ${selectedIds.size} Materials`}
        message={`Archive ${selectedIds.size} selected materials? They can be restored later.`}
        onConfirm={handleBulkArchive}
        onCancel={() => setBulkDeleteConfirm(false)}
      />
      <ConfirmDialog
        open={bulkRestoreConfirm}
        title={`Restore ${selectedIds.size} Materials`}
        message={`Restore ${selectedIds.size} selected materials?`}
        onConfirm={handleBulkRestore}
        onCancel={() => setBulkRestoreConfirm(false)}
      />

      {/* Form Modal */}
      {formOpen && (
        <MaterialForm
          id={formEditId}
          focusStockId={formFocusStockId}
          focusWarehouseId={formFocusWarehouseId}
          onClose={() => {
            setFormOpen(false);
            setFormEditId(null);
            setFormFocusStockId(null);
            setFormFocusWarehouseId(null);
          }}
          onSaved={() => {
            setFormOpen(false);
            setFormEditId(null);
            setFormFocusStockId(null);
            setFormFocusWarehouseId(null);
            fetchMaterials();
          }}
        />
      )}
      <PasswordConfirmGate />
    </div>
  );
}
