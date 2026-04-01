import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { ArrowLeft, Package, Clock, Building2, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '../../lib/date';
import api from '../../services/api';

interface EmployeeInfo {
  id: number;
  employee_code: string;
  first_name: string;
  last_name: string;
  email?: string | null;
  phone?: string | null;
  company_id: number;
  company_name?: string | null;
  company_code?: string | null;
  department_id: number;
  department_name?: string | null;
  department_code?: string | null;
  is_active: boolean;
}

interface IssuedMaterial {
  material_id: number;
  material_name: string | null;
  material_sku: string | null;
  unit: string | null;
  issued_quantity: number;
  returned_quantity: number;
  net_quantity: number;
  issue_transaction_count: number;
  return_transaction_count: number;
  last_activity_at: string | null;
}

interface RecentTransaction {
  id: string;
  type: string;
  quantity: number;
  created_at: string;
  material_name: string | null;
  material_sku: string | null;
  unit: string | null;
  department_name: string | null;
  department_code: string | null;
  performer_name: string | null;
}

interface EmployeeIssuedResponse {
  employee: EmployeeInfo;
  issued_total_quantity: number;
  returned_total_quantity: number;
  net_held_quantity: number;
  issued_material_count: number;
  issued_materials: IssuedMaterial[];
  recent_transactions: RecentTransaction[];
}

export default function EmployeeDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();

  const [payload, setPayload] = useState<EmployeeIssuedResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;

    api
      .get(`/employees/${id}/materials-issued`)
      .then((res) => setPayload(res.data.data || res.data))
      .catch(() => {
        enqueueSnackbar('Failed to load employee details', { variant: 'error' });
        navigate('/employees');
      })
      .finally(() => setLoading(false));
  }, [id, navigate, enqueueSnackbar]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-destructive">Employee not found</div>
      </div>
    );
  }

  const employee = payload.employee;

  return (
    <div className="min-h-screen bg-background dark:bg-background">
      <div className="sticky top-0 z-40 border-b border-border bg-surface dark:bg-surface/95 backdrop-blur-sm">
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/employees')}
              className="h-8 w-8 p-0 hover:bg-muted text-foreground"
              aria-label="Go back"
            >
              <ArrowLeft size={16} />
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                {employee.first_name} {employee.last_name}
                <span className="text-sm font-semibold bg-primary/10 dark:bg-primary/20 text-primary-600 dark:text-primary-400 px-2.5 py-0.5 rounded-full">
                  {employee.employee_code}
                </span>
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                {employee.company_name} • {employee.department_name}
              </p>
            </div>
          </div>
          <Badge variant={employee.is_active ? 'success' : 'secondary'}>
            {employee.is_active ? 'Active' : 'Inactive'}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-6 max-w-7xl mx-auto">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg overflow-hidden">
            <div className="border-b border-border p-5 bg-muted/30 dark:bg-muted/10">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Issued Materials ({payload.issued_material_count})
              </h2>
            </div>

            {payload.issued_materials.length === 0 ? (
              <div className="p-12 text-center">
                <Package
                  className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3"
                  aria-hidden="true"
                />
                <p className="text-muted-foreground">
                  No issued-material activity for this employee
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border bg-muted/20 dark:bg-muted/5">
                    <tr>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Material
                      </th>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        SKU
                      </th>
                      <th className="text-right px-5 py-3 font-semibold text-muted-foreground">
                        Issued
                      </th>
                      <th className="text-right px-5 py-3 font-semibold text-muted-foreground">
                        Returned
                      </th>
                      <th className="text-right px-5 py-3 font-semibold text-muted-foreground">
                        Net Held
                      </th>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Last Activity
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {payload.issued_materials.map((mat) => (
                      <tr
                        key={mat.material_id}
                        className="border-b border-border hover:bg-muted/30 dark:hover:bg-muted/10 transition-colors"
                      >
                        <td className="px-5 py-4 font-medium text-foreground">
                          {mat.material_name || '—'}
                        </td>
                        <td className="px-5 py-4 text-muted-foreground">
                          {mat.material_sku || '—'}
                        </td>
                        <td className="px-5 py-4 text-right">
                          {mat.issued_quantity} {mat.unit || ''}
                        </td>
                        <td className="px-5 py-4 text-right">
                          {mat.returned_quantity} {mat.unit || ''}
                        </td>
                        <td className="px-5 py-4 text-right font-semibold">
                          {mat.net_quantity} {mat.unit || ''}
                        </td>
                        <td className="px-5 py-4 text-muted-foreground text-sm">
                          {formatDate(
                            mat.last_activity_at,
                            'en-US',
                            { month: 'short', day: 'numeric', year: 'numeric' },
                            '—',
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg overflow-hidden">
            <div className="border-b border-border p-5 bg-muted/30 dark:bg-muted/10">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Recent Transactions ({payload.recent_transactions.length})
              </h2>
            </div>

            {payload.recent_transactions.length === 0 ? (
              <div className="p-12 text-center">
                <Clock
                  className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3"
                  aria-hidden="true"
                />
                <p className="text-muted-foreground">No recent employee transactions</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border bg-muted/20 dark:bg-muted/5">
                    <tr>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Type
                      </th>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Material
                      </th>
                      <th className="text-right px-5 py-3 font-semibold text-muted-foreground">
                        Quantity
                      </th>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Department
                      </th>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Date
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {payload.recent_transactions.map((txn) => (
                      <tr
                        key={txn.id}
                        className="border-b border-border hover:bg-muted/30 dark:hover:bg-muted/10 transition-colors cursor-pointer"
                        onClick={() => navigate(`/transactions/${txn.id}`)}
                      >
                        <td className="px-5 py-4">
                          <Badge variant={txn.type === 'issue' ? 'destructive' : 'info'}>
                            {txn.type}
                          </Badge>
                        </td>
                        <td className="px-5 py-4 font-medium text-foreground">
                          {txn.material_name || '—'}
                        </td>
                        <td className="px-5 py-4 text-right">
                          {txn.quantity} {txn.unit || ''}
                        </td>
                        <td className="px-5 py-4 text-muted-foreground">
                          {txn.department_name ? (
                            <span className="text-xs">
                              <span className="font-mono bg-surface-alt px-1.5 py-0.5 rounded text-xs">
                                {txn.department_code || '-'}
                              </span>{' '}
                              {txn.department_name}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-5 py-4 text-muted-foreground text-sm">
                          {formatDate(
                            txn.created_at,
                            'en-US',
                            { month: 'short', day: 'numeric', year: 'numeric' },
                            '—',
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5 space-y-4">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Summary
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-muted/30">
                <p className="text-xs text-muted-foreground">Issued</p>
                <p className="text-xl font-bold text-warning-600">
                  {payload.issued_total_quantity}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-muted/30">
                <p className="text-xs text-muted-foreground">Net Held</p>
                <p className="text-xl font-bold text-success-600">{payload.net_held_quantity}</p>
              </div>
            </div>
          </div>

          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5 space-y-3">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Org Context
            </h3>
            <div className="flex items-center gap-2 text-sm">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Company:</span>
              <span className="font-medium">{employee.company_name || '—'}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <Layers className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Department:</span>
              <span className="font-medium">{employee.department_name || '—'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
