import React, { useState, useEffect, useCallback } from 'react';
import { useSnackbar } from 'notistack';
import { Search, Eye } from 'lucide-react';
import api from '../services/api';
import PageHeader from '../components/common/PageHeader';
import TableSkeleton from '../components/common/TableSkeleton';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { formatDateTime } from '../lib/date';

const actionBadgeVariant: Record<
  string,
  'success' | 'info' | 'destructive' | 'purple' | 'secondary' | 'warning' | 'default'
> = {
  CREATE: 'success',
  UPDATE: 'info',
  DELETE: 'destructive',
  LOGIN: 'purple',
  REGISTER: 'success',
  CHANGE_PASSWORD: 'info',
  UPDATE_PASSWORD_POLICY: 'warning',
  DEACTIVATE: 'destructive',
  APPROVE: 'default',
  REJECT: 'destructive',
  RECEIVE: 'success',
  CANCEL: 'destructive',
  ARCHIVE: 'warning',
  RESTORE: 'success',
  ASSIGN: 'info',
  UPDATE_LAYOUT: 'info',
};

const roleBadgeVariant: Record<string, 'destructive' | 'warning' | 'default'> = {
  admin: 'destructive',
  manager: 'warning',
  staff: 'default',
};

interface AuditLogEntry {
  id: number;
  created_at: string;
  user_name?: string;
  user_email?: string;
  user_role?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string;
  details?: string | null;
  ip_address?: string;
}
interface Filters {
  action: string;
  entity_type: string;
  search: string;
}

const ENTITY_LABELS: Record<string, string> = {
  purchase_order: 'Purchase Order',
};

const IMAGE_DATA_PATTERN = /data:image\/[\w.+-]+;base64,[A-Za-z0-9+/=]+/g;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function toStartCase(value: string): string {
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function splitChange(rawChange: string): [string, string] | null {
  const m = rawChange.match(/^(.*?)(?:\u2192|->)(.*)$/);
  if (!m) return null;
  const from = m[1].trim() || 'not set';
  const to = m[2].trim() || 'not set';
  return [from, to];
}

function formatEntityType(entityType: string): string {
  if (!entityType) return 'Unknown';
  return ENTITY_LABELS[entityType] || toStartCase(entityType);
}

function formatEntityId(entityId?: string): string {
  if (!entityId) return '\u2014';
  if (UUID_PATTERN.test(entityId)) {
    return `${entityId.slice(0, 8)}...`;
  }
  return entityId;
}

function normalizeChangeValue(value: string): string {
  const clean = value
    .trim()
    .replace(/(?:\[object Object\]|\brecord\b)/gi, 'selected value')
    .replace(/\(\+(\d+)\s+more\)/gi, 'and $1 more changes');
  if (!clean) return clean;
  if (/^\[image\]$/i.test(clean)) return 'image';
  if (/^undefined$/i.test(clean)) return 'not set';
  if (/^null$/i.test(clean)) return 'none';
  if (UUID_PATTERN.test(clean)) return `${clean.slice(0, 8)}...`;
  return clean;
}

function formatAuditDetails(details?: string | null): string {
  if (!details) return '\u2014';

  const normalized = details
    .replace(IMAGE_DATA_PATTERN, '[image]')
    .replace(/\bavatar[_ ]?url\b/gi, 'Profile photo')
    .replace(/\bdepartmentId\b/gi, 'Department')
    .replace(/\bcompanyId\b/gi, 'Company')
    .replace(/\bNo fields changed\b/i, 'No visible changes');

  const parts = normalized
    .split('|')
    .map((p) => p.trim())
    .filter(Boolean);
  const formattedParts = parts.map((part) => {
    const [rawField, rawChange] = part.split(':').map((v) => v.trim());
    if (!rawField || !rawChange) return part;

    const pair = splitChange(rawChange);
    if (!pair) {
      return `${toStartCase(rawField)}: ${normalizeChangeValue(rawChange)}`;
    }
    const [fromRaw, toRaw] = pair;

    const field = toStartCase(rawField);
    const from = normalizeChangeValue(fromRaw);
    const to = normalizeChangeValue(toRaw);
    return `${field}: ${from} -> ${to}`;
  });

  if (formattedParts.length > 0) {
    return formattedParts.join(' | ');
  }

  return normalized;
}

export default function AuditLog() {
  const { enqueueSnackbar } = useSnackbar();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit] = useState(50);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState<Filters>({ action: '', entity_type: '', search: '' });
  const [viewLog, setViewLog] = useState<AuditLogEntry | null>(null);
  const debounceTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page, limit };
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
  }, [page, limit, filters, enqueueSnackbar]);

  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(loadLogs, 400);
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [loadLogs, page]);

  const handleFilterChange =
    (key: keyof Filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setFilters((prev) => ({ ...prev, [key]: e.target.value }));
      setPage(1);
    };

  const totalPages = Math.ceil(total / limit);

  return (
    <div>
      <PageHeader title="Audit Log" subtitle="Track all system activities" />

      <Card className="p-4 mb-4">
        <div className="space-y-4">
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              size={18}
            />
            <Input
              value={filters.search}
              onChange={handleFilterChange('search')}
              placeholder="Search by user or details..."
              className="pl-10 w-full"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-2 items-end">
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-2">Action</label>
              <select
                value={filters.action}
                onChange={handleFilterChange('action')}
                aria-label="Filter by action"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="">All Actions</option>
                {[
                  'CREATE',
                  'UPDATE',
                  'DELETE',
                  'LOGIN',
                  'REGISTER',
                  'CHANGE_PASSWORD',
                  'UPDATE_PASSWORD_POLICY',
                  'DEACTIVATE',
                  'APPROVE',
                  'REJECT',
                  'RECEIVE',
                  'CANCEL',
                  'ARCHIVE',
                  'RESTORE',
                  'ASSIGN',
                  'UPDATE_LAYOUT',
                ].map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-2">
                Entity Type
              </label>
              <select
                value={filters.entity_type}
                onChange={handleFilterChange('entity_type')}
                aria-label="Filter by entity type"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="">All Entities</option>
                {[
                  'material',
                  'category',
                  'supplier',
                  'transaction',
                  'purchase_order',
                  'warehouse',
                  'user',
                  'department',
                ].map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt">
              <tr className="border-b border-border">
                <th className="text-left px-4 py-3 font-semibold">Timestamp</th>
                <th className="text-left px-4 py-3 font-semibold">User</th>
                <th className="text-left px-4 py-3 font-semibold">Action</th>
                <th className="text-left px-4 py-3 font-semibold">Entity</th>
                <th className="text-left px-4 py-3 font-semibold">Details</th>
                <th className="text-left px-4 py-3 font-semibold">IP Address</th>
                <th className="text-left px-4 py-3 font-semibold sr-only">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <TableSkeleton columns={7} />}
              {!loading &&
                logs.map((log) => (
                  <tr key={log.id} className="border-b border-border/50 hover:bg-surface-alt/50">
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      {formatDateTime(log.created_at, undefined, undefined, '—')}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium">
                          {log.user_name || log.user_email || '—'}
                        </span>
                        {log.user_role && (
                          <Badge
                            variant={roleBadgeVariant[log.user_role] || 'default'}
                            className="text-[10px] px-1.5 py-0.5"
                          >
                            {log.user_role}
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={actionBadgeVariant[log.action] || 'secondary'}>
                        {log.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{formatEntityType(log.entity_type)}</Badge>
                      {log.entity_id && (
                        <span className="ml-1 text-xs text-muted-foreground">
                          #{formatEntityId(log.entity_id)}
                        </span>
                      )}
                    </td>
                    <td
                      className="px-4 py-3 max-w-[420px] text-xs text-muted-foreground whitespace-normal break-words"
                      title={formatAuditDetails(log.details)}
                    >
                      {formatAuditDetails(log.details)}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {log.ip_address || '\u2014'}
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setViewLog(log)}
                        title="View details"
                        aria-label="View details"
                      >
                        <Eye className="size-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              {!loading && logs.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    No audit logs found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
            <span className="text-muted-foreground">
              Page {page} of {totalPages} ({total} entries)
            </span>
            <div className="flex gap-1">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Dialog
        open={!!viewLog}
        onOpenChange={(open: boolean) => {
          if (!open) setViewLog(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Audit Log Details</DialogTitle>
            <DialogDescription>View complete details of this audit log entry</DialogDescription>
          </DialogHeader>
          {viewLog && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-[120px_1fr] gap-2">
                <span className="font-medium">Timestamp</span>
                <span>{formatDateTime(viewLog.created_at, undefined, undefined, '—')}</span>
                <span className="font-medium">User</span>
                <div className="flex items-center gap-2 flex-wrap">
                  <span>{viewLog.user_name || viewLog.user_email || '—'}</span>
                  {viewLog.user_role && (
                    <Badge
                      variant={roleBadgeVariant[viewLog.user_role] || 'default'}
                      className="text-[10px] px-1.5 py-0.5"
                    >
                      {viewLog.user_role}
                    </Badge>
                  )}
                </div>
                <span className="font-medium">Action</span>
                <span>
                  <Badge variant={actionBadgeVariant[viewLog.action] || 'secondary'}>
                    {viewLog.action}
                  </Badge>
                </span>
                <span className="font-medium">Entity Type</span>
                <span>
                  <Badge variant="outline">{formatEntityType(viewLog.entity_type)}</Badge>
                </span>
                <span className="font-medium">Entity ID</span>
                <span>{formatEntityId(viewLog.entity_id)}</span>
                <span className="font-medium">IP Address</span>
                <span className="text-muted-foreground">{viewLog.ip_address || '\u2014'}</span>
                <span className="font-medium">Details</span>
                <span className="text-muted-foreground whitespace-pre-wrap break-all">
                  {formatAuditDetails(viewLog.details)}
                </span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
