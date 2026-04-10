import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import {
  ArrowLeft,
  SquarePen,
  MapPin,
  Mail,
  Phone,
  Globe,
  Star,
  TrendingUp,
  CheckCircle,
  Clock,
  AlertCircle,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import SupplierForm from './SupplierForm';
import { formatDate } from '../../lib/date';

interface Supplier {
  id: number;
  name: string;
  code: string;
  contact_person?: string;
  email?: string;
  phone?: string;
  website?: string;
  tax_id?: string;
  payment_terms?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  notes?: string;
  rating: string;
  material_count?: number;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

interface SupplierPerformance {
  total_orders: number;
  received_orders: number;
  pending_orders: number;
  on_time_rate: number | null;
  avg_lead_days: number | null;
  total_received_value: number;
  recent_orders: {
    id: string;
    status: string;
    total_amount: string;
    expected_delivery?: string;
    actual_delivery?: string;
    on_time?: boolean;
  }[];
}

function StarRating({ value }: { value: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={16}
          className={
            i <= Math.round(value)
              ? 'text-yellow-400 fill-yellow-400'
              : 'text-muted-foreground/40 dark:text-muted-foreground/70'
          }
        />
      ))}
    </div>
  );
}

export default function SupplierDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { hasRole } = useAuth();
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [performance, setPerformance] = useState<SupplierPerformance | null>(null);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);

  const fetchSupplier = () => {
    if (!id) return;
    setLoading(true);
    Promise.all([api.get(`/suppliers/${id}`), api.get(`/suppliers/${id}/performance`)])
      .then(([supplierRes, perfRes]) => {
        setSupplier(supplierRes.data);
        setPerformance(perfRes.data);
      })
      .catch(() => {
        enqueueSnackbar('Supplier not found', { variant: 'error' });
        navigate('/suppliers');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchSupplier();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-muted border-t-primary-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!supplier) return null;

  const rating = parseFloat(supplier.rating || '0') || 0;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate('/suppliers')}>
          <ArrowLeft className="size-4" /> Back to Suppliers
        </Button>
      </div>

      {/* Title & Status */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{supplier.name}</h1>
          <div className="flex items-center gap-3 mt-2">
            <Badge variant="outline">{supplier.code}</Badge>
            {supplier.tax_id && <Badge variant="outline">Tax ID: {supplier.tax_id}</Badge>}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          {supplier.is_active === false && <Badge variant="secondary">Inactive</Badge>}
          <div className="flex items-center gap-2">
            <StarRating value={rating} />
            <span className="text-sm font-semibold">{rating.toFixed(1)}/5.0</span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      {hasRole('admin', 'manager') && (
        <Button onClick={() => setFormOpen(true)}>
          <SquarePen className="size-3.5 mr-2" /> Edit Supplier
        </Button>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-5">
          {/* Contact Information */}
          <Card className="p-6 space-y-4">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Contact Information
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {supplier.contact_person && (
                <div className="h-auto p-4 flex flex-col items-start rounded-lg border border-border">
                  <p className="text-xs text-muted-foreground mb-1">Contact Person</p>
                  <p className="font-semibold">{supplier.contact_person}</p>
                </div>
              )}
              {supplier.email && (
                <a
                  href={`mailto:${supplier.email}`}
                  className="h-auto p-4 flex flex-col items-start rounded-lg border border-border hover:bg-surface-alt transition-colors"
                >
                  <div className="flex items-center gap-2 w-full">
                    <Mail className="h-4 w-4 text-primary-500 shrink-0" />
                    <span className="text-xs text-muted-foreground">Email</span>
                  </div>
                  <p className="font-semibold mt-1 break-all">{supplier.email}</p>
                </a>
              )}
              {supplier.phone && (
                <a
                  href={`tel:${supplier.phone}`}
                  className="h-auto p-4 flex flex-col items-start rounded-lg border border-border hover:bg-surface-alt transition-colors"
                >
                  <div className="flex items-center gap-2 w-full">
                    <Phone className="h-4 w-4 text-primary-500 shrink-0" />
                    <span className="text-xs text-muted-foreground">Phone</span>
                  </div>
                  <p className="font-semibold mt-1">{supplier.phone}</p>
                </a>
              )}
              {supplier.website && (
                <a
                  href={supplier.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-auto p-4 flex flex-col items-start rounded-lg border border-border hover:bg-surface-alt transition-colors"
                >
                  <div className="flex items-center gap-2 w-full">
                    <Globe className="h-4 w-4 text-primary-500 shrink-0" />
                    <span className="text-xs text-muted-foreground">Website</span>
                  </div>
                  <p className="font-semibold mt-1 truncate">{supplier.website}</p>
                </a>
              )}
            </div>
          </Card>

          {/* Address & Location */}
          {(supplier.address || supplier.city) && (
            <Card className="p-6 space-y-4">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Address & Location
              </h2>
              <div className="flex items-start gap-3 p-4 rounded-lg bg-surface-alt border border-border">
                <MapPin className="h-5 w-5 text-primary-500 shrink-0 mt-0.5" />
                <div>
                  {supplier.address && <p className="font-semibold">{supplier.address}</p>}
                  {(supplier.city || supplier.state || supplier.country) && (
                    <p className="text-sm text-muted-foreground mt-1">
                      {[supplier.city, supplier.state, supplier.country].filter(Boolean).join(', ')}
                    </p>
                  )}
                </div>
              </div>
            </Card>
          )}

          {/* Terms & Details */}
          <Card className="p-6 space-y-4">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Business Details
            </h2>
            <div className="grid grid-cols-2 gap-4">
              {supplier.payment_terms && (
                <div className="p-4 rounded-lg bg-surface-alt">
                  <p className="text-xs text-muted-foreground mb-1">Payment Terms</p>
                  <p className="font-semibold">{supplier.payment_terms}</p>
                </div>
              )}
              {supplier.material_count != null && (
                <div className="p-4 rounded-lg bg-surface-alt">
                  <p className="text-xs text-muted-foreground mb-1">Materials Supplied</p>
                  <p className="text-2xl font-bold text-primary-600 dark:text-primary-400">
                    {supplier.material_count}
                  </p>
                </div>
              )}
            </div>
          </Card>

          {/* Performance Analytics */}
          {performance && (
            <Card className="p-6 space-y-5">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Performance Metrics
              </h2>

              {/* Key Metrics Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-lg bg-surface-alt border border-border">
                  <p className="text-xs text-muted-foreground mb-2">Total Orders</p>
                  <p className="text-3xl font-bold text-primary-600 dark:text-primary-400">
                    {performance.total_orders}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-success-50 dark:bg-success-500/10 border border-success-200 dark:border-success-500/30">
                  <p className="text-xs text-success-700 dark:text-success-300 mb-2 flex items-center gap-1">
                    <CheckCircle className="h-3 w-3" /> Received
                  </p>
                  <p className="text-3xl font-bold text-success-600 dark:text-success-400">
                    {performance.received_orders}
                  </p>
                </div>
                <div
                  className={`p-4 rounded-lg border ${
                    performance.on_time_rate != null && performance.on_time_rate >= 80
                      ? 'bg-success-50 dark:bg-success-500/10 border-success-200 dark:border-success-500/30'
                      : 'bg-warning-50 dark:bg-warning-500/10 border-warning-200 dark:border-warning-500/30'
                  }`}
                >
                  <p
                    className={`text-xs mb-2 flex items-center gap-1 ${
                      performance.on_time_rate != null && performance.on_time_rate >= 80
                        ? 'text-success-700 dark:text-success-300'
                        : 'text-warning-700 dark:text-warning-300'
                    }`}
                  >
                    <TrendingUp className="h-3 w-3" /> On-Time Rate
                  </p>
                  <p
                    className={`text-3xl font-bold ${
                      performance.on_time_rate != null && performance.on_time_rate >= 80
                        ? 'text-success-600 dark:text-success-400'
                        : 'text-warning-600 dark:text-warning-400'
                    }`}
                  >
                    {performance.on_time_rate != null
                      ? `${Math.round(performance.on_time_rate)}%`
                      : '—'}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-surface-alt border border-border">
                  <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
                    <Clock className="h-3 w-3" /> Avg Lead Time
                  </p>
                  <p className="text-3xl font-bold text-primary-600 dark:text-primary-400">
                    {performance.avg_lead_days != null
                      ? `${Math.round(performance.avg_lead_days)}d`
                      : '—'}
                  </p>
                </div>
              </div>

              <Separator />

              {/* Total Value */}
              <div className="flex items-center justify-between p-4 rounded-lg bg-primary-50 dark:bg-primary-500/10 border border-primary-200 dark:border-primary-500/30">
                <span className="text-sm font-medium text-primary-700 dark:text-primary-300">
                  Total Received Value
                </span>
                <span className="text-2xl font-bold text-primary-600 dark:text-primary-400">
                  {new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(
                    parseFloat(String(performance.total_received_value || 0)),
                  )}
                </span>
              </div>

              {/* Recent Orders */}
              {performance.recent_orders.length > 0 && (
                <>
                  <Separator />
                  <div>
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                      Recent Orders
                    </h3>
                    <div className="overflow-x-auto border border-border rounded-lg">
                      <table className="w-full text-sm">
                        <thead className="bg-surface-alt border-b border-border">
                          <tr>
                            <th className="text-left px-4 py-3 font-semibold">Order ID</th>
                            <th className="text-left px-4 py-3 font-semibold">Status</th>
                            <th className="text-right px-4 py-3 font-semibold">Amount</th>
                            <th className="text-center px-4 py-3 font-semibold">Delivery</th>
                            <th className="text-center px-4 py-3 font-semibold">On-Time</th>
                          </tr>
                        </thead>
                        <tbody>
                          {performance.recent_orders.map((order) => (
                            <tr
                              key={order.id}
                              className="border-b border-border/50 hover:bg-surface-alt/50"
                            >
                              <td className="px-4 py-3 font-mono text-xs">
                                {order.id.slice(0, 12)}
                              </td>
                              <td className="px-4 py-3">
                                <Badge
                                  variant={
                                    order.status === 'received'
                                      ? 'success'
                                      : order.status === 'approved'
                                        ? 'info'
                                        : order.status === 'pending'
                                          ? 'warning'
                                          : 'secondary'
                                  }
                                >
                                  {order.status}
                                </Badge>
                              </td>
                              <td className="px-4 py-3 text-right font-semibold">
                                {new Intl.NumberFormat('en-PH', {
                                  style: 'currency',
                                  currency: 'PHP',
                                }).format(parseFloat(order.total_amount))}
                              </td>
                              <td className="px-4 py-3 text-center text-xs text-muted-foreground">
                                {order.actual_delivery
                                  ? formatDate(order.actual_delivery, undefined, undefined, '—')
                                  : order.expected_delivery
                                    ? formatDate(order.expected_delivery, undefined, undefined, '—')
                                    : '—'}
                              </td>
                              <td className="px-4 py-3 text-center">
                                {order.on_time == null ? (
                                  <span className="text-muted-foreground">—</span>
                                ) : order.on_time ? (
                                  <CheckCircle className="h-4 w-4 text-success-500 mx-auto" />
                                ) : (
                                  <AlertCircle className="h-4 w-4 text-warning-500 mx-auto" />
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </Card>
          )}

          {/* Notes */}
          {supplier.notes && (
            <Card className="p-6 space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Notes
              </h2>
              <p className="text-sm leading-relaxed p-4 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30">
                {supplier.notes}
              </p>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          {/* Quick Info */}
          <Card className="p-5 space-y-4">
            <div>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Status
              </h3>
              <Badge
                variant={supplier.is_active !== false ? 'success' : 'secondary'}
                className="w-full justify-center py-1.5"
              >
                {supplier.is_active !== false ? 'Active' : 'Inactive'}
              </Badge>
            </div>
            <Separator />
            <div>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Rating
              </h3>
              <div className="flex items-center justify-between">
                <div className="flex gap-0.5">
                  <StarRating value={rating} />
                </div>
                <span className="font-bold text-lg">{rating.toFixed(1)}</span>
              </div>
            </div>
          </Card>

          {/* Performance Summary */}
          {performance && (
            <Card className="p-5 space-y-3">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Summary
              </h3>
              <div className="space-y-2">
                <div className="flex items-center justify-between p-2 rounded bg-surface-alt">
                  <span className="text-xs text-muted-foreground">Total Orders</span>
                  <span className="font-semibold">{performance.total_orders}</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded bg-success-50 dark:bg-success-500/10">
                  <span className="text-xs text-success-700 dark:text-success-300">Received</span>
                  <span className="font-semibold text-success-700 dark:text-success-300">
                    {performance.received_orders}/{performance.total_orders}
                  </span>
                </div>
                {performance.on_time_rate != null && (
                  <div
                    className={`flex items-center justify-between p-2 rounded ${
                      performance.on_time_rate >= 80
                        ? 'bg-success-50 dark:bg-success-500/10'
                        : 'bg-warning-50 dark:bg-warning-500/10'
                    }`}
                  >
                    <span
                      className={`text-xs ${
                        performance.on_time_rate >= 80
                          ? 'text-success-700 dark:text-success-300'
                          : 'text-warning-700 dark:text-warning-300'
                      }`}
                    >
                      On-Time Rate
                    </span>
                    <span
                      className={`font-semibold ${
                        performance.on_time_rate >= 80
                          ? 'text-success-700 dark:text-success-300'
                          : 'text-warning-700 dark:text-warning-300'
                      }`}
                    >
                      {Math.round(performance.on_time_rate)}%
                    </span>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Timestamps */}
          <Card className="p-5 space-y-3">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Metadata
            </h3>
            <div className="space-y-3 text-xs">
              {supplier.created_at && (
                <div>
                  <p className="text-muted-foreground mb-1">Created</p>
                  <p className="font-medium">
                    {formatDate(supplier.created_at, undefined, undefined, '—')}
                  </p>
                </div>
              )}
              {supplier.updated_at && (
                <div>
                  <p className="text-muted-foreground mb-1">Last Updated</p>
                  <p className="font-medium">
                    {formatDate(supplier.updated_at, undefined, undefined, '—')}
                  </p>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      {formOpen && (
        <SupplierForm
          id={supplier.id}
          onClose={() => setFormOpen(false)}
          onSaved={() => {
            setFormOpen(false);
            fetchSupplier();
          }}
        />
      )}
    </div>
  );
}
