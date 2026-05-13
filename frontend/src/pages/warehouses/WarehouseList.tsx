import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import {
  Plus,
  SquarePen,
  Trash2,
  Search,
  Eye,
  CheckCircle,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import SortableHeader from '../../components/common/SortableHeader';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import TableSkeleton from '../../components/common/TableSkeleton';
import { cn } from '@/lib/utils';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

interface Warehouse {
  id: number;
  name: string;
  code: string;
  warehouse_type?: 'building' | 'subwarehouse';
  parent_warehouse_id?: number | null;
  parent_warehouse_name?: string | null;
  manager_id?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  subwarehouse_count?: number;
  is_active: boolean;
  capacity?: number;
  created_at?: string;
  updated_at?: string;
}
interface WarehouseForm {
  name: string;
  code: string;
  parent_warehouse_id: string;
  address: string;
  city: string;
  state: string;
  country: string;
  capacity: string;
}
const emptyForm: WarehouseForm = {
  name: '',
  code: '',
  parent_warehouse_id: '',
  address: '',
  city: '',
  state: '',
  country: 'Philippines',
  capacity: '',
};

export default function WarehouseList() {
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const navigate = useNavigate();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Warehouse | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [form, setForm] = useState<WarehouseForm>(emptyForm);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [expandedParents, setExpandedParents] = useState<Set<number>>(new Set());

  const handleSort = (field: string) => {
    if (sortBy === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  const filtered = useMemo(() => {
    let result = warehouses;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (w) =>
          w.name.toLowerCase().includes(q) ||
          w.code.toLowerCase().includes(q) ||
          (w.parent_warehouse_name && w.parent_warehouse_name.toLowerCase().includes(q)),
      );
    }
    return [...result].sort((a, b) => {
      const aVal = (a as any)[sortBy] ?? '';
      const bVal = (b as any)[sortBy] ?? '';
      const cmp = typeof aVal === 'number' ? aVal - bVal : String(aVal).localeCompare(String(bVal));
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [warehouses, search, sortBy, sortDir]);

  const parentWarehouseOptions = useMemo(
    () =>
      warehouses.filter(
        (w) => w.is_active && w.warehouse_type === 'building' && (!editing || w.id !== editing.id),
      ),
    [warehouses, editing],
  );

  // Organize warehouses into hierarchy for display
  const hierarchicalWarehouses = useMemo(() => {
    const mapped: { warehouse: Warehouse; children: Warehouse[]; isParent: boolean }[] = [];
    const childMap = new Map<number, Warehouse[]>();

    // Group children by parent
    for (const w of filtered) {
      if (w.parent_warehouse_id !== null && w.parent_warehouse_id !== undefined) {
        if (!childMap.has(w.parent_warehouse_id)) {
          childMap.set(w.parent_warehouse_id, []);
        }
        childMap.get(w.parent_warehouse_id)!.push(w);
      }
    }

    // Add parents and their children
    for (const w of filtered) {
      if (w.parent_warehouse_id === null || w.parent_warehouse_id === undefined) {
        // This is a parent
        const children = childMap.get(w.id) || [];
        mapped.push({ warehouse: w, children, isParent: children.length > 0 });
      }
    }

    // Add orphaned children (shouldn't happen, but just in case)
    const includedIds = new Set(
      mapped.flatMap((m) => [m.warehouse.id, ...m.children.map((c) => c.id)]),
    );
    for (const w of filtered) {
      if (!includedIds.has(w.id)) {
        mapped.push({ warehouse: w, children: [], isParent: false });
      }
    }

    return mapped;
  }, [filtered]);

  const applyParentLocation = (nextParentId: string, prev: WarehouseForm): WarehouseForm => {
    if (!nextParentId) return prev;
    const parent = parentWarehouseOptions.find((w) => String(w.id) === nextParentId);
    if (!parent) return prev;
    return {
      ...prev,
      parent_warehouse_id: nextParentId,
      address: parent.address || '',
      city: parent.city || '',
      state: parent.state || '',
      country: parent.country || 'Philippines',
    };
  };

  const loadWarehouses = useCallback(async () => {
    try {
      const res = await api.get('/warehouses', {
        params: { show_archived: showArchived ? 'true' : undefined },
      });
      setWarehouses(res.data.data || res.data);
    } catch {
      enqueueSnackbar('Failed to load warehouses', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [showArchived, enqueueSnackbar]);

  useEffect(() => {
    loadWarehouses();
  }, [loadWarehouses]);

  const handleOpen = (wh: Warehouse | null = null) => {
    if (wh) {
      setEditing(wh);
      setForm({
        name: wh.name,
        code: wh.code || '',
        parent_warehouse_id: wh.parent_warehouse_id ? String(wh.parent_warehouse_id) : '',
        address: wh.address || '',
        city: wh.city || '',
        state: wh.state || '',
        country: wh.country || 'Philippines',
        capacity: wh.capacity ? String(wh.capacity) : '',
      });
    } else {
      setEditing(null);
      setForm(emptyForm);
    }
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!(await confirm())) return;
    try {
      const payload = {
        ...form,
        parent_warehouse_id: form.parent_warehouse_id
          ? parseInt(form.parent_warehouse_id)
          : undefined,
        capacity: form.capacity ? parseInt(form.capacity) : undefined,
      };
      if (editing) {
        await api.put(`/warehouses/${editing.id}`, payload);
        enqueueSnackbar('Warehouse updated', { variant: 'success' });
      } else {
        await api.post('/warehouses', payload);
        enqueueSnackbar('Warehouse created', { variant: 'success' });
      }
      setDialogOpen(false);
      loadWarehouses();
    } catch (err: unknown) {
      const e = err as any;
      enqueueSnackbar(e.response?.data?.error || 'Operation failed', { variant: 'error' });
    }
  };

  const handleArchive = async () => {
    if (!(await confirm())) return;
    try {
      await api.patch(`/warehouses/${deleteTarget!.id}`);
      enqueueSnackbar('Warehouse archived', { variant: 'success' });
      setDeleteTarget(null);
      loadWarehouses();
    } catch (err: unknown) {
      const e = err as any;
      enqueueSnackbar(e.response?.data?.error || 'Archive failed', { variant: 'error' });
    }
  };

  const handleRestore = (id: number) => {
    setRestoreId(id);
  };

  const confirmRestore = async () => {
    if (!restoreId) return;
    if (!(await confirm())) return;
    try {
      await api.put(`/warehouses/${restoreId}/restore`);
      enqueueSnackbar('Warehouse restored', { variant: 'success' });
      setRestoreId(null);
      loadWarehouses();
    } catch (err: unknown) {
      const e = err as any;
      enqueueSnackbar(e.response?.data?.error || 'Restore failed', { variant: 'error' });
    }
  };

  const toggleAll = () => {
    if (selectedIds.size === filtered.length && filtered.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map((w) => w.id)));
  };
  const toggleOne = (id: number) =>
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
    const results = await Promise.allSettled(ids.map((id) => api.patch(`/warehouses/${id}`)));
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed)
      enqueueSnackbar(`${ids.length - failed} archived, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} warehouses archived`, { variant: 'success' });
    setSelectedIds(new Set());
    setBulkDeleteConfirm(false);
    loadWarehouses();
  };

  const handleClearFilters = () => {
    setSearch('');
    setShowArchived(false);
    setSortBy('name');
    setSortDir('asc');
  };

  const hasActiveFilters = search || showArchived || sortBy !== 'name' || sortDir !== 'asc';

  const canEdit = hasRole('admin', 'manager');
  const selectClass =
    'w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm';

  return (
    <div>
      <PageHeader
        title="Warehouses"
        subtitle="Configure storage locations and capacity"
        action={
          canEdit ? (
            <Button onClick={() => handleOpen()}>
              <Plus className="size-4" /> Add Warehouse
            </Button>
          ) : undefined
        }
      />

      <Card className="p-4 mb-4">
        <div className="flex items-end gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search warehouses..."
              className="pl-9"
            />
          </div>
          <Button
            variant={showArchived ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => setShowArchived(!showArchived)}
          >
            Show Archived
          </Button>
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearFilters}
              className="ml-auto text-xs"
              aria-label="Clear all filters"
            >
              Clear Filters
            </Button>
          )}
        </div>
      </Card>

      {selectedIds.size > 0 && canEdit && (
        <div className="mb-3 flex items-center gap-3 px-4 py-2.5 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded-xl text-sm">
          <span className="font-medium text-error-700 dark:text-error-400">
            {selectedIds.size} selected
          </span>
          <Button variant="destructive" size="sm" onClick={() => setBulkDeleteConfirm(true)}>
            <Trash2 className="size-3.5" /> Delete Selected
          </Button>
          <button
            onClick={() => setSelectedIds(new Set())}
            className="ml-auto text-xs text-error-600 dark:text-error-400 hover:underline"
          >
            Clear
          </button>
        </div>
      )}

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt">
            <tr className="border-b border-border">
              <th className="w-10 px-3 py-3">
                <input
                  type="checkbox"
                  className="rounded border-border cursor-pointer"
                  checked={selectedIds.size === filtered.length && filtered.length > 0}
                  onChange={toggleAll}
                  aria-label="Select all warehouses"
                />
              </th>
              <SortableHeader
                label="Name"
                field="name"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Code"
                field="code"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <th className="text-left px-4 py-3 font-semibold">Type</th>
              <th className="text-left px-4 py-3 font-semibold">Location</th>
              <SortableHeader
                label="Status"
                field="is_active"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <th className="text-right px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && <TableSkeleton columns={7} />}
            {!loading &&
              hierarchicalWarehouses.flatMap(({ warehouse: wh, children, isParent }) => {
                const rows = [
                  // Parent row or standalone warehouse
                  <tr
                    key={`parent-${wh.id}`}
                    className={cn(
                      'border-b border-border/50 hover:bg-surface-alt/50',
                      selectedIds.has(wh.id) && 'bg-primary-50/50 dark:bg-primary-500/5',
                      isParent && 'bg-surface-alt/30 dark:bg-surface-alt/20 font-medium',
                    )}
                  >
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        className="rounded border-border cursor-pointer"
                        checked={selectedIds.has(wh.id)}
                        onChange={() => toggleOne(wh.id)}
                        aria-label={`Select warehouse: ${wh.name}`}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {isParent && (
                          <button
                            className="p-0.5 hover:bg-surface rounded transition-colors"
                            onClick={() => {
                              setExpandedParents((prev) => {
                                const next = new Set(prev);
                                if (next.has(wh.id)) {
                                  next.delete(wh.id);
                                } else {
                                  next.add(wh.id);
                                }
                                return next;
                              });
                            }}
                            title={expandedParents.has(wh.id) ? 'Collapse' : 'Expand'}
                            aria-label={expandedParents.has(wh.id) ? 'Collapse' : 'Expand'}
                          >
                            {expandedParents.has(wh.id) ? (
                              <ChevronDown className="size-4" />
                            ) : (
                              <ChevronRight className="size-4" />
                            )}
                          </button>
                        )}
                        {!isParent && <span className="w-6" />}
                        <span>{wh.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded border border-border text-xs">
                        {wh.code}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs">
                        <Badge
                          variant={wh.warehouse_type === 'subwarehouse' ? 'warning' : 'default'}
                        >
                          {wh.warehouse_type === 'subwarehouse' ? 'Sub-room' : 'Building'}
                        </Badge>
                        {wh.parent_warehouse_name && (
                          <p className="text-muted-foreground mt-1">{wh.parent_warehouse_name}</p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {[wh.city, wh.state, wh.country].filter(Boolean).join(', ') || '\u2014'}
                    </td>
                    <td className="px-4 py-3">
                      {wh.is_active ? (
                        <Badge variant="success">Active</Badge>
                      ) : (
                        <Badge variant="secondary">Inactive</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => navigate(`/warehouses/${wh.id}`)}
                          title="View"
                          aria-label="View details"
                        >
                          <Eye className="size-4" />
                        </Button>
                        {canEdit && !showArchived && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleOpen(wh)}
                            title="Edit"
                            aria-label="Edit"
                          >
                            <SquarePen className="size-4" />
                          </Button>
                        )}
                        {selectedIds.size === 0 && canEdit && !showArchived && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDeleteTarget(wh)}
                            title="Delete"
                            className="text-error-500"
                            aria-label="Delete"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        )}
                        {selectedIds.size === 0 &&
                          canEdit &&
                          showArchived &&
                          wh.is_active === false && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => handleRestore(wh.id)}
                              title="Restore"
                              className="text-success-500"
                              aria-label="Restore"
                            >
                              <CheckCircle className="size-4" />
                            </Button>
                          )}
                      </div>
                    </td>
                  </tr>,
                ];

                // Add child warehouses when parent is expanded
                if (isParent && expandedParents.has(wh.id)) {
                  rows.push(
                    ...children.map((child) => (
                      <tr
                        key={`child-${child.id}`}
                        className={cn(
                          'border-b border-border/50 hover:bg-surface-alt/50 bg-surface/50',
                          selectedIds.has(child.id) && 'bg-primary-50/50 dark:bg-primary-500/5',
                        )}
                      >
                        <td className="px-3 py-3">
                          <input
                            type="checkbox"
                            className="rounded border-border cursor-pointer"
                            checked={selectedIds.has(child.id)}
                            onChange={() => toggleOne(child.id)}
                            aria-label={`Select warehouse: ${child.name}`}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 pl-6">
                            <span className="text-muted-foreground">└</span>
                            <span>{child.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded border border-border text-xs">
                            {child.code}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-xs">
                            <Badge variant="warning">Sub-room</Badge>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {[child.city, child.state, child.country].filter(Boolean).join(', ') ||
                            '\u2014'}
                        </td>
                        <td className="px-4 py-3">
                          {child.is_active ? (
                            <Badge variant="success">Active</Badge>
                          ) : (
                            <Badge variant="secondary">Inactive</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => navigate(`/warehouses/${child.id}`)}
                              title="View"
                              aria-label="View details"
                            >
                              <Eye className="size-4" />
                            </Button>
                            {canEdit && !showArchived && (
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => handleOpen(child)}
                                title="Edit"
                                aria-label="Edit"
                              >
                                <SquarePen className="size-4" />
                              </Button>
                            )}
                            {selectedIds.size === 0 && canEdit && !showArchived && (
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => setDeleteTarget(child)}
                                title="Delete"
                                className="text-error-500"
                                aria-label="Delete"
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            )}
                            {selectedIds.size === 0 &&
                              canEdit &&
                              showArchived &&
                              child.is_active === false && (
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => handleRestore(child.id)}
                                  title="Restore"
                                  className="text-success-500"
                                  aria-label="Restore"
                                >
                                  <CheckCircle className="size-4" />
                                </Button>
                              )}
                          </div>
                        </td>
                      </tr>
                    )),
                  );
                }

                return rows;
              })}
            {!loading && hierarchicalWarehouses.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                  No warehouses found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Warehouse' : 'Add Warehouse'}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-8">
              <Label className="text-xs text-muted-foreground mb-1">Name *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="col-span-4">
              <Label className="text-xs text-muted-foreground mb-1">Code *</Label>
              <Input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
            </div>
            <div className="col-span-6">
              <Label className="text-xs text-muted-foreground mb-1">
                Parent Building (optional)
              </Label>
              <select
                value={form.parent_warehouse_id}
                onChange={(e) => {
                  const nextParentId = e.target.value;
                  if (!nextParentId) {
                    setForm({ ...form, parent_warehouse_id: '' });
                    return;
                  }
                  setForm((prev) => applyParentLocation(nextParentId, prev));
                }}
                aria-label="Select parent building"
                className={selectClass}
              >
                <option value="">No parent (Building)</option>
                {parentWarehouseOptions.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.code})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {form.parent_warehouse_id
                  ? 'Type: Sub-room under selected building'
                  : 'Type: Building'}
              </p>
            </div>
            <div className="col-span-6"></div>
            <div className="col-span-12">
              <Label className="text-xs text-muted-foreground mb-1">Address</Label>
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                disabled={!!form.parent_warehouse_id}
              />
            </div>
            <div className="col-span-4">
              <Label className="text-xs text-muted-foreground mb-1">City</Label>
              <Input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                disabled={!!form.parent_warehouse_id}
              />
            </div>
            <div className="col-span-4">
              <Label className="text-xs text-muted-foreground mb-1">State / Region</Label>
              <Input
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                disabled={!!form.parent_warehouse_id}
              />
            </div>
            <div className="col-span-4">
              <Label className="text-xs text-muted-foreground mb-1">Country</Label>
              <Input
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                disabled={!!form.parent_warehouse_id}
              />
            </div>
            <div className="col-span-6">
              <Label className="text-xs text-muted-foreground mb-1">
                Capacity <span className="text-muted-foreground font-normal">(max items)</span>
              </Label>
              <Input
                type="number"
                min={0}
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                placeholder="e.g. 500"
              />
            </div>
            <div className="col-span-6"></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={!form.name || !form.code}>
              {editing ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Archive Warehouse"
        message={`Archive "${deleteTarget?.name}"? Materials in this warehouse will be preserved.`}
        onConfirm={handleArchive}
        onCancel={() => setDeleteTarget(null)}
      />
      <ConfirmDialog
        open={bulkDeleteConfirm}
        title={`Archive ${selectedIds.size} Warehouses`}
        message={`Archive ${selectedIds.size} selected warehouses? Materials inside them will be preserved.`}
        onConfirm={handleBulkArchive}
        onCancel={() => setBulkDeleteConfirm(false)}
      />

      <PasswordConfirmGate />
    </div>
  );
}
