import React, { useState, useEffect, useCallback } from 'react';
import {
  Box, Card, CardContent, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Chip, Typography, TextField, MenuItem, Grid,
  TablePagination, InputAdornment
} from '@mui/material';
import { Search, FilterList } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import api from '../services/api';
import PageHeader from '../components/common/PageHeader';

const actionColors: Record<string, 'success' | 'warning' | 'error' | 'info' | 'primary' | 'default'> = {
  CREATE: 'success', UPDATE: 'warning', DELETE: 'error', LOGIN: 'info', APPROVE: 'primary', REJECT: 'error',
};

interface AuditLogEntry {
  id: number;
  created_at: string;
  user_name?: string;
  user_email?: string;
  action: string;
  entity_type: string;
  details?: string | Record<string, unknown>;
  ip_address?: string;
}

interface Filters {
  action: string;
  entity_type: string;
  search: string;
}

export default function AuditLog() {
  const { enqueueSnackbar } = useSnackbar();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState<Filters>({ action: '', entity_type: '', search: '' });

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page: page + 1, limit: rowsPerPage };
      if (filters.action) params.action = filters.action;
      if (filters.entity_type) params.entity_type = filters.entity_type;
      if (filters.search) params.search = filters.search;
      const res = await api.get('/audit', { params });
      setLogs(res.data.data || res.data);
      setTotal(res.data.pagination?.total || 0);
    } catch {
      enqueueSnackbar('Failed to load audit logs', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [page, rowsPerPage, filters, enqueueSnackbar]);

  useEffect(() => { const timer = setTimeout(loadLogs, 300); return () => clearTimeout(timer); }, [loadLogs]);

  const handleFilterChange = (key: keyof Filters) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setFilters(prev => ({ ...prev, [key]: e.target.value }));
    setPage(0);
  };

  const formatDetails = (details: AuditLogEntry['details']): string => {
    if (!details) return '—';
    if (typeof details === 'string') return details;
    try { return JSON.stringify(details).slice(0, 80) + '...'; }
    catch { return '—'; }
  };

  return (
    <Box>
      <PageHeader title="Audit Log" subtitle="Track all system activities" />

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} md={4}>
              <TextField fullWidth placeholder="Search by user or details..." size="small"
                value={filters.search} onChange={handleFilterChange('search')}
                InputProps={{ startAdornment: <InputAdornment position="start"><Search /></InputAdornment> }}
              />
            </Grid>
            <Grid item xs={6} md={3}>
              <TextField fullWidth select label="Action" size="small" value={filters.action} onChange={handleFilterChange('action')}
                InputProps={{ startAdornment: <InputAdornment position="start"><FilterList /></InputAdornment> }}>
                <MenuItem value="">All Actions</MenuItem>
                {['CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'APPROVE', 'REJECT'].map(a => <MenuItem key={a} value={a}>{a}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={6} md={3}>
              <TextField fullWidth select label="Entity" size="small" value={filters.entity_type} onChange={handleFilterChange('entity_type')}>
                <MenuItem value="">All Entities</MenuItem>
                {['material', 'category', 'supplier', 'transaction', 'purchase_order', 'warehouse', 'user'].map(e => <MenuItem key={e} value={e}>{e}</MenuItem>)}
              </TextField>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Card>
        <CardContent sx={{ p: 0 }}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Timestamp</TableCell>
                  <TableCell>User</TableCell>
                  <TableCell>Action</TableCell>
                  <TableCell>Entity</TableCell>
                  <TableCell>Details</TableCell>
                  <TableCell>IP Address</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {!loading && logs.map(log => (
                  <TableRow key={log.id} hover sx={{ '&:hover': { bgcolor: 'action.hover' } }}>
                    <TableCell sx={{ whiteSpace: 'nowrap', fontSize: '0.8rem' }}>
                      {new Date(log.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={500}>
                        {log.user_name || log.user_email || '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip label={log.action} size="small" color={actionColors[log.action] || 'default'} />
                    </TableCell>
                    <TableCell>
                      <Chip label={log.entity_type} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell sx={{ maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <Typography variant="caption">{formatDetails(log.details)}</Typography>
                    </TableCell>
                    <TableCell><Typography variant="caption" color="text.secondary">{log.ip_address || '—'}</Typography></TableCell>
                  </TableRow>
                ))}
                {!loading && logs.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} align="center">
                      <Typography color="text.secondary" py={4}>No audit logs found</Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination component="div" count={total} page={page}
            onPageChange={(_, p) => setPage(p)} rowsPerPage={rowsPerPage}
            onRowsPerPageChange={e => { setRowsPerPage(parseInt(e.target.value)); setPage(0); }}
            rowsPerPageOptions={[10, 25, 50, 100]}
          />
        </CardContent>
      </Card>
    </Box>
  );
}
