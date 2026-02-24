import { useState, useEffect, useCallback } from 'react';
import {
  Box, Card, CardContent, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, IconButton, Tooltip, Button, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, Grid, Typography, Chip
} from '@mui/material';
import { Add, Edit, Delete } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import ConfirmDialog from '../../components/common/ConfirmDialog';

interface Warehouse {
  id: number;
  name: string;
  code: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  manager_name?: string;
  manager_email?: string;
  manager_phone?: string;
  is_active: boolean;
}

interface WarehouseForm {
  name: string;
  code: string;
  address: string;
  city: string;
  state: string;
  country: string;
  manager_name: string;
  manager_email: string;
  manager_phone: string;
}

const emptyForm: WarehouseForm = {
  name: '', code: '', address: '', city: '', state: '', country: '',
  manager_name: '', manager_email: '', manager_phone: ''
};

export default function WarehouseList() {
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Warehouse | null>(null);
  const [form, setForm] = useState<WarehouseForm>(emptyForm);

  const loadWarehouses = useCallback(async () => {
    try {
      const res = await api.get('/warehouses');
      setWarehouses(res.data.data || res.data);
    } catch {
      enqueueSnackbar('Failed to load warehouses', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [enqueueSnackbar]);

  useEffect(() => { loadWarehouses(); }, [loadWarehouses]);

  const handleOpen = (wh: Warehouse | null = null) => {
    if (wh) {
      setEditing(wh);
      setForm({
        name: wh.name, code: wh.code || '', address: wh.address || '',
        city: wh.city || '', state: wh.state || '', country: wh.country || '',
        manager_name: wh.manager_name || '', manager_email: wh.manager_email || '',
        manager_phone: wh.manager_phone || ''
      });
    } else {
      setEditing(null);
      setForm(emptyForm);
    }
    setDialogOpen(true);
  };

  const handleSave = async () => {
    try {
      if (editing) {
        await api.put(`/warehouses/${editing.id}`, form);
        enqueueSnackbar('Warehouse updated', { variant: 'success' });
      } else {
        await api.post('/warehouses', form);
        enqueueSnackbar('Warehouse created', { variant: 'success' });
      }
      setDialogOpen(false);
      loadWarehouses();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Operation failed', { variant: 'error' });
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/warehouses/${deleteTarget!.id}`);
      enqueueSnackbar('Warehouse deleted', { variant: 'success' });
      setDeleteTarget(null);
      loadWarehouses();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Delete failed', { variant: 'error' });
    }
  };

  const canEdit = hasRole('admin', 'manager');

  return (
    <Box>
      <PageHeader
        title="Warehouses"
        subtitle="Manage storage locations"
        action={canEdit ? <Button variant="contained" startIcon={<Add />} onClick={() => handleOpen()}>Add Warehouse</Button> : undefined}
      />

      <Card>
        <CardContent>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Code</TableCell>
                  <TableCell>Location</TableCell>
                  <TableCell>Manager</TableCell>
                  <TableCell>Status</TableCell>
                  {canEdit && <TableCell align="right">Actions</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {!loading && warehouses.map(wh => (
                  <TableRow key={wh.id} hover>
                    <TableCell sx={{ fontWeight: 500 }}>{wh.name}</TableCell>
                    <TableCell><Chip label={wh.code} size="small" variant="outlined" /></TableCell>
                    <TableCell>{[wh.city, wh.state, wh.country].filter(Boolean).join(', ') || '—'}</TableCell>
                    <TableCell>{wh.manager_name || '—'}</TableCell>
                    <TableCell><Chip label={wh.is_active ? 'Active' : 'Inactive'} size="small" color={wh.is_active ? 'success' : 'default'} /></TableCell>
                    {canEdit && (
                      <TableCell align="right">
                        <Tooltip title="Edit"><IconButton size="small" onClick={() => handleOpen(wh)}><Edit fontSize="small" /></IconButton></Tooltip>
                        <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => setDeleteTarget(wh)}><Delete fontSize="small" /></IconButton></Tooltip>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                {!loading && warehouses.length === 0 && (
                  <TableRow><TableCell colSpan={6} align="center"><Typography color="text.secondary" py={3}>No warehouses found</Typography></TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? 'Edit Warehouse' : 'Add Warehouse'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} mt={0.5}>
            <Grid item xs={8}><TextField fullWidth label="Name" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Grid>
            <Grid item xs={4}><TextField fullWidth label="Code" required value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} /></Grid>
            <Grid item xs={12}><TextField fullWidth label="Address" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} /></Grid>
            <Grid item xs={4}><TextField fullWidth label="City" value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} /></Grid>
            <Grid item xs={4}><TextField fullWidth label="State" value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} /></Grid>
            <Grid item xs={4}><TextField fullWidth label="Country" value={form.country} onChange={e => setForm({ ...form, country: e.target.value })} /></Grid>
            <Grid item xs={12}><Typography variant="subtitle2" color="text.secondary" mt={1}>Manager Info</Typography></Grid>
            <Grid item xs={4}><TextField fullWidth label="Manager Name" value={form.manager_name} onChange={e => setForm({ ...form, manager_name: e.target.value })} /></Grid>
            <Grid item xs={4}><TextField fullWidth label="Email" value={form.manager_email} onChange={e => setForm({ ...form, manager_email: e.target.value })} /></Grid>
            <Grid item xs={4}><TextField fullWidth label="Phone" value={form.manager_phone} onChange={e => setForm({ ...form, manager_phone: e.target.value })} /></Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave}>{editing ? 'Update' : 'Create'}</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete Warehouse"
        message={`Delete "${deleteTarget?.name}"? Materials in this warehouse will be affected.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}
