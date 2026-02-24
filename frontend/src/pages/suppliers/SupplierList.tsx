import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Button, TextField, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Paper, IconButton, Chip, TablePagination, Rating
} from '@mui/material';
import { Add, Edit, Delete, Search } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import ConfirmDialog from '../../components/common/ConfirmDialog';

interface Supplier {
  id: number;
  name: string;
  code: string;
  contact_person?: string;
  email?: string;
  city?: string;
  state?: string;
  rating: string;
  material_count?: number;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
}

export default function SupplierList() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 20 });
  const [search, setSearch] = useState('');
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const navigate = useNavigate();

  const fetchSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = {
        page: pagination.page, limit: pagination.limit,
        ...(search && { search }),
      };
      const res = await api.get('/suppliers', { params });
      setSuppliers(res.data.data);
      setPagination(prev => ({ ...prev, total: res.data.pagination.total }));
    } catch {
      enqueueSnackbar('Failed to load suppliers', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, search, enqueueSnackbar]);

  useEffect(() => { fetchSuppliers(); }, [fetchSuppliers]);

  const handleDelete = async () => {
    try {
      await api.delete(`/suppliers/${deleteId}`);
      enqueueSnackbar('Supplier deleted', { variant: 'success' });
      setDeleteId(null);
      fetchSuppliers();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Delete failed', { variant: 'error' });
    }
  };

  return (
    <Box>
      <PageHeader
        title="Suppliers" subtitle={`${pagination.total} suppliers`} loading={loading}
        action={hasRole('admin', 'manager') ? (
          <Button startIcon={<Add />} variant="contained" onClick={() => navigate('/suppliers/new')}>Add Supplier</Button>
        ) : undefined}
      />

      <Paper sx={{ p: 2, mb: 2 }}>
        <TextField size="small" placeholder="Search suppliers..." value={search}
          onChange={(e) => { setSearch(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
          InputProps={{ startAdornment: <Search sx={{ mr: 1, color: 'text.secondary' }} /> }}
          sx={{ minWidth: 300 }}
        />
      </Paper>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Supplier</TableCell>
              <TableCell>Code</TableCell>
              <TableCell>Contact</TableCell>
              <TableCell>Location</TableCell>
              <TableCell>Rating</TableCell>
              <TableCell>Materials</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {suppliers.map((s) => (
              <TableRow key={s.id} hover>
                <TableCell sx={{ fontWeight: 500 }}>{s.name}</TableCell>
                <TableCell><Chip label={s.code} size="small" variant="outlined" /></TableCell>
                <TableCell>
                  {s.contact_person && <div>{s.contact_person}</div>}
                  {s.email && <div style={{ fontSize: '0.8rem', color: '#888' }}>{s.email}</div>}
                </TableCell>
                <TableCell>{[s.city, s.state].filter(Boolean).join(', ') || '—'}</TableCell>
                <TableCell><Rating value={parseFloat(s.rating) || 0} precision={0.5} size="small" readOnly /></TableCell>
                <TableCell><Chip label={s.material_count || 0} size="small" /></TableCell>
                <TableCell align="right">
                  {hasRole('admin', 'manager') && (
                    <IconButton size="small" onClick={() => navigate(`/suppliers/${s.id}/edit`)}>
                      <Edit fontSize="small" />
                    </IconButton>
                  )}
                  {hasRole('admin') && (
                    <IconButton size="small" color="error" onClick={() => setDeleteId(s.id)}>
                      <Delete fontSize="small" />
                    </IconButton>
                  )}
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

      <ConfirmDialog open={!!deleteId} title="Delete Supplier"
        message="This will deactivate the supplier."
        onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </Box>
  );
}
