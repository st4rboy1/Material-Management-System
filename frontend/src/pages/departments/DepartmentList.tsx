import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { Plus, SquarePen, Trash2, Search, Eye, CheckCircle } from 'lucide-react';
import SortableHeader from '../../components/common/SortableHeader';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import TableSkeleton from '../../components/common/TableSkeleton';
import { cn } from '@/lib/utils';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';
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
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';

interface Department {
  id: number;
  name: string;
  code: string;
  company_id?: number | null;
  company_name?: string | null;
  company_code?: string | null;
  description?: string;
  is_active: boolean;
  transaction_count?: number;
  employee_count?: number;
  created_at?: string;
  updated_at?: string;
}
interface DeptForm {
  name: string;
  code: string;
  company_id: string;
  description: string;
}
interface CompanyOption {
  id: number;
  name: string;
  code: string;
}

export default function DepartmentList() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<Department | null>(null);
  const [form, setForm] = useState<DeptForm>({
    name: '',
    code: '',
    company_id: '',
    description: '',
  });
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [restoreId, setRestoreId] = useState<number | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [companyFilter, setCompanyFilter] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);

  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();

  const handleSort = (field: string) => {
    if (sortBy === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  const fetchDepartments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/departments', {
        params: {
          limit: 200,
          show_archived: showArchived ? 'true' : undefined,
          company_id: companyFilter || undefined,
          sort_by: sortBy,
          sort_order: sortDir,
        },
      });
      setDepartments(res.data.data || res.data);
    } catch {
      enqueueSnackbar('Failed to load departments', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [showArchived, companyFilter, sortBy, sortDir, enqueueSnackbar]);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  useEffect(() => {
    api
      .get('/companies', { params: { limit: 500 } })
      .then((res) => setCompanies(res.data.data || res.data))
      .catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    let result = departments;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.code.toLowerCase().includes(q) ||
          (d.description && d.description.toLowerCase().includes(q)),
      );
    }
    return result;
  }, [departments, search]);

  const openDialog = (item: Department | null = null) => {
    setEditItem(item);
    setForm(
      item
        ? {
            name: item.name,
            code: item.code,
            company_id: item.company_id ? String(item.company_id) : '',
            description: item.description || '',
          }
        : { name: '', code: '', company_id: '', description: '' },
    );
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.code.trim() || !form.company_id) {
      enqueueSnackbar('Name, code, and company are required', { variant: 'warning' });
      return;
    }
    if (!(await confirm())) return;
    try {
      if (editItem) {
        await api.put(`/departments/${editItem.id}`, form);
        enqueueSnackbar('Department updated', { variant: 'success' });
      } else {
        await api.post('/departments', form);
        enqueueSnackbar('Department created', { variant: 'success' });
      }
      setDialogOpen(false);
      fetchDepartments();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(e.response?.data?.error || 'Operation failed', { variant: 'error' });
    }
  };

  const handleArchive = async () => {
    if (!(await confirm())) return;
    try {
      await api.patch(`/departments/${deleteId}`);
      enqueueSnackbar('Department archived', { variant: 'success' });
      setDeleteId(null);
      fetchDepartments();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(e.response?.data?.error || 'Archive failed', { variant: 'error' });
    }
  };

  const handleRestore = async (id: number) => {
    setRestoreId(id);
  };

  const confirmRestore = async () => {
    if (!restoreId) return;
    if (!(await confirm())) return;
    try {
      await api.put(`/departments/${restoreId}/restore`);
      enqueueSnackbar('Department restored', { variant: 'success' });
      setRestoreId(null);
      fetchDepartments();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(e.response?.data?.error || 'Restore failed', { variant: 'error' });
    }
  };

  const toggleAll = () => {
    if (selectedIds.size === filtered.length && filtered.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map((d) => d.id)));
  };
  const toggleOne = (id: number) =>
    setSelectedIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) {
        n.delete(id);
      } else {
        n.add(id);
      }
      return n;
    });
  const handleBulkArchive = async () => {
    if (!(await confirm())) return;
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map((id) => api.patch(`/departments/${id}`)));
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed)
      enqueueSnackbar(`${ids.length - failed} archived, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} departments archived`, { variant: 'success' });
    setSelectedIds(new Set());
    setBulkDeleteConfirm(false);
    fetchDepartments();
  };

  return (
    <div>
      <PageHeader
        title="Departments"
        subtitle="Manage departments for tracking material issuance destinations"
        action={
          hasRole('admin', 'manager') ? (
            <Button onClick={() => openDialog()}>
              <Plus className="size-4" /> Add Department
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
              placeholder="Search departments..."
              className="pl-9"
            />
          </div>
          <div className="min-w-[220px]">
            <Label htmlFor="department-company-filter">Company</Label>
            <select
              id="department-company-filter"
              aria-label="Filter by company"
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            >
              <option value="">All Companies</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name} ({company.code})
                </option>
              ))}
            </select>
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

      {selectedIds.size > 0 && hasRole('admin') && (
        <div className="mb-3 flex items-center gap-3 px-4 py-2.5 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded-xl text-sm">
          <span className="font-medium text-error-700 dark:text-error-400">
            {selectedIds.size} selected
          </span>
          <Button variant="destructive" size="sm" onClick={() => setBulkDeleteConfirm(true)}>
            <Trash2 className="size-3.5" /> Deactivate Selected
          </Button>
          <button
            onClick={() => setSelectedIds(new Set())}
            className="ml-auto text-xs text-error-600 dark:text-error-400 hover:underline"
          >
            Clear
          </button>
        </div>
      )}

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt">
            <tr className="border-b border-border">
              <th className="w-10 px-3 py-3">
                <input
                  type="checkbox"
                  aria-label="Select all departments"
                  className="rounded border-border cursor-pointer"
                  checked={selectedIds.size === filtered.length && filtered.length > 0}
                  onChange={toggleAll}
                />
              </th>
              <SortableHeader
                label="Name"
                field="name"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Code"
                field="code"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Company"
                field="company_name"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <th className="text-left px-4 py-3 font-semibold">Description</th>
              <SortableHeader
                label="Issues"
                field="transaction_count"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
                textAlign="center"
              />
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
            {loading && <TableSkeleton columns={hasRole('admin', 'manager') ? 8 : 7} />}
            {!loading &&
              filtered.map((dept) => (
                <tr
                  key={dept.id}
                  className={cn(
                    'border-b border-border/50 hover:bg-surface-alt/50',
                    selectedIds.has(dept.id) && 'bg-primary-50/50 dark:bg-primary-500/5',
                  )}
                >
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      aria-label={`Select ${dept.name}`}
                      className="rounded border-border cursor-pointer"
                      checked={selectedIds.has(dept.id)}
                      onChange={() => toggleOne(dept.id)}
                    />
                  </td>
                  <td className="px-4 py-3 font-medium">{dept.name}</td>
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs bg-surface-alt px-2 py-0.5 rounded">
                      {dept.code}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{dept.company_name || '—'}</td>
                  <td className="px-4 py-3 text-muted-foreground">{dept.description || '—'}</td>
                  <td className="px-4 py-3 text-center">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-surface-alt text-xs font-medium">
                      {dept.transaction_count ?? 0}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {dept.is_active ? (
                      <Badge variant="success">Active</Badge>
                    ) : (
                      <Badge variant="secondary">Inactive</Badge>
                    )}
                  </td>
                  {hasRole('admin', 'manager') && (
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => navigate(`/departments/${dept.id}`)}
                          title="View details"
                          aria-label="View details"
                        >
                          <Eye className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openDialog(dept)}
                          title="Edit"
                          aria-label="Edit"
                        >
                          <SquarePen className="size-4" />
                        </Button>
                        {showArchived && !dept.is_active && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleRestore(dept.id)}
                            className="text-success-500"
                            title="Restore"
                            aria-label="Restore"
                          >
                            <CheckCircle className="size-4" />
                          </Button>
                        )}
                        {selectedIds.size === 0 && hasRole('admin') && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDeleteId(dept.id)}
                            className="text-error-500"
                            title="Deactivate"
                            aria-label="Deactivate"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                  No departments found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editItem ? 'Edit Department' : 'New Department'}</DialogTitle>
            <DialogDescription>
              {editItem
                ? 'Update department information'
                : 'Create a new department in your organization'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Information Technology"
              />
            </div>
            <div>
              <Label>Code *</Label>
              <Input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="e.g. IT"
                maxLength={50}
                className="font-mono"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Short unique identifier (auto-uppercased)
              </p>
            </div>
            <div>
              <Label htmlFor="dept-company">Company *</Label>
              <select
                id="dept-company"
                aria-label="Select company"
                value={form.company_id}
                onChange={(e) => setForm({ ...form, company_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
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
              <Label htmlFor="dept-description">Description</Label>
              <textarea
                id="dept-description"
                aria-label="Department description"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm resize-none"
              />
            </div>
            {editItem && (
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="dept-active"
                  title="Department is active"
                  checked={
                    (form as DeptForm & { is_active?: boolean }).is_active ?? editItem.is_active
                  }
                  onChange={(e) =>
                    setForm({
                      ...form,
                      ...(e.target.checked ? { is_active: true } : { is_active: false }),
                    })
                  }
                  className="rounded"
                />
                <Label htmlFor="dept-active" className="text-sm">
                  Active
                </Label>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={!form.name || !form.code}>
              {editItem ? 'Update Department' : 'Create Department'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        title="Archive Department"
        message="Are you sure? Departments with linked transactions cannot be deleted. They will be archived instead."
        onConfirm={handleArchive}
        onCancel={() => setDeleteId(null)}
      />
      <ConfirmDialog
        open={!!restoreId}
        title="Restore Department"
        message="Are you sure you want to restore this department?"
        onConfirm={confirmRestore}
        onCancel={() => setRestoreId(null)}
        confirmText="Restore"
        confirmColor="success"
      />
      <ConfirmDialog
        open={bulkDeleteConfirm}
        title={`Archive ${selectedIds.size} Departments`}
        message={`Archive ${selectedIds.size} selected departments? Departments with transactions will be archived instead of deleted.`}
        onConfirm={handleBulkArchive}
        onCancel={() => setBulkDeleteConfirm(false)}
      />

      <PasswordConfirmGate />
    </div>
  );
}
