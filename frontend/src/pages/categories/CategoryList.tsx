import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { Plus, SquarePen, Trash2, Search, Eye, CheckCircle } from 'lucide-react';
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
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';

interface Category {
  id: number;
  name: string;
  description?: string;
  material_count?: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
  parent_name?: string;
}
interface CategoryForm {
  name: string;
  description: string;
}

export default function CategoryList() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<Category | null>(null);
  const [form, setForm] = useState<CategoryForm>({
    name: '',
    description: '',
  });
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [restoreId, setRestoreId] = useState<number | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();

  const handleSort = (field: string) => {
    if (sortBy === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/categories', {
        params: { show_archived: showArchived ? 'true' : undefined },
      });
      setCategories(res.data);
    } catch {
      enqueueSnackbar('Failed to load categories', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [showArchived, enqueueSnackbar]);
  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const filtered = useMemo(() => {
    let result = categories;

    // Filter by active/archived status
    if (!showArchived) {
      result = result.filter((c) => c.is_active !== false);
    } else {
      result = result.filter((c) => c.is_active === false);
    }

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.description && c.description.toLowerCase().includes(q)),
      );
    }
    return [...result].sort((a, b) => {
      const aVal = (a as any)[sortBy] ?? '';
      const bVal = (b as any)[sortBy] ?? '';
      const cmp = typeof aVal === 'number' ? aVal - bVal : String(aVal).localeCompare(String(bVal));
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [categories, search, sortBy, sortDir, showArchived]);

  const openDialog = (item: Category | null = null) => {
    setEditItem(item);
    setForm(
      item
        ? {
            name: item.name,
            description: item.description || '',
          }
        : { name: '', description: '' },
    );
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!(await confirm())) return;
    const payload = { ...form };

    try {
      if (editItem) {
        await api.put(`/categories/${editItem.id}`, payload);
        enqueueSnackbar('Category updated', { variant: 'success' });
      } else {
        await api.post('/categories', payload);
        enqueueSnackbar('Category created', { variant: 'success' });
      }
      setDialogOpen(false);
      fetchCategories();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Operation failed', { variant: 'error' });
    }
  };

  const handleArchive = async () => {
    if (!(await confirm())) return;
    try {
      await api.patch(`/categories/${deleteId}`);
      enqueueSnackbar('Category archived', { variant: 'success' });
      setDeleteId(null);
      fetchCategories();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Archive failed', { variant: 'error' });
    }
  };

  const handleRestore = (id: number) => {
    setRestoreId(id);
  };

  const confirmRestore = async () => {
    if (!restoreId) return;
    if (!(await confirm())) return;
    try {
      await api.put(`/categories/${restoreId}/restore`);
      enqueueSnackbar('Category restored', { variant: 'success' });
      setRestoreId(null);
      fetchCategories();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Restore failed', { variant: 'error' });
    }
  };

  const toggleAll = () => {
    if (selectedIds.size === filtered.length && filtered.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map((c) => c.id)));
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
    const results = await Promise.allSettled(ids.map((id) => api.patch(`/categories/${id}`)));
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed)
      enqueueSnackbar(`${ids.length - failed} archived, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} categories archived`, { variant: 'success' });
    setSelectedIds(new Set());
    setBulkDeleteConfirm(false);
    fetchCategories();
  };

  const handleClearFilters = () => {
    setSearch('');
    setShowArchived(false);
    setSortBy('name');
    setSortDir('asc');
  };

  const hasActiveFilters = search || showArchived || sortBy !== 'name' || sortDir !== 'asc';

  return (
    <div>
      <PageHeader
        title="Categories"
        subtitle="Organize materials into structured groups"
        action={
          hasRole('admin', 'manager') ? (
            <Button onClick={() => openDialog()}>
              <Plus className="h-4 w-4" /> Add Category
            </Button>
          ) : undefined
        }
      />

      <Card className="p-4 mb-4">
        <div className="flex items-end gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search categories..."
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

      {selectedIds.size > 0 && hasRole('admin') && (
        <div className="mb-3 flex items-center gap-3 px-4 py-2.5 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded-xl text-sm">
          <span className="font-medium text-error-700 dark:text-error-400">
            {selectedIds.size} selected
          </span>
          <Button variant="destructive" size="sm" onClick={() => setBulkDeleteConfirm(true)}>
            <Trash2 className="h-3.5 w-3.5" /> Delete Selected
          </Button>
          <button
            onClick={() => setSelectedIds(new Set())}
            className="ml-auto text-xs text-error-600 dark:text-error-400 hover:underline"
            aria-label="Clear filters"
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
                  aria-label="Select all categories"
                  className="rounded border-border cursor-pointer"
                  checked={selectedIds.size === filtered.length && filtered.length > 0}
                  onChange={toggleAll}
                />
              </th>
              <SortableHeader
                label="Name"
                field="name"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <th className="text-left px-4 py-3 font-semibold">Description</th>
              <SortableHeader
                label="Materials"
                field="material_count"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
                textAlign="center"
              />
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
            {loading && <TableSkeleton columns={6} />}
            {!loading &&
              filtered.map((cat) => {
                return (
                  <tr
                    key={cat.id}
                    className={cn(
                      'border-b border-border/50 hover:bg-surface-alt/50',
                      selectedIds.has(cat.id) && 'bg-primary-50/50 dark:bg-primary-500/5',
                    )}
                  >
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Select category ${cat.name}`}
                        className="rounded border-border cursor-pointer"
                        checked={selectedIds.has(cat.id)}
                        onChange={() => toggleOne(cat.id)}
                      />
                    </td>
                    <td className="px-4 py-3 font-medium">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-6 w-6 rounded bg-surface-alt border border-border inline-flex items-center justify-center text-xs text-muted-foreground font-semibold shrink-0"
                          aria-label={`${cat.name} category marker`}
                        >
                          {cat.name.charAt(0).toUpperCase()}
                        </span>
                        {cat.name}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {cat.description || '\u2014'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant="secondary">{cat.material_count || 0}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={cat.is_active ? 'success' : 'secondary'}>
                        {cat.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => navigate(`/categories/${cat.id}`)}
                          title="View"
                          aria-label="View details"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {hasRole('admin', 'manager') && !showArchived && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openDialog(cat)}
                            title="Edit"
                            aria-label="Edit"
                          >
                            <SquarePen className="h-4 w-4" />
                          </Button>
                        )}
                        {selectedIds.size === 0 && hasRole('admin') && !showArchived && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-error-500"
                            onClick={() => setDeleteId(cat.id)}
                            title="Delete"
                            aria-label="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                        {selectedIds.size === 0 &&
                          hasRole('admin') &&
                          showArchived &&
                          cat.is_active === false && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-success-500"
                              onClick={() => handleRestore(cat.id)}
                              title="Restore"
                              aria-label="Restore"
                            >
                              <CheckCircle className="h-4 w-4" />
                            </Button>
                          )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  No categories found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) setDialogOpen(false);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editItem ? 'Edit Category' : 'New Category'}</DialogTitle>
            <DialogDescription className="sr-only">Category create and edit form</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="category-dialog-description">Description</Label>
              <textarea
                id="category-dialog-description"
                aria-label="Category description"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-md border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm resize-none"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={!form.name}>
              {editItem ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        title="Archive Category"
        message="Are you sure? Categories with active materials cannot be archived."
        onConfirm={handleArchive}
        onCancel={() => setDeleteId(null)}
      />
      <ConfirmDialog
        open={bulkDeleteConfirm}
        title={`Archive ${selectedIds.size} Categories`}
        message={`Archive ${selectedIds.size} selected categories? Categories with active materials cannot be archived.`}
        onConfirm={handleBulkArchive}
        onCancel={() => setBulkDeleteConfirm(false)}
      />
      <ConfirmDialog
        open={!!restoreId}
        title="Restore Category"
        message="Are you sure you want to restore this category?"
        onConfirm={confirmRestore}
        onCancel={() => setRestoreId(null)}
        confirmText="Restore"
        confirmColor="success"
      />

      <PasswordConfirmGate />
    </div>
  );
}
