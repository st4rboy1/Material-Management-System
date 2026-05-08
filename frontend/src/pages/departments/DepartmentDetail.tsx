import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { ArrowLeft, Edit2, Package, AlertCircle, Clock, Users, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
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

interface IssuedMaterial {
  material_id: number;
  material_name: string;
  sku: string;
  unit: string;
  employee_id?: number | null;
  employee_name?: string | null;
  employee_code?: string | null;
  total_issued: number;
  transaction_count: number;
  last_issued: string;
}

interface RecentTransaction {
  id: number;
  quantity: number;
  created_at: string;
  material_name: string;
  performer_name: string;
  employee_name?: string | null;
  employee_code?: string | null;
}

interface Department {
  id: number;
  name: string;
  code: string;
  company_id?: number | null;
  company_name?: string | null;
  company_code?: string | null;
  description: string;
  is_active: boolean;
  transaction_count: number;
  employee_count?: number;
  created_at: string;
  updated_at: string;
}

interface DepartmentDetails extends Department {
  employees?: {
    id: string;
    employee_code?: string | null;
    first_name: string;
    last_name: string;
    email: string;
  }[];
  issued_materials: IssuedMaterial[];
  recent_transactions: RecentTransaction[];
}

interface CompanyOption {
  id: number;
  name: string;
  code: string;
}

interface EmployeeForm {
  employee_code: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  department_id: string;
  notes: string;
}

export default function DepartmentDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const [department, setDepartment] = useState<DepartmentDetails | null>(null);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', code: '', company_id: '', description: '' });
  const [editLoading, setEditLoading] = useState(false);
  const [empDialogOpen, setEmpDialogOpen] = useState(false);
  const [empForm, setEmpForm] = useState<EmployeeForm>({
    employee_code: '',
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    department_id: '',
    notes: '',
  });

  useEffect(() => {
    api
      .get('/companies', { params: { limit: 500 } })
      .then((res) => setCompanies(res.data.data || res.data || []))
      .catch(() => {});

    if (id) {
      api
        .get(`/departments/${id}/details`)
        .then((res) => {
          setDepartment(res.data.data || res.data);
        })
        .catch(() => {
          enqueueSnackbar('Failed to load department', { variant: 'error' });
          navigate('/departments');
        })
        .finally(() => setLoading(false));
    }
  }, [id, navigate, enqueueSnackbar]);

  const handleEditOpen = () => {
    if (department) {
      setEditForm({
        name: department.name,
        code: department.code,
        company_id: department.company_id ? String(department.company_id) : '',
        description: department.description,
      });
      setEditDialogOpen(true);
    }
  };

  const handleEditSave = async () => {
    if (!(await confirm())) return;
    setEditLoading(true);
    try {
      await api.put(`/departments/${id}`, editForm);
      enqueueSnackbar('Department updated', { variant: 'success' });
      setEditDialogOpen(false);
      // Refresh the page
      api
        .get(`/departments/${id}/details`)
        .then((res) => setDepartment(res.data.data || res.data))
        .catch(() => enqueueSnackbar('Failed to refresh department', { variant: 'error' }));
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Failed to update department', {
        variant: 'error',
      });
    } finally {
      setEditLoading(false);
    }
  };

  const handleAddEmployee = async () => {
    if (!department) return;
    if (!empForm.employee_code.trim() || !empForm.first_name.trim() || !empForm.last_name.trim()) {
      enqueueSnackbar('Employee code, first name, and last name are required', {
        variant: 'warning',
      });
      return;
    }
    if (!(await confirm())) return;

    try {
      await api.post('/employees', {
        ...empForm,
        company_id: String(department.company_id),
        department_id: String(department.id),
      });
      enqueueSnackbar('Employee created', { variant: 'success' });
      setEmpDialogOpen(false);
      setEmpForm({
        employee_code: '',
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        department_id: '',
        notes: '',
      });
      // Refresh department details
      api
        .get(`/departments/${id}/details`)
        .then((res) => setDepartment(res.data.data || res.data))
        .catch(() => enqueueSnackbar('Failed to refresh department', { variant: 'error' }));
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(e.response?.data?.error || 'Failed to create employee', {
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

  if (!department) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-destructive">Department not found</div>
      </div>
    );
  }

  const statusColor = department.is_active
    ? 'text-success-600 dark:text-success-400'
    : 'text-muted-foreground';
  const statusBg = department.is_active ? 'bg-success-50 dark:bg-success-500/10' : 'bg-muted/50';

  return (
    <div className="min-h-screen bg-background dark:bg-background">
      {/* Header */}
      <div className="sticky top-0 z-40 border-b border-border bg-surface dark:bg-surface/95 backdrop-blur-sm">
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/departments')}
              className="h-8 w-8 p-0 hover:bg-muted text-foreground"
              aria-label="Go back"
            >
              <ArrowLeft size={16} />
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                {department.name}{' '}
                <span className="text-sm font-semibold bg-primary/10 dark:bg-primary/20 text-primary-600 dark:text-primary-400 px-2.5 py-0.5 rounded-full">
                  {department.code}
                </span>
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                {department.transaction_count} transactions
              </p>
            </div>
          </div>
          <Button variant="default" size="sm" onClick={handleEditOpen} className="gap-2">
            <Edit2 size={14} />
            Edit
          </Button>
        </div>
      </div>

      {/* Main content - 3 column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-6 max-w-7xl mx-auto">
        {/* Main content area (2 columns) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Status banner */}
          {!department.is_active && (
            <div className="p-4 bg-warning-50 dark:bg-warning-500/10 border border-warning-200 dark:border-warning-500/30 rounded-lg flex gap-3">
              <AlertCircle
                className="h-5 w-5 shrink-0 mt-0.5 text-warning-600 dark:text-warning-400"
                aria-hidden="true"
              />
              <div>
                <p className="font-medium text-warning-900 dark:text-warning-200">
                  Inactive Department
                </p>
                <p className="text-sm text-warning-800 dark:text-warning-300 mt-0.5">
                  This department is archived and cannot issue new materials.
                </p>
              </div>
            </div>
          )}

          {/* Description card */}
          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5">
            <h2 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide">
              Description
            </h2>
            <p className="text-foreground leading-relaxed">
              {department.description || (
                <span className="text-muted-foreground italic">No description provided</span>
              )}
            </p>
          </div>

          {/* Issued Materials table */}
          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg overflow-hidden">
            <div className="border-b border-border p-5 bg-muted/30 dark:bg-muted/10">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Issued Materials ({department.issued_materials.length})
              </h2>
            </div>

            {department.issued_materials.length === 0 ? (
              <div className="p-12 text-center">
                <Package
                  className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3"
                  aria-hidden="true"
                />
                <p className="text-muted-foreground">No materials issued to this department</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border">
                    <tr className="bg-muted/20 dark:bg-muted/5">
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
                        Total Issued
                      </th>
                      <th className="text-right px-5 py-3 font-semibold text-muted-foreground">
                        Transactions
                      </th>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Last Issued
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {department.issued_materials.map((mat, index) => (
                      <tr
                        key={mat.material_id ?? `unassigned-${index}`}
                        className="border-b border-border hover:bg-muted/30 dark:hover:bg-muted/10 transition-colors cursor-pointer"
                        onClick={() => navigate(`/materials/${mat.material_id}`)}
                      >
                        <td className="px-5 py-4 font-medium text-foreground">
                          {mat.material_name}
                        </td>
                        <td className="px-5 py-4 text-muted-foreground">{mat.sku}</td>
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
                        <td className="text-right px-5 py-4 font-medium">
                          {mat.total_issued} {mat.unit}
                        </td>
                        <td className="text-right px-5 py-4">
                          <span className="inline-block px-2.5 py-1 bg-primary/10 dark:bg-primary/20 text-primary-600 dark:text-primary-400 text-xs font-semibold rounded">
                            {mat.transaction_count}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-muted-foreground text-sm">
                          {formatDate(
                            mat.last_issued,
                            'en-US',
                            {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            },
                            'Not available',
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent Transactions table */}
          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg overflow-hidden">
            <div className="border-b border-border p-5 bg-muted/30 dark:bg-muted/10 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Employees ({department.employees?.length || 0})
              </h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEmpDialogOpen(true)}
                className="gap-2"
              >
                <Plus className="size-3.5" />
                Add Employee
              </Button>
            </div>

            {(department.employees?.length || 0) === 0 ? (
              <div className="p-12 text-center">
                <Users
                  className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3"
                  aria-hidden="true"
                />
                <p className="text-muted-foreground">No active employees assigned</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border">
                    <tr className="bg-muted/20 dark:bg-muted/5">
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Name
                      </th>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Employee Code
                      </th>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Email
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(department.employees || []).map((emp) => (
                      <tr
                        key={emp.id}
                        className="border-b border-border hover:bg-muted/30 dark:hover:bg-muted/10 transition-colors"
                      >
                        <td className="px-5 py-4 font-medium text-foreground">
                          {emp.first_name} {emp.last_name}
                        </td>
                        <td className="px-5 py-4 text-muted-foreground">
                          {emp.employee_code || '-'}
                        </td>
                        <td className="px-5 py-4 text-muted-foreground">{emp.email}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent Transactions table */}
          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg overflow-hidden">
            <div className="border-b border-border p-5 bg-muted/30 dark:bg-muted/10">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Recent Transactions ({department.recent_transactions.length})
              </h2>
            </div>

            {department.recent_transactions.length === 0 ? (
              <div className="p-12 text-center">
                <Clock
                  className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3"
                  aria-hidden="true"
                />
                <p className="text-muted-foreground">No recent transactions</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border">
                    <tr className="bg-muted/20 dark:bg-muted/5">
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Material
                      </th>
                      <th className="text-right px-5 py-3 font-semibold text-muted-foreground">
                        Quantity
                      </th>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Employee
                      </th>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Performed By
                      </th>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Date
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {department.recent_transactions.map((txn) => (
                      <tr
                        key={txn.id}
                        className="border-b border-border hover:bg-muted/30 dark:hover:bg-muted/10 transition-colors cursor-pointer"
                        onClick={() => navigate(`/transactions/${txn.id}`)}
                      >
                        <td className="px-5 py-4 font-medium text-foreground">
                          {txn.material_name}
                        </td>
                        <td className="text-right px-5 py-4 font-semibold text-foreground">
                          {txn.quantity}
                        </td>
                        <td className="px-5 py-4 text-muted-foreground">
                          {txn.employee_name ? (
                            <span className="text-xs">
                              <span className="font-mono bg-surface-alt px-1.5 py-0.5 rounded text-xs">
                                {txn.employee_code || '-'}
                              </span>{' '}
                              {txn.employee_name}
                            </span>
                          ) : (
                            <span className="text-xs">Unassigned</span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-muted-foreground">{txn.performer_name}</td>
                        <td className="px-5 py-4 text-muted-foreground text-sm">
                          {formatDate(
                            txn.created_at,
                            'en-US',
                            {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            },
                            'Not available',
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

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Department info card */}
          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5">
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                  Department Code
                </p>
                <p className="text-lg font-bold text-foreground">{department.code}</p>
              </div>

              <hr className="border-border" />

              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                  Company
                </p>
                <p className="text-base font-semibold text-foreground">
                  {department.company_name || 'Unassigned'}
                </p>
              </div>

              <hr className="border-border" />

              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                  Status
                </p>
                <div
                  className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${statusBg} ${statusColor}`}
                >
                  {department.is_active ? 'Active' : 'Inactive'}
                </div>
              </div>
            </div>
          </div>

          {/* Statistics card */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5 text-center">
              <p className="text-3xl font-bold text-primary-500">
                {department.issued_materials.length}
              </p>
              <p className="text-xs text-muted-foreground mt-2 uppercase tracking-wide font-medium">
                Materials Issued
              </p>
            </div>
            <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5 text-center">
              <p className="text-3xl font-bold text-info-500">{department.employee_count || 0}</p>
              <p className="text-xs text-muted-foreground mt-2 uppercase tracking-wide font-medium">
                Employees
              </p>
            </div>
          </div>

          {/* Metadata card */}
          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-4">
              Metadata
            </h3>
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Created</p>
                <p className="text-foreground font-medium">
                  {formatDate(
                    department.created_at,
                    'en-US',
                    {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    },
                    'Not available',
                  )}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Updated</p>
                <p className="text-foreground font-medium">
                  {formatDate(
                    department.updated_at,
                    'en-US',
                    {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    },
                    'Not available',
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Department</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name *</Label>
              <Input
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <Label>Code *</Label>
              <Input
                value={editForm.code}
                onChange={(e) => setEditForm({ ...editForm, code: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <Label>Company *</Label>
              <select
                value={editForm.company_id}
                onChange={(e) => setEditForm({ ...editForm, company_id: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-md border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
              >
                <option value="">Select company...</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Description</Label>
              <textarea
                rows={3}
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-md border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm resize-none"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleEditSave}
              disabled={!editForm.name || !editForm.code || !editForm.company_id || editLoading}
            >
              {editLoading ? 'Saving...' : 'Update'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Employee Dialog */}
      <Dialog open={empDialogOpen} onOpenChange={setEmpDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Employee</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Employee Code *</Label>
                <Input
                  value={empForm.employee_code}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, employee_code: e.target.value.toUpperCase() })
                  }
                  placeholder="e.g. EMP-1001"
                  className="font-mono"
                />
              </div>
              <div>
                <Label>Phone</Label>
                <Input
                  value={empForm.phone}
                  onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                  placeholder="Optional"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>First Name *</Label>
                <Input
                  value={empForm.first_name}
                  onChange={(e) => setEmpForm({ ...empForm, first_name: e.target.value })}
                />
              </div>
              <div>
                <Label>Last Name *</Label>
                <Input
                  value={empForm.last_name}
                  onChange={(e) => setEmpForm({ ...empForm, last_name: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label>Email</Label>
              <Input
                type="email"
                value={empForm.email}
                onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                placeholder="Optional"
              />
            </div>
            <div>
              <Label>Notes</Label>
              <textarea
                rows={3}
                value={empForm.notes}
                onChange={(e) => setEmpForm({ ...empForm, notes: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm resize-none"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEmpDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleAddEmployee}
              disabled={
                !empForm.employee_code.trim() ||
                !empForm.first_name.trim() ||
                !empForm.last_name.trim()
              }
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
