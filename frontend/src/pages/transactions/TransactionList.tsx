import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Button, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Paper, Chip, TablePagination, MenuItem,
  Select, FormControl, InputLabel, SelectChangeEvent
} from '@mui/material';
import { Add, Download } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';

const typeColors: Record<string, 'success' | 'error' | 'info' | 'warning' | 'secondary' | 'default'> = {
  purchase: 'success', issue: 'error', return: 'info', adjustment: 'warning', transfer: 'secondary'
};

interface Transaction {
  id: number;
  reference_number?: string;
  material_name: string;
  material_sku: string;
  type: string;
  quantity: number;
  previous_quantity: number;
  new_quantity: number;
  total_price?: number;
  performed_by_name: string;
  created_at: string;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
}

export default function TransactionList() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 20 });
  const [typeFilter, setTypeFilter] = useState('');
  const { enqueueSnackbar } = useSnackbar();
  const navigate = useNavigate();

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = {
        page: pagination.page, limit: pagination.limit,
        ...(typeFilter && { type: typeFilter }),
      };
      const res = await api.get('/transactions', { params });
      setTransactions(res.data.data);
      setPagination(prev => ({ ...prev, total: res.data.pagination.total }));
    } catch {
      enqueueSnackbar('Failed to load transactions', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, typeFilter, enqueueSnackbar]);

  useEffect(() => { fetchTransactions(); }, [fetchTransactions]);

  return (
    <Box>
      <PageHeader
        title="Transactions" subtitle={`${pagination.total} transactions`} loading={loading}
        action={
          <Box display="flex" gap={1}>
            <Button startIcon={<Download />} variant="outlined" size="small"
              onClick={() => window.open(`${api.defaults.baseURL}/export/transactions/csv`, '_blank')}>
              Export CSV
            </Button>
            <Button startIcon={<Add />} variant="contained" onClick={() => navigate('/transactions/new')}>
              New Transaction
            </Button>
          </Box>
        }
      />

      <Paper sx={{ p: 2, mb: 2 }}>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Type</InputLabel>
          <Select value={typeFilter} label="Type" onChange={(e: SelectChangeEvent) => { setTypeFilter(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}>
            <MenuItem value="">All Types</MenuItem>
            <MenuItem value="purchase">Purchase</MenuItem>
            <MenuItem value="issue">Issue</MenuItem>
            <MenuItem value="return">Return</MenuItem>
            <MenuItem value="adjustment">Adjustment</MenuItem>
            <MenuItem value="transfer">Transfer</MenuItem>
          </Select>
        </FormControl>
      </Paper>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Reference</TableCell>
              <TableCell>Material</TableCell>
              <TableCell>Type</TableCell>
              <TableCell align="right">Quantity</TableCell>
              <TableCell align="right">Prev Qty</TableCell>
              <TableCell align="right">New Qty</TableCell>
              <TableCell align="right">Total Price</TableCell>
              <TableCell>By</TableCell>
              <TableCell>Date</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {transactions.map((txn) => (
              <TableRow key={txn.id} hover>
                <TableCell><Chip label={txn.reference_number || '—'} size="small" variant="outlined" /></TableCell>
                <TableCell>
                  <div style={{ fontWeight: 500 }}>{txn.material_name}</div>
                  <div style={{ fontSize: '0.75rem', color: '#888' }}>{txn.material_sku}</div>
                </TableCell>
                <TableCell><Chip label={txn.type} size="small" color={typeColors[txn.type] || 'default'} /></TableCell>
                <TableCell align="right">{txn.quantity}</TableCell>
                <TableCell align="right">{txn.previous_quantity}</TableCell>
                <TableCell align="right">{txn.new_quantity}</TableCell>
                <TableCell align="right">${parseFloat(String(txn.total_price || 0)).toFixed(2)}</TableCell>
                <TableCell>{txn.performed_by_name}</TableCell>
                <TableCell>{new Date(txn.created_at).toLocaleDateString()}</TableCell>
              </TableRow>
            ))}
            {transactions.length === 0 && !loading && (
              <TableRow><TableCell colSpan={9} align="center" sx={{ py: 4 }}>No transactions found</TableCell></TableRow>
            )}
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
