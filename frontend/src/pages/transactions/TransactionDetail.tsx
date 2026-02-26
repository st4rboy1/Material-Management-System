import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { HiOutlineArrowLeft, HiOutlinePencil } from 'react-icons/hi';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import clsx from 'clsx';

const typeColors: Record<string, string> = {
  purchase: 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400',
  issue: 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400',
  return: 'bg-info-100 text-info-700 dark:bg-info-500/20 dark:text-info-400',
  adjustment: 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400',
  transfer: 'bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-400',
};

interface Transaction {
  id: string; reference_number?: string; material_id: number; material_name: string; material_sku: string;
  type: string; quantity: number; previous_quantity: number; new_quantity: number;
  unit_price?: string; total_price?: string; notes?: string;
  from_warehouse_id?: number; to_warehouse_id?: number;
  performed_by_name: string; created_at: string;
}

function DetailRow({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-text-secondary uppercase tracking-wide font-medium">{label}</span>
      <span className="text-sm text-text-primary">{value ?? <span className="text-text-secondary italic">—</span>}</span>
    </div>
  );
}

export default function TransactionDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [txn, setTxn] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/transactions/${id}`)
      .then(res => setTxn(res.data))
      .catch(() => enqueueSnackbar('Failed to load transaction', { variant: 'error' }))
      .finally(() => setLoading(false));
  }, [id, enqueueSnackbar]);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-primary-200 border-t-primary-500 rounded-full animate-spin" />
    </div>
  );

  if (!txn) return (
    <div className="text-center py-16 text-text-secondary">Transaction not found.</div>
  );

  const stockChange = txn.new_quantity - txn.previous_quantity;

  return (
    <div>
      <PageHeader
        title={`Transaction ${txn.reference_number || txn.id.slice(0, 8).toUpperCase()}`}
        subtitle={txn.material_name}
        action={
          <div className="flex gap-2">
            <button onClick={() => navigate(`/transactions/${id}/edit`)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-border hover:bg-surface-alt">
              <HiOutlinePencil size={16} /> Edit
            </button>
            <button onClick={() => navigate('/transactions')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-border hover:bg-surface-alt">
              <HiOutlineArrowLeft size={16} /> Back
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Main Info */}
        <div className="lg:col-span-2 bg-surface rounded-xl border border-border p-6 space-y-6">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <h3 className="text-base font-semibold">Transaction Details</h3>
              <span className={clsx('px-2 py-0.5 rounded-full text-xs font-semibold capitalize', typeColors[txn.type] || 'bg-gray-100 text-gray-600')}>
                {txn.type}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <DetailRow label="Reference Number" value={txn.reference_number} />
              <DetailRow label="Type" value={txn.type.charAt(0).toUpperCase() + txn.type.slice(1)} />
              <DetailRow label="Material" value={txn.material_name} />
              <DetailRow label="SKU" value={txn.material_sku} />
              <DetailRow label="Performed By" value={txn.performed_by_name} />
              <DetailRow label="Date" value={new Date(txn.created_at).toLocaleString()} />
            </div>
            {txn.notes && (
              <div className="mt-4">
                <span className="text-xs text-text-secondary uppercase tracking-wide font-medium block mb-1">Notes</span>
                <p className="text-sm text-text-primary leading-relaxed">{txn.notes}</p>
              </div>
            )}
          </div>

          <div className="border-t border-border pt-4">
            <h3 className="text-base font-semibold mb-4">Stock Movement</h3>
            <div className="flex items-center gap-4">
              <div className="flex-1 bg-surface-alt rounded-lg p-4 text-center">
                <div className="text-xs text-text-secondary uppercase tracking-wide mb-1">Before</div>
                <div className="text-2xl font-bold">{txn.previous_quantity}</div>
              </div>
              <div className="text-center">
                <div className={clsx('text-lg font-bold', stockChange >= 0 ? 'text-success-500' : 'text-error-500')}>
                  {stockChange >= 0 ? `+${stockChange}` : stockChange}
                </div>
                <div className="text-xs text-text-secondary">Quantity</div>
              </div>
              <div className="flex-1 bg-surface-alt rounded-lg p-4 text-center">
                <div className="text-xs text-text-secondary uppercase tracking-wide mb-1">After</div>
                <div className="text-2xl font-bold">{txn.new_quantity}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Summary Card */}
        <div className="bg-surface rounded-xl border border-border p-6 space-y-4">
          <h3 className="text-base font-semibold">Financial Summary</h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-text-secondary">Quantity</span>
              <span className="text-base font-semibold">{txn.quantity}</span>
            </div>
            {txn.unit_price && (
              <div className="flex justify-between items-center">
                <span className="text-sm text-text-secondary">Unit Price</span>
                <span className="text-base font-semibold">₱{parseFloat(txn.unit_price).toFixed(2)}</span>
              </div>
            )}
            {txn.total_price && (
              <div className="flex justify-between items-center border-t border-border pt-3">
                <span className="text-sm text-text-secondary">Total Value</span>
                <span className="text-lg font-bold text-primary-500">₱{parseFloat(txn.total_price).toFixed(2)}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
