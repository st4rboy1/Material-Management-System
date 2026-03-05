import { useState, useEffect, useCallback } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineEye, HiOutlineX, HiOutlineSearch } from 'react-icons/hi';
import SortableHeader from '../../components/common/SortableHeader';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import TableSkeleton from '../../components/common/TableSkeleton';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import TransactionForm from './TransactionForm';
import clsx from 'clsx';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';

const typeColors: Record<string, string> = {
  purchase: 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400',
  issue: 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400',
  return: 'bg-info-100 text-info-700 dark:bg-info-500/20 dark:text-info-400',
  adjustment: 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400',
  transfer: 'bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-400',
};

interface Transaction {
  id: string; reference_number?: string; material_name: string; material_sku: string;
  type: string; quantity: number; previous_quantity: number; new_quantity: number;
  total_price?: number; performed_by_name: string; created_at: string;
  notes?: string; from_warehouse_name?: string; to_warehouse_name?: string; unit_price?: number;
  department_id?: number; department_name?: string; department_code?: string;
}
interface Department { id: number; name: string; code: string }
interface Pagination { total: number; page: number; limit: number }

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
  const [deleteId, setDeleteId] = useState<string|null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [viewId, setViewId] = useState<string|null>(null);
  const [viewTxn, setViewTxn] = useState<Transaction|null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formEditId, setFormEditId] = useState<string|null>(null);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page: pagination.page, limit: pagination.limit, sort_by: sortBy, sort_order: sortDir };
      if (typeFilter) params.type = typeFilter;
      if (departmentFilter) params.department_id = departmentFilter;
      if (search) params.search = search;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;
      const res = await api.get('/transactions', { params });
      setTransactions(res.data.data);
      setPagination(p => ({ ...p, total: res.data.pagination.total }));
    } catch { enqueueSnackbar('Failed to load transactions', { variant: 'error' }); }
    finally { setLoading(false); }
  }, [pagination.page, pagination.limit, typeFilter, departmentFilter, search, dateFrom, dateTo, sortBy, sortDir, enqueueSnackbar]);

  const handleSort = (field: string) => {
    if (sortBy === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortBy(field); setSortDir('asc'); }
    setPagination(p => ({ ...p, page: 1 }));
  };

  useEffect(() => { fetchTransactions(); }, [fetchTransactions]);

  useEffect(() => {
    api.get('/departments?limit=200').then(r => setDepartments(r.data.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!viewId) { setViewTxn(null); return; }
    api.get(`/transactions/${viewId}`).then(r => setViewTxn(r.data)).catch(() => setViewId(null));
  }, [viewId]);

  const handleDelete = async (id: string) => {
    if (!await confirm()) return;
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
    if (selectedIds.size === transactions.length && transactions.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(transactions.map(t => t.id)));
  };
  const toggleOne = (id: string) => setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const handleBulkDelete = async () => {
    if (!await confirm()) return;
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map(id => api.delete(`/transactions/${id}`)));
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) enqueueSnackbar(`${ids.length - failed} deleted, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} transactions deleted`, { variant: 'success' });
    setSelectedIds(new Set()); setBulkDeleteConfirm(false); fetchTransactions();
  };

  return (
    <div>
      <PageHeader title="Transactions" subtitle="Record and track stock movements"
        action={
          <button onClick={() => { setFormEditId(null); setFormOpen(true); }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 text-sm">
            <HiOutlinePlus size={18} /> New Transaction
          </button>
        } />

      <div className="bg-surface rounded-xl border border-border p-4 mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[180px]">
          <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" size={16} />
          <input value={search} onChange={e => { setSearch(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
            placeholder="Search reference or material..." className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
        </div>
        <select value={typeFilter} onChange={e => { setTypeFilter(e.target.value); setPagination(p=>({...p,page:1})); }}
          className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
          <option value="">All Types</option>
          <option value="purchase">Purchase</option>
          <option value="issue">Issue</option>
          <option value="return">Return</option>
          <option value="adjustment">Adjustment</option>
          <option value="transfer">Transfer</option>
        </select>
        {departments.length > 0 && (
          <select value={departmentFilter} onChange={e => { setDepartmentFilter(e.target.value); setPagination(p=>({...p,page:1})); }}
            className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
            <option value="">All Departments</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
          </select>
        )}
        <input type="date" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
          title="From date" className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
        <input type="date" value={dateTo} onChange={e => { setDateTo(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
          title="To date" className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
        {(search || dateFrom || dateTo || departmentFilter) && (
            <button onClick={() => { setSearch(''); setDateFrom(''); setDateTo(''); setDepartmentFilter(''); }} className="text-xs text-text-secondary hover:text-text-primary flex items-center gap-1">
            <HiOutlineX size={14} /> Clear
          </button>
        )}
      </div>

      {selectedIds.size > 0 && hasRole('admin', 'manager') && (
        <div className="mb-3 flex items-center gap-3 px-4 py-2.5 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded-xl text-sm">
          <span className="font-medium text-error-700 dark:text-error-400">{selectedIds.size} selected</span>
          <button onClick={() => setBulkDeleteConfirm(true)} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-error-500 text-white hover:bg-error-600 text-xs font-medium">
            <HiOutlineTrash size={14} /> Delete Selected
          </button>
          <button onClick={() => setSelectedIds(new Set())} className="ml-auto text-xs text-error-600 dark:text-error-400 hover:underline">Clear</button>
        </div>
      )}

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt"><tr className="border-b border-border">
              <th className="w-10 px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.size === transactions.length && transactions.length > 0} onChange={toggleAll} /></th>
              <SortableHeader label="Reference" field="reference_number" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <th className="text-left px-4 py-3 font-semibold">Material</th>
              <SortableHeader label="Type" field="type" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <th className="text-left px-4 py-3 font-semibold">Warehouse</th>
              <th className="text-left px-4 py-3 font-semibold">Department</th>
              <SortableHeader label="Amount" field="quantity" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} textAlign="right" />
              <th className="text-right px-4 py-3 font-semibold">Before</th>
              <th className="text-right px-4 py-3 font-semibold">After</th>
              <SortableHeader label="Value" field="total_price" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} textAlign="right" />
              <th className="text-left px-4 py-3 font-semibold">By</th>
              <SortableHeader label="Date" field="created_at" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <th className="text-right px-4 py-3 font-semibold">Actions</th>
            </tr></thead>
            <tbody>
              {loading && <TableSkeleton columns={12} />}
              {!loading && transactions.map(txn => (
                <tr key={txn.id} className={clsx('border-b border-border/50 hover:bg-surface-alt/50', selectedIds.has(txn.id) && 'bg-primary-50/50 dark:bg-primary-500/5')}>
                  <td className="px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.has(txn.id)} onChange={() => toggleOne(txn.id)} /></td>
                  <td className="px-4 py-3"><span className="px-2 py-0.5 rounded border border-border text-xs">{txn.reference_number || '\u2014'}</span></td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{txn.material_name}</div>
                    <div className="text-xs text-text-secondary">{txn.material_sku}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium', typeColors[txn.type] || 'bg-gray-100 text-gray-600')}>{txn.type}</span>
                  </td>
                  <td className="px-4 py-3">
                    {txn.type === 'transfer'
                      ? <span className="text-xs font-medium">{txn.from_warehouse_name || '?'} <span className="text-text-secondary">→</span> {txn.to_warehouse_name || '?'}</span>
                      : txn.type === 'issue' && txn.from_warehouse_name
                      ? <span className="text-xs font-medium">From: {txn.from_warehouse_name}</span>
                      : txn.type === 'return' && txn.to_warehouse_name
                      ? <span className="text-xs font-medium">To: {txn.to_warehouse_name}</span>
                      : txn.type === 'purchase' && txn.to_warehouse_name
                      ? <span className="text-xs font-medium">{txn.to_warehouse_name}</span>
                      : <span className="text-text-secondary text-xs">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    {txn.department_name
                      ? <span className="text-xs"><span className="font-mono bg-surface-alt px-1.5 py-0.5 rounded text-xs">{txn.department_code}</span> {txn.department_name}</span>
                      : <span className="text-text-secondary text-xs">—</span>}
                  </td>
                  <td className="px-4 py-3 text-right">{txn.quantity}</td>
                  <td className="px-4 py-3 text-right">{txn.previous_quantity}</td>
                  <td className="px-4 py-3 text-right">{txn.new_quantity}</td>
                  <td className="px-4 py-3 text-right">₱{parseFloat(String(txn.total_price || 0)).toFixed(2)}</td>
                  <td className="px-4 py-3">{txn.performed_by_name}</td>
                  <td className="px-4 py-3">{new Date(txn.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-right flex gap-1 justify-end">
                    <button onClick={() => setViewId(txn.id)} className="p-1.5 rounded hover:bg-surface-alt" title="View"><HiOutlineEye size={16} /></button>
                    {hasRole('admin','manager') && <button onClick={() => { setFormEditId(String(txn.id)); setFormOpen(true); }} className="p-1.5 rounded hover:bg-surface-alt" title="Edit"><HiOutlinePencil size={16} /></button>}
                    {selectedIds.size === 0 && hasRole('admin') && <button onClick={() => setDeleteId(txn.id)} className="p-1.5 rounded hover:bg-error-100 text-error-500" title="Delete"><HiOutlineTrash size={16} /></button>}
                  </td>
                </tr>
              ))}
              {!loading && transactions.length === 0 && (
                <tr><td colSpan={13} className="px-4 py-8 text-center text-text-secondary">No transactions found</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
            <span className="text-text-secondary">Page {pagination.page} of {totalPages} ({pagination.total} items)</span>
            <div className="flex gap-1">
              <button disabled={pagination.page <= 1} onClick={() => setPagination(p=>({...p,page:p.page-1}))} className="px-3 py-1 rounded border border-border hover:bg-surface-alt disabled:opacity-40">Prev</button>
              <button disabled={pagination.page >= totalPages} onClick={() => setPagination(p=>({...p,page:p.page+1}))} className="px-3 py-1 rounded border border-border hover:bg-surface-alt disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog open={deleteId !== null}
        title="Delete Transaction" message="Are you sure you want to delete this transaction?"
        onConfirm={() => deleteId && handleDelete(deleteId)}
        onCancel={() => setDeleteId(null)} />

      {/* View Modal */}
      {viewId && viewTxn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setViewId(null)} />
          <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <div>
                <h2 className="text-base font-semibold">{viewTxn.material_name}</h2>
                <p className="text-xs text-text-secondary">{viewTxn.reference_number || 'No reference'}</p>
              </div>
              <div className="flex items-center gap-2">
                {hasRole('admin','manager') && (
                  <button onClick={() => { setViewId(null); setFormEditId(String(viewTxn.id)); setFormOpen(true); }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-500 text-white text-sm font-medium hover:bg-primary-600">
                    <HiOutlinePencil size={14} /> Edit
                  </button>
                )}
                <button onClick={() => setViewId(null)} className="p-1 rounded hover:bg-surface-alt"><HiOutlineX size={20} /></button>
              </div>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <div className="flex flex-wrap gap-3">
                <span className={clsx('px-3 py-1 rounded-full text-xs font-medium', typeColors[viewTxn.type] || 'bg-gray-100 text-gray-600')}>{viewTxn.type}</span>
                <span className="px-3 py-1 rounded-full text-xs font-medium bg-surface-alt border border-border">SKU: {viewTxn.material_sku}</span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><p className="text-xs text-text-secondary">Quantity</p><p className="font-medium">{viewTxn.quantity}</p></div>
                <div><p className="text-xs text-text-secondary">Previous Stock</p><p className="font-medium">{viewTxn.previous_quantity}</p></div>
                <div><p className="text-xs text-text-secondary">New Stock</p><p className="font-medium">{viewTxn.new_quantity}</p></div>
                {viewTxn.unit_price != null && <div><p className="text-xs text-text-secondary">Unit Price</p><p className="font-medium">₱{parseFloat(String(viewTxn.unit_price)).toFixed(2)}</p></div>}
                <div><p className="text-xs text-text-secondary">Total</p><p className="font-medium">₱{parseFloat(String(viewTxn.total_price||0)).toFixed(2)}</p></div>
              </div>
              {(viewTxn.from_warehouse_name || viewTxn.to_warehouse_name) && (
                <div className="grid grid-cols-2 gap-3">
                  {viewTxn.from_warehouse_name && <div><p className="text-xs text-text-secondary">From Warehouse</p><p className="font-medium">{viewTxn.from_warehouse_name}</p></div>}
                  {viewTxn.to_warehouse_name && <div><p className="text-xs text-text-secondary">To Warehouse</p><p className="font-medium">{viewTxn.to_warehouse_name}</p></div>}
                </div>
              )}
              {viewTxn.department_name && (
                <div><p className="text-xs text-text-secondary">Issued to Department</p>
                  <p className="font-medium">{viewTxn.department_name} <span className="font-mono text-xs text-text-secondary">({viewTxn.department_code})</span></p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div><p className="text-xs text-text-secondary">Performed By</p><p className="font-medium">{viewTxn.performed_by_name}</p></div>
                <div><p className="text-xs text-text-secondary">Date</p><p className="font-medium">{new Date(viewTxn.created_at).toLocaleString()}</p></div>
              </div>
              {viewTxn.notes && <div><p className="text-xs text-text-secondary mb-1">Notes</p><p>{viewTxn.notes}</p></div>}
            </div>
          </div>
        </div>
      )}

      {/* Form Modal */}
      {formOpen && (
        <TransactionForm
          id={formEditId}
          onClose={() => { setFormOpen(false); setFormEditId(null); }}
          onSaved={() => { setFormOpen(false); setFormEditId(null); fetchTransactions(); }}
        />
      )}
      <ConfirmDialog open={bulkDeleteConfirm} title={`Delete ${selectedIds.size} Transactions`}
        message={`Delete ${selectedIds.size} selected transactions? This will reverse stock quantities.`}
        onConfirm={handleBulkDelete} onCancel={() => setBulkDeleteConfirm(false)} />
      <PasswordConfirmGate />
    </div>
  );
}
