import { Search, AlertTriangle, Download } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface MaterialFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  categoryFilter: string;
  onCategoryFilterChange: (value: string) => void;
  categories: { id: number; name: string }[];
  lowStockFilter: boolean;
  onLowStockFilterChange: () => void;
  viewMode: 'grouped' | 'detailed';
  onViewModeToggle: () => void;
  sortBy: string;
  onSortByChange: (value: string) => void;
  sortOrder: string;
  onSortOrderChange: (value: string) => void;
  showArchived: boolean;
  onShowArchivedChange: () => void;
  onExport: (fmt: string) => void;
  onClearFilters: () => void;
}

export default function MaterialFilters({
  search,
  onSearchChange,
  categoryFilter,
  onCategoryFilterChange,
  categories,
  lowStockFilter,
  onLowStockFilterChange,
  viewMode,
  onViewModeToggle,
  sortBy,
  onSortByChange,
  sortOrder,
  onSortOrderChange,
  showArchived,
  onShowArchivedChange,
  onExport,
  onClearFilters,
}: MaterialFiltersProps) {
  // Check if any filters are active (including sort changes)
  const hasActiveFilters =
    search ||
    categoryFilter ||
    lowStockFilter ||
    showArchived ||
    sortBy !== 'created_at' ||
    sortOrder !== 'desc';
  return (
    <Card className="p-4 mb-4">
      <div className="space-y-4">
        <div className="relative">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search materials..."
            className="pl-10 w-full"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end">
          <div>
            <label
              htmlFor="material-category-filter"
              className="text-xs font-medium text-muted-foreground block mb-2"
            >
              Category
            </label>
            <select
              id="material-category-filter"
              value={categoryFilter}
              onChange={(e) => onCategoryFilterChange(e.target.value)}
              aria-label="Filter by category"
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 lg:col-span-1">
            <Button
              variant={lowStockFilter ? 'warning' : 'outline'}
              size="sm"
              onClick={onLowStockFilterChange}
              className="flex-1"
              title="Filter to show only low stock items"
            >
              <AlertTriangle className="h-3.5 w-3.5" /> Low Stock
            </Button>
            <Button
              variant={showArchived ? 'secondary' : 'outline'}
              size="sm"
              onClick={onShowArchivedChange}
              className="flex-1"
              title="Show archived materials"
            >
              Archived
            </Button>
          </div>
          <div>
            <label
              htmlFor="material-sort-by"
              className="text-xs font-medium text-muted-foreground block mb-2"
            >
              Sort By
            </label>
            <select
              id="material-sort-by"
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value)}
              aria-label="Sort by"
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="created_at">Date Added</option>
              <option value="name">Name</option>
              <option value="sku">SKU</option>
              <option value="quantity" disabled={viewMode === 'grouped'}>
                Quantity {viewMode === 'grouped' ? '(detailed only)' : ''}
              </option>
              <option value="unit_price" disabled={viewMode === 'grouped'}>
                Price {viewMode === 'grouped' ? '(detailed only)' : ''}
              </option>
              <option value="total_value" disabled={viewMode === 'detailed'}>
                Total Value {viewMode === 'detailed' ? '(grouped only)' : ''}
              </option>
            </select>
          </div>
          <div>
            <label
              htmlFor="material-sort-order"
              className="text-xs font-medium text-muted-foreground block mb-2"
            >
              Order
            </label>
            <select
              id="material-sort-order"
              value={sortOrder}
              onChange={(e) => onSortOrderChange(e.target.value)}
              aria-label="Sort order"
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="desc">↓ Descending</option>
              <option value="asc">↑ Ascending</option>
            </select>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={onViewModeToggle}
            title={viewMode === 'grouped' ? 'Switch to detailed view' : 'Switch to grouped view'}
          >
            {viewMode === 'grouped' ? 'Detailed View' : 'Grouped View'}
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => onExport('excel')}
            title="Export to Excel"
            aria-label="Export materials"
          >
            <Download className="h-4 w-4" />
          </Button>
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onClearFilters}
              aria-label="Clear all filters"
            >
              Clear Filters
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
