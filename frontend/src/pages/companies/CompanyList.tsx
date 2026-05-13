import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { Plus, SquarePen, Trash2, Search, CheckCircle, Eye } from 'lucide-react';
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
  DialogFooter,
} from '@/components/ui/dialog';

interface Company {
  id: number;
  name: string;
  code: string;
  description?: string;
  is_active: boolean;
  department_count?: number;
  employee_count?: number;
}

interface CompanyForm {
  name: string;
  code: string;
  description: string;
}

export default function CompanyList() {
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const navigate = useNavigate();

  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Company | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Company | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [form, setForm] = useState<CompanyForm>({ name: '', code: '', description: '' });

  const canEdit = hasRole('admin', 'manager');

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/companies', {
        params: { limit: 500, show_archived: showArchived ? 'true' : undefined },
      });
      setCompanies(res.data.data || res.data);
    } catch {
      enqueueSnackbar('Failed to load companies', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [showArchived, enqueueSnackbar]);

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  const filtered = useMemo(() => {
    let result = companies;

    // Filter by active/archived status
    if (!showArchived) {
      result = result.filter((c) => c.is_active !== false);
    } else {
      result = result.filter((c) => c.is_active === false);
    }

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          (c.description && c.description.toLowerCase().includes(q)),
      );
    }

    return [...result].sort((a, b) => {
      const aVal = (a as any)[sortBy] ?? '';
      const bVal = (b as any)[sortBy] ?? '';
      const cmp = typeof aVal === 'number' ? aVal - bVal : String(aVal).localeCompare(String(bVal));
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [companies, search, sortBy, sortDir, showArchived]);

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  const openDialog = (item: Company | null = null) => {
    setEditing(item);
    setForm(
      item
        ? { name: item.name, code: item.code, description: item.description || '' }
        : { name: '', code: '', description: '' },
    );
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.code.trim()) {
      enqueueSnackbar('Name and code are required', { variant: 'warning' });
      return;
    }
    if (!(await confirm())) return;

    try {
      if (editing) {
        await api.put(`/companies/${editing.id}`, form);
        enqueueSnackbar('Company updated', { variant: 'success' });
      } else {
        await api.post('/companies', form);
        enqueueSnackbar('Company created', { variant: 'success' });
      }
      setDialogOpen(false);
      loadCompanies();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(e.response?.data?.error || 'Operation failed', { variant: 'error' });
    }
  };

  const handleArchive = async () => {
    if (!(await confirm())) return;
    try {
      await api.patch(`/companies/${deleteTarget!.id}`);
      enqueueSnackbar('Company archived', { variant: 'success' });
      setDeleteTarget(null);
      loadCompanies();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(e.response?.data?.error || 'Archive failed', { variant: 'error' });
    }
  };

  const handleRestore = async (id: number) => {
    if (!(await confirm())) return;
    try {
      await api.put(`/companies/${id}/restore`);
      enqueueSnackbar('Company restored', { variant: 'success' });
      loadCompanies();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(e.response?.data?.error || 'Restore failed', { variant: 'error' });
    }
  };

  return (
    <div>
      <PageHeader
        title="Companies"
        subtitle="Manage company groups for department and employee hierarchy"
        action={
          canEdit ? (
            <Button onClick={() => openDialog()}>
              <Plus className="size-4" /> Add Company
            </Button>
          ) : undefined
        }
      />

      <Card className="p-4 mb-4">
        <div className="flex items-end gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search companies..."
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
              <th className="text-left px-4 py-3 font-semibold">Description</th>
              <th className="text-left px-4 py-3 font-semibold">Departments</th>
              <th className="text-left px-4 py-3 font-semibold">Employees</th>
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
            {loading && <TableSkeleton columns={7} />}
            {!loading &&
              filtered.map((company) => (
                <tr key={company.id} className="border-b border-border/50 hover:bg-surface-alt/50">
                  <td className="px-4 py-3 font-medium">{company.name}</td>
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs bg-surface-alt px-2 py-0.5 rounded">
                      {company.code}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{company.description || '—'}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {company.department_count ?? 0}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{company.employee_count ?? 0}</td>
                  <td className="px-4 py-3">
                    {company.is_active ? (
                      <Badge variant="success">Active</Badge>
                    ) : (
                      <Badge variant="secondary">Inactive</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => navigate(`/companies/${company.id}`)}
                      title="View"
                    >
                      <Eye className="size-4" />
                    </Button>
                    {canEdit && !showArchived && (
                      <Button variant="ghost" size="icon-sm" onClick={() => openDialog(company)}>
                        <SquarePen className="size-4" />
                      </Button>
                    )}
                    {canEdit && !showArchived && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setDeleteTarget(company)}
                        className="text-error-500"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                    {canEdit && showArchived && !company.is_active && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleRestore(company.id)}
                        className="text-success-500"
                      >
                        <CheckCircle className="size-4" />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                  No companies found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Company' : 'New Company'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Lavie Holdings"
              />
            </div>
            <div>
              <Label>Code *</Label>
              <Input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="e.g. LAVIE"
                className="font-mono"
              />
            </div>
            <div>
              <Label>Description</Label>
              <textarea
                rows={3}
                title="Company description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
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
        open={!!deleteTarget}
        title="Archive Company"
        message={`Archive "${deleteTarget?.name}"?`}
        onConfirm={handleArchive}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={!!restoreId}
        title="Restore Company"
        message="Are you sure you want to restore this company?"
        onConfirm={confirmRestore}
        onCancel={() => setRestoreId(null)}
        confirmText="Restore"
        confirmColor="success"
      />

      <PasswordConfirmGate />
    </div>
  );
}
