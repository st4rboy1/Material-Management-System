import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { HiOutlineArrowLeft, HiOutlinePencil, HiStar } from 'react-icons/hi';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import clsx from 'clsx';

interface Supplier {
  id: number; name: string; code: string; contact_person?: string; email?: string; phone?: string;
  address?: string; city?: string; state?: string; country?: string; website?: string;
  tax_id?: string; payment_terms?: string; rating?: string; is_active: boolean;
  notes?: string; created_at: string; updated_at: string;
}

function DetailRow({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-text-secondary uppercase tracking-wide font-medium">{label}</span>
      <span className="text-sm text-text-primary">{value ?? <span className="text-text-secondary italic">—</span>}</span>
    </div>
  );
}

function StarRating({ value }: { value: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <HiStar key={i} size={20} className={i <= Math.round(value) ? 'text-yellow-400' : 'text-gray-300 dark:text-gray-600'} />
      ))}
      <span className="ml-1 text-sm text-text-secondary">({value.toFixed(1)})</span>
    </div>
  );
}

export default function SupplierDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/suppliers/${id}`)
      .then(res => setSupplier(res.data))
      .catch(() => enqueueSnackbar('Failed to load supplier', { variant: 'error' }))
      .finally(() => setLoading(false));
  }, [id, enqueueSnackbar]);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-primary-200 border-t-primary-500 rounded-full animate-spin" />
    </div>
  );

  if (!supplier) return (
    <div className="text-center py-16 text-text-secondary">Supplier not found.</div>
  );

  return (
    <div>
      <PageHeader
        title={supplier.name}
        subtitle={`Code: ${supplier.code}`}
        action={
          <div className="flex gap-2">
            {hasRole('admin', 'manager') && (
              <button onClick={() => navigate(`/suppliers/${id}/edit`)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-border hover:bg-surface-alt">
                <HiOutlinePencil size={16} /> Edit
              </button>
            )}
            <button onClick={() => navigate('/suppliers')}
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
            <h3 className="text-base font-semibold mb-4">Supplier Information</h3>
            <div className="grid grid-cols-2 gap-4">
              <DetailRow label="Supplier Name" value={supplier.name} />
              <DetailRow label="Supplier Code" value={supplier.code} />
              <DetailRow label="Contact Person" value={supplier.contact_person} />
              <DetailRow label="Email" value={supplier.email} />
              <DetailRow label="Phone" value={supplier.phone} />
              <DetailRow label="Website" value={supplier.website} />
              <DetailRow label="Tax ID" value={supplier.tax_id} />
              <DetailRow label="Payment Terms" value={supplier.payment_terms} />
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <h3 className="text-base font-semibold mb-4">Address</h3>
            <div className="grid grid-cols-2 gap-4">
              <DetailRow label="Street Address" value={supplier.address} />
              <DetailRow label="City" value={supplier.city} />
              <DetailRow label="State / Province" value={supplier.state} />
              <DetailRow label="Country" value={supplier.country} />
            </div>
          </div>

          {supplier.notes && (
            <div className="border-t border-border pt-4">
              <h3 className="text-base font-semibold mb-2">Notes</h3>
              <p className="text-sm text-text-primary leading-relaxed">{supplier.notes}</p>
            </div>
          )}
        </div>

        {/* Summary Card */}
        <div className="space-y-4">
          <div className="bg-surface rounded-xl border border-border p-6 space-y-4">
            <h3 className="text-base font-semibold">Overview</h3>
            <div className="space-y-3">
              <div>
                <span className="text-xs text-text-secondary uppercase tracking-wide font-medium block mb-1">Rating</span>
                {supplier.rating
                  ? <StarRating value={parseFloat(supplier.rating)} />
                  : <span className="text-sm text-text-secondary italic">Not rated</span>
                }
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-text-secondary">Status</span>
                <span className={clsx('px-2 py-0.5 rounded-full text-xs font-semibold',
                  supplier.is_active
                    ? 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400'
                    : 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400')}>
                  {supplier.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-surface rounded-xl border border-border p-6 space-y-3">
            <h3 className="text-base font-semibold">Dates</h3>
            <DetailRow label="Created" value={new Date(supplier.created_at).toLocaleString()} />
            <DetailRow label="Last Updated" value={new Date(supplier.updated_at).toLocaleString()} />
          </div>
        </div>
      </div>
    </div>
  );
}
