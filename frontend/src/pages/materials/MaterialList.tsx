import React, { useState, useEffect, useCallback } from 'react';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  SquarePen,
  Trash2,
  Eye,
  AlertTriangle,
  Download,
  Search,
  CheckCircle,
  FolderOpen,
  Folder,
  ChevronDown,
  ChevronRight,
  MapPin,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import TableSkeleton from '../../components/common/TableSkeleton';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import MaterialForm from './MaterialForm';
import { cn } from '@/lib/utils';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

interface Material {
  id: number;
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
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number | string>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formEditId, setFormEditId] = useState<number | null>(null);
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
      if (search) params.search = search;
      if (categoryFilter) params.category_id = categoryFilter;
      if (lowStockFilter) params.low_stock = 'true';
      if (showArchived) params.show_archived = 'true';
      const res = await api.get('/materials', { params });
      const materialData = res.data.data;
      setMaterials(materialData);

      // Group materials by SKU for the grouped view
      const grouped: MaterialGroup[] = Object.values(
        materialData.reduce((acc: Record<string, MaterialGroup>, material: Material) => {
          const key = material.sku;
          if (!acc[key]) {
            acc[key] = {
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
            };
          }
          acc[key].locations.push(material);
          acc[key].total_quantity += parseFloat(String(material.quantity));
          acc[key].total_value +=
            parseFloat(String(material.quantity)) * parseFloat(String(material.unit_price));
          if (material.is_low_stock) acc[key].is_low_stock = true;
          return acc;
        }, {}),
      );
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
    if (!deleteId) return;
    if (!(await confirm())) return;
    try {
      await api.patch(`/materials/${deleteId}`);
      enqueueSnackbar('Material archived', { variant: 'success' });
      fetchMaterials();
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || err?.message || 'Archive failed';
      enqueueSnackbar(errorMsg, { variant: 'error' });
    } finally {
      setDeleteId(null);
    }
  };

  const handleRestore = async (id: number) => {
    if (!(await confirm())) return;
    try {
      await api.put(`/materials/${id}/restore`);
      enqueueSnackbar('Material restored', { variant: 'success' });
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
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Add Material
            </Button>
          ) : undefined
        }
      />

      {/* Filters */}
      <Card className="p-4 mb-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              placeholder="Search materials..."
              className="pl-10"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            className="h-9 px-3 py-2 rounded-md border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Button
            variant={lowStockFilter ? 'warning' : 'outline'}
            size="sm"
            onClick={() => {
              setLowStockFilter(!lowStockFilter);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
          >
            <AlertTriangle className="h-3.5 w-3.5" /> Low Stock
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setViewMode(viewMode === 'grouped' ? 'detailed' : 'grouped')}
          >
            {viewMode === 'grouped' ? 'Detailed View' : 'Grouped View'}
          </Button>
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            className="h-9 px-3 py-2 rounded-md border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="created_at">Date Added</option>
            <option value="name">Name</option>
            <option value="sku">SKU</option>
            <option value="quantity">Quantity</option>
            <option value="unit_price">Price</option>
          </select>
          <select
            value={sortOrder}
            onChange={(e) => {
              setSortOrder(e.target.value);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            className="h-9 px-3 py-2 rounded-md border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="desc">↓ Desc</option>
            <option value="asc">↑ Asc</option>
          </select>
          <Button
            variant={showArchived ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => {
              setShowArchived(!showArchived);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
          >
            Show Archived
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => handleExport('excel')}
            title="Export Excel"
          >
            <Download className="h-4 w-4" />
          </Button>
        </div>
      </Card>

      {selectedIds.size > 0 && hasRole('admin', 'manager') && (
        <div className="mb-3 flex items-center gap-3 px-4 py-2.5 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded-xl text-sm">
          <span className="font-medium text-error-700 dark:text-error-400">
            {selectedIds.size} selected
          </span>
          <Button variant="destructive" size="sm" onClick={() => setBulkDeleteConfirm(true)}>
            <Trash2 className="h-3.5 w-3.5" /> Archive Selected
          </Button>
          <button
            onClick={() => setSelectedIds(new Set())}
            className="ml-auto text-xs text-error-600 dark:text-error-400 hover:underline"
          >
            Clear
          </button>
        </div>
      )}

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt">
              <tr className="border-b border-border">
                <th className="w-10 px-3 py-3">
                  <input
                    type="checkbox"
                    className="rounded border-border cursor-pointer"
                    checked={
                      selectedIds.size ===
                        (viewMode === 'grouped' ? groupedMaterials.length : materials.length) &&
                      (viewMode === 'grouped' ? groupedMaterials.length : materials.length) > 0
                    }
                    onChange={toggleAll}
                  />
                </th>
                <th className="text-left px-4 py-3 font-semibold">Name</th>
                <th className="text-left px-4 py-3 font-semibold">SKU</th>
                <th className="text-left px-4 py-3 font-semibold">Category</th>
                <th className="text-left px-4 py-3 font-semibold">
                  {viewMode === 'grouped' ? 'Warehouses' : 'Warehouse'}
                </th>
                <th className="text-right px-4 py-3 font-semibold">Qty</th>
                <th className="text-right px-4 py-3 font-semibold">
                  {viewMode === 'grouped' ? 'Total Value' : 'Price'}
                </th>
                <th className="text-right px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <TableSkeleton columns={8} />}

              {/* Grouped View */}
              {!loading &&
                viewMode === 'grouped' &&
                groupedMaterials.map((group) => (
                  <React.Fragment key={group.sku}>
                    <tr
                      className={cn(
                        'border-b border-border/50 hover:bg-surface-alt/50',
                        group.locations.every((loc) => selectedIds.has(loc.id)) &&
                          'bg-primary-50/50 dark:bg-primary-500/5',
                      )}
                    >
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          className="rounded border-border cursor-pointer"
                          checked={group.locations.every((loc) => selectedIds.has(loc.id))}
                          onChange={() => {
                            const allSelected = group.locations.every((loc) =>
                              selectedIds.has(loc.id),
                            );
                            const newSet = new Set(selectedIds);
                            group.locations.forEach((loc) => {
                              if (allSelected) newSet.delete(loc.id);
                              else newSet.add(loc.id);
                            });
                            setSelectedIds(newSet);
                          }}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div
                          className={cn(
                            'flex items-center gap-2',
                            !group.locations[0]?.is_active && 'opacity-60',
                          )}
                        >
                          <button
                            onClick={() => toggleGroupExpanded(group.sku)}
                            className="text-muted-foreground hover:text-foreground"
                          >
                            {expandedGroups.has(group.sku) ? (
                              <FolderOpen className="h-4 w-4" />
                            ) : (
                              <Folder className="h-4 w-4" />
                            )}
                          </button>
                          <span
                            className={cn(
                              'font-medium',
                              !group.locations[0]?.is_active && 'line-through',
                            )}
                          >
                            {group.name}
                          </span>
                          {!group.locations[0]?.is_active && (
                            <Badge variant="secondary">(Archived)</Badge>
                          )}
                          {group.is_low_stock && (
                            <AlertTriangle className="inline ml-1 h-4 w-4 text-warning-500" />
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {group.locations.length} location{group.locations.length !== 1 ? 's' : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{group.sku}</td>
                      <td className="px-4 py-3">{group.category_name || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="text-sm">
                          {group.locations
                            .slice(0, 2)
                            .map((loc) => loc.warehouse_name)
                            .join(', ')}
                          {group.locations.length > 2 && (
                            <span className="text-muted-foreground">
                              {' '}
                              +{group.locations.length - 2} more
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-medium">
                          {group.total_quantity} {group.unit}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-medium">₱{group.total_value.toFixed(2)}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => toggleGroupExpanded(group.sku)}
                            title="Expand"
                          >
                            {expandedGroups.has(group.sku) ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => {
                              setFormEditId(group.locations[0].id);
                              setFormOpen(true);
                            }}
                            title="Quick Edit"
                          >
                            <SquarePen className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>

                    {/* Expanded warehouse details */}
                    {expandedGroups.has(group.sku) &&
                      group.locations.map((location) => (
                        <tr
                          key={`${group.sku}-${location.id}`}
                          className="bg-surface-alt/30 border-b border-border/30"
                        >
                          <td className="px-3 py-2"></td>
                          <td className="px-4 py-2 pl-12">
                            <div className="text-sm text-muted-foreground inline-flex items-center gap-1.5">
                              <MapPin className="h-3.5 w-3.5" /> {location.warehouse_name}
                            </div>
                          </td>
                          <td className="px-4 py-2 text-sm text-muted-foreground">
                            {location.sku}
                          </td>
                          <td className="px-4 py-2 text-sm text-muted-foreground">
                            {location.category_name}
                          </td>
                          <td className="px-4 py-2 text-sm">{location.warehouse_name}</td>
                          <td className="px-4 py-2 text-right text-sm">
                            {location.quantity} {location.unit}
                          </td>
                          <td className="px-4 py-2 text-right text-sm">
                            ₱
                            {(
                              parseFloat(String(location.quantity)) *
                              parseFloat(String(location.unit_price))
                            ).toFixed(2)}
                          </td>
                          <td className="px-4 py-2 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => navigate(`/materials/${location.id}`)}
                                title="View"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                              {showArchived && !location.is_active && (
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  className="text-success-500"
                                  onClick={() => handleRestore(location.id)}
                                  title="Restore"
                                >
                                  <CheckCircle className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {hasRole('admin', 'manager') && (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => {
                                      setFormEditId(location.id);
                                      setFormOpen(true);
                                    }}
                                    title="Edit"
                                  >
                                    <SquarePen className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    className="text-error-500"
                                    onClick={() => setDeleteId(location.id)}
                                    title="Archive"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                  </React.Fragment>
                ))}

              {/* Detailed View */}
              {!loading &&
                viewMode === 'detailed' &&
                materials.map((m) => (
                  <tr
                    key={m.id}
                    className={cn(
                      'border-b border-border/50 hover:bg-surface-alt/50',
                      selectedIds.has(m.id) && 'bg-primary-50/50 dark:bg-primary-500/5',
                      !m.is_active && 'opacity-60',
                    )}
                  >
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        className="rounded border-border cursor-pointer"
                        checked={selectedIds.has(m.id)}
                        onChange={() => toggleOne(m.id)}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className={cn('font-medium', !m.is_active && 'line-through')}>
                          {m.name}
                        </span>
                        {!m.is_active && <Badge variant="secondary">(Archived)</Badge>}
                        {m.is_low_stock && (
                          <AlertTriangle className="inline ml-1 h-4 w-4 text-warning-500" />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{m.sku}</td>
                    <td className="px-4 py-3">{m.category_name || '—'}</td>
                    <td className="px-4 py-3">{m.warehouse_name || '—'}</td>
                    <td className="px-4 py-3 text-right">
                      {m.quantity} {m.unit}
                    </td>
                    <td className="px-4 py-3 text-right">
                      ₱{parseFloat(String(m.unit_price)).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => navigate(`/materials/${m.id}`)}
                          title="View"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {showArchived && !m.is_active && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-success-500"
                            onClick={() => handleRestore(m.id)}
                            title="Restore"
                          >
                            <CheckCircle className="h-4 w-4" />
                          </Button>
                        )}
                        {selectedIds.size === 0 && hasRole('admin', 'manager') && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => {
                                setFormEditId(m.id);
                                setFormOpen(true);
                              }}
                              title="Edit"
                            >
                              <SquarePen className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-error-500"
                              onClick={() => setDeleteId(m.id)}
                              title="Archive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}

              {!loading &&
                ((viewMode === 'grouped' && groupedMaterials.length === 0) ||
                  (viewMode === 'detailed' && materials.length === 0)) && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                      No materials found
                    </td>
                  </tr>
                )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
            <span className="text-muted-foreground">
              Page {pagination.page} of {totalPages} ({pagination.total} items)
            </span>
            <div className="flex gap-1">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))}
              >
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= totalPages}
                onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
      <ConfirmDialog
        open={!!deleteId}
        title="Archive Material"
        message="Archive this material? It can be restored later."
        onConfirm={handleArchive}
        onCancel={() => setDeleteId(null)}
      />
      <ConfirmDialog
        open={bulkDeleteConfirm}
        title={`Archive ${selectedIds.size} Materials`}
        message={`Archive ${selectedIds.size} selected materials? They can be restored later.`}
        onConfirm={handleBulkArchive}
        onCancel={() => setBulkDeleteConfirm(false)}
      />

      {/* Form Modal */}
      {formOpen && (
        <MaterialForm
          id={formEditId}
          onClose={() => {
            setFormOpen(false);
            setFormEditId(null);
          }}
          onSaved={() => {
            setFormOpen(false);
            setFormEditId(null);
            fetchMaterials();
          }}
        />
      )}
      <PasswordConfirmGate />
    </div>
  );
}
