import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Button, TextField, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Paper, IconButton, Chip, TablePagination,
  MenuItem, Select, FormControl, InputLabel, Tooltip, SelectChangeEvent
} from '@mui/material';
import { Add, Edit, Delete, Warning, Download, QrCode2, Search } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import ConfirmDialog from '../../components/common/ConfirmDialog';

interface Material {
  id: number;
  name: string;
  sku: string;
  category_name?: string;
  supplier_name?: string;
  warehouse_name?: string;
  quantity: number;
  unit: string;
  unit_price: string;
  is_low_stock: boolean;
}

interface Category {
  id: number;
  name: string;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
}

export default function MaterialList() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 20 });
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [lowStockFilter, setLowStockFilter] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const navigate = useNavigate();

  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number | boolean> = {
        page: pagination.page,
        limit: pagination.limit,
        ...(search && { search }),
        ...(categoryFilter && { category_id: categoryFilter }),
        ...(lowStockFilter && { low_stock: 'true' }),
      };
      const res = await api.get('/materials', { params });
      setMaterials(res.data.data);
      setPagination(prev => ({ ...prev, total: res.data.pagination.total }));
    } catch {
      enqueueSnackbar('Failed to load materials', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, search, categoryFilter, lowStockFilter, enqueueSnackbar]);

  useEffect(() => {
    fetchMaterials();
  }, [fetchMaterials]);

  useEffect(() => {
    api.get('/categories').then(res => setCategories(res.data)).catch(() => {});
  }, []);

  const handleDelete = async () => {
    try {
      await api.delete(`/materials/${deleteId}`);
      enqueueSnackbar('Material deleted', { variant: 'success' });
      setDeleteId(null);
      fetchMaterials();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Delete failed', { variant: 'error' });
    }
  };

  const handleExportCSV = () => {
    window.open(`${api.defaults.baseURL}/export/materials/csv`, '_blank');
  };

  return (
    <Box>
      <PageHeader
        title="Materials"
        subtitle={`${pagination.total} total materials`}
        loading={loading}
        action={
          <Box display="flex" gap={1}>
            <Button startIcon={<Download />} onClick={handleExportCSV} variant="outlined" size="small">
              Export
            </Button>
            {hasRole('admin', 'manager') && (
              <Button startIcon={<Add />} variant="contained" onClick={() => navigate('/materials/new')}>
                Add Material
              </Button>
            )}
          </Box>
        }
      />

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 2 }}>
        <Box display="flex" gap={2} flexWrap="wrap" alignItems="center">
          <TextField
            size="small" placeholder="Search materials..." value={search}
            onChange={(e) => { setSearch(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
            InputProps={{ startAdornment: <Search sx={{ mr: 1, color: 'text.secondary' }} /> }}
            sx={{ minWidth: 250 }}
          />
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>Category</InputLabel>
            <Select value={categoryFilter} label="Category" onChange={(e: SelectChangeEvent) => setCategoryFilter(e.target.value)}>
              <MenuItem value="">All</MenuItem>
              {categories.map(c => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
            </Select>
          </FormControl>
          <Chip
            label="Low Stock Only"
            color={lowStockFilter ? 'error' : 'default'}
            onClick={() => setLowStockFilter(!lowStockFilter)}
            icon={<Warning />}
            variant={lowStockFilter ? 'filled' : 'outlined'}
          />
        </Box>
      </Paper>

      {/* Table */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Material</TableCell>
              <TableCell>SKU</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Supplier</TableCell>
              <TableCell>Warehouse</TableCell>
              <TableCell align="right">Quantity</TableCell>
              <TableCell align="right">Unit Price</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {materials.map((mat) => (
              <TableRow key={mat.id} hover>
                <TableCell>{mat.name}</TableCell>
                <TableCell><Chip label={mat.sku} size="small" variant="outlined" /></TableCell>
                <TableCell>{mat.category_name || '—'}</TableCell>
                <TableCell>{mat.supplier_name || '—'}</TableCell>
                <TableCell>{mat.warehouse_name || '—'}</TableCell>
                <TableCell align="right">{mat.quantity} {mat.unit}</TableCell>
                <TableCell align="right">${parseFloat(mat.unit_price).toFixed(2)}</TableCell>
                <TableCell>
                  {mat.is_low_stock ? (
                    <Chip label="Low Stock" color="error" size="small" icon={<Warning />} />
                  ) : (
                    <Chip label="In Stock" color="success" size="small" />
                  )}
                </TableCell>
                <TableCell align="right">
                  <Tooltip title="QR Code">
                    <IconButton size="small" onClick={() => {
                      api.get(`/export/qrcode/${mat.id}`).then(res => {
                        const w = window.open('', '_blank');
                        if (w) w.document.write(`<img src="${res.data.qr_code}" /><p>${mat.name} (${mat.sku})</p>`);
                      });
                    }}>
                      <QrCode2 fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  {hasRole('admin', 'manager') && (
                    <>
                      <IconButton size="small" onClick={() => navigate(`/materials/${mat.id}/edit`)}>
                        <Edit fontSize="small" />
                      </IconButton>
                      {hasRole('admin') && (
                        <IconButton size="small" color="error" onClick={() => setDeleteId(mat.id)}>
                          <Delete fontSize="small" />
                        </IconButton>
                      )}
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {materials.length === 0 && !loading && (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 4 }}>No materials found</TableCell>
              </TableRow>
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

      <ConfirmDialog
        open={!!deleteId}
        title="Delete Material"
        message="Are you sure you want to delete this material? This will soft-delete it."
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </Box>
  );
}
