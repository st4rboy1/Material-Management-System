import { useState, useEffect, useCallback } from 'react';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';
import { Plus, Eye, SquarePen, Trash2, CheckCircle } from 'lucide-react';
import SortableHeader from '../../components/common/SortableHeader';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import TableSkeleton from '../../components/common/TableSkeleton';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import PurchaseOrderForm from './PurchaseOrderForm';
import { cn } from '@/lib/utils';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '../../lib/date';

const statusVariant: Record<
  string,
  'secondary' | 'warning' | 'info' | 'success' | 'destructive' | 'purple'
> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'destructive',
  received: 'info',
  partial: 'purple',
  cancelled: 'secondary',
  cancelled_partial: 'secondary',
};

const formatStatusLabel = (status: string): string => {
  if (status === 'cancelled_partial') return 'Cancelled (Partial)';
  return status.charAt(0).toUpperCase() + status.slice(1);
};

interface PurchaseOrder {
  id: string;
  order_number: string;
  supplier_name?: string;
  warehouse_name?: string;
  item_count: number;
  total_amount: string;
  status: string;
  created_by_name: string;
  created_at: string;
  notes?: string;
  expected_delivery?: string;
  items?: OrderItem[];
  approved_by_name?: string;
  approved_at?: string;
}
interface OrderItem {
  id: number;
  material_id: number;
  material_name: string | null;
  material_sku: string | null;
  quantity: number;
  unit_price: string;
  total_price: string;
  received_quantity?: number;
  purchase_unit?: string | null;
  conversion_factor?: number | null;
  material_unit?: string | null;
}
interface Pagination {
  total: number;
  page: number;
  limit: number;
}

export default function PurchaseOrderList() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 20 });
  const [statusFilter, setStatusFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [suppliers, setSuppliers] = useState<{ id: number; name: string }[]>([]);
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [restoreId, setRestoreId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formEditId, setFormEditId] = useState<string | null>(null);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const navigate = useNavigate();

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = {
        page: pagination.page,
        limit: pagination.limit,
        show_archived: showArchived ? 'true' : undefined,
        sort_by: sortBy,
        sort_order: sortDir,
      };
      if (statusFilter) params.status = statusFilter;
      if (supplierFilter) params.supplier_id = supplierFilter;
      const res = await api.get('/purchase-orders', { params });
      setOrders(res.data.data);
      setPagination((p) => ({ ...p, total: res.data.pagination.total }));
    } catch {
      enqueueSnackbar('Failed to load purchase orders', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [
    pagination.page,
    pagination.limit,
    statusFilter,
    supplierFilter,
    showArchived,
    sortBy,
    sortDir,
    enqueueSnackbar,
  ]);

  const handleSort = (field: string) => {
    if (sortBy === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(field);
      setSortDir('asc');
    }
    setPagination((p) => ({ ...p, page: 1 }));
  };

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);
  useEffect(() => {
    api
      .get('/suppliers', { params: { limit: 200 } })
      .then((r) => setSuppliers(r.data?.data || []))
      .catch(() => {});
  }, []);

  const handleArchive = async (id: string) => {
    if (!(await confirm())) return;
    try {
      await api.patch(`/purchase-orders/${id}`);
      enqueueSnackbar('Purchase order archived', { variant: 'success' });
      setDeleteId(null);
      fetchOrders();
    } catch (err: any) {
      enqueueSnackbar(err.response?.data?.error || 'Archive failed', { variant: 'error' });
    }
  };

  const handleRestore = (id: string) => {
    setRestoreId(id);
  };

  const confirmRestore = async () => {
    if (!restoreId) return;
    if (!(await confirm())) return;
    try {
      await api.put(`/purchase-orders/${restoreId}/restore`);
      enqueueSnackbar('Purchase order restored', { variant: 'success' });
      setRestoreId(null);
      fetchOrders();
    } catch (err: unknown) {
      const e = err as any;
      enqueueSnackbar(e.response?.data?.error || 'Restore failed', { variant: 'error' });
    }
  };

  const toggleAll = () => {
    const pendingIds = orders.filter((o) => o.status === 'pending').map((o) => o.id);
    if (selectedIds.size === pendingIds.length && pendingIds.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(pendingIds));
  };
  const toggleOne = (id: string, status: string) => {
    if (status !== 'pending') return;
    setSelectedIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) {
        n.delete(id);
      } else {
        n.add(id);
      }
      return n;
    });
  };
  const handleBulkArchive = async () => {
    if (!(await confirm())) return;
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map((id) => api.patch(`/purchase-orders/${id}`)));
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed)
      enqueueSnackbar(`${ids.length - failed} archived, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} orders archived`, { variant: 'success' });
    setSelectedIds(new Set());
    setBulkDeleteConfirm(false);
    fetchOrders();
  };

  const handleClearFilters = () => {
    setStatusFilter('');
    setSupplierFilter('');
    setShowArchived(false);
    setSortBy('created_at');
    setSortDir('desc');
    setPagination((p) => ({ ...p, page: 1 }));
  };

  const hasActiveFilters =
    statusFilter || supplierFilter || showArchived || sortBy !== 'created_at' || sortDir !== 'desc';

  const totalPages = Math.ceil(pagination.total / pagination.limit);

  return (
    <div>
      <PageHeader
        title="Purchase Orders"
        subtitle="Create and track procurement orders"
        action={
          hasRole('admin', 'manager') ? (
            <Button
              onClick={() => {
                setFormEditId(null);
                setFormOpen(true);
              }}
            >
              <Plus className="size-4" /> New Order
            </Button>
          ) : undefined
        }
      />

      <Card className="p-4 mb-4">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 items-end">
            <div>
              <label
                htmlFor="po-status-filter"
                className="text-xs font-medium text-muted-foreground block mb-2"
              >
                Status
              </label>
              <select
                id="po-status-filter"
                title="Filter by purchase order status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPagination((p) => ({ ...p, page: 1 }));
                }}
                aria-label="Filter by status"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="received">Received</option>
                <option value="partial">Partial</option>
                <option value="cancelled">Cancelled</option>
                <option value="cancelled_partial">Cancelled (Partial)</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="po-supplier-filter"
                className="text-xs font-medium text-muted-foreground block mb-2"
              >
                Supplier
              </label>
              <select
                id="po-supplier-filter"
                title="Filter by supplier"
                value={supplierFilter}
                onChange={(e) => {
                  setSupplierFilter(e.target.value);
                  setPagination((p) => ({ ...p, page: 1 }));
                }}
                aria-label="Filter by supplier"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="">All Suppliers</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <Button
                variant={showArchived ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => {
                  setShowArchived(!showArchived);
                  setPagination((p) => ({ ...p, page: 1 }));
                }}
              >
                {showArchived ? 'Showing Archived' : 'Show Archived'}
              </Button>
              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClearFilters}
                  aria-label="Clear all filters"
                >
                  Clear
                </Button>
              )}
            </div>
          </div>
        </div>
      </Card>

      {selectedIds.size > 0 && hasRole('admin') && (
        <div className="mb-3 flex items-center gap-3 px-4 py-2.5 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded-xl text-sm">
          <span className="font-medium text-error-700 dark:text-error-400">
            {selectedIds.size} selected
          </span>
          <Button variant="destructive" size="sm" onClick={() => setBulkDeleteConfirm(true)}>
            <Trash2 className="size-3.5" /> Delete Selected
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelectedIds(new Set())}
            className="ml-auto text-xs text-error-600 dark:text-error-400"
            aria-label="Clear filters"
          >
            Clear
          </Button>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt">
              <tr className="border-b border-border">
                <th className="w-10 px-3 py-3">
                  <input
                    type="checkbox"
                    className="rounded border-border cursor-pointer"
                    title="Select all pending"
                    checked={
                      selectedIds.size > 0 &&
                      selectedIds.size === orders.filter((o) => o.status === 'pending').length
                    }
                    onChange={toggleAll}
                  />
                </th>
                <SortableHeader
                  label="Order #"
                  field="order_number"
                  sortBy={sortBy}
                  sortDir={sortDir}
                  onSort={handleSort}
                />
                <th className="text-left px-4 py-3 font-semibold">Supplier</th>
                <th className="text-left px-4 py-3 font-semibold">Warehouse</th>
                <th className="text-center px-4 py-3 font-semibold">Items</th>
                <SortableHeader
                  label="Total"
                  field="total_amount"
                  sortBy={sortBy}
                  sortDir={sortDir}
                  onSort={handleSort}
                  textAlign="right"
                />
                <SortableHeader
                  label="Status"
                  field="status"
                  sortBy={sortBy}
                  sortDir={sortDir}
                  onSort={handleSort}
                />
                <th className="text-left px-4 py-3 font-semibold">Created By</th>
                <SortableHeader
                  label="Date"
                  field="created_at"
                  sortBy={sortBy}
                  sortDir={sortDir}
                  onSort={handleSort}
                />
                <th className="text-right px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <TableSkeleton columns={10} />}
              {!loading &&
                orders.map((po) => (
                  <tr
                    key={po.id}
                    className={cn(
                      'border-b border-border/50 hover:bg-surface-alt/50',
                      selectedIds.has(po.id) && 'bg-primary-50/50 dark:bg-primary-500/5',
                    )}
                  >
                    <td className="px-3 py-3">
                      {po.status === 'pending' && hasRole('admin') && (
                        <input
                          type="checkbox"
                          title="Select purchase order"
                          className="rounded border-border cursor-pointer"
                          checked={selectedIds.has(po.id)}
                          onChange={() => toggleOne(po.id, po.status)}
                        />
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold">{po.order_number}</td>
                    <td className="px-4 py-3">{po.supplier_name || '\u2014'}</td>
                    <td className="px-4 py-3">{po.warehouse_name || '\u2014'}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-2 py-0.5 rounded-full bg-surface-alt text-xs font-medium">
                        {po.item_count}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-medium">
                      {new Intl.NumberFormat('en-PH', {
                        style: 'currency',
                        currency: 'PHP',
                      }).format(parseFloat(po.total_amount))}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant[po.status] || 'secondary'}>
                        {formatStatusLabel(po.status)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">{po.created_by_name}</td>
                    <td className="px-4 py-3">
                      {formatDate(po.created_at, undefined, undefined, '—')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => navigate(`/purchase-orders/${po.id}`)}
                        title="View"
                        aria-label="View details"
                      >
                        <Eye className="size-4" />
                      </Button>
                      {showArchived && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => handleRestore(po.id)}
                          className="text-success-500"
                          title="Restore"
                          aria-label="Restore"
                        >
                          <CheckCircle className="size-4" />
                        </Button>
                      )}
                      {po.status === 'pending' && hasRole('admin', 'manager') && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => {
                            setFormEditId(String(po.id));
                            setFormOpen(true);
                          }}
                          title="Edit"
                          aria-label="Edit"
                        >
                          <SquarePen className="size-4" />
                        </Button>
                      )}
                      {po.status === 'pending' && selectedIds.size === 0 && hasRole('admin') && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDeleteId(po.id)}
                          className="text-error-500 hover:bg-error-100"
                          title="Delete"
                          aria-label="Delete"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              {!loading && orders.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-muted-foreground">
                    No purchase orders found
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

      {/* Form Modal */}
      {formOpen && (
        <PurchaseOrderForm
          id={formEditId}
          onClose={() => {
            setFormOpen(false);
            setFormEditId(null);
          }}
          onSaved={() => {
            setFormOpen(false);
            setFormEditId(null);
            fetchOrders();
          }}
        />
      )}

      <ConfirmDialog
        open={deleteId !== null}
        title="Delete Purchase Order"
        message="Are you sure you want to delete this pending purchase order?"
        onConfirm={() => deleteId && handleArchive(deleteId)}
        onCancel={() => setDeleteId(null)}
      />
      <ConfirmDialog
        open={bulkDeleteConfirm}
        title={`Archive ${selectedIds.size} Purchase Orders`}
        message={`Archive ${selectedIds.size} selected pending orders? This action can be undone by restoring from archive.`}
        onConfirm={handleBulkArchive}
        onCancel={() => setBulkDeleteConfirm(false)}
      />
      <ConfirmDialog
        open={!!restoreId}
        title="Restore Purchase Order"
        message="Are you sure you want to restore this purchase order?"
        onConfirm={confirmRestore}
        onCancel={() => setRestoreId(null)}
        confirmText="Restore"
        confirmColor="success"
      />

      <PasswordConfirmGate />
    </div>
  );
}
