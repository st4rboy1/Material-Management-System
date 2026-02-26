import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { HiOutlineArrowLeft, HiOutlinePencil, HiOutlineOfficeBuilding } from 'react-icons/hi';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import clsx from 'clsx';

interface Warehouse {
  id: number;
  name: string;
  code: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  capacity?: number;
  manager_id?: string;
  manager_name?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

function DetailRow({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div className="py-3 grid grid-cols-3 gap-4 border-b border-border/50 last:border-0">
      <dt className="text-sm font-medium text-text-secondary">{label}</dt>
      <dd className="text-sm col-span-2">{value ?? '—'}</dd>
    </div>
  );
}

export default function WarehouseDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { hasRole } = useAuth();
  const [warehouse, setWarehouse] = useState<Warehouse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/warehouses/${id}`)
      .then(res => setWarehouse(res.data))
      .catch(() => { enqueueSnackbar('Failed to load warehouse', { variant: 'error' }); navigate('/warehouses'); })
      .finally(() => setLoading(false));
  }, [id, navigate, enqueueSnackbar]);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-primary-200 border-t-primary-500 rounded-full animate-spin" />
    </div>
  );
  if (!warehouse) return null;

  const fullAddress = [warehouse.address, warehouse.city, warehouse.state, warehouse.country].filter(Boolean).join(', ');

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/warehouses')} className="p-2 rounded-lg hover:bg-surface-alt border border-border" title="Back">
            <HiOutlineArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-2xl font-bold">{warehouse.name}</h1>
            <p className="text-text-secondary text-sm">Code: {warehouse.code}</p>
          </div>
        </div>
        {hasRole('admin', 'manager') && (
          <button onClick={() => navigate(`/warehouses/${id}/edit`)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 text-sm">
            <HiOutlinePencil size={16} /> Edit
          </button>
        )}
      </div>

      {/* Status badge */}
      <div className="flex items-center gap-2">
        <HiOutlineOfficeBuilding size={18} className="text-text-secondary" />
        <span className={clsx('px-2.5 py-1 rounded-full text-xs font-medium',
          warehouse.is_active
            ? 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400'
            : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400')}>
          {warehouse.is_active ? 'Active' : 'Inactive'}
        </span>
      </div>

      {/* Warehouse Info */}
      <div className="bg-surface rounded-xl border border-border p-6">
        <h2 className="text-base font-semibold mb-4">Warehouse Information</h2>
        <dl>
          <DetailRow label="Name" value={warehouse.name} />
          <DetailRow label="Code" value={warehouse.code} />
          <DetailRow label="Manager" value={warehouse.manager_name} />
          <DetailRow label="Capacity" value={warehouse.capacity != null ? warehouse.capacity.toLocaleString() + ' units' : undefined} />
          <DetailRow label="Status" value={warehouse.is_active ? 'Active' : 'Inactive'} />
        </dl>
      </div>

      {/* Location */}
      <div className="bg-surface rounded-xl border border-border p-6">
        <h2 className="text-base font-semibold mb-4">Location</h2>
        <dl>
          <DetailRow label="Address" value={warehouse.address} />
          <DetailRow label="City" value={warehouse.city} />
          <DetailRow label="State / Province" value={warehouse.state} />
          <DetailRow label="Country" value={warehouse.country} />
          <DetailRow label="Full Address" value={fullAddress || undefined} />
        </dl>
      </div>

      {/* Dates */}
      <div className="bg-surface rounded-xl border border-border p-6">
        <h2 className="text-base font-semibold mb-4">Timestamps</h2>
        <dl>
          <DetailRow label="Created" value={new Date(warehouse.created_at).toLocaleString()} />
          <DetailRow label="Last Updated" value={new Date(warehouse.updated_at).toLocaleString()} />
        </dl>
      </div>
    </div>
  );
}
