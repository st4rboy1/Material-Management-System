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
  DialogFooter,
} from '@/components/ui/dialog';

interface Category {
  id: number;
  name: string;
  description?: string;
  color?: string;
  material_count?: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
  parent_name?: string;
  logo_url?: string;
}
interface CategoryForm {
  name: string;
  description: string;
  color: string;
  logo_url: string;
}

const normalizeLogoUrl = (rawUrl?: string) => {
  const value = String(rawUrl || '').trim();
  if (!value) return '';

  if (
    value.startsWith('http://') ||
    value.startsWith('https://') ||
    value.startsWith('data:image/') ||
    value.startsWith('/')
  ) {
    return value;
  }

  return `https://${value}`;
};

export default function CategoryList() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<Category | null>(null);
  const [form, setForm] = useState<CategoryForm>({
    name: '',
    description: '',
    color: '',
    logo_url: '',
  });
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [brokenLogoIds, setBrokenLogoIds] = useState<Set<number>>(new Set());
  const [logoPreviewError, setLogoPreviewError] = useState(false);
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
      setBrokenLogoIds(new Set());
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
  }, [categories, search, sortBy, sortDir]);

  const openDialog = (item: Category | null = null) => {
    setEditItem(item);
    setForm(
      item
        ? {
            name: item.name,
            description: item.description || '',
            color: item.color || '',
            logo_url: item.logo_url || '',
          }
        : { name: '', description: '', color: '', logo_url: '' },
    );
    setLogoPreviewError(false);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!(await confirm())) return;
    const payload = {
      ...form,
      logo_url: normalizeLogoUrl(form.logo_url),
    };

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

  const handleRestore = async (id: number) => {
    if (!(await confirm())) return;
    try {
      await api.put(`/categories/${id}/restore`);
      enqueueSnackbar('Category restored', { variant: 'success' });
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
                const logoSrc = normalizeLogoUrl(cat.logo_url);
                const showLogo = Boolean(logoSrc) && !brokenLogoIds.has(cat.id);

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
                        className="rounded border-border cursor-pointer"
                        checked={selectedIds.has(cat.id)}
                        onChange={() => toggleOne(cat.id)}
                      />
                    </td>
                    <td className="px-4 py-3 font-medium">
                      <span className="inline-flex items-center gap-2">
                        {showLogo && (
                          <img
                            src={logoSrc}
                            alt={`${cat.name} logo`}
                            width={24}
                            height={24}
                            className="h-6 w-6 rounded object-cover"
                            onError={() =>
                              setBrokenLogoIds((prev) => {
                                const next = new Set(prev);
                                next.add(cat.id);
                                return next;
                              })
                            }
                          />
                        )}
                        {!showLogo && cat.color && (
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color }}
                            aria-label={`${cat.name} logo fallback`}
                          />
                        )}
                        {!showLogo && !cat.color && (
                          <span
                            className="h-6 w-6 rounded bg-surface-alt border border-border inline-flex items-center justify-center text-xs text-muted-foreground font-semibold shrink-0"
                            aria-label={`${cat.name} logo fallback`}
                          >
                            {cat.name.charAt(0).toUpperCase()}
                          </span>
                        )}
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
              <Label>Description</Label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-md border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm resize-none"
              />
            </div>
            <div>
              <Label>Logo URL</Label>
              <Input
                type="url"
                placeholder="https://example.com/logo.png"
                value={form.logo_url}
                onChange={(e) => {
                  setForm({ ...form, logo_url: e.target.value });
                  setLogoPreviewError(false);
                }}
                className="mt-1"
              />
              {form.logo_url && (
                <div className="mt-2 flex items-center gap-2">
                  {!logoPreviewError ? (
                    <img
                      src={normalizeLogoUrl(form.logo_url)}
                      alt="Logo preview"
                      width={40}
                      height={40}
                      className="h-10 w-10 rounded object-cover"
                      onError={() => setLogoPreviewError(true)}
                    />
                  ) : (
                    <span className="h-10 w-10 rounded bg-surface-alt border border-border inline-flex items-center justify-center text-sm text-muted-foreground font-semibold">
                      {(form.name || '?').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {logoPreviewError ? 'Logo preview unavailable' : 'Logo preview'}
                  </span>
                </div>
              )}
            </div>
            <div>
              <Label>Color Badge</Label>
              <div className="flex flex-wrap gap-2 mt-2">
                {[
                  '#ef4444',
                  '#f97316',
                  '#eab308',
                  '#22c55e',
                  '#14b8a6',
                  '#3b82f6',
                  '#6366f1',
                  '#a855f7',
                  '#ec4899',
                  '#64748b',
                ].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm({ ...form, color: form.color === c ? '' : c })}
                    className={cn(
                      'w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 cursor-pointer',
                      form.color === c
                        ? 'border-primary-600 dark:border-primary-400 scale-110'
                        : 'border-transparent',
                    )}
                    style={{ backgroundColor: c }}
                    title={c}
                    aria-label={`Select color ${c}`}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => setForm({ ...form, color: '' })}
                  className={cn(
                    'w-7 h-7 rounded-full border-2 border-dashed border-border flex items-center justify-center text-muted-foreground text-xs hover:border-muted-foreground/60 cursor-pointer',
                    !form.color && 'border-primary-600 dark:border-primary-400',
                  )}
                  title="No color"
                  aria-label="Select color none"
                >
                  ✕
                </button>
              </div>
              {form.color && (
                <p className="text-xs text-muted-foreground mt-1.5">
                  Preview:{' '}
                  <span className="inline-flex items-center gap-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: form.color }}
                    />
                    {form.name || 'Category'}
                  </span>
                </p>
              )}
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

      <PasswordConfirmGate />
    </div>
  );
}
