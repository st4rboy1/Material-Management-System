import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, CardContent, TextField, Button, Grid, MenuItem, Alert
} from '@mui/material';
import { Save, ArrowBack } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';

interface Material {
  id: number;
  name: string;
  sku: string;
  quantity: number;
  unit: string;
  is_low_stock: boolean;
}

interface TransactionFormState {
  material_id: string;
  type: string;
  quantity: string;
  notes: string;
}

export default function TransactionForm() {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(false);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);
  const [form, setForm] = useState<TransactionFormState>({
    material_id: '', type: 'purchase', quantity: '', notes: ''
  });

  useEffect(() => {
    api.get('/materials', { params: { limit: 1000 } }).then(res => setMaterials(res.data.data || []));
  }, []);

  const handleChange = (field: keyof TransactionFormState) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setForm(prev => ({ ...prev, [field]: value }));

    if (field === 'material_id') {
      const mat = materials.find(m => m.id === parseInt(value));
      setSelectedMaterial(mat || null);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/transactions', {
        ...form,
        material_id: parseInt(form.material_id),
        quantity: parseFloat(form.quantity),
      });
      enqueueSnackbar('Transaction created successfully', { variant: 'success' });
      navigate('/transactions');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Transaction failed', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box>
      <PageHeader title="New Transaction"
        action={<Button startIcon={<ArrowBack />} onClick={() => navigate('/transactions')}>Back</Button>} />

      <Card>
        <CardContent>
          {selectedMaterial && (
            <Alert severity="info" sx={{ mb: 3 }}>
              <strong>{selectedMaterial.name}</strong> — Current Stock: {selectedMaterial.quantity} {selectedMaterial.unit}
              {selectedMaterial.is_low_stock && ' ⚠️ LOW STOCK'}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit}>
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <TextField select fullWidth label="Material" required value={form.material_id} onChange={handleChange('material_id')}>
                  {materials.map(m => (
                    <MenuItem key={m.id} value={m.id}>
                      {m.name} ({m.sku}) — Stock: {m.quantity} {m.unit}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} md={3}>
                <TextField select fullWidth label="Type" required value={form.type} onChange={handleChange('type')}>
                  <MenuItem value="purchase">Purchase (Stock In)</MenuItem>
                  <MenuItem value="issue">Issue (Stock Out)</MenuItem>
                  <MenuItem value="return">Return (Stock In)</MenuItem>
                  <MenuItem value="adjustment">Adjustment</MenuItem>
                  <MenuItem value="transfer">Transfer</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={12} md={3}>
                <TextField fullWidth label="Quantity" type="number" required
                  value={form.quantity} onChange={handleChange('quantity')}
                  inputProps={{ min: 0.001, step: '0.001' }}
                  helperText={form.type === 'adjustment' ? 'Sets absolute quantity' : 'Amount to add/remove'} />
              </Grid>
              <Grid item xs={12}>
                <TextField fullWidth label="Notes" multiline rows={3} value={form.notes} onChange={handleChange('notes')} />
              </Grid>
            </Grid>

            <Box display="flex" justifyContent="flex-end" gap={2} mt={3}>
              <Button onClick={() => navigate('/transactions')}>Cancel</Button>
              <Button type="submit" variant="contained" startIcon={<Save />} disabled={loading}>
                {loading ? 'Processing...' : 'Create Transaction'}
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
