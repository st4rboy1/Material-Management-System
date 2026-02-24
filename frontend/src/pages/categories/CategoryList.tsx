import { useState, useEffect } from 'react';
import {
  Box, Button, TextField, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Paper, IconButton, Dialog, DialogTitle,
  DialogContent, DialogActions, Chip
} from '@mui/material';
import { Add, Edit, Delete } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import ConfirmDialog from '../../components/common/ConfirmDialog';

interface Category {
  id: number;
  name: string;
  description?: string;
  material_count?: number;
  is_active: boolean;
}

interface CategoryForm {
  name: string;
  description: string;
}

export default function CategoryList() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<Category | null>(null);
  const [form, setForm] = useState<CategoryForm>({ name: '', description: '' });
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const res = await api.get('/categories');
      setCategories(res.data);
    } catch {
      enqueueSnackbar('Failed to load categories', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCategories(); }, []);

  const openDialog = (item: Category | null = null) => {
    setEditItem(item);
    setForm(item ? { name: item.name, description: item.description || '' } : { name: '', description: '' });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    try {
      if (editItem) {
        await api.put(`/categories/${editItem.id}`, form);
        enqueueSnackbar('Category updated', { variant: 'success' });
      } else {
        await api.post('/categories', form);
        enqueueSnackbar('Category created', { variant: 'success' });
      }
      setDialogOpen(false);
      fetchCategories();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Operation failed', { variant: 'error' });
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/categories/${deleteId}`);
      enqueueSnackbar('Category deleted', { variant: 'success' });
      setDeleteId(null);
      fetchCategories();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Delete failed', { variant: 'error' });
    }
  };

  return (
    <Box>
      <PageHeader
        title="Categories"
        subtitle={`${categories.length} categories`}
        loading={loading}
        action={
          hasRole('admin', 'manager') ? (
            <Button startIcon={<Add />} variant="contained" onClick={() => openDialog()}>
              Add Category
            </Button>
          ) : undefined
        }
      />

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Description</TableCell>
              <TableCell align="center">Materials</TableCell>
              <TableCell>Status</TableCell>
              {hasRole('admin', 'manager') && <TableCell align="right">Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {categories.map((cat) => (
              <TableRow key={cat.id} hover>
                <TableCell sx={{ fontWeight: 500 }}>{cat.name}</TableCell>
                <TableCell>{cat.description || '—'}</TableCell>
                <TableCell align="center">
                  <Chip label={cat.material_count || 0} size="small" />
                </TableCell>
                <TableCell>
                  <Chip label={cat.is_active ? 'Active' : 'Inactive'}
                    color={cat.is_active ? 'success' : 'default'} size="small" />
                </TableCell>
                {hasRole('admin', 'manager') && (
                  <TableCell align="right">
                    <IconButton size="small" onClick={() => openDialog(cat)}><Edit fontSize="small" /></IconButton>
                    {hasRole('admin') && (
                      <IconButton size="small" color="error" onClick={() => setDeleteId(cat.id)}>
                        <Delete fontSize="small" />
                      </IconButton>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editItem ? 'Edit Category' : 'New Category'}</DialogTitle>
        <DialogContent>
          <TextField fullWidth label="Name" margin="normal" required
            value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <TextField fullWidth label="Description" margin="normal" multiline rows={3}
            value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={!form.name}>Save</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={!!deleteId} title="Delete Category"
        message="Are you sure? Categories with active materials cannot be deleted."
        onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </Box>
  );
}
