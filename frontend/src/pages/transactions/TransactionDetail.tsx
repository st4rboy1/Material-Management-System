import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { ArrowLeft } from 'lucide-react';
import api from '../../services/api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

const typeBadgeVariant: Record<string, 'success' | 'destructive' | 'info' | 'purple' | 'warning'> = {
  purchase: 'success',
  issue: 'destructive',
  return: 'info',
  transfer: 'purple',
  adjustment: 'warning',
};

interface Transaction {
  id: string; reference_number?: string; material_name: string; material_sku: string;
  type: string; quantity: number; previous_quantity: number; new_quantity: number;
  total_price?: number; performed_by_name: string; created_at: string;
  notes?: string; from_warehouse_name?: string; to_warehouse_name?: string; unit_price?: number;
  department_id?: number; department_name?: string; department_code?: string;
}

export default function TransactionDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api.get(`/transactions/${id}`)
      .then(r => setTransaction(r.data))
      .catch(() => {
        enqueueSnackbar('Transaction not found', { variant: 'error' });
        navigate('/transactions');
      })
      .finally(() => setLoading(false));
  }, [id, enqueueSnackbar, navigate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-muted border-t-primary-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!transaction) return null;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate('/transactions')}>
          <ArrowLeft className="size-4" /> Back to Transactions
        </Button>
      </div>

      <div>
        <h1 className="text-2xl font-semibold">{transaction.material_name}</h1>
        <p className="text-sm text-muted-foreground mt-1">{transaction.reference_number || 'No reference number'}</p>
      </div>

      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap gap-3">
          <Badge variant={typeBadgeVariant[transaction.type] || 'secondary'}>{transaction.type}</Badge>
          <Badge variant="outline">SKU: {transaction.material_sku}</Badge>
        </div>

        <div className="grid grid-cols-3 gap-4 text-sm">
          <div><p className="text-xs text-muted-foreground">Quantity</p><p className="font-medium text-lg">{transaction.quantity}</p></div>
          <div><p className="text-xs text-muted-foreground">Previous Stock</p><p className="font-medium text-lg">{transaction.previous_quantity}</p></div>
          <div><p className="text-xs text-muted-foreground">New Stock</p><p className="font-medium text-lg">{transaction.new_quantity}</p></div>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          {transaction.unit_price != null && (
            <div><p className="text-xs text-muted-foreground">Unit Price</p><p className="font-medium">₱{parseFloat(String(transaction.unit_price)).toFixed(2)}</p></div>
          )}
          <div><p className="text-xs text-muted-foreground">Total Value</p><p className="font-medium">₱{parseFloat(String(transaction.total_price || 0)).toFixed(2)}</p></div>
        </div>

        {(transaction.from_warehouse_name || transaction.to_warehouse_name) && (
          <div className="grid grid-cols-2 gap-4 text-sm">
            {transaction.from_warehouse_name && (
              <div><p className="text-xs text-muted-foreground">From Warehouse</p><p className="font-medium">{transaction.from_warehouse_name}</p></div>
            )}
            {transaction.to_warehouse_name && (
              <div><p className="text-xs text-muted-foreground">To Warehouse</p><p className="font-medium">{transaction.to_warehouse_name}</p></div>
            )}
          </div>
        )}

        {transaction.department_name && (
          <div className="text-sm">
            <p className="text-xs text-muted-foreground">Issued to Department</p>
            <p className="font-medium">
              {transaction.department_name}{' '}
              <span className="font-mono text-xs text-muted-foreground">({transaction.department_code})</span>
            </p>
          </div>
        )}

        <Separator />

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div><p className="text-xs text-muted-foreground">Performed By</p><p className="font-medium">{transaction.performed_by_name}</p></div>
          <div><p className="text-xs text-muted-foreground">Date</p><p className="font-medium">{new Date(transaction.created_at).toLocaleString()}</p></div>
        </div>

        {transaction.notes && (
          <div className="text-sm">
            <p className="text-xs text-muted-foreground mb-1">Notes</p>
            <p className="p-3 rounded-lg bg-surface-alt">{transaction.notes}</p>
          </div>
        )}
      </Card>
    </div>
  );
}
