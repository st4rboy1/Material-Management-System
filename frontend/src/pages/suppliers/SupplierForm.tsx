import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Box, Card, CardContent, TextField, Button, Grid, Typography, Rating, Divider
} from '@mui/material';
import { Save, ArrowBack } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';

interface SupplierFormState {
  name: string;
  code: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  country: string;
  website: string;
  tax_id: string;
  payment_terms: string;
  rating: number;
  notes: string;
}

export default function SupplierForm() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<SupplierFormState>({
    name: '', code: '', contact_person: '', email: '', phone: '',
    address: '', city: '', state: '', country: 'USA',
    website: '', tax_id: '', payment_terms: 'NET30', rating: 0, notes: ''
  });

  useEffect(() => {
    if (isEdit) {
      api.get(`/suppliers/${id}`).then(res => {
        const s = res.data;
        setForm({
          name: s.name || '', code: s.code || '', contact_person: s.contact_person || '',
          email: s.email || '', phone: s.phone || '', address: s.address || '',
          city: s.city || '', state: s.state || '', country: s.country || 'USA',
          website: s.website || '', tax_id: s.tax_id || '', payment_terms: s.payment_terms || '',
          rating: parseFloat(s.rating) || 0, notes: s.notes || ''
        });
      });
    }
  }, [id, isEdit]);

  const handleChange = (field: keyof SupplierFormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isEdit) {
        await api.put(`/suppliers/${id}`, form);
        enqueueSnackbar('Supplier updated', { variant: 'success' });
      } else {
        await api.post('/suppliers', form);
        enqueueSnackbar('Supplier created', { variant: 'success' });
      }
      navigate('/suppliers');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Operation failed', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box>
      <PageHeader title={isEdit ? 'Edit Supplier' : 'New Supplier'}
        action={<Button startIcon={<ArrowBack />} onClick={() => navigate('/suppliers')}>Back</Button>} />

      <Card>
        <CardContent>
          <Box component="form" onSubmit={handleSubmit}>
            <Typography variant="h6" gutterBottom>Basic Information</Typography>
            <Grid container spacing={2} mb={3}>
              <Grid item xs={12} md={6}><TextField fullWidth label="Name" required value={form.name} onChange={handleChange('name')} /></Grid>
              <Grid item xs={12} md={3}><TextField fullWidth label="Code" required value={form.code} onChange={handleChange('code')} disabled={isEdit} /></Grid>
              <Grid item xs={12} md={3}>
                <TextField fullWidth label="Payment Terms" value={form.payment_terms} onChange={handleChange('payment_terms')} />
              </Grid>
            </Grid>

            <Divider sx={{ mb: 3 }} />
            <Typography variant="h6" gutterBottom>Contact Information</Typography>
            <Grid container spacing={2} mb={3}>
              <Grid item xs={12} md={4}><TextField fullWidth label="Contact Person" value={form.contact_person} onChange={handleChange('contact_person')} /></Grid>
              <Grid item xs={12} md={4}><TextField fullWidth label="Email" type="email" value={form.email} onChange={handleChange('email')} /></Grid>
              <Grid item xs={12} md={4}><TextField fullWidth label="Phone" value={form.phone} onChange={handleChange('phone')} /></Grid>
              <Grid item xs={12} md={6}><TextField fullWidth label="Website" value={form.website} onChange={handleChange('website')} /></Grid>
              <Grid item xs={12} md={6}><TextField fullWidth label="Tax ID" value={form.tax_id} onChange={handleChange('tax_id')} /></Grid>
            </Grid>

            <Divider sx={{ mb: 3 }} />
            <Typography variant="h6" gutterBottom>Address</Typography>
            <Grid container spacing={2} mb={3}>
              <Grid item xs={12}><TextField fullWidth label="Address" value={form.address} onChange={handleChange('address')} /></Grid>
              <Grid item xs={12} md={4}><TextField fullWidth label="City" value={form.city} onChange={handleChange('city')} /></Grid>
              <Grid item xs={12} md={4}><TextField fullWidth label="State" value={form.state} onChange={handleChange('state')} /></Grid>
              <Grid item xs={12} md={4}><TextField fullWidth label="Country" value={form.country} onChange={handleChange('country')} /></Grid>
            </Grid>

            <Divider sx={{ mb: 3 }} />
            <Grid container spacing={2} mb={3}>
              <Grid item xs={12} md={4}>
                <Typography gutterBottom>Rating</Typography>
                <Rating value={form.rating} precision={0.5}
                  onChange={(_, value) => setForm({ ...form, rating: value ?? 0 })} />
              </Grid>
              <Grid item xs={12} md={8}>
                <TextField fullWidth label="Notes" multiline rows={3} value={form.notes} onChange={handleChange('notes')} />
              </Grid>
            </Grid>

            <Box display="flex" justifyContent="flex-end" gap={2}>
              <Button onClick={() => navigate('/suppliers')}>Cancel</Button>
              <Button type="submit" variant="contained" startIcon={<Save />} disabled={loading}>
                {loading ? 'Saving...' : (isEdit ? 'Update' : 'Create')}
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
