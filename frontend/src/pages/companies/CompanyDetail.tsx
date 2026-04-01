import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { ArrowLeft, Building2, Factory, Package, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { formatDate } from '../../lib/date';
import api from '../../services/api';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';

interface CompanyDepartment {
  id: number;
  name: string;
  code: string;
}

interface IssuedMaterial {
  material_id: number;
  material_name: string | null;
  material_sku: string | null;
  unit: string | null;
  employee_id?: number | null;
  employee_name?: string | null;
  employee_code?: string | null;
  issued_quantity: number;
  returned_quantity: number;
  net_quantity: number;
  issue_transaction_count: number;
  return_transaction_count: number;
  last_activity_at: string | null;
}

interface CompanyDetails {
  id: number;
  name: string;
  code: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  department_count: number;
  employee_count: number;
  issued_total_quantity: number;
  returned_total_quantity: number;
  net_held_quantity: number;
  issued_material_count: number;
  departments: CompanyDepartment[];
  issued_materials: IssuedMaterial[];
}

interface DeptForm {
  name: string;
  code: string;
  description: string;
}

export default function CompanyDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const [company, setCompany] = useState<CompanyDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [deptDialogOpen, setDeptDialogOpen] = useState(false);
  const [deptForm, setDeptForm] = useState<DeptForm>({
    name: '',
    code: '',
    description: '',
  });

  useEffect(() => {
    if (!id) return;

    api
      .get(`/companies/${id}`)
      .then((res) => setCompany(res.data.data || res.data))
      .catch(() => {
        enqueueSnackbar('Failed to load company details', { variant: 'error' });
        navigate('/companies');
      })
      .finally(() => setLoading(false));
  }, [id, navigate, enqueueSnackbar]);

  const handleAddDepartment = async () => {
    if (!id) return;
    if (!deptForm.name.trim() || !deptForm.code.trim()) {
      enqueueSnackbar('Department name and code are required', { variant: 'warning' });
      return;
    }
    if (!(await confirm())) return;

    try {
      await api.post('/departments', {
        ...deptForm,
        company_id: id,
      });
      enqueueSnackbar('Department created', { variant: 'success' });
      setDeptDialogOpen(false);
      setDeptForm({ name: '', code: '', description: '' });
      // Refresh company details
      api
        .get(`/companies/${id}`)
        .then((res) => setCompany(res.data.data || res.data))
        .catch(() => enqueueSnackbar('Failed to refresh company', { variant: 'error' }));
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(e.response?.data?.error || 'Failed to create department', {
        variant: 'error',
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!company) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-destructive">Company not found</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background dark:bg-background">
      <div className="sticky top-0 z-40 border-b border-border bg-surface dark:bg-surface/95 backdrop-blur-sm">
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/companies')}
              className="h-8 w-8 p-0 hover:bg-muted text-foreground"
              aria-label="Go back"
            >
              <ArrowLeft size={16} />
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                {company.name}
                <span className="text-sm font-semibold bg-primary/10 dark:bg-primary/20 text-primary-600 dark:text-primary-400 px-2.5 py-0.5 rounded-full">
                  {company.code}
                </span>
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                {company.department_count} departments • {company.employee_count} employees
              </p>
            </div>
          </div>
          <Badge variant={company.is_active ? 'success' : 'secondary'}>
            {company.is_active ? 'Active' : 'Inactive'}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-6 max-w-7xl mx-auto">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5">
            <h2 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide">
              Description
            </h2>
            <p className="text-foreground leading-relaxed">
              {company.description || (
                <span className="text-muted-foreground italic">No description provided</span>
              )}
            </p>
          </div>

          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg overflow-hidden">
            <div className="border-b border-border p-5 bg-muted/30 dark:bg-muted/10 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Departments ({company.departments.length})
              </h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setDeptDialogOpen(true)}
                className="gap-2"
              >
                <Plus className="size-3.5" />
                Add Department
              </Button>
            </div>

            {company.departments.length === 0 ? (
              <div className="p-10 text-center text-muted-foreground">No active departments</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border bg-muted/20 dark:bg-muted/5">
                    <tr>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Department
                      </th>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Code
                      </th>
                      <th className="text-right px-5 py-3 font-semibold text-muted-foreground">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {company.departments.map((dept) => (
                      <tr
                        key={dept.id}
                        className="border-b border-border hover:bg-muted/30 dark:hover:bg-muted/10 transition-colors"
                      >
                        <td className="px-5 py-4 font-medium text-foreground">{dept.name}</td>
                        <td className="px-5 py-4 text-muted-foreground">{dept.code}</td>
                        <td className="px-5 py-4 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => navigate(`/departments/${dept.id}`)}
                          >
                            View
                          </Button>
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
                Issued Materials ({company.issued_material_count})
              </h2>
            </div>

            {company.issued_materials.length === 0 ? (
              <div className="p-10 text-center text-muted-foreground">
                No issued-material activity recorded for this company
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
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Employee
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
                    {company.issued_materials.map((mat) => (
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
                        <td className="px-5 py-4 text-muted-foreground">
                          {mat.employee_name ? (
                            <span className="text-xs">
                              <span className="font-mono bg-surface-alt px-1.5 py-0.5 rounded text-xs">
                                {mat.employee_code || '-'}
                              </span>{' '}
                              {mat.employee_name}
                            </span>
                          ) : (
                            <span className="text-xs">Unassigned</span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right">
                          {mat.issued_quantity} {mat.unit || ''}
                        </td>
                        <td className="px-5 py-4 text-right">
                          {mat.returned_quantity} {mat.unit || ''}
                        </td>
                        <td className="px-5 py-4 text-right font-medium">
                          {mat.net_quantity} {mat.unit || ''}
                        </td>
                        <td className="px-5 py-4 text-muted-foreground">
                          {formatDate(
                            mat.last_activity_at,
                            undefined,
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
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5 text-center">
              <p className="text-3xl font-bold text-primary-500">{company.department_count}</p>
              <p className="text-xs text-muted-foreground mt-2 uppercase tracking-wide font-medium">
                Departments
              </p>
            </div>
            <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5 text-center">
              <p className="text-3xl font-bold text-primary-500">{company.employee_count}</p>
              <p className="text-xs text-muted-foreground mt-2 uppercase tracking-wide font-medium">
                Employees
              </p>
            </div>
            <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5 text-center">
              <p className="text-2xl font-bold text-warning-600">{company.issued_total_quantity}</p>
              <p className="text-xs text-muted-foreground mt-2 uppercase tracking-wide font-medium">
                Total Issued
              </p>
            </div>
            <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5 text-center">
              <p className="text-2xl font-bold text-success-600">{company.net_held_quantity}</p>
              <p className="text-xs text-muted-foreground mt-2 uppercase tracking-wide font-medium">
                Net Held
              </p>
            </div>
          </div>

          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-4">
              Metadata
            </h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Company Code:</span>
                <span className="font-medium text-foreground">{company.code}</span>
              </div>
              <div className="flex items-center gap-2">
                <Factory className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Returned Total:</span>
                <span className="font-medium text-foreground">
                  {company.returned_total_quantity}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <span className="text-muted-foreground">Tracked Materials:</span>
                <span className="font-medium text-foreground">{company.issued_material_count}</span>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Created</p>
                <p className="text-foreground font-medium">
                  {formatDate(
                    company.created_at,
                    undefined,
                    { month: 'short', day: 'numeric', year: 'numeric' },
                    '—',
                  )}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Updated</p>
                <p className="text-foreground font-medium">
                  {formatDate(
                    company.updated_at,
                    undefined,
                    { month: 'short', day: 'numeric', year: 'numeric' },
                    '—',
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add Department Dialog */}
      <Dialog open={deptDialogOpen} onOpenChange={setDeptDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Department</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name *</Label>
              <Input
                value={deptForm.name}
                onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                placeholder="Department name"
                className="mt-1"
              />
            </div>
            <div>
              <Label>Code *</Label>
              <Input
                value={deptForm.code}
                onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                placeholder="Department code"
                className="mt-1"
              />
            </div>
            <div>
              <Label>Description</Label>
              <textarea
                rows={3}
                value={deptForm.description}
                onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                placeholder="Optional description"
                className="mt-1 w-full px-3 py-2 rounded-md border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm resize-none"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeptDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleAddDepartment}
              disabled={!deptForm.name.trim() || !deptForm.code.trim()}
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PasswordConfirmGate />
    </div>
  );
}
