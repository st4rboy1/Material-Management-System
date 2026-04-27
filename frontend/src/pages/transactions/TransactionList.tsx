import { useState, useEffect, useCallback, useRef } from 'react';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, Eye, X, Search } from 'lucide-react';
import SortableHeader from '../../components/common/SortableHeader';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import TableSkeleton from '../../components/common/TableSkeleton';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import TransactionForm from './TransactionForm';
import { cn, formatQuantity } from '@/lib/utils';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { formatDate } from '../../lib/date';

const typeBadgeVariant: Record<string, 'success' | 'destructive' | 'info' | 'purple' | 'warning'> =
  {
    purchase: 'success',
    issue: 'destructive',
    return: 'info',
    transfer: 'purple',
    adjustment: 'warning',
  };

interface Transaction {
  id: string;
  reference_number?: string;
  material_name: string;
  material_sku: string;
  type: string;
  quantity: number;
  previous_quantity: number;
  new_quantity: number;
  total_price?: number;
  performed_by_name: string;
  created_at: string;
  notes?: string;
  from_warehouse_name?: string;
  to_warehouse_name?: string;
  unit_price?: number;
  department_id?: number;
  department_name?: string;
  department_code?: string;
  employee_id?: number;
  employee_name?: string;
  employee_code?: string;
  company_id?: number;
  company_name?: string;
  company_code?: string;
}
interface Department {
  id: number;
  name: string;
  code: string;
}
interface Pagination {
  total: number;
  page: number;
  limit: number;
}

export default function TransactionList() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 20 });
  const [typeFilter, setTypeFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navigate = useNavigate();

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = {
        page: pagination.page,
        limit: pagination.limit,
        sort_by: sortBy,
        sort_order: sortDir,
      };
      if (typeFilter) params.type = typeFilter;
      if (departmentFilter) params.department_id = departmentFilter;
      if (search) params.search = search;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;
      const res = await api.get('/transactions', { params });
      setTransactions(res.data.data);
      setPagination((p) => ({ ...p, total: res.data.pagination.total }));
    } catch {
      enqueueSnackbar('Failed to load transactions', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [
    pagination.page,
    pagination.limit,
    typeFilter,
    departmentFilter,
    search,
    dateFrom,
    dateTo,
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
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(fetchTransactions, 400);
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [fetchTransactions]);

  useEffect(() => {
    api
      .get('/departments?limit=200')
      .then((r) => setDepartments(r.data.data || []))
      .catch(() => {});
  }, []);

  const handleDelete = async (id: string) => {
    if (!(await confirm())) return;
    try {
      await api.delete(`/transactions/${id}`);
      enqueueSnackbar('Transaction deleted', { variant: 'success' });
      setDeleteId(null);
      fetchTransactions();
    } catch (err: any) {
      enqueueSnackbar(err.response?.data?.error || 'Delete failed', { variant: 'error' });
    }
  };

  const totalPages = Math.ceil(pagination.total / pagination.limit);

  const toggleAll = () => {
    if (selectedIds.size === transactions.length && transactions.length > 0)
      setSelectedIds(new Set());
    else setSelectedIds(new Set(transactions.map((t) => t.id)));
  };
  const toggleOne = (id: string) =>
    setSelectedIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) {
        n.delete(id);
      } else {
        n.add(id);
      }
      return n;
    });
  const handleBulkDelete = async () => {
    if (!(await confirm())) return;
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map((id) => api.delete(`/transactions/${id}`)));
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed)
      enqueueSnackbar(`${ids.length - failed} deleted, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} transactions deleted`, { variant: 'success' });
    setSelectedIds(new Set());
    setBulkDeleteConfirm(false);
    fetchTransactions();
  };

  return (
    <div>
      <PageHeader
        title="Transactions"
        subtitle="Record and track stock movements"
        action={
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="size-4" /> New Transaction
          </Button>
        }
      />

      <Card className="p-4 mb-4">
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row gap-3 items-end">
            <div className="relative flex-1">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPagination((p) => ({ ...p, page: 1 }));
                }}
                placeholder="Search reference or material..."
                className="pl-9"
              />
            </div>
            {(search || dateFrom || dateTo || departmentFilter || typeFilter) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setDateFrom('');
                  setDateTo('');
                  setDepartmentFilter('');
                  setTypeFilter('');
                }}
              >
                <X className="size-3.5" /> Clear
              </Button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 items-end">
            <div>
              <label
                htmlFor="transaction-type-filter"
                className="text-xs font-medium text-muted-foreground block mb-2"
              >
                Type
              </label>
              <select
                id="transaction-type-filter"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPagination((p) => ({ ...p, page: 1 }));
                }}
                aria-label="Filter transactions by type"
                title="Filter transactions by type"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="">All Types</option>
                <option value="purchase">Purchase</option>
                <option value="issue">Issue</option>
                <option value="return">Return</option>
                <option value="transfer">Transfer</option>
                <option value="adjustment">Adjustment</option>
              </select>
            </div>
            {departments.length > 0 && (
              <div>
                <label
                  htmlFor="transaction-department-filter"
                  className="text-xs font-medium text-muted-foreground block mb-2"
                >
                  Department
                </label>
                <select
                  id="transaction-department-filter"
                  value={departmentFilter}
                  onChange={(e) => {
                    setDepartmentFilter(e.target.value);
                    setPagination((p) => ({ ...p, page: 1 }));
                  }}
                  aria-label="Filter transactions by department"
                  title="Filter transactions by department"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  <option value="">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 items-end">
            <div>
              <label
                htmlFor="transaction-date-from"
                className="text-xs font-medium text-muted-foreground block mb-2"
              >
                From Date
              </label>
              <input
                id="transaction-date-from"
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPagination((p) => ({ ...p, page: 1 }));
                }}
                aria-label="Filter transactions from date"
                title="Filter transactions from date"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label
                htmlFor="transaction-date-to"
                className="text-xs font-medium text-muted-foreground block mb-2"
              >
                To Date
              </label>
              <input
                id="transaction-date-to"
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPagination((p) => ({ ...p, page: 1 }));
                }}
                aria-label="Filter transactions to date"
                title="Filter transactions to date"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>
        </div>
      </Card>

      {selectedIds.size > 0 && hasRole('admin', 'manager') && (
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
            aria-label="Clear filters"
          >
            Clear
          </button>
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
                    checked={selectedIds.size === transactions.length && transactions.length > 0}
                    onChange={toggleAll}
                    aria-label="Select all transactions"
                    title="Select all transactions"
                  />
                </th>
                <SortableHeader
                  label="Reference"
                  field="reference_number"
                  sortBy={sortBy}
                  sortDir={sortDir}
                  onSort={handleSort}
                />
                <th className="text-left px-4 py-3 font-semibold">Material</th>
                <SortableHeader
                  label="Type"
                  field="type"
                  sortBy={sortBy}
                  sortDir={sortDir}
                  onSort={handleSort}
                />
                <th className="text-left px-4 py-3 font-semibold">Warehouse</th>
                <th className="text-left px-4 py-3 font-semibold">Company</th>
                <th className="text-left px-4 py-3 font-semibold">Department</th>
                <th className="text-left px-4 py-3 font-semibold">Employee</th>
                <SortableHeader
                  label="Amount"
                  field="quantity"
                  sortBy={sortBy}
                  sortDir={sortDir}
                  onSort={handleSort}
                  textAlign="right"
                />
                <th className="text-right px-4 py-3 font-semibold">Before</th>
                <th className="text-right px-4 py-3 font-semibold">After</th>
                <SortableHeader
                  label="Value"
                  field="total_price"
                  sortBy={sortBy}
                  sortDir={sortDir}
                  onSort={handleSort}
                  textAlign="right"
                />
                <th className="text-left px-4 py-3 font-semibold">By</th>
                <SortableHeader
                  label="Date"
                  field="created_at"
                  sortBy={sortBy}
                  sortDir={sortDir}
                  onSort={handleSort}
                  textAlign="left"
                />
                <th className="text-right px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <TableSkeleton columns={14} />}
              {!loading &&
                transactions.map((txn) => (
                  <tr
                    key={txn.id}
                    className={cn(
                      'border-b border-border/50 hover:bg-surface-alt/50',
                      selectedIds.has(txn.id) && 'bg-primary-50/50 dark:bg-primary-500/5',
                    )}
                  >
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        className="rounded border-border cursor-pointer"
                        checked={selectedIds.has(txn.id)}
                        onChange={() => toggleOne(txn.id)}
                        aria-label={`Select transaction ${txn.reference_number || txn.id}`}
                        title={`Select transaction ${txn.reference_number || txn.id}`}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded border border-border text-xs">
                        {txn.reference_number || '\u2014'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{txn.material_name}</div>
                      <div className="text-xs text-muted-foreground">{txn.material_sku}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={typeBadgeVariant[txn.type] || 'secondary'}>{txn.type}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      {txn.type === 'transfer' ? (
                        <span className="text-xs font-medium">
                          {txn.from_warehouse_name || '?'}{' '}
                          <span className="text-muted-foreground">→</span>{' '}
                          {txn.to_warehouse_name || '?'}
                        </span>
                      ) : txn.type === 'issue' && txn.from_warehouse_name ? (
                        <span className="text-xs font-medium">From: {txn.from_warehouse_name}</span>
                      ) : txn.type === 'return' && txn.to_warehouse_name ? (
                        <span className="text-xs font-medium">To: {txn.to_warehouse_name}</span>
                      ) : txn.type === 'purchase' && txn.to_warehouse_name ? (
                        <span className="text-xs font-medium">{txn.to_warehouse_name}</span>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {txn.company_name ? (
                        <span className="text-xs">
                          <span className="font-mono bg-surface-alt px-1.5 py-0.5 rounded text-xs">
                            {txn.company_code || '-'}
                          </span>{' '}
                          {txn.company_name}
                        </span>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {txn.department_name ? (
                        <span className="text-xs">
                          <span className="font-mono bg-surface-alt px-1.5 py-0.5 rounded text-xs">
                            {txn.department_code}
                          </span>{' '}
                          {txn.department_name}
                        </span>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {txn.employee_name ? (
                        <span className="text-xs">
                          <span className="font-mono bg-surface-alt px-1.5 py-0.5 rounded text-xs">
                            {txn.employee_code || '-'}
                          </span>{' '}
                          {txn.employee_name}
                        </span>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">{formatQuantity(txn.quantity)}</td>
                    <td className="px-4 py-3 text-right">
                      {formatQuantity(txn.previous_quantity)}
                    </td>
                    <td className="px-4 py-3 text-right">{formatQuantity(txn.new_quantity)}</td>
                    <td className="px-4 py-3 text-right">
                      ₱{parseFloat(String(txn.total_price || 0)).toFixed(2)}
                    </td>
                    <td className="px-4 py-3">{txn.performed_by_name}</td>
                    <td className="px-4 py-3">
                      {formatDate(txn.created_at, undefined, undefined, '—')}
                    </td>
                    <td className="px-4 py-3 text-right flex gap-1 justify-end">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => navigate(`/transactions/${txn.id}`)}
                        title="View"
                        aria-label="View details"
                      >
                        <Eye className="size-4" />
                      </Button>
                      {selectedIds.size === 0 && hasRole('admin') && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDeleteId(txn.id)}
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
              {!loading && transactions.length === 0 && (
                <tr>
                  <td colSpan={15} className="px-4 py-8 text-center text-muted-foreground">
                    No transactions found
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
        open={deleteId !== null}
        title="Delete Transaction"
        message="Are you sure you want to delete this transaction?"
        onConfirm={() => deleteId && handleDelete(deleteId)}
        onCancel={() => setDeleteId(null)}
      />

      {/* Form Modal */}
      {formOpen && (
        <TransactionForm
          id={null}
          onClose={() => setFormOpen(false)}
          onSaved={() => {
            setFormOpen(false);
            fetchTransactions();
          }}
        />
      )}
      <ConfirmDialog
        open={bulkDeleteConfirm}
        title={`Delete ${selectedIds.size} Transactions`}
        message={`Delete ${selectedIds.size} selected transactions? This will reverse stock quantities.`}
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkDeleteConfirm(false)}
      />
      <PasswordConfirmGate />
    </div>
  );
}
