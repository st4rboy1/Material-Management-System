import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Box, Card, CardContent, TextField, Button, Grid, MenuItem,
  Typography, Divider
} from '@mui/material';
import { Save, ArrowBack } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';

const UNITS = ['pcs', 'kg', 'g', 'liters', 'ml', 'meters', 'feet', 'rolls', 'boxes', 'sets', 'bottles', 'gallons', 'cans', 'tubes', 'kits'];

interface MaterialFormState {
  name: string;
  description: string;
  sku: string;
  barcode: string;
  category_id: string | number;
  supplier_id: string | number;
  warehouse_id: string | number;
  quantity: number;
  unit: string;
  unit_price: number;
  minimum_stock: number;
  maximum_stock: string | number;
  reorder_point: string | number;
  warehouse_location: string;
  image_url: string;
}

interface LookupItem {
  id: number;
  name: string;
}

export default function MaterialForm() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();

  const [form, setForm] = useState<MaterialFormState>({
    name: '', description: '', sku: '', barcode: '', category_id: '',
    supplier_id: '', warehouse_id: '', quantity: 0, unit: 'pcs',
    unit_price: 0, minimum_stock: 0, maximum_stock: '', reorder_point: '',
    warehouse_location: '', image_url: ''
  });
  const [categories, setCategories] = useState<LookupItem[]>([]);
  const [suppliers, setSuppliers] = useState<LookupItem[]>([]);
  const [warehouses, setWarehouses] = useState<LookupItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get('/categories'),
      api.get('/suppliers'),
      api.get('/warehouses'),
    ]).then(([catRes, supRes, whRes]) => {
      setCategories(catRes.data);
      setSuppliers(supRes.data.data || supRes.data);
      setWarehouses(whRes.data);
    });

    if (isEdit) {
      api.get(`/materials/${id}`).then(res => {
        const m = res.data;
        setForm({
          name: m.name || '', description: m.description || '', sku: m.sku || '',
          barcode: m.barcode || '', category_id: m.category_id || '',
          supplier_id: m.supplier_id || '', warehouse_id: m.warehouse_id || '',
          quantity: m.quantity || 0, unit: m.unit || 'pcs',
          unit_price: m.unit_price || 0, minimum_stock: m.minimum_stock || 0,
          maximum_stock: m.maximum_stock || '', reorder_point: m.reorder_point || '',
          warehouse_location: m.warehouse_location || '', image_url: m.image_url || ''
        });
      }).catch(() => enqueueSnackbar('Failed to load material', { variant: 'error' }));
    }
  }, [id, isEdit, enqueueSnackbar]);

  const handleChange = (field: keyof MaterialFormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data: Record<string, unknown> = { ...form };
      Object.keys(data).forEach(k => {
        if (data[k] === '') data[k] = null;
      });

      if (isEdit) {
        await api.put(`/materials/${id}`, data);
        enqueueSnackbar('Material updated', { variant: 'success' });
      } else {
        await api.post('/materials', data);
        enqueueSnackbar('Material created', { variant: 'success' });
      }
      navigate('/materials');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string; details?: { message: string }[] } } };
      enqueueSnackbar(
        axiosErr.response?.data?.error || axiosErr.response?.data?.details?.[0]?.message || 'Operation failed',
        { variant: 'error' }
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box>
      <PageHeader
        title={isEdit ? 'Edit Material' : 'New Material'}
        action={<Button startIcon={<ArrowBack />} onClick={() => navigate('/materials')}>Back</Button>}
      />

      <Card>
        <CardContent>
          <Box component="form" onSubmit={handleSubmit}>
            <Typography variant="h6" gutterBottom>Basic Information</Typography>
            <Grid container spacing={2} mb={3}>
              <Grid item xs={12} md={6}>
                <TextField fullWidth label="Material Name" required value={form.name} onChange={handleChange('name')} />
              </Grid>
              <Grid item xs={12} md={3}>
                <TextField fullWidth label="SKU" required value={form.sku} onChange={handleChange('sku')} disabled={isEdit} />
              </Grid>
              <Grid item xs={12} md={3}>
                <TextField fullWidth label="Barcode" value={form.barcode} onChange={handleChange('barcode')} />
              </Grid>
              <Grid item xs={12}>
                <TextField fullWidth label="Description" multiline rows={2} value={form.description} onChange={handleChange('description')} />
              </Grid>
            </Grid>

            <Divider sx={{ mb: 3 }} />
            <Typography variant="h6" gutterBottom>Classification & Source</Typography>
            <Grid container spacing={2} mb={3}>
              <Grid item xs={12} md={4}>
                <TextField select fullWidth label="Category" value={form.category_id} onChange={handleChange('category_id')}>
                  <MenuItem value="">None</MenuItem>
                  {categories.map(c => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField select fullWidth label="Supplier" value={form.supplier_id} onChange={handleChange('supplier_id')}>
                  <MenuItem value="">None</MenuItem>
                  {suppliers.map(s => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField select fullWidth label="Warehouse" value={form.warehouse_id} onChange={handleChange('warehouse_id')}>
                  <MenuItem value="">None</MenuItem>
                  {warehouses.map(w => <MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>)}
                </TextField>
              </Grid>
            </Grid>

            <Divider sx={{ mb: 3 }} />
            <Typography variant="h6" gutterBottom>Stock & Pricing</Typography>
            <Grid container spacing={2} mb={3}>
              <Grid item xs={12} md={2}>
                <TextField fullWidth label="Quantity" type="number" value={form.quantity} onChange={handleChange('quantity')} inputProps={{ min: 0, step: '0.001' }} />
              </Grid>
              <Grid item xs={12} md={2}>
                <TextField select fullWidth label="Unit" value={form.unit} onChange={handleChange('unit')}>
                  {UNITS.map(u => <MenuItem key={u} value={u}>{u}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid item xs={12} md={2}>
                <TextField fullWidth label="Unit Price ($)" type="number" value={form.unit_price} onChange={handleChange('unit_price')} inputProps={{ min: 0, step: '0.01' }} />
              </Grid>
              <Grid item xs={12} md={2}>
                <TextField fullWidth label="Minimum Stock" type="number" value={form.minimum_stock} onChange={handleChange('minimum_stock')} inputProps={{ min: 0 }} />
              </Grid>
              <Grid item xs={12} md={2}>
                <TextField fullWidth label="Maximum Stock" type="number" value={form.maximum_stock} onChange={handleChange('maximum_stock')} inputProps={{ min: 0 }} />
              </Grid>
              <Grid item xs={12} md={2}>
                <TextField fullWidth label="Reorder Point" type="number" value={form.reorder_point} onChange={handleChange('reorder_point')} inputProps={{ min: 0 }} />
              </Grid>
            </Grid>

            <Divider sx={{ mb: 3 }} />
            <Typography variant="h6" gutterBottom>Location</Typography>
            <Grid container spacing={2} mb={3}>
              <Grid item xs={12} md={4}>
                <TextField fullWidth label="Warehouse Location (e.g., A-01-01)" value={form.warehouse_location} onChange={handleChange('warehouse_location')} />
              </Grid>
              <Grid item xs={12} md={8}>
                <TextField fullWidth label="Image URL" value={form.image_url} onChange={handleChange('image_url')} />
              </Grid>
            </Grid>

            <Box display="flex" justifyContent="flex-end" gap={2}>
              <Button onClick={() => navigate('/materials')}>Cancel</Button>
              <Button type="submit" variant="contained" startIcon={<Save />} disabled={loading}>
                {loading ? 'Saving...' : (isEdit ? 'Update Material' : 'Create Material')}
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
