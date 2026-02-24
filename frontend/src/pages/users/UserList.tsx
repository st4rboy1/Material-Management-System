import { useState, useEffect, useCallback } from 'react';
import {
  Box, Card, CardContent, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, IconButton, Tooltip, Chip, Avatar, Typography,
  Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField,
  MenuItem, Grid, TablePagination
} from '@mui/material';
import { Edit, PersonAdd, Block, CheckCircle } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';

const roleColors: Record<string, 'error' | 'warning' | 'primary' | 'default'> = {
  admin: 'error', manager: 'warning', staff: 'primary'
};

interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  role_id?: number;
  role_name?: string;
  is_active: boolean;
  created_at: string;
}

interface Role {
  id: number;
  name: string;
}

interface UserForm {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  role_id: string | number;
}

export default function UserList() {
  const { enqueueSnackbar } = useSnackbar();
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [total, setTotal] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState<UserForm>({ first_name: '', last_name: '', email: '', password: '', role_id: '' });

  const loadUsers = useCallback(async () => {
    try {
      const res = await api.get('/users', { params: { page: page + 1, limit: rowsPerPage } });
      setUsers(res.data.data || res.data);
      setTotal(res.data.pagination?.total || res.data.length || 0);
    } catch {
      enqueueSnackbar('Failed to load users', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [page, rowsPerPage, enqueueSnackbar]);

  const loadRoles = async () => {
    try {
      const res = await api.get('/users/roles/list');
      setRoles(res.data);
    } catch { /* leave empty */ }
  };

  useEffect(() => { loadRoles(); }, []);
  useEffect(() => { loadUsers(); }, [loadUsers]);

  const handleOpen = (user: User | null = null) => {
    if (user) {
      setEditing(user);
      setForm({ first_name: user.first_name, last_name: user.last_name, email: user.email, password: '', role_id: user.role_id || '' });
    } else {
      setEditing(null);
      setForm({ first_name: '', last_name: '', email: '', password: '', role_id: '' });
    }
    setDialogOpen(true);
  };

  const handleSave = async () => {
    try {
      const payload: Partial<UserForm> = { ...form };
      if (!payload.password) delete payload.password;

      if (editing) {
        await api.put(`/users/${editing.id}`, payload);
        enqueueSnackbar('User updated', { variant: 'success' });
      } else {
        await api.post('/users', payload);
        enqueueSnackbar('User created', { variant: 'success' });
      }
      setDialogOpen(false);
      loadUsers();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Operation failed', { variant: 'error' });
    }
  };

  const toggleStatus = async (user: User) => {
    try {
      await api.put(`/users/${user.id}`, { is_active: !user.is_active });
      enqueueSnackbar(`User ${user.is_active ? 'deactivated' : 'activated'}`, { variant: 'success' });
      loadUsers();
    } catch {
      enqueueSnackbar('Failed to update status', { variant: 'error' });
    }
  };

  const getInitials = (u: User) =>
    `${(u.first_name || '')[0] || ''}${(u.last_name || '')[0] || ''}`.toUpperCase();

  return (
    <Box>
      <PageHeader
        title="User Management"
        subtitle="Manage system users and roles"
        action={<Button variant="contained" startIcon={<PersonAdd />} onClick={() => handleOpen()}>Add User</Button>}
      />

      <Card>
        <CardContent>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>User</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Joined</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {!loading && users.map(user => (
                  <TableRow key={user.id} hover>
                    <TableCell>
                      <Box display="flex" alignItems="center" gap={1.5}>
                        <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main', fontSize: 14 }}>{getInitials(user)}</Avatar>
                        <Typography fontWeight={500}>{user.first_name} {user.last_name}</Typography>
                      </Box>
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      <Chip label={user.role_name || 'staff'} size="small" color={roleColors[user.role_name || ''] || 'default'} />
                    </TableCell>
                    <TableCell>
                      <Chip label={user.is_active ? 'Active' : 'Inactive'} size="small" color={user.is_active ? 'success' : 'default'} variant="outlined" />
                    </TableCell>
                    <TableCell>{new Date(user.created_at).toLocaleDateString()}</TableCell>
                    <TableCell align="right">
                      <Tooltip title="Edit"><IconButton size="small" onClick={() => handleOpen(user)}><Edit fontSize="small" /></IconButton></Tooltip>
                      <Tooltip title={user.is_active ? 'Deactivate' : 'Activate'}>
                        <IconButton size="small" color={user.is_active ? 'error' : 'success'} onClick={() => toggleStatus(user)}>
                          {user.is_active ? <Block fontSize="small" /> : <CheckCircle fontSize="small" />}
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
                {!loading && users.length === 0 && (
                  <TableRow><TableCell colSpan={6} align="center"><Typography color="text.secondary" py={3}>No users</Typography></TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            component="div" count={total} page={page}
            onPageChange={(_, p) => setPage(p)} rowsPerPage={rowsPerPage}
            onRowsPerPageChange={e => { setRowsPerPage(parseInt(e.target.value)); setPage(0); }}
          />
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? 'Edit User' : 'Create User'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} mt={0.5}>
            <Grid item xs={6}><TextField fullWidth label="First Name" required value={form.first_name} onChange={e => setForm({ ...form, first_name: e.target.value })} /></Grid>
            <Grid item xs={6}><TextField fullWidth label="Last Name" required value={form.last_name} onChange={e => setForm({ ...form, last_name: e.target.value })} /></Grid>
            <Grid item xs={12}><TextField fullWidth label="Email" type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></Grid>
            <Grid item xs={6}><TextField fullWidth label={editing ? 'New Password (optional)' : 'Password'} type="password" required={!editing} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></Grid>
            <Grid item xs={6}>
              <TextField fullWidth select label="Role" required value={form.role_id} onChange={e => setForm({ ...form, role_id: e.target.value })}>
                {roles.map(r => <MenuItem key={r.id} value={r.id}>{r.name}</MenuItem>)}
              </TextField>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave}>{editing ? 'Update' : 'Create'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
