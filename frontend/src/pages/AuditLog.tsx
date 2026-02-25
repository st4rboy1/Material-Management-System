import React, { useState, useEffect, useCallback } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlineSearch } from 'react-icons/hi';
import api from '../services/api';
import PageHeader from '../components/common/PageHeader';
import TableSkeleton from '../components/common/TableSkeleton';
import clsx from 'clsx';

const actionColors: Record<string, string> = {
  CREATE: 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400',
  UPDATE: 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400',
  DELETE: 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400',
  LOGIN: 'bg-info-100 text-info-700 dark:bg-info-500/20 dark:text-info-400',
  APPROVE: 'bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-400',
  REJECT: 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400',
};

interface AuditLogEntry { id:number; created_at:string; user_name?:string; user_email?:string; action:string; entity_type:string; details?:string|Record<string,unknown>; ip_address?:string }
interface Filters { action:string; entity_type:string; search:string }

export default function AuditLog() {
  const { enqueueSnackbar } = useSnackbar();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit] = useState(25);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState<Filters>({ action:'', entity_type:'', search:'' });

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string,any> = { page, limit };
      if (filters.action) params.action = filters.action;
      if (filters.entity_type) params.entity_type = filters.entity_type;
      if (filters.search) params.search = filters.search;
      const res = await api.get('/audit', { params });
      setLogs(res.data.data || res.data); setTotal(res.data.pagination?.total || 0);
    } catch { enqueueSnackbar('Failed to load audit logs', { variant:'error' }); }
    finally { setLoading(false); }
  }, [page, limit, filters, enqueueSnackbar]);

  useEffect(() => { const t = setTimeout(loadLogs, 300); return () => clearTimeout(t); }, [loadLogs]);

  const handleFilterChange = (key: keyof Filters) => (e: React.ChangeEvent<HTMLInputElement|HTMLSelectElement>) => {
    setFilters(prev => ({ ...prev, [key]: e.target.value })); setPage(1);
  };

  const formatDetails = (details: AuditLogEntry['details']): string => {
    if (!details) return '\u2014';
    if (typeof details === 'string') return details;
    try { return JSON.stringify(details).slice(0, 80) + '...'; } catch { return '\u2014'; }
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div>
      <PageHeader title="Audit Log" subtitle="Track all system activities" />

      <div className="bg-surface rounded-xl border border-border p-4 mb-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" size={18} />
            <input value={filters.search} onChange={handleFilterChange('search')} placeholder="Search by user or details..."
              className="w-full pl-10 pr-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm" />
          </div>
          <div className="md:col-span-3">
            <select value={filters.action} onChange={handleFilterChange('action')}
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
              <option value="">All Actions</option>
              {['CREATE','UPDATE','DELETE','LOGIN','APPROVE','REJECT'].map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
          <div className="md:col-span-3">
            <select value={filters.entity_type} onChange={handleFilterChange('entity_type')}
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
              <option value="">All Entities</option>
              {['material','category','supplier','transaction','purchase_order','warehouse','user'].map(e => <option key={e} value={e}>{e}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt"><tr className="border-b border-border">
              <th className="text-left px-4 py-3 font-semibold">Timestamp</th>
              <th className="text-left px-4 py-3 font-semibold">User</th>
              <th className="text-left px-4 py-3 font-semibold">Action</th>
              <th className="text-left px-4 py-3 font-semibold">Entity</th>
              <th className="text-left px-4 py-3 font-semibold">Details</th>
              <th className="text-left px-4 py-3 font-semibold">IP Address</th>
            </tr></thead>
            <tbody>
              {loading && <TableSkeleton columns={6} />}
              {!loading && logs.map(log => (
                <tr key={log.id} className="border-b border-border/50 hover:bg-surface-alt/50">
                  <td className="px-4 py-3 text-xs whitespace-nowrap">{new Date(log.created_at).toLocaleString()}</td>
                  <td className="px-4 py-3 font-medium">{log.user_name || log.user_email || '\u2014'}</td>
                  <td className="px-4 py-3"><span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium', actionColors[log.action] || 'bg-gray-100 text-gray-600')}>{log.action}</span></td>
                  <td className="px-4 py-3"><span className="px-2 py-0.5 rounded border border-border text-xs">{log.entity_type}</span></td>
                  <td className="px-4 py-3 max-w-[300px] truncate text-xs text-text-secondary">{formatDetails(log.details)}</td>
                  <td className="px-4 py-3 text-xs text-text-secondary">{log.ip_address || '\u2014'}</td>
                </tr>
              ))}
              {!loading && logs.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-text-secondary">No audit logs found</td></tr>}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
            <span className="text-text-secondary">Page {page} of {totalPages} ({total} entries)</span>
            <div className="flex gap-1">
              <button disabled={page <= 1} onClick={() => setPage(p=>p-1)} className="px-3 py-1 rounded border border-border hover:bg-surface-alt disabled:opacity-40">Prev</button>
              <button disabled={page >= totalPages} onClick={() => setPage(p=>p+1)} className="px-3 py-1 rounded border border-border hover:bg-surface-alt disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
