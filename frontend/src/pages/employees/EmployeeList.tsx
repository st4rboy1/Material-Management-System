import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { Plus, Search, SquarePen, Trash2, CheckCircle, Eye } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import SortableHeader from '../../components/common/SortableHeader';
import TableSkeleton from '../../components/common/TableSkeleton';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';
import { useAuth } from '../../context/AuthContext';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';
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

interface CompanyOption {
  id: number;
  name: string;
  code: string;
}

interface DepartmentOption {
  id: number;
  name: string;
  code: string;
  company_id?: number | null;
}

interface Employee {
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
  notes?: string | null;
  is_active: boolean;
}

interface EmployeeForm {
  employee_code: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  company_id: string;
  department_id: string;
  notes: string;
}

interface ApiValidationItem {
  msg?: string;
  message?: string;
}

interface ApiErrorPayload {
  error?: string;
  details?: ApiValidationItem[];
  errors?: ApiValidationItem[];
}

const defaultForm: EmployeeForm = {
  employee_code: '',
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  company_id: '',
  department_id: '',
  notes: '',
};

function buildFriendlyErrorMessage(
  payload?: ApiErrorPayload,
  fallback = 'Operation failed',
): string {
  if (!payload) return fallback;

  const detailItems = [...(payload.details || []), ...(payload.errors || [])]
    .map((item) => item.message || item.msg)
    .filter((msg): msg is string => Boolean(msg && msg.trim()));

  if (detailItems.length > 0) {
    return detailItems.join(' | ');
  }

  if (payload.error === 'Validation Error') {
    return 'Please check the form fields and try again.';
  }

  return payload.error || fallback;
}

export default function EmployeeList() {
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Employee | null>(null);
  const [restoreId, setRestoreId] = useState<number | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('first_name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [form, setForm] = useState<EmployeeForm>(defaultForm);

  const canEdit = hasRole('admin', 'manager');

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/employees', {
        params: { limit: 500, include_inactive: showArchived ? 'true' : undefined },
      });
      setEmployees(res.data.data || []);
    } catch {
      enqueueSnackbar('Failed to load employees', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [showArchived, enqueueSnackbar]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  useEffect(() => {
    Promise.all([
      api.get('/companies', { params: { limit: 500 } }),
      api.get('/departments?limit=500'),
    ])
      .then(([companyRes, departmentRes]) => {
        setCompanies(companyRes.data.data || companyRes.data || []);
        setDepartments(departmentRes.data.data || departmentRes.data || []);
      })
      .catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    let rows = employees;

    // Filter by active/archived status
    if (!showArchived) {
      rows = rows.filter((e) => e.is_active !== false);
    } else {
      rows = rows.filter((e) => e.is_active === false);
    }

    if (search) {
      const q = search.toLowerCase();
      rows = rows.filter(
        (e) =>
          e.employee_code.toLowerCase().includes(q) ||
          e.first_name.toLowerCase().includes(q) ||
          e.last_name.toLowerCase().includes(q) ||
          (e.email && e.email.toLowerCase().includes(q)) ||
          (e.company_name && e.company_name.toLowerCase().includes(q)) ||
          (e.department_name && e.department_name.toLowerCase().includes(q)),
      );
    }

    return [...rows].sort((a, b) => {
      const aVal = (a as any)[sortBy] ?? '';
      const bVal = (b as any)[sortBy] ?? '';
      const cmp = typeof aVal === 'number' ? aVal - bVal : String(aVal).localeCompare(String(bVal));
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [employees, search, sortBy, sortDir, showArchived]);

  const filteredDepartments = useMemo(() => {
    if (!form.company_id) return departments;
    return departments.filter((d) => String(d.company_id) === form.company_id);
  }, [departments, form.company_id]);

  const openDialog = (item: Employee | null = null) => {
    setEditing(item);
    if (item) {
      setForm({
        employee_code: item.employee_code,
        first_name: item.first_name,
        last_name: item.last_name,
        email: item.email || '',
        phone: item.phone || '',
        company_id: String(item.company_id),
        department_id: String(item.department_id),
        notes: item.notes || '',
      });
    } else {
      setForm(defaultForm);
    }
    setDialogOpen(true);
  };

  const handleSort = (field: string) => {
    if (sortBy === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  const handleSave = async () => {
    if (
      !form.employee_code.trim() ||
      !form.first_name.trim() ||
      !form.last_name.trim() ||
      !form.company_id ||
      !form.department_id
    ) {
      enqueueSnackbar('Employee code, name, company, and department are required', {
        variant: 'warning',
      });
      return;
    }

    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      enqueueSnackbar('Please enter a valid email address (example: name@company.com)', {
        variant: 'warning',
      });
      return;
    }

    if (!(await confirm())) return;

    try {
      if (editing) {
        await api.put(`/employees/${editing.id}`, form);
        enqueueSnackbar('Employee updated', { variant: 'success' });
      } else {
        await api.post('/employees', form);
        enqueueSnackbar('Employee created', { variant: 'success' });
      }
      setDialogOpen(false);
      loadEmployees();
    } catch (err: unknown) {
      const e = err as { response?: { data?: ApiErrorPayload } };
      enqueueSnackbar(buildFriendlyErrorMessage(e.response?.data), { variant: 'error' });
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    if (!(await confirm())) return;

    try {
      await api.patch(`/employees/${archiveTarget.id}`);
      enqueueSnackbar('Employee archived', { variant: 'success' });
      setArchiveTarget(null);
      loadEmployees();
    } catch (err: unknown) {
      const e = err as { response?: { data?: ApiErrorPayload } };
      enqueueSnackbar(buildFriendlyErrorMessage(e.response?.data, 'Archive failed'), {
        variant: 'error',
      });
    }
  };

  const handleRestore = (id: number) => {
    setRestoreId(id);
  };

  const confirmRestore = async () => {
    if (!restoreId) return;
    if (!(await confirm())) return;

    try {
      await api.put(`/employees/${restoreId}/restore`);
      enqueueSnackbar('Employee restored', { variant: 'success' });
      setRestoreId(null);
      loadEmployees();
    } catch (err: unknown) {
      const e = err as { response?: { data?: ApiErrorPayload } };
      enqueueSnackbar(buildFriendlyErrorMessage(e.response?.data, 'Restore failed'), {
        variant: 'error',
      });
    }
  };

  return (
    <div>
      <PageHeader
        title="Employees"
        subtitle="Manage employee recipients under company and department hierarchy"
        action={
          canEdit ? (
            <Button onClick={() => openDialog()}>
              <Plus className="size-4" /> Add Employee
            </Button>
          ) : undefined
        }
      />

      <Card className="p-4 mb-4">
        <div className="flex items-end gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employees..."
              className="pl-9"
            />
          </div>
          <Button
            variant={showArchived ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => setShowArchived(!showArchived)}
          >
            Show Archived
          </Button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt">
            <tr className="border-b border-border">
              <SortableHeader
                label="Code"
                field="employee_code"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="First Name"
                field="first_name"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Last Name"
                field="last_name"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <th className="text-left px-4 py-3 font-semibold">Company</th>
              <th className="text-left px-4 py-3 font-semibold">Department</th>
              <th className="text-left px-4 py-3 font-semibold">Email</th>
              <SortableHeader
                label="Status"
                field="is_active"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <th className="text-right px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && <TableSkeleton columns={8} />}
            {!loading &&
              filtered.map((employee) => (
                <tr
                  key={employee.id}
                  className={cn('border-b border-border/50 hover:bg-surface-alt/50')}
                >
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs bg-surface-alt px-2 py-0.5 rounded">
                      {employee.employee_code}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium">{employee.first_name}</td>
                  <td className="px-4 py-3 font-medium">{employee.last_name}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {employee.company_name || '—'}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {employee.department_name || '—'}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{employee.email || '—'}</td>
                  <td className="px-4 py-3">
                    {employee.is_active ? (
                      <Badge variant="success">Active</Badge>
                    ) : (
                      <Badge variant="secondary">Inactive</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => navigate(`/employees/${employee.id}`)}
                      title="View details"
                      aria-label="View details"
                    >
                      <Eye className="size-4" />
                    </Button>
                    {canEdit && !showArchived && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openDialog(employee)}
                        aria-label="Edit"
                      >
                        <SquarePen className="size-4" />
                      </Button>
                    )}
                    {canEdit && !showArchived && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setArchiveTarget(employee)}
                        className="text-error-500"
                        aria-label="Delete"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                    {canEdit && showArchived && !employee.is_active && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleRestore(employee.id)}
                        className="text-success-500"
                        aria-label="Restore"
                      >
                        <CheckCircle className="size-4" />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                  No employees found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Employee' : 'New Employee'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Employee Code *</Label>
                <Input
                  value={form.employee_code}
                  onChange={(e) =>
                    setForm({ ...form, employee_code: e.target.value.toUpperCase() })
                  }
                  placeholder="e.g. EMP-1001"
                  className="font-mono"
                />
              </div>
              <div>
                <Label>Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Optional"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>First Name *</Label>
                <Input
                  value={form.first_name}
                  onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                />
              </div>
              <div>
                <Label>Last Name *</Label>
                <Input
                  value={form.last_name}
                  onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label>Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="Optional"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Company *</Label>
                <select
                  value={form.company_id}
                  onChange={(e) =>
                    setForm({ ...form, company_id: e.target.value, department_id: '' })
                  }
                  aria-label="Company"
                  title="Company"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                >
                  <option value="">Select company...</option>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.name} ({company.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Department *</Label>
                <select
                  value={form.department_id}
                  onChange={(e) => setForm({ ...form, department_id: e.target.value })}
                  disabled={!form.company_id}
                  aria-label="Department"
                  title="Department"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm disabled:opacity-50"
                >
                  <option value="">
                    {form.company_id ? 'Select department...' : 'Select company first...'}
                  </option>
                  {filteredDepartments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name} ({department.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <Label>Notes</Label>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                aria-label="Notes"
                title="Notes"
                placeholder="Optional notes"
                className={cn(
                  'w-full px-3 py-2 rounded-lg border border-border bg-surface',
                  'focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm resize-none',
                )}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave}>{editing ? 'Update' : 'Create'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!archiveTarget}
        title="Archive Employee"
        message={`Archive "${archiveTarget?.first_name || ''} ${archiveTarget?.last_name || ''}"?`}
        onConfirm={handleArchive}
        onCancel={() => setArchiveTarget(null)}
      />
      <ConfirmDialog
        open={!!restoreId}
        title="Restore Employee"
        message="Are you sure you want to restore this employee?"
        onConfirm={confirmRestore}
        onCancel={() => setRestoreId(null)}
        confirmText="Restore"
        confirmColor="success"
      />

      <PasswordConfirmGate />
    </div>
  );
}
