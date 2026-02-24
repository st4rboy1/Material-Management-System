import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Card, CardContent, Typography, Chip, Grid, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Button, Divider
} from '@mui/material';
import { ArrowBack, CheckCircle, Cancel } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import ConfirmDialog from '../../components/common/ConfirmDialog';

const statusColors: Record<string, 'warning' | 'success' | 'error' | 'info' | 'default'> = {
  pending: 'warning', approved: 'success', rejected: 'error', received: 'info', cancelled: 'default'
};

interface OrderItem {
  id: number;
  material_name: string;
  material_sku: string;
  quantity: number;
  unit_price: string;
  total_price: string;
  received_quantity?: number;
}

interface PurchaseOrder {
  id: number;
  order_number: string;
  status: string;
  supplier_name: string;
  warehouse_name: string;
  expected_delivery?: string;
  created_by_name: string;
  notes?: string;
  total_amount: string;
  items?: OrderItem[];
  approved_by_name?: string;
  approved_at?: string;
}

export default function PurchaseOrderDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [order, setOrder] = useState<PurchaseOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionDialog, setActionDialog] = useState<'approve' | 'reject' | null>(null);

  useEffect(() => {
    api.get(`/purchase-orders/${id}`)
      .then(res => setOrder(res.data))
      .catch(() => enqueueSnackbar('Failed to load order', { variant: 'error' }))
      .finally(() => setLoading(false));
  }, [id, enqueueSnackbar]);

  const handleAction = async () => {
    try {
      if (actionDialog === 'approve') {
        await api.put(`/purchase-orders/${id}/approve`);
        enqueueSnackbar('Order approved & stock updated!', { variant: 'success' });
      } else {
        await api.put(`/purchase-orders/${id}/reject`, { reason: 'Rejected by manager' });
        enqueueSnackbar('Order rejected', { variant: 'info' });
      }
      setActionDialog(null);
      const res = await api.get(`/purchase-orders/${id}`);
      setOrder(res.data);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Action failed', { variant: 'error' });
    }
  };

  if (loading || !order) return null;

  return (
    <Box>
      <PageHeader
        title={`Purchase Order ${order.order_number}`}
        action={<Button startIcon={<ArrowBack />} onClick={() => navigate('/purchase-orders')}>Back</Button>}
      />

      <Grid container spacing={3} mb={3}>
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <Typography variant="h6">Order Details</Typography>
                <Chip label={order.status.toUpperCase()} color={statusColors[order.status]} />
              </Box>
              <Grid container spacing={2}>
                <Grid item xs={6} md={3}>
                  <Typography variant="caption" color="text.secondary">Supplier</Typography>
                  <Typography fontWeight={500}>{order.supplier_name}</Typography>
                </Grid>
                <Grid item xs={6} md={3}>
                  <Typography variant="caption" color="text.secondary">Warehouse</Typography>
                  <Typography fontWeight={500}>{order.warehouse_name}</Typography>
                </Grid>
                <Grid item xs={6} md={3}>
                  <Typography variant="caption" color="text.secondary">Expected Delivery</Typography>
                  <Typography>{order.expected_delivery ? new Date(order.expected_delivery).toLocaleDateString() : '—'}</Typography>
                </Grid>
                <Grid item xs={6} md={3}>
                  <Typography variant="caption" color="text.secondary">Created By</Typography>
                  <Typography>{order.created_by_name}</Typography>
                </Grid>
              </Grid>
              {order.notes && (
                <Box mt={2}>
                  <Typography variant="caption" color="text.secondary">Notes</Typography>
                  <Typography>{order.notes}</Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" mb={2}>Summary</Typography>
              <Typography variant="h4" fontWeight={700} color="primary.main">
                ${parseFloat(order.total_amount).toFixed(2)}
              </Typography>
              <Typography variant="body2" color="text.secondary" mb={2}>
                {order.items?.length || 0} item(s)
              </Typography>
              <Divider sx={{ my: 2 }} />
              {order.status === 'pending' && hasRole('admin', 'manager') && (
                <Box display="flex" gap={1}>
                  <Button fullWidth variant="contained" color="success"
                    startIcon={<CheckCircle />} onClick={() => setActionDialog('approve')}>
                    Approve
                  </Button>
                  <Button fullWidth variant="outlined" color="error"
                    startIcon={<Cancel />} onClick={() => setActionDialog('reject')}>
                    Reject
                  </Button>
                </Box>
              )}
              {order.approved_by_name && (
                <Typography variant="caption" display="block" mt={1} color="text.secondary">
                  {order.status === 'approved' ? 'Approved' : 'Reviewed'} by {order.approved_by_name}
                  {order.approved_at && ` on ${new Date(order.approved_at).toLocaleDateString()}`}
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Items Table */}
      <Card>
        <CardContent>
          <Typography variant="h6" mb={2}>Order Items</Typography>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Material</TableCell>
                  <TableCell>SKU</TableCell>
                  <TableCell align="right">Quantity</TableCell>
                  <TableCell align="right">Unit Price</TableCell>
                  <TableCell align="right">Total</TableCell>
                  <TableCell align="right">Received</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {order.items?.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{item.material_name}</TableCell>
                    <TableCell>{item.material_sku}</TableCell>
                    <TableCell align="right">{item.quantity}</TableCell>
                    <TableCell align="right">${parseFloat(item.unit_price).toFixed(2)}</TableCell>
                    <TableCell align="right">${parseFloat(item.total_price).toFixed(2)}</TableCell>
                    <TableCell align="right">{item.received_quantity || 0}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!actionDialog}
        title={actionDialog === 'approve' ? 'Approve Order' : 'Reject Order'}
        message={actionDialog === 'approve'
          ? 'Approving will add all items to inventory. Continue?'
          : 'Are you sure you want to reject this order?'
        }
        confirmText={actionDialog === 'approve' ? 'Approve' : 'Reject'}
        confirmColor={actionDialog === 'approve' ? 'success' : 'error'}
        onConfirm={handleAction}
        onCancel={() => setActionDialog(null)}
      />
    </Box>
  );
}
