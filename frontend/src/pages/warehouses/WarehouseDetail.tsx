import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { ArrowLeft, Edit2, Package, AlertCircle, MapPin, Plus } from 'lucide-react';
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
import api from '../../services/api';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';

interface Material {
  id: number;
  material_id: number;
  stock_id?: number;
  name: string;
  sku: string;
  warehouse_location: string;
  category_name: string;
  quantity: number;
  unit: string;
  is_low_stock: boolean;
  sub_warehouse_name?: string | null;
}

interface SubWarehouse {
  id: number;
  name: string;
  code: string;
}

interface Warehouse {
  id: number;
  name: string;
  code: string;
  warehouse_type?: 'building' | 'subwarehouse';
  parent_warehouse_id?: number | null;
  parent_warehouse_name?: string | null;
  address: string;
  city: string;
  state: string;
  country: string;
  capacity: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface WarehouseDetails extends Warehouse {
  sub_warehouses?: SubWarehouse[];
  materials: Material[];
  total_items: number;
  low_stock_count: number;
}

const normalizeWarehouseDetails = (raw: Record<string, unknown>): WarehouseDetails => ({
  id: Number(raw.id),
  name: String(raw.name || ''),
  code: String(raw.code || ''),
  warehouse_type:
    raw.warehouse_type === 'subwarehouse' || raw.warehouse_type === 'building'
      ? raw.warehouse_type
      : 'building',
  parent_warehouse_id: raw.parent_warehouse_id == null ? null : Number(raw.parent_warehouse_id),
  parent_warehouse_name:
    raw.parent_warehouse_name == null ? null : String(raw.parent_warehouse_name),
  address: String(raw.address || ''),
  city: String(raw.city || ''),
  state: String(raw.state || ''),
  country: String(raw.country || ''),
  capacity: raw.capacity == null ? null : Number(raw.capacity),
  is_active: Boolean(raw.is_active ?? raw.isActive),
  created_at: String(raw.created_at ?? raw.createdAt ?? ''),
  updated_at: String(raw.updated_at ?? raw.updatedAt ?? ''),
  sub_warehouses: Array.isArray(raw.sub_warehouses) ? (raw.sub_warehouses as SubWarehouse[]) : [],
  materials: Array.isArray(raw.materials)
    ? (raw.materials as Record<string, unknown>[]).map((m) => {
        const materialId = Number(m.material_id ?? m.id ?? 0);
        const stockId = Number(m.id ?? 0);
        return {
          id: stockId,
          stock_id: stockId,
          material_id: materialId,
          name: String(m.name ?? ''),
          sku: String(m.sku ?? ''),
          warehouse_location: String(m.warehouse_location ?? ''),
          category_name: String(m.category_name ?? ''),
          quantity: Number(m.quantity ?? 0),
          unit: String(m.unit ?? ''),
          is_low_stock: Boolean(m.is_low_stock),
          sub_warehouse_name: m.sub_warehouse_name == null ? null : String(m.sub_warehouse_name),
        };
      })
    : [],
  total_items: Number(raw.total_items ?? 0),
  low_stock_count: Number(raw.low_stock_count ?? 0),
});

const formatDateLabel = (value: string) => {
  if (!value) return 'Not available';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not available';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

interface WarehouseForm {
  name: string;
  code: string;
  parent_warehouse_id: string;
  address: string;
  city: string;
  state: string;
  country: string;
  capacity: string;
}

export default function WarehouseDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const [warehouse, setWarehouse] = useState<WarehouseDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [warehouseOptions, setWarehouseOptions] = useState<Warehouse[]>([]);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [createRoomDialogOpen, setCreateRoomDialogOpen] = useState(false);
  const [editForm, setEditForm] = useState<WarehouseForm>({
    name: '',
    code: '',
    parent_warehouse_id: '',
    address: '',
    city: '',
    state: '',
    country: 'Philippines',
    capacity: '',
  });
  const [roomForm, setRoomForm] = useState<WarehouseForm>({
    name: '',
    code: '',
    parent_warehouse_id: '',
    address: '',
    city: '',
    state: '',
    country: 'Philippines',
    capacity: '',
  });
  const [editLoading, setEditLoading] = useState(false);

  useEffect(() => {
    api
      .get('/warehouses')
      .then((res) => setWarehouseOptions((res.data || []) as Warehouse[]))
      .catch(() => {});

    if (id) {
      api
        .get(`/warehouses/${id}/materials`)
        .then((res) => {
          const payload = (res.data.data || res.data) as Record<string, unknown>;
          setWarehouse(normalizeWarehouseDetails(payload));
        })
        .catch(() => {
          enqueueSnackbar('Failed to load warehouse', { variant: 'error' });
          navigate('/warehouses');
        })
        .finally(() => setLoading(false));
    }
  }, [id, navigate, enqueueSnackbar]);

  const handleEditOpen = () => {
    if (warehouse) {
      setEditForm({
        name: warehouse.name,
        code: warehouse.code,
        parent_warehouse_id: warehouse.parent_warehouse_id
          ? String(warehouse.parent_warehouse_id)
          : '',
        address: warehouse.address,
        city: warehouse.city,
        state: warehouse.state,
        country: warehouse.country,
        capacity: warehouse.capacity ? String(warehouse.capacity) : '',
      });
      setEditDialogOpen(true);
    }
  };

  const handleAddRoomOpen = () => {
    if (!warehouse) return;
    if (warehouse.warehouse_type === 'subwarehouse') {
      enqueueSnackbar('Only buildings can have child rooms.', { variant: 'warning' });
      return;
    }
    setRoomForm({
      name: '',
      code: '',
      parent_warehouse_id: String(warehouse.id),
      address: warehouse.address || '',
      city: warehouse.city || '',
      state: warehouse.state || '',
      country: warehouse.country || 'Philippines',
      capacity: '',
    });
    setCreateRoomDialogOpen(true);
  };

  const handleEditSave = async () => {
    if (!(await confirm())) return;
    setEditLoading(true);
    try {
      const payload: any = { ...editForm };
      payload.parent_warehouse_id = payload.parent_warehouse_id
        ? parseInt(payload.parent_warehouse_id, 10)
        : null;
      if (payload.capacity) payload.capacity = parseInt(payload.capacity);
      else delete payload.capacity;

      await api.put(`/warehouses/${id}`, payload);
      enqueueSnackbar('Warehouse updated', { variant: 'success' });
      setEditDialogOpen(false);
      // Refresh the page
      api
        .get(`/warehouses/${id}/materials`)
        .then((res) => {
          const payload = (res.data.data || res.data) as Record<string, unknown>;
          setWarehouse(normalizeWarehouseDetails(payload));
        })
        .catch(() => enqueueSnackbar('Failed to refresh warehouse', { variant: 'error' }));
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Failed to update warehouse', {
        variant: 'error',
      });
    } finally {
      setEditLoading(false);
    }
  };

  const handleCreateRoom = async () => {
    if (!(await confirm())) return;
    setEditLoading(true);
    try {
      const payload: any = {
        name: roomForm.name,
        code: roomForm.code,
        parent_warehouse_id: parseInt(roomForm.parent_warehouse_id, 10),
        address: roomForm.address,
        city: roomForm.city,
        state: roomForm.state,
        country: roomForm.country,
      };
      if (roomForm.capacity) payload.capacity = parseInt(roomForm.capacity, 10);

      await api.post('/warehouses', payload);
      enqueueSnackbar('Room created', { variant: 'success' });
      setCreateRoomDialogOpen(false);

      const [warehouseRes, optionsRes] = await Promise.all([
        api.get(`/warehouses/${id}/materials`),
        api.get('/warehouses'),
      ]);
      const payloadData = (warehouseRes.data.data || warehouseRes.data) as Record<string, unknown>;
      setWarehouse(normalizeWarehouseDetails(payloadData));
      setWarehouseOptions((optionsRes.data || []) as Warehouse[]);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Failed to create room', {
        variant: 'error',
      });
    } finally {
      setEditLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!warehouse) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-destructive">Warehouse not found</div>
      </div>
    );
  }

  const statusColor = warehouse.is_active
    ? 'text-success-600 dark:text-success-400'
    : 'text-muted-foreground';
  const statusBg = warehouse.is_active ? 'bg-success-50 dark:bg-success-500/10' : 'bg-muted/50';
  const capacityPercent = warehouse.capacity
    ? (warehouse.total_items / warehouse.capacity) * 100
    : null;
  const parentWarehouseOptions = warehouseOptions.filter(
    (w) =>
      w.is_active &&
      w.warehouse_type === 'building' &&
      (!warehouse || Number(w.id) !== Number(warehouse.id)),
  );

  return (
    <div className="min-h-screen bg-background dark:bg-background">
      {/* Header */}
      <div className="sticky top-0 z-50 border-b border-border bg-surface/80 dark:bg-surface/80 backdrop-blur-md shadow-sm">
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/warehouses')}
              className="h-8 w-8 p-0 hover:bg-muted text-foreground"
              aria-label="Go back"
            >
              <ArrowLeft size={16} />
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                {warehouse.name}{' '}
                <span className="text-sm font-semibold bg-primary/10 dark:bg-primary/20 text-primary-600 dark:text-primary-400 px-2.5 py-0.5 rounded-full">
                  {warehouse.code}
                </span>
              </h1>
              <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
                <MapPin size={14} aria-hidden="true" /> {warehouse.city}, {warehouse.state}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {warehouse.warehouse_type !== 'subwarehouse' && (
              <Button variant="secondary" size="sm" onClick={handleAddRoomOpen} className="gap-2">
                <Plus size={14} />
                Add Room
              </Button>
            )}
            <Button variant="default" size="sm" onClick={handleEditOpen} className="gap-2">
              <Edit2 size={14} />
              Edit
            </Button>
          </div>
        </div>
      </div>

      {/* Main content - 3 column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-6 max-w-7xl mx-auto">
        {/* Main content area (2 columns) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Status banner */}
          {!warehouse.is_active && (
            <div className="p-4 bg-warning-50 dark:bg-warning-500/10 border border-warning-200 dark:border-warning-500/30 rounded-lg flex gap-3">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-warning-600 dark:text-warning-400" />
              <div>
                <p className="font-medium text-warning-900 dark:text-warning-200">
                  Inactive Warehouse
                </p>
                <p className="text-sm text-warning-800 dark:text-warning-300 mt-0.5">
                  This warehouse is archived and cannot receive new materials.
                </p>
              </div>
            </div>
          )}

          {/* Location & Details card */}
          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5 space-y-4">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                Address
              </p>
              <p className="text-foreground leading-relaxed">{warehouse.address}</p>
              <p className="text-sm text-muted-foreground mt-2">
                {warehouse.city}, {warehouse.state} • {warehouse.country}
              </p>
            </div>
          </div>

          {/* Capacity card */}
          {warehouse.capacity && (
            <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5">
              <h2 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide">
                Capacity Utilization
              </h2>
              <div className="space-y-3">
                <div className="flex items-end justify-between mb-2">
                  <div>
                    <p className="text-sm text-muted-foreground">Used / Total</p>
                    <p className="text-lg font-bold text-foreground">
                      {warehouse.total_items} / {warehouse.capacity} units
                    </p>
                  </div>
                  <p
                    className={`text-2xl font-bold ${capacityPercent! > 80 ? 'text-destructive' : capacityPercent! > 60 ? 'text-warning-600' : 'text-success-600'}`}
                  >
                    {capacityPercent?.toFixed(1)}%
                  </p>
                </div>
                <div className="w-full bg-muted/30 dark:bg-muted/10 rounded-full h-3 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      capacityPercent! > 80
                        ? 'bg-destructive'
                        : capacityPercent! > 60
                          ? 'bg-warning-500'
                          : 'bg-success-600'
                    }`}
                    style={{ width: `${Math.min(capacityPercent || 0, 100)}%` }}
                    role="progressbar"
                    aria-valuenow={Math.round(capacityPercent || 0)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`Warehouse capacity utilization: ${capacityPercent?.toFixed(1) || 0}%`}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Materials table */}
          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg overflow-hidden">
            <div className="border-b border-border p-5 bg-muted/30 dark:bg-muted/10">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Materials in Warehouse ({warehouse.materials.length})
              </h2>
            </div>

            {warehouse.materials.length === 0 ? (
              <div className="p-12 text-center">
                <Package
                  className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3"
                  aria-hidden="true"
                />
                <p className="text-muted-foreground">No materials in this warehouse</p>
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
                        Location
                      </th>
                      <th className="text-left px-5 py-3 font-semibold text-muted-foreground">
                        Category
                      </th>
                      <th className="text-right px-5 py-3 font-semibold text-muted-foreground">
                        Stock
                      </th>
                      <th className="text-center px-5 py-3 font-semibold text-muted-foreground">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {warehouse.materials.map((mat, idx) => (
                      <tr
                        key={`${mat.stock_id ?? mat.id}-${mat.material_id}-${idx}`}
                        className="border-b border-border hover:bg-muted/30 dark:hover:bg-muted/10 transition-colors cursor-pointer"
                        onClick={() => navigate(`/materials/${mat.material_id}`)}
                      >
                        <td className="px-5 py-4 font-medium text-foreground">{mat.name}</td>
                        <td className="px-5 py-4 text-muted-foreground">{mat.sku}</td>
                        <td className="px-5 py-4 text-sm text-muted-foreground">
                          {mat.warehouse_location}
                        </td>
                        <td className="px-5 py-4 text-muted-foreground">{mat.category_name}</td>
                        <td className="text-right px-5 py-4">
                          <span className={mat.is_low_stock ? 'text-destructive font-medium' : ''}>
                            {mat.quantity} {mat.unit}
                          </span>
                        </td>
                        <td className="text-center px-5 py-4">
                          <span
                            className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                              mat.is_low_stock
                                ? 'bg-destructive/10 dark:bg-destructive/20 text-destructive'
                                : 'bg-success/10 dark:bg-success/20 text-success-600'
                            }`}
                          >
                            {mat.is_low_stock ? 'Low' : 'OK'}
                          </span>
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
          {/* Warehouse info card */}
          <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5">
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                  Warehouse Code
                </p>
                <p className="text-lg font-bold text-foreground">{warehouse.code}</p>
              </div>

              <hr className="border-border" />

              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                  Type
                </p>
                <p className="text-foreground font-medium">
                  {warehouse.warehouse_type === 'subwarehouse'
                    ? 'Sub-warehouse / Room'
                    : 'Building'}
                </p>
                {warehouse.parent_warehouse_name && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Parent: {warehouse.parent_warehouse_name}
                  </p>
                )}
              </div>

              {(warehouse.sub_warehouses?.length || 0) > 0 && (
                <>
                  <hr className="border-border" />
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                      Child Rooms / Sub-warehouses
                    </p>
                    <div className="space-y-1">
                      {(warehouse.sub_warehouses || []).map((sw) => (
                        <p key={sw.id} className="text-sm text-foreground">
                          {sw.name}{' '}
                          <span className="text-xs text-muted-foreground">({sw.code})</span>
                        </p>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <hr className="border-border" />

              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                  Status
                </p>
                <div
                  className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${statusBg} ${statusColor}`}
                >
                  {warehouse.is_active ? 'Active' : 'Inactive'}
                </div>
              </div>
            </div>
          </div>

          {/* Statistics card */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5 text-center">
              <p className="text-3xl font-bold text-primary-500">{warehouse.total_items}</p>
              <p className="text-xs text-muted-foreground mt-2 uppercase tracking-wide font-medium">
                Total Materials
              </p>
            </div>
            <div className="bg-surface dark:bg-surface/50 border border-border rounded-lg p-5 text-center">
              <p
                className={`text-3xl font-bold ${warehouse.low_stock_count > 0 ? 'text-destructive' : 'text-success-600'}`}
              >
                {warehouse.low_stock_count}
              </p>
              <p className="text-xs text-muted-foreground mt-2 uppercase tracking-wide font-medium">
                Low Stock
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
                  {formatDateLabel(warehouse.created_at)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Updated</p>
                <p className="text-foreground font-medium">
                  {formatDateLabel(warehouse.updated_at)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Warehouse</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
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
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Parent Building (optional)</Label>
                <select
                  value={editForm.parent_warehouse_id}
                  onChange={(e) => {
                    const nextParentId = e.target.value;
                    if (!nextParentId) {
                      setEditForm({ ...editForm, parent_warehouse_id: '' });
                      return;
                    }
                    const parent = parentWarehouseOptions.find(
                      (w) => String(w.id) === nextParentId,
                    );
                    if (!parent) {
                      setEditForm({ ...editForm, parent_warehouse_id: nextParentId });
                      return;
                    }
                    setEditForm({
                      ...editForm,
                      parent_warehouse_id: nextParentId,
                      address: parent.address || '',
                      city: parent.city || '',
                      state: parent.state || '',
                      country: parent.country || 'Philippines',
                    });
                  }}
                  aria-label="Select parent building"
                  className="mt-1 w-full px-3 py-2 rounded-md border border-border bg-surface"
                >
                  <option value="">No parent (Building)</option>
                  {parentWarehouseOptions.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.code})
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {editForm.parent_warehouse_id ? 'Type: Sub-room' : 'Type: Building'}
                </p>
              </div>
              <div>
                <Label>Current Mode</Label>
                <Input
                  className="mt-1"
                  value={editForm.parent_warehouse_id ? 'Sub-room / child warehouse' : 'Building'}
                  disabled
                />
              </div>
            </div>
            <div>
              <Label>Address</Label>
              <Input
                value={editForm.address}
                onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                className="mt-1"
                disabled={!!editForm.parent_warehouse_id}
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>City</Label>
                <Input
                  value={editForm.city}
                  onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                  className="mt-1"
                  disabled={!!editForm.parent_warehouse_id}
                />
              </div>
              <div>
                <Label>State</Label>
                <Input
                  value={editForm.state}
                  onChange={(e) => setEditForm({ ...editForm, state: e.target.value })}
                  className="mt-1"
                  disabled={!!editForm.parent_warehouse_id}
                />
              </div>
              <div>
                <Label>Country</Label>
                <Input
                  value={editForm.country}
                  onChange={(e) => setEditForm({ ...editForm, country: e.target.value })}
                  className="mt-1"
                  disabled={!!editForm.parent_warehouse_id}
                />
              </div>
            </div>
            <div>
              <Label>Capacity (units)</Label>
              <Input
                type="number"
                value={editForm.capacity}
                onChange={(e) => setEditForm({ ...editForm, capacity: e.target.value })}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleEditSave}
              disabled={!editForm.name || !editForm.code || editLoading}
            >
              {editLoading ? 'Saving...' : 'Update'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createRoomDialogOpen} onOpenChange={setCreateRoomDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Room Under {warehouse.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Room Name *</Label>
                <Input
                  value={roomForm.name}
                  onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Room Code *</Label>
                <Input
                  value={roomForm.code}
                  onChange={(e) => setRoomForm({ ...roomForm, code: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>
            <div>
              <Label>Parent Warehouse</Label>
              <Input value={`${warehouse.name} (${warehouse.code})`} className="mt-1" disabled />
            </div>
            <div>
              <Label>Address</Label>
              <Input
                value={roomForm.address}
                onChange={(e) => setRoomForm({ ...roomForm, address: e.target.value })}
                className="mt-1"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>City</Label>
                <Input
                  value={roomForm.city}
                  onChange={(e) => setRoomForm({ ...roomForm, city: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>State</Label>
                <Input
                  value={roomForm.state}
                  onChange={(e) => setRoomForm({ ...roomForm, state: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Country</Label>
                <Input
                  value={roomForm.country}
                  onChange={(e) => setRoomForm({ ...roomForm, country: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>
            <div>
              <Label>Capacity (units)</Label>
              <Input
                type="number"
                min={0}
                value={roomForm.capacity}
                onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateRoomDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateRoom}
              disabled={!roomForm.name || !roomForm.code || editLoading}
            >
              {editLoading ? 'Saving...' : 'Create Room'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <PasswordConfirmGate />
    </div>
  );
}
