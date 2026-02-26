import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineEye } from 'react-icons/hi';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import TableSkeleton from '../../components/common/TableSkeleton';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import clsx from 'clsx';

const typeColors: Record<string, string> = {
  purchase: 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400',
  issue: 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400',
  return: 'bg-info-100 text-info-700 dark:bg-info-500/20 dark:text-info-400',
  adjustment: 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400',
  transfer: 'bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-400',
};

interface Transaction {
  id: number; reference_number?: string; material_name: string; material_sku: string;
  type: string; quantity: number; previous_quantity: number; new_quantity: number;
  total_price?: number; performed_by_name: string; created_at: string;
}
interface Pagination { total: number; page: number; limit: number }

export default function TransactionList() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 20 });
  const [typeFilter, setTypeFilter] = useState('');
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const { enqueueSnackbar } = useSnackbar();
  const navigate = useNavigate();

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page: pagination.page, limit: pagination.limit, ...(typeFilter && { type: typeFilter }) };
      const res = await api.get('/transactions', { params });
      setTransactions(res.data.data);
      setPagination(p => ({ ...p, total: res.data.pagination.total }));
    } catch { enqueueSnackbar('Failed to load transactions', { variant: 'error' }); }
    finally { setLoading(false); }
  }, [pagination.page, pagination.limit, typeFilter, enqueueSnackbar]);

  useEffect(() => { fetchTransactions(); }, [fetchTransactions]);

  const handleDelete = async (id: number) => {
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

  return (
    <div>
      <PageHeader title="Transactions" subtitle={`${pagination.total} transactions`}
        action={
          <button onClick={() => navigate('/transactions/new')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 text-sm">
            <HiOutlinePlus size={18} /> New Transaction
          </button>
        } />

      <div className="bg-surface rounded-xl border border-border p-4 mb-4">
        <select value={typeFilter} onChange={e => { setTypeFilter(e.target.value); setPagination(p=>({...p,page:1})); }}
          className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 min-w-[200px]">
          <option value="">All Types</option>
          <option value="purchase">Purchase</option>
          <option value="issue">Issue</option>
          <option value="return">Return</option>
          <option value="adjustment">Adjustment</option>
          <option value="transfer">Transfer</option>
        </select>
      </div>

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt"><tr className="border-b border-border">
              <th className="text-left px-4 py-3 font-semibold">Reference</th>
              <th className="text-left px-4 py-3 font-semibold">Material</th>
              <th className="text-left px-4 py-3 font-semibold">Type</th>
              <th className="text-right px-4 py-3 font-semibold">Qty</th>
              <th className="text-right px-4 py-3 font-semibold">Prev</th>
              <th className="text-right px-4 py-3 font-semibold">New</th>
              <th className="text-right px-4 py-3 font-semibold">Total</th>
              <th className="text-left px-4 py-3 font-semibold">By</th>
              <th className="text-left px-4 py-3 font-semibold">Date</th>
              <th className="text-right px-4 py-3 font-semibold">Actions</th>
            </tr></thead>
            <tbody>
              {loading && <TableSkeleton columns={9} />}
              {!loading && transactions.map(txn => (
                <tr key={txn.id} className="border-b border-border/50 hover:bg-surface-alt/50">
                  <td className="px-4 py-3"><span className="px-2 py-0.5 rounded border border-border text-xs">{txn.reference_number || '\u2014'}</span></td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{txn.material_name}</div>
                    <div className="text-xs text-text-secondary">{txn.material_sku}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium', typeColors[txn.type] || 'bg-gray-100 text-gray-600')}>{txn.type}</span>
                  </td>
                  <td className="px-4 py-3 text-right">{txn.quantity}</td>
                  <td className="px-4 py-3 text-right">{txn.previous_quantity}</td>
                  <td className="px-4 py-3 text-right">{txn.new_quantity}</td>
                  <td className="px-4 py-3 text-right">₱{parseFloat(String(txn.total_price || 0)).toFixed(2)}</td>
                  <td className="px-4 py-3">{txn.performed_by_name}</td>
                  <td className="px-4 py-3">{new Date(txn.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-right flex gap-1 justify-end">
                    <button onClick={() => navigate(`/transactions/${txn.id}`)} className="p-1.5 rounded hover:bg-surface-alt" title="View"><HiOutlineEye size={16} /></button>
                    <button onClick={() => navigate(`/transactions/${txn.id}/edit`)} className="p-1.5 rounded hover:bg-surface-alt" title="Edit"><HiOutlinePencil size={16} /></button>
                    <button onClick={() => setDeleteId(txn.id)} className="p-1.5 rounded hover:bg-error-100 text-error-500" title="Delete"><HiOutlineTrash size={16} /></button>
                  </td>
                </tr>
              ))}
              {!loading && transactions.length === 0 && (
                <tr><td colSpan={10} className="px-4 py-8 text-center text-text-secondary">No transactions found</td></tr>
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
    </div>
  );
}
