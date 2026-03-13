import { useState, useEffect, useMemo } from 'react';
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';

interface Department {
  id: number;
  name: string;
  code: string;
  description?: string;
  is_active: boolean;
  transaction_count?: number;
  created_at?: string;
  updated_at?: string;
}
interface DeptForm { name: string; code: string; description: string; }
interface IssuedMaterial {
  material_id: number; material_name: string; material_sku: string;
  unit: string; total_issued: number; transaction_count: number; last_issued: string;
}
interface DeptRecentTxn {
  id: string; quantity: number; created_at: string;
  material_name?: string; material_sku?: string; unit?: string;
  performer_name?: string; performer_email?: string;
}
interface DeptDetails {
  id: number; name: string; code: string; description?: string;
  is_active: boolean; transaction_count: number;
  issued_materials: IssuedMaterial[];
  recent_transactions: DeptRecentTxn[];
}

export default function DepartmentList() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<Department | null>(null);
  const [form, setForm] = useState<DeptForm>({ name: '', code: '', description: '' });
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [viewId, setViewId] = useState<number | null>(null);
  const [viewDept, setViewDept] = useState<DeptDetails | null>(null);
  const [viewLoading, setViewLoading] = useState(false);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();

  const handleSort = (field: string) => {
    if (sortBy === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortBy(field); setSortDir('asc'); }
  };

  const fetchDepartments = async () => {
    setLoading(true);
    try {
      const res = await api.get('/departments', { params: { limit: 200, show_archived: showArchived ? 'true' : undefined } });
      setDepartments(res.data.data || res.data);
    } catch {
      enqueueSnackbar('Failed to load departments', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDepartments(); }, [showArchived]);

  useEffect(() => {
    if (!viewId) { setViewDept(null); return; }
    setViewLoading(true);
    api.get(`/departments/${viewId}/details`)
      .then(r => setViewDept(r.data))
      .catch(() => { enqueueSnackbar('Failed to load department details', { variant: 'error' }); setViewId(null); })
      .finally(() => setViewLoading(false));
  }, [viewId]);

  const filtered = useMemo(() => {
    let result = departments;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(d =>
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        (d.description && d.description.toLowerCase().includes(q))
      );
    }
    return [...result].sort((a, b) => {
      const aVal = (a as any)[sortBy] ?? '';
      const bVal = (b as any)[sortBy] ?? '';
      const cmp = typeof aVal === 'number' ? aVal - bVal : String(aVal).localeCompare(String(bVal));
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [departments, search, sortBy, sortDir]);

  const openDialog = (item: Department | null = null) => {
    setEditItem(item);
    setForm(item
      ? { name: item.name, code: item.code, description: item.description || '' }
      : { name: '', code: '', description: '' }
    );
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.code.trim()) {
      enqueueSnackbar('Name and code are required', { variant: 'warning' });
      return;
    }
    if (!await confirm()) return;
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
    if (!await confirm()) return;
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
    if (!await confirm()) return;
    try {
      await api.put(`/departments/${id}/restore`);
      enqueueSnackbar('Department restored', { variant: 'success' });
      fetchDepartments();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(e.response?.data?.error || 'Restore failed', { variant: 'error' });
    }
  };

  const toggleAll = () => {
    if (selectedIds.size === filtered.length && filtered.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map(d => d.id)));
  };
  const toggleOne = (id: number) => setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const handleBulkArchive = async () => {
    if (!await confirm()) return;
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map(id => api.patch(`/departments/${id}`)));
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) enqueueSnackbar(`${ids.length - failed} archived, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} departments archived`, { variant: 'success' });
    setSelectedIds(new Set()); setBulkDeleteConfirm(false); fetchDepartments();
  };

  return (
    <div>
      <PageHeader
        title="Departments"
        subtitle="Manage departments for tracking material issuance destinations"
        action={hasRole('admin', 'manager') ? (
          <Button onClick={() => openDialog()}>
            <Plus className="size-4" /> Add Department
          </Button>
        ) : undefined}
      />

      <Card className="p-4 mb-4">
        <div className="flex items-end gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search departments..."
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

      {selectedIds.size > 0 && hasRole('admin') && (
        <div className="mb-3 flex items-center gap-3 px-4 py-2.5 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded-xl text-sm">
          <span className="font-medium text-error-700 dark:text-error-400">{selectedIds.size} selected</span>
          <Button variant="destructive" size="sm" onClick={() => setBulkDeleteConfirm(true)}>
            <Trash2 className="size-3.5" /> Deactivate Selected
          </Button>
          <button onClick={() => setSelectedIds(new Set())} className="ml-auto text-xs text-error-600 dark:text-error-400 hover:underline">Clear</button>
        </div>
      )}

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt">
            <tr className="border-b border-border">
              <th className="w-10 px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.size === filtered.length && filtered.length > 0} onChange={toggleAll} /></th>
              <SortableHeader label="Name" field="name" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <SortableHeader label="Code" field="code" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <th className="text-left px-4 py-3 font-semibold">Description</th>
              <SortableHeader label="Issues" field="transaction_count" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} textAlign="center" />
              <SortableHeader label="Status" field="is_active" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <th className="text-right px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && <TableSkeleton columns={hasRole('admin', 'manager') ? 7 : 6} />}
            {!loading && filtered.map(dept => (
              <tr key={dept.id} className={cn('border-b border-border/50 hover:bg-surface-alt/50', selectedIds.has(dept.id) && 'bg-primary-50/50 dark:bg-primary-500/5')}>
                <td className="px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.has(dept.id)} onChange={() => toggleOne(dept.id)} /></td>
                <td className="px-4 py-3 font-medium">{dept.name}</td>
                <td className="px-4 py-3">
                  <span className="font-mono text-xs bg-surface-alt px-2 py-0.5 rounded">{dept.code}</span>
                </td>
                <td className="px-4 py-3 text-muted-foreground">{dept.description || '—'}</td>
                <td className="px-4 py-3 text-center">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-surface-alt text-xs font-medium">
                    {dept.transaction_count ?? 0}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {dept.is_active
                    ? <Badge variant="success">Active</Badge>
                    : <Badge variant="secondary">Inactive</Badge>
                  }
                </td>
                {hasRole('admin', 'manager') && (
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon-sm" onClick={() => setViewId(dept.id)} title="View details">
                        <Eye className="size-4" />
                      </Button>
                      <Button variant="ghost" size="icon-sm" onClick={() => openDialog(dept)} title="Edit">
                        <SquarePen className="size-4" />
                      </Button>
                      {showArchived && !dept.is_active && (
                        <Button variant="ghost" size="icon-sm" onClick={() => handleRestore(dept.id)} className="text-success-500" title="Restore">
                          <CheckCircle className="size-4" />
                        </Button>
                      )}
                      {selectedIds.size === 0 && hasRole('admin') && (
                        <Button variant="ghost" size="icon-sm" onClick={() => setDeleteId(dept.id)} className="text-error-500" title="Deactivate">
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {!loading && filtered.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">No departments found</td></tr>
            )}
          </tbody>
        </table>
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editItem ? 'Edit Department' : 'New Department'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name *</Label>
              <Input
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Information Technology"
              />
            </div>
            <div>
              <Label>Code *</Label>
              <Input
                value={form.code}
                onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="e.g. IT"
                maxLength={50}
                className="font-mono"
              />
              <p className="text-xs text-muted-foreground mt-1">Short unique identifier (auto-uppercased)</p>
            </div>
            <div>
              <Label>Description</Label>
              <textarea
                rows={3}
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm resize-none"
              />
            </div>
            {editItem && (
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="dept-active"
                  checked={(form as DeptForm & { is_active?: boolean }).is_active ?? editItem.is_active}
                  onChange={e => setForm({ ...form, ...(e.target.checked ? { is_active: true } : { is_active: false }) })}
                  className="rounded"
                />
                <Label htmlFor="dept-active" className="text-sm">Active</Label>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={!form.name || !form.code}
            >
              {editItem ? 'Update Department' : 'Create Department'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        title="Archive Department"
        message="Are you sure? Departments with linked transactions cannot be archived. They will be archived instead."
        onConfirm={handleArchive}
        onCancel={() => setDeleteId(null)}
      />
      <ConfirmDialog
        open={bulkDeleteConfirm}
        title={`Archive ${selectedIds.size} Departments`}
        message={`Archive ${selectedIds.size} selected departments? Departments with transactions will be archived instead of deleted.`}
        onConfirm={handleBulkArchive}
        onCancel={() => setBulkDeleteConfirm(false)}
      />

      {/* Department View Modal */}
      <Dialog open={!!viewId && !!viewDept} onOpenChange={(open) => { if (!open) setViewId(null); }}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{viewDept?.name || 'Department Details'}</DialogTitle>
            <p className="text-xs text-muted-foreground">Code: {viewDept?.code}</p>
          </DialogHeader>

          {viewLoading && (
            <div className="p-8 text-center text-muted-foreground text-sm">Loading details...</div>
          )}

          {!viewLoading && viewDept && (
            <div className="space-y-5 text-sm">
              {/* Header stats */}
              <div className="flex items-center gap-3 flex-wrap">
                {viewDept.is_active
                  ? <Badge variant="success">Active</Badge>
                  : <Badge variant="secondary">Inactive</Badge>
                }
                <span className="text-muted-foreground">{viewDept.transaction_count} total issue(s)</span>
                {viewDept.description && <span className="text-muted-foreground">{viewDept.description}</span>}
              </div>

              {/* Issued Materials */}
              <div>
                <h3 className="font-semibold mb-2">Materials Issued to this Department</h3>
                {viewDept.issued_materials.length === 0 ? (
                  <p className="text-muted-foreground">No materials have been issued to this department yet.</p>
                ) : (
                  <Card className="overflow-hidden p-0">
                    <table className="w-full text-xs">
                      <thead className="bg-surface-alt">
                        <tr className="border-b border-border">
                          <th className="text-left px-3 py-2 font-semibold">Material</th>
                          <th className="text-left px-3 py-2 font-semibold">SKU</th>
                          <th className="text-right px-3 py-2 font-semibold">Total Issued</th>
                          <th className="text-right px-3 py-2 font-semibold">Transactions</th>
                          <th className="text-right px-3 py-2 font-semibold">Last Issued</th>
                        </tr>
                      </thead>
                      <tbody>
                        {viewDept.issued_materials.map((m, i) => (
                          <tr key={i} className="border-b border-border/50 hover:bg-surface-alt/50">
                            <td className="px-3 py-2 font-medium">{m.material_name || '—'}</td>
                            <td className="px-3 py-2 font-mono text-muted-foreground">{m.material_sku}</td>
                            <td className="px-3 py-2 text-right">{m.total_issued} {m.unit}</td>
                            <td className="px-3 py-2 text-right">{m.transaction_count}</td>
                            <td className="px-3 py-2 text-right text-muted-foreground">{m.last_issued ? new Date(m.last_issued).toLocaleDateString() : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </Card>
                )}
              </div>

              {/* Recent Transactions */}
              {viewDept.recent_transactions.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-2">Recent Issue Transactions (last 20)</h3>
                  <Card className="overflow-hidden p-0">
                    <table className="w-full text-xs">
                      <thead className="bg-surface-alt">
                        <tr className="border-b border-border">
                          <th className="text-left px-3 py-2 font-semibold">Material</th>
                          <th className="text-right px-3 py-2 font-semibold">Qty</th>
                          <th className="text-left px-3 py-2 font-semibold">Performed By</th>
                          <th className="text-right px-3 py-2 font-semibold">Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {viewDept.recent_transactions.map(t => (
                          <tr key={t.id} className="border-b border-border/50 hover:bg-surface-alt/50">
                            <td className="px-3 py-2">{t.material_name || '—'}</td>
                            <td className="px-3 py-2 text-right">{t.quantity} {t.unit}</td>
                            <td className="px-3 py-2">{t.performer_name || t.performer_email || '—'}</td>
                            <td className="px-3 py-2 text-right text-muted-foreground">{new Date(t.created_at).toLocaleDateString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </Card>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
      <PasswordConfirmGate />
    </div>
  );
}
