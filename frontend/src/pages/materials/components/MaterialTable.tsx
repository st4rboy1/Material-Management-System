import { Fragment } from 'react';
import {
  SquarePen,
  Trash2,
  Eye,
  AlertTriangle,
  CheckCircle,
  FolderOpen,
  Folder,
  ChevronDown,
  ChevronRight,
  MapPin,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import TableSkeleton from '../../../components/common/TableSkeleton';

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

interface Pagination {
  total: number;
  page: number;
  limit: number;
}

interface MaterialTableProps {
  loading: boolean;
  viewMode: 'grouped' | 'detailed';
  materials: Material[];
  groupedMaterials: MaterialGroup[];
  selectedIds: Set<number | string>;
  expandedGroups: Set<string>;
  showArchived: boolean;
  pagination: Pagination;
  totalPages: number;
  hasRole: (...roles: string[]) => boolean;
  onToggleAll: () => void;
  onToggleOne: (id: number | string) => void;
  onToggleGroupExpanded: (sku: string) => void;
  onSetSelectedIds: (ids: Set<number | string>) => void;
  onNavigate: (path: string) => void;
  onEdit: (id: number, context?: { stockId?: number | null; warehouseId?: number | null }) => void;
  onDelete: (
    id: number,
    context?: { stockId?: number | null; warehouseId?: number | null },
  ) => void;
  onRestore: (
    id: number,
    context?: { stockId?: number | null; warehouseId?: number | null },
  ) => void;
  onPageChange: (page: number) => void;
}

export default function MaterialTable({
  loading,
  viewMode,
  materials,
  groupedMaterials,
  selectedIds,
  expandedGroups,
  showArchived,
  pagination,
  totalPages,
  hasRole,
  onToggleAll,
  onToggleOne,
  onToggleGroupExpanded,
  onSetSelectedIds,
  onNavigate,
  onEdit,
  onDelete,
  onRestore,
  onPageChange,
}: MaterialTableProps) {
  return (
    <TooltipProvider delayDuration={150}>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt">
              <tr className="border-b border-border">
                <th className="w-10 px-3 py-3">
                  <input
                    type="checkbox"
                    className="rounded border-border cursor-pointer"
                    aria-label={
                      viewMode === 'grouped' ? 'Select all material groups' : 'Select all materials'
                    }
                    title={
                      viewMode === 'grouped' ? 'Select all material groups' : 'Select all materials'
                    }
                    checked={
                      selectedIds.size ===
                        (viewMode === 'grouped' ? groupedMaterials.length : materials.length) &&
                      (viewMode === 'grouped' ? groupedMaterials.length : materials.length) > 0
                    }
                    onChange={onToggleAll}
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
                groupedMaterials.map((group) => {
                  const groupArchived = group.locations.every((loc) => loc.is_active === false);

                  return (
                    <Fragment
                      key={`${group.sku}-${group.locations
                        .map((loc) => loc.stock_id ?? loc.warehouse_id ?? `${loc.id}`)
                        .join('_')}`}
                    >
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
                            aria-label={`Select all locations for ${group.name}`}
                            title={`Select all locations for ${group.name}`}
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
                              onSetSelectedIds(newSet);
                            }}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div
                            className={cn('flex items-center gap-2', groupArchived && 'opacity-60')}
                          >
                            <button
                              onClick={() => onToggleGroupExpanded(group.sku)}
                              className="text-muted-foreground hover:text-foreground"
                            >
                              {expandedGroups.has(group.sku) ? (
                                <FolderOpen className="h-4 w-4" />
                              ) : (
                                <Folder className="h-4 w-4" />
                              )}
                            </button>
                            <span className={cn('font-medium', groupArchived && 'line-through')}>
                              {group.name}
                            </span>
                            {groupArchived && <Badge variant="secondary">(Archived)</Badge>}
                            {group.is_low_stock && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span
                                    className="inline-flex ml-1 cursor-help"
                                    aria-label="Low stock warning"
                                  >
                                    <AlertTriangle className="h-4 w-4 text-warning-500" />
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                  Low stock: one or more locations are at or below minimum stock.
                                </TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1">
                            {group.locations.length} location
                            {group.locations.length !== 1 ? 's' : ''}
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
                              onClick={() => onToggleGroupExpanded(group.sku)}
                              title="Expand"
                              aria-label="Expand/Collapse"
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
                              onClick={() => onEdit(group.locations[0].id)}
                              title="Quick Edit"
                              aria-label="Edit"
                            >
                              <SquarePen className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded warehouse details */}
                      {expandedGroups.has(group.sku) &&
                        group.locations.map((location, idx) => (
                          <tr
                            key={`${group.sku}-${location.stock_id ?? location.warehouse_id ?? `${location.id}-${idx}`}`}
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
                                  onClick={() => {
                                    const path =
                                      location.stock_id != null
                                        ? `/materials/${location.id}?stock_id=${location.stock_id}`
                                        : location.warehouse_id != null
                                          ? `/materials/${location.id}?warehouse_id=${location.warehouse_id}`
                                          : `/materials/${location.id}`;
                                    onNavigate(path);
                                  }}
                                  title="View"
                                  aria-label="View details"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </Button>
                                {showArchived && !location.is_active && (
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    className="text-success-500"
                                    onClick={() =>
                                      onRestore(location.id, {
                                        stockId: location.stock_id,
                                        warehouseId: location.warehouse_id,
                                      })
                                    }
                                    title="Restore"
                                    aria-label="Restore"
                                  >
                                    <CheckCircle className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                                {hasRole('admin', 'manager') && (
                                  <>
                                    <Button
                                      variant="ghost"
                                      size="icon-sm"
                                      onClick={() =>
                                        onEdit(location.id, {
                                          stockId: location.stock_id,
                                          warehouseId: location.warehouse_id,
                                        })
                                      }
                                      title="Edit"
                                      aria-label="Edit"
                                    >
                                      <SquarePen className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon-sm"
                                      className="text-error-500"
                                      onClick={() =>
                                        onDelete(location.id, {
                                          stockId: location.stock_id,
                                          warehouseId: location.warehouse_id,
                                        })
                                      }
                                      title="Archive"
                                      aria-label="Delete"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                    </Fragment>
                  );
                })}

              {/* Detailed View */}
              {!loading &&
                viewMode === 'detailed' &&
                materials.map((m) => (
                  <tr
                    key={`${m.id}-${m.stock_id ?? m.warehouse_id ?? m.warehouse_name ?? 'unassigned'}`}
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
                        aria-label={`Select material ${m.name}`}
                        title={`Select material ${m.name}`}
                        checked={selectedIds.has(m.id)}
                        onChange={() => onToggleOne(m.id)}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className={cn('font-medium', !m.is_active && 'line-through')}>
                          {m.name}
                        </span>
                        {!m.is_active && <Badge variant="secondary">(Archived)</Badge>}
                        {m.is_low_stock && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span
                                className="inline-flex ml-1 cursor-help"
                                aria-label="Low stock warning"
                              >
                                <AlertTriangle className="h-4 w-4 text-warning-500" />
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              Low stock: this location is at or below minimum stock.
                            </TooltipContent>
                          </Tooltip>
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
                          onClick={() => {
                            const path =
                              m.stock_id != null
                                ? `/materials/${m.id}?stock_id=${m.stock_id}`
                                : m.warehouse_id != null
                                  ? `/materials/${m.id}?warehouse_id=${m.warehouse_id}`
                                  : `/materials/${m.id}`;
                            onNavigate(path);
                          }}
                          title="View"
                          aria-label="View details"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {showArchived && !m.is_active && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-success-500"
                            onClick={() =>
                              onRestore(m.id, {
                                stockId: m.stock_id,
                                warehouseId: m.warehouse_id,
                              })
                            }
                            title="Restore"
                            aria-label="Restore"
                          >
                            <CheckCircle className="h-4 w-4" />
                          </Button>
                        )}
                        {selectedIds.size === 0 && hasRole('admin', 'manager') && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() =>
                                onEdit(m.id, {
                                  stockId: m.stock_id,
                                  warehouseId: m.warehouse_id,
                                })
                              }
                              title="Edit"
                              aria-label="Edit"
                            >
                              <SquarePen className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-error-500"
                              onClick={() =>
                                onDelete(m.id, {
                                  stockId: m.stock_id,
                                  warehouseId: m.warehouse_id,
                                })
                              }
                              title="Archive"
                              aria-label="Delete"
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
                onClick={() => onPageChange(pagination.page - 1)}
              >
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= totalPages}
                onClick={() => onPageChange(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </TooltipProvider>
  );
}
