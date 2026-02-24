import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Button, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Paper, Chip, TablePagination, MenuItem,
  Select, FormControl, InputLabel, IconButton, SelectChangeEvent
} from '@mui/material';
import { Add, Visibility } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';

const statusColors: Record<string, 'warning' | 'success' | 'error' | 'info' | 'default'> = {
  pending: 'warning', approved: 'success', rejected: 'error', received: 'info', cancelled: 'default'
};

interface PurchaseOrder {
  id: number;
  order_number: string;
  supplier_name?: string;
  warehouse_name?: string;
  item_count: number;
  total_amount: string;
  status: string;
  created_by_name: string;
  created_at: string;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
}

export default function PurchaseOrderList() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 20 });
  const [statusFilter, setStatusFilter] = useState('');
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const navigate = useNavigate();

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = {
        page: pagination.page, limit: pagination.limit,
        ...(statusFilter && { status: statusFilter }),
      };
      const res = await api.get('/purchase-orders', { params });
      setOrders(res.data.data);
      setPagination(prev => ({ ...prev, total: res.data.pagination.total }));
    } catch {
      enqueueSnackbar('Failed to load purchase orders', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, statusFilter, enqueueSnackbar]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  return (
    <Box>
      <PageHeader
        title="Purchase Orders" subtitle={`${pagination.total} orders`} loading={loading}
        action={hasRole('admin', 'manager') ? (
          <Button startIcon={<Add />} variant="contained" onClick={() => navigate('/purchase-orders/new')}>
            New Order
          </Button>
        ) : undefined}
      />

      <Paper sx={{ p: 2, mb: 2 }}>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Status</InputLabel>
          <Select value={statusFilter} label="Status"
            onChange={(e: SelectChangeEvent) => { setStatusFilter(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}>
            <MenuItem value="">All</MenuItem>
            <MenuItem value="pending">Pending</MenuItem>
            <MenuItem value="approved">Approved</MenuItem>
            <MenuItem value="rejected">Rejected</MenuItem>
            <MenuItem value="received">Received</MenuItem>
            <MenuItem value="cancelled">Cancelled</MenuItem>
          </Select>
        </FormControl>
      </Paper>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Order #</TableCell>
              <TableCell>Supplier</TableCell>
              <TableCell>Warehouse</TableCell>
              <TableCell>Items</TableCell>
              <TableCell align="right">Total</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Created By</TableCell>
              <TableCell>Date</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {orders.map((po) => (
              <TableRow key={po.id} hover>
                <TableCell sx={{ fontWeight: 600 }}>{po.order_number}</TableCell>
                <TableCell>{po.supplier_name || '—'}</TableCell>
                <TableCell>{po.warehouse_name || '—'}</TableCell>
                <TableCell><Chip label={po.item_count} size="small" /></TableCell>
                <TableCell align="right">${parseFloat(po.total_amount).toFixed(2)}</TableCell>
                <TableCell>
                  <Chip label={po.status} size="small" color={statusColors[po.status] || 'default'} />
                </TableCell>
                <TableCell>{po.created_by_name}</TableCell>
                <TableCell>{new Date(po.created_at).toLocaleDateString()}</TableCell>
                <TableCell align="right">
                  <IconButton size="small" onClick={() => navigate(`/purchase-orders/${po.id}`)}>
                    <Visibility fontSize="small" />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <TablePagination
          component="div" count={pagination.total}
          page={pagination.page - 1} rowsPerPage={pagination.limit}
          onPageChange={(_, p) => setPagination(prev => ({ ...prev, page: p + 1 }))}
          onRowsPerPageChange={(e) => setPagination(prev => ({ ...prev, limit: parseInt(e.target.value), page: 1 }))}
          rowsPerPageOptions={[10, 20, 50]}
        />
      </TableContainer>
    </Box>
  );
}
