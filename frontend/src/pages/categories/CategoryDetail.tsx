import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { ArrowLeft, Edit2, Package, AlertCircle } from 'lucide-react';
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
import { cn } from '@/lib/utils';
import api from '../../services/api';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';

interface Material {
  id: number;
  name: string;
  sku: string;
  warehouse_name: string;
  quantity: number;
  unit: string;
  unit_price: number;
  minimum_stock: number;
  is_low_stock: boolean;
}

interface Category {
  id: number;
  name: string;
  description: string;
  color: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface CategoryDetails extends Category {
  materials: Material[];
  total_items: number;
  low_stock_count: number;
}

const COLOR_CLASS_MAP: Record<string, string> = {
  '#ef4444': 'bg-red-500',
  '#f97316': 'bg-orange-500',
  '#eab308': 'bg-yellow-500',
  '#22c55e': 'bg-green-500',
  '#14b8a6': 'bg-teal-500',
  '#3b82f6': 'bg-blue-500',
  '#6366f1': 'bg-indigo-500',
  '#a855f7': 'bg-purple-500',
  '#ec4899': 'bg-pink-500',
  '#64748b': 'bg-slate-500',
};

const colorClassName = (value: string | null | undefined, fallback = 'bg-slate-500') => {
  const normalized = String(value || '')
    .trim()
    .toLowerCase();
  return COLOR_CLASS_MAP[normalized] || fallback;
};

const normalizeCategoryDetails = (raw: Record<string, unknown>): CategoryDetails => ({
  id: Number(raw.id),
  name: String(raw.name || ''),
  description: String(raw.description || ''),
  color: String(raw.color || ''),
  is_active: Boolean(raw.is_active ?? raw.isActive),
  created_at: String(raw.created_at ?? raw.createdAt ?? ''),
  updated_at: String(raw.updated_at ?? raw.updatedAt ?? ''),
  materials: Array.isArray(raw.materials) ? (raw.materials as Material[]) : [],
  total_items: Number(raw.total_items ?? 0),
  low_stock_count: Number(raw.low_stock_count ?? 0),
});

const formatDateLabel = (value: string) => {
  if (!value) return 'Not available';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not available';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export default function CategoryDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const [category, setCategory] = useState<CategoryDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', description: '', color: '' });
  const [editLoading, setEditLoading] = useState(false);

  useEffect(() => {
    if (id) {
      api
        .get(`/categories/${id}/materials`)
        .then((res) => {
          const payload = (res.data.data || res.data) as Record<string, unknown>;
          setCategory(normalizeCategoryDetails(payload));
        })
        .catch(() => {
          enqueueSnackbar('Failed to load category', { variant: 'error' });
          navigate('/categories');
        })
        .finally(() => setLoading(false));
    }
  }, [id, navigate, enqueueSnackbar]);

  const handleEditOpen = () => {
    if (category) {
      setEditForm({
        name: category.name,
        description: category.description || '',
        color: category.color || '',
      });
      setEditDialogOpen(true);
    }
  };

  const handleEditSave = async () => {
    if (!(await confirm())) return;
    setEditLoading(true);
    try {
      await api.put(`/categories/${id}`, editForm);
      enqueueSnackbar('Category updated', { variant: 'success' });
      setEditDialogOpen(false);
      // Refresh the page
      api
        .get(`/categories/${id}/materials`)
        .then((res) => {
          const payload = (res.data.data || res.data) as Record<string, unknown>;
          setCategory(normalizeCategoryDetails(payload));
        })
        .catch(() => enqueueSnackbar('Failed to refresh category', { variant: 'error' }));
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Failed to update category', {
        variant: 'error',
      });
    } finally {
      setEditLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!category) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-destructive">Category not found</div>
      </div>
    );
  }

  const colorDot = category.color || '#6B7280';
  const colorDotClass = colorClassName(colorDot);
  const statusColor = category.is_active
    ? 'text-success-600 dark:text-success-400'
    : 'text-muted-foreground';
  const statusBg = category.is_active ? 'bg-success-50 dark:bg-success-500/10' : 'bg-muted/50';

  return (
    <div className="min-h-screen bg-background dark:bg-background">
      {/* Header */}
      <div className="sticky top-0 z-40 border-b border-border bg-surface dark:bg-surface/95 backdrop-blur-sm">
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/categories')}
              className="h-8 w-8 p-0 hover:bg-muted text-foreground"
              aria-label="Go back"
            >
              <ArrowLeft size={16} />
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-foreground flex items-center gap-3">
                <div
                  className={cn('w-4 h-4 rounded-full border border-border', colorDotClass)}
                  title={`Color: ${category.color}`}
                />
                {category.name}
              </h1>
              <p className="text-sm text-muted-foreground mt-1">Category details & materials</p>
            </div>
          </div>
          <Button variant="default" size="sm" onClick={handleEditOpen} className="gap-2">
            <Edit2 size={14} />
            Edit
          </Button>
        </div>
      </div>

      {/* Main content - 3 column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-6 max-w-7xl mx-auto">
        {/* Main content area (2 columns) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Status banner */}
          {!category.is_active && (
            <div className="p-4 bg-warning-50 dark:bg-warning-500/10 border border-warning-200 dark:border-warning-500/30 rounded-lg flex gap-3">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-warning-600 dark:text-warning-400" />
              <div>
                <p className="font-medium text-warning-900 dark:text-warning-200">
                  Inactive Category
                </p>
                <p className="text-sm text-warning-800 dark:text-warning-300 mt-0.5">
                  This category is archived and cannot be assigned to new materials.
                </p>
              </div>
            </div>
          )}

          {/* Description card */}
          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5">
            <h2 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide">
              Description
            </h2>
            <p className="text-foreground leading-relaxed">
              {category.description || (
                <span className="text-muted-foreground italic">No description provided</span>
              )}
            </p>
          </div>

          {/* Materials table */}
          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg overflow-hidden">
            <div className="border-b border-border p-5 bg-muted/30 dark:bg-muted/10">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Materials ({category.materials.length})
              </h2>
            </div>

            {category.materials.length === 0 ? (
              <div className="p-12 text-center">
                <Package className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground">No materials in this category</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border">
                    <tr className="bg-muted/20 dark:bg-muted/5">
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Material
                      </th>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        SKU
                      </th>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Warehouse
                      </th>
                      <th className="text-right px-5 py-3 font-semibold text-muted-foreground">
                        Stock
                      </th>
                      <th className="text-right px-5 py-3 font-semibold text-muted-foreground">
                        Unit Price
                      </th>
                      <th className="text-center px-5 py-3 font-semibold text-muted-foreground">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {category.materials.map((mat, matIdx) => (
                      <tr
                        key={`${mat.id}-${mat.warehouse_name}-${matIdx}`}
                        className="border-b border-border hover:bg-muted/30 dark:hover:bg-muted/10 transition-colors cursor-pointer"
                        onClick={() => navigate(`/materials/${mat.id}`)}
                      >
                        <td className="px-5 py-4 font-medium text-foreground">{mat.name}</td>
                        <td className="px-5 py-4 text-muted-foreground">{mat.sku}</td>
                        <td className="px-5 py-4 text-muted-foreground">{mat.warehouse_name}</td>
                        <td className="text-right px-5 py-4">
                          <span className={mat.is_low_stock ? 'text-destructive font-medium' : ''}>
                            {mat.quantity} {mat.unit}
                          </span>
                        </td>
                        <td className="text-right px-5 py-4 text-muted-foreground">
                          ₱{(mat.unit_price || 0).toFixed(2)}
                        </td>
                        <td className="text-center px-5 py-4">
                          <span
                            className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                              mat.is_low_stock
                                ? 'bg-destructive/10 dark:bg-destructive/20 text-destructive'
                                : 'bg-success/10 dark:bg-success/20 text-success-600'
                            }`}
                          >
                            {mat.is_low_stock ? 'Low' : 'OK'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Category info card */}
          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5">
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                  Category Color
                </p>
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      'w-12 h-12 rounded-lg border-2 border-border shadow-sm',
                      colorDotClass,
                    )}
                  />
                  <div>
                    <p className="font-mono text-sm text-foreground">{category.color}</p>
                    <p className="text-xs text-muted-foreground mt-1">Hex color code</p>
                  </div>
                </div>
              </div>

              <hr className="border-border" />

              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                  Status
                </p>
                <div
                  className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${statusBg} ${statusColor}`}
                >
                  {category.is_active ? 'Active' : 'Inactive'}
                </div>
              </div>
            </div>
          </div>

          {/* Statistics card */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5 text-center">
              <p className="text-3xl font-bold text-primary-500">{category.total_items}</p>
              <p className="text-xs text-muted-foreground mt-2 uppercase tracking-wide font-medium">
                Total Materials
              </p>
            </div>
            <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5 text-center">
              <p
                className={`text-3xl font-bold ${category.low_stock_count > 0 ? 'text-destructive' : 'text-success-600'}`}
              >
                {category.low_stock_count}
              </p>
              <p className="text-xs text-muted-foreground mt-2 uppercase tracking-wide font-medium">
                Low Stock
              </p>
            </div>
          </div>

          {/* Metadata card */}
          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-4">
              Metadata
            </h3>
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Created</p>
                <p className="text-foreground font-medium">
                  {formatDateLabel(category.created_at)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Updated</p>
                <p className="text-foreground font-medium">
                  {formatDateLabel(category.updated_at)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Category</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name *</Label>
              <Input
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="category-description">Description</Label>
              <textarea
                id="category-description"
                aria-label="Category description"
                rows={3}
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-md border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm resize-none"
              />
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
                    onClick={() =>
                      setEditForm({ ...editForm, color: editForm.color === c ? '' : c })
                    }
                    className={cn(
                      'w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 cursor-pointer',
                      colorClassName(c),
                      editForm.color === c
                        ? 'border-primary-600 dark:border-primary-400 scale-110'
                        : 'border-transparent',
                    )}
                    title={c}
                    aria-label={`Select color ${c}`}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => setEditForm({ ...editForm, color: '' })}
                  className={cn(
                    'w-7 h-7 rounded-full border-2 border-dashed border-border flex items-center justify-center text-muted-foreground text-xs hover:border-muted-foreground/60 cursor-pointer',
                    !editForm.color && 'border-primary-600 dark:border-primary-400',
                  )}
                  title="No color"
                  aria-label="Select color none"
                >
                  ✕
                </button>
              </div>
              {editForm.color && (
                <p className="text-xs text-muted-foreground mt-1.5">
                  Preview:{' '}
                  <span className="inline-flex items-center gap-1">
                    <span
                      className={cn('w-2.5 h-2.5 rounded-full', colorClassName(editForm.color))}
                    />
                    {editForm.name || 'Category'}
                  </span>
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleEditSave} disabled={!editForm.name || editLoading}>
              {editLoading ? 'Saving...' : 'Update'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <PasswordConfirmGate />
    </div>
  );
}
