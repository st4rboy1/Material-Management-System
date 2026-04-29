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
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search materials..."
            className="pl-10"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => onCategoryFilterChange(e.target.value)}
          aria-label="Filter by category"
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
          onClick={onLowStockFilterChange}
        >
          <AlertTriangle className="h-3.5 w-3.5" /> Low Stock
        </Button>
        <Button variant="outline" size="sm" onClick={onViewModeToggle}>
          {viewMode === 'grouped' ? 'Detailed View' : 'Grouped View'}
        </Button>
        <select
          value={sortBy}
          onChange={(e) => onSortByChange(e.target.value)}
          aria-label="Sort by"
          className="h-9 px-3 py-2 rounded-md border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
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
        <select
          value={sortOrder}
          onChange={(e) => onSortOrderChange(e.target.value)}
          aria-label="Sort order"
          className="h-9 px-3 py-2 rounded-md border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="desc">↓ Desc</option>
          <option value="asc">↑ Asc</option>
        </select>
        <Button
          variant={showArchived ? 'secondary' : 'outline'}
          size="sm"
          onClick={onShowArchivedChange}
        >
          Show Archived
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => onExport('excel')}
          title="Export Excel"
          aria-label="Export materials"
        >
          <Download className="h-4 w-4" />
        </Button>
        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onClearFilters}
            className="ml-auto text-xs"
            aria-label="Clear all filters"
          >
            Clear Filters
          </Button>
        )}
      </div>
    </Card>
  );
}
