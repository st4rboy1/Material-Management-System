import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, CardContent, TextField, Button, Grid, MenuItem, Typography,
  IconButton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper
} from '@mui/material';
import { Save, ArrowBack, Add, Delete } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';

interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

interface Material extends LookupItem {
  sku: string;
  unit_price: string;
}

interface OrderItem {
  material_id: string;
  quantity: string;
  unit_price: string;
}

interface OrderFormState {
  supplier_id: string;
  warehouse_id: string;
  expected_delivery: string;
  notes: string;
}

export default function PurchaseOrderForm() {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(false);
  const [suppliers, setSuppliers] = useState<LookupItem[]>([]);
  const [warehouses, setWarehouses] = useState<LookupItem[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [form, setForm] = useState<OrderFormState>({
    supplier_id: '', warehouse_id: '', expected_delivery: '', notes: ''
  });
  const [items, setItems] = useState<OrderItem[]>([{ material_id: '', quantity: '', unit_price: '' }]);

  useEffect(() => {
    Promise.all([
      api.get('/suppliers'),
      api.get('/warehouses'),
      api.get('/materials', { params: { limit: 1000 } }),
    ]).then(([supRes, whRes, matRes]) => {
      setSuppliers(supRes.data.data || supRes.data);
      setWarehouses(whRes.data);
      setMaterials(matRes.data.data || []);
    });
  }, []);

  const addItem = () => setItems([...items, { material_id: '', quantity: '', unit_price: '' }]);
  const removeItem = (idx: number) => setItems(items.filter((_, i) => i !== idx));

  const updateItem = (idx: number, field: keyof OrderItem, value: string) => {
    const updated = [...items];
    updated[idx] = { ...updated[idx], [field]: value };

    if (field === 'material_id') {
      const mat = materials.find(m => m.id === parseInt(value));
      if (mat) updated[idx].unit_price = mat.unit_price;
    }
    setItems(updated);
  };

  const total = items.reduce((sum, item) =>
    sum + (parseFloat(item.quantity || '0') * parseFloat(item.unit_price || '0')), 0);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (items.some(i => !i.material_id || !i.quantity || !i.unit_price)) {
      enqueueSnackbar('All item fields are required', { variant: 'warning' });
      return;
    }
    setLoading(true);
    try {
      await api.post('/purchase-orders', {
        ...form,
        supplier_id: parseInt(form.supplier_id),
        warehouse_id: parseInt(form.warehouse_id),
        items: items.map(i => ({
          material_id: parseInt(i.material_id),
          quantity: parseFloat(i.quantity),
          unit_price: parseFloat(i.unit_price),
        })),
      });
      enqueueSnackbar('Purchase order created', { variant: 'success' });
      navigate('/purchase-orders');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Failed to create order', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box>
      <PageHeader title="New Purchase Order"
        action={<Button startIcon={<ArrowBack />} onClick={() => navigate('/purchase-orders')}>Back</Button>} />

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Box component="form" onSubmit={handleSubmit}>
            <Typography variant="h6" gutterBottom>Order Details</Typography>
            <Grid container spacing={2} mb={3}>
              <Grid item xs={12} md={4}>
                <TextField select fullWidth label="Supplier" required value={form.supplier_id}
                  onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}>
                  {suppliers.map(s => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField select fullWidth label="Warehouse" required value={form.warehouse_id}
                  onChange={(e) => setForm({ ...form, warehouse_id: e.target.value })}>
                  {warehouses.map(w => <MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField fullWidth label="Expected Delivery" type="date" InputLabelProps={{ shrink: true }}
                  value={form.expected_delivery} onChange={(e) => setForm({ ...form, expected_delivery: e.target.value })} />
              </Grid>
            </Grid>

            <Typography variant="h6" gutterBottom>Order Items</Typography>
            <TableContainer component={Paper} variant="outlined" sx={{ mb: 2 }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Material</TableCell>
                    <TableCell>Quantity</TableCell>
                    <TableCell>Unit Price</TableCell>
                    <TableCell>Total</TableCell>
                    <TableCell />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.map((item, idx) => (
                    <TableRow key={idx}>
                      <TableCell sx={{ minWidth: 300 }}>
                        <TextField select size="small" fullWidth value={item.material_id}
                          onChange={(e) => updateItem(idx, 'material_id', e.target.value)}>
                          {materials.map(m => <MenuItem key={m.id} value={m.id}>{m.name} ({m.sku})</MenuItem>)}
                        </TextField>
                      </TableCell>
                      <TableCell>
                        <TextField size="small" type="number" value={item.quantity}
                          onChange={(e) => updateItem(idx, 'quantity', e.target.value)} inputProps={{ min: 0 }} />
                      </TableCell>
                      <TableCell>
                        <TextField size="small" type="number" value={item.unit_price}
                          onChange={(e) => updateItem(idx, 'unit_price', e.target.value)} inputProps={{ min: 0, step: '0.01' }} />
                      </TableCell>
                      <TableCell>${(parseFloat(item.quantity || '0') * parseFloat(item.unit_price || '0')).toFixed(2)}</TableCell>
                      <TableCell>
                        {items.length > 1 && (
                          <IconButton size="small" color="error" onClick={() => removeItem(idx)}>
                            <Delete fontSize="small" />
                          </IconButton>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            <Box display="flex" justifyContent="space-between" mb={3}>
              <Button startIcon={<Add />} onClick={addItem}>Add Item</Button>
              <Typography variant="h6">Total: ${total.toFixed(2)}</Typography>
            </Box>

            <TextField fullWidth label="Notes" multiline rows={2} value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })} sx={{ mb: 3 }} />

            <Box display="flex" justifyContent="flex-end" gap={2}>
              <Button onClick={() => navigate('/purchase-orders')}>Cancel</Button>
              <Button type="submit" variant="contained" startIcon={<Save />} disabled={loading}>
                {loading ? 'Creating...' : 'Create Order'}
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
