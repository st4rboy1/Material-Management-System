import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { ArrowLeft, AlertTriangle, SquarePen } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import MaterialForm from './MaterialForm';

interface MaterialDetail {
  id: number; name: string; sku: string; category_name?: string; supplier_name?: string;
  warehouse_name?: string; warehouse_location?: string; quantity: number | string; unit: string;
  unit_price: string | number; is_low_stock: boolean; is_active?: boolean;
  description?: string; barcode?: string; minimum_stock?: number; maximum_stock?: number;
  reorder_point?: number; category_id?: number; supplier_id?: number; warehouse_id?: number;
  created_at?: string; updated_at?: string;
}

export default function MaterialDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { hasRole } = useAuth();
  const [material, setMaterial] = useState<MaterialDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);

  const fetchMaterial = () => {
    if (!id) return;
    setLoading(true);
    api.get(`/materials/${id}`)
      .then(r => setMaterial(r.data))
      .catch(() => {
        enqueueSnackbar('Material not found', { variant: 'error' });
        navigate('/materials');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchMaterial(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-muted border-t-primary-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!material) return null;

  const totalValue = parseFloat(String(material.quantity)) * parseFloat(String(material.unit_price));

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => navigate('/materials')}>
          <ArrowLeft className="size-4" /> Back to Materials
        </Button>
        {hasRole('admin', 'manager') && (
          <Button size="sm" onClick={() => setFormOpen(true)}>
            <SquarePen className="size-3.5" /> Edit
          </Button>
        )}
      </div>

      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{material.name}</h1>
          <p className="text-sm text-muted-foreground mt-1">SKU: {material.sku}</p>
        </div>
        <div className="flex gap-2">
          {material.is_low_stock && <Badge variant="warning">Low Stock</Badge>}
          {material.is_active === false && <Badge variant="secondary">Archived</Badge>}
        </div>
      </div>

      {material.is_low_stock && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-warning-50 dark:bg-warning-500/10 border border-warning-200 dark:border-warning-500/30 text-warning-700 dark:text-warning-400 text-sm">
          <AlertTriangle className="h-4 w-4 shrink-0" /> Low stock warning — reorder soon
        </div>
      )}

      <Card className="p-6 space-y-5">
        <div className="grid grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Quantity</p>
            <p className="font-semibold text-2xl">{material.quantity} <span className="text-sm font-normal text-muted-foreground">{material.unit}</span></p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Unit Price</p>
            <p className="font-semibold text-2xl">₱{parseFloat(String(material.unit_price)).toFixed(2)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total Value</p>
            <p className="font-semibold text-2xl">₱{isNaN(totalValue) ? '0.00' : totalValue.toFixed(2)}</p>
          </div>
        </div>

        <Separator />

        <div className="grid grid-cols-2 gap-4 text-sm">
          {[
            ['Category', material.category_name],
            ['Supplier', material.supplier_name],
            ['Warehouse', material.warehouse_name],
            ['Location', material.warehouse_location],
            ['Barcode', material.barcode],
            ['Unit', material.unit],
          ].map(([label, val]) => (
            <div key={label as string}>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="font-medium">{val || '—'}</p>
            </div>
          ))}
        </div>

        {(material.minimum_stock != null || material.maximum_stock != null || material.reorder_point != null) && (
          <>
            <Separator />
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div><p className="text-xs text-muted-foreground">Min Stock</p><p>{material.minimum_stock ?? '—'}</p></div>
              <div><p className="text-xs text-muted-foreground">Max Stock</p><p>{material.maximum_stock ?? '—'}</p></div>
              <div><p className="text-xs text-muted-foreground">Reorder Point</p><p>{material.reorder_point ?? '—'}</p></div>
            </div>
          </>
        )}

        {material.description && (
          <div className="text-sm">
            <p className="text-xs text-muted-foreground mb-1">Description</p>
            <p className="p-3 rounded-lg bg-surface-alt">{material.description}</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 text-xs text-muted-foreground">
          {material.created_at && <div>Created: {new Date(material.created_at).toLocaleString()}</div>}
          {material.updated_at && <div>Updated: {new Date(material.updated_at).toLocaleString()}</div>}
        </div>
      </Card>

      {formOpen && (
        <MaterialForm
          id={material.id}
          onClose={() => setFormOpen(false)}
          onSaved={() => { setFormOpen(false); fetchMaterial(); }}
        />
      )}
    </div>
  );
}
