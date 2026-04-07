import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { downloadPurchaseOrderPDF, triggerPrint } from '../../lib/exportUtils';
import { formatDate } from '../../lib/date';
import '../../styles/print.css';
import OrderHeader from './components/OrderHeader';
import OrderItems from './components/OrderItems';

interface OrderItem {
  id: number;
  material_id: number;
  material_name: string;
  material_sku: string;
  quantity: number;
  unit_price: string;
  total_price: string;
  received_quantity?: number;
  purchase_unit?: string | null;
  conversion_factor?: number | null;
  material_unit?: string | null;
}

interface PurchaseOrder {
  id: string;
  order_number: string;
  supplier_name?: string;
  warehouse_name?: string;
  item_count: number;
  total_amount: string;
  status: string;
  created_by_name: string;
  created_at: string;
  notes?: string;
  expected_delivery?: string;
  items?: OrderItem[];
  approved_by_name?: string;
  approved_at?: string;
}

export default function PurchaseOrderPreview() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { hasRole } = useAuth();

  const [order, setOrder] = useState<PurchaseOrder | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;

    api
      .get(`/purchase-orders/${id}`)
      .then((r) => setOrder(r.data))
      .catch(() => {
        enqueueSnackbar('Purchase order not found', { variant: 'error' });
        navigate('/purchase-orders');
      })
      .finally(() => setLoading(false));
  }, [id, enqueueSnackbar, navigate]);

  useEffect(() => {
    document.body.classList.add('po-print-scope', 'po-preview-scope');

    return () => {
      document.body.classList.remove('po-print-scope', 'po-preview-scope');
    };
  }, []);

  const handleClosePreview = () => {
    if (window.opener) {
      window.close();
      return;
    }

    if (id) {
      navigate(`/purchase-orders/${id}`);
      return;
    }

    navigate('/purchase-orders');
  };

  const handlePrint = () => triggerPrint();

  const handleExportPDF = async () => {
    if (!id) return;

    try {
      await downloadPurchaseOrderPDF(id);
    } catch {
      enqueueSnackbar('Failed to export purchase order PDF', { variant: 'error' });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-muted/40">
        <div className="w-8 h-8 border-4 border-muted border-t-primary-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!order) return null;

  return (
    <div className="min-h-screen px-4 py-6 md:px-6 md:py-8">
      <div id="print-area" className="space-y-6">
        <OrderHeader
          order={order}
          onBack={handleClosePreview}
          onPrint={handlePrint}
          onExportPDF={hasRole('admin', 'manager') ? handleExportPDF : undefined}
        >
          <OrderItems items={order.items ?? []} />
        </OrderHeader>

        <div className="hidden print:block text-center text-xs text-muted-foreground border-t border-border pt-2 mt-8">
          Printed from Material Management System · {order.order_number} ·{' '}
          {formatDate(order.created_at, 'en-PH', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </div>
      </div>
    </div>
  );
}
