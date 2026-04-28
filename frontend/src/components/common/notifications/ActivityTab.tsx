import { Bell } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface ActivityEntry {
  id: number;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: string | null;
  created_at: string;
  user_name: string | null;
  user_role?: string | null;
}

const ENTITY_ROUTES: Record<string, string> = {
  material: '/materials',
  category: '/categories',
  supplier: '/suppliers',
  warehouse: '/warehouses',
  user: '/users',
  purchase_order: '/purchase-orders',
  transaction: '/transactions',
};

const ENTITY_LABELS: Record<string, string> = {
  user: 'User account',
  purchase_order: 'Purchase order',
};

const IMAGE_DATA_PATTERN = /data:image\/[\w.+-]+;base64,[A-Za-z0-9+/=]+/g;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function toStartCase(value: string) {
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

const ACTION_COLORS: Record<string, string> = {
  CREATE: 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400',
  UPDATE: 'bg-info-100 text-info-700 dark:bg-info-500/20 dark:text-info-400',
  DELETE: 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400',
  APPROVE: 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400',
  REJECT: 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400',
  CANCEL: 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400',
  RECEIVE: 'bg-info-100 text-info-700 dark:bg-info-500/20 dark:text-info-400',
  LOGIN: 'bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-400',
  DEACTIVATE: 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400',
};

const roleBadgeVariant: Record<string, 'destructive' | 'warning' | 'default'> = {
  admin: 'destructive',
  manager: 'warning',
  staff: 'default',
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function formatEntityId(id: string | null) {
  if (!id) return '';
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(id);
  return isUuid ? '' : ` #${id}`;
}

function formatEntityType(entityType: string) {
  return ENTITY_LABELS[entityType] || toStartCase(entityType);
}

function formatActivityDetails(entityType: string, details: string | null) {
  if (!details) return '';

  const normalized = details
    .replace(IMAGE_DATA_PATTERN, '[image]')
    .replace(/\[object Object\]/gi, 'record')
    .replace(/\bavatar[_ ]?url\b/gi, 'Profile photo')
    .replace(/\bdepartmentId\b/gi, 'Department')
    .replace(/\bcompanyId\b/gi, 'Company')
    .replace(/\bNo fields changed\b/i, 'No visible changes');

  const normalizeValue = (value: string) => {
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
  };

  const parts = normalized
    .split('|')
    .map((p) => p.trim())
    .filter(Boolean);
  const formattedParts = parts.map((part) => {
    const [rawField, rawChange] = part.split(':').map((v) => v.trim());
    if (!rawField || !rawChange) return part;

    const pair = splitChange(rawChange);
    if (!pair) return `${toStartCase(rawField)}: ${normalizeValue(rawChange)}`;
    const [fromRaw, toRaw] = pair;

    return `${toStartCase(rawField)}: ${normalizeValue(fromRaw)} -> ${normalizeValue(toRaw)}`;
  });

  if (entityType === 'transaction') {
    const prioritized = formattedParts.filter((part) => {
      const field = part.split(':', 1)[0]?.trim().toLowerCase();
      return field === 'transaction type' || field === 'reference' || field === 'reference number';
    });
    const remainder = formattedParts.filter((part) => {
      const field = part.split(':', 1)[0]?.trim().toLowerCase();
      return (
        !field ||
        (field !== 'transaction type' && field !== 'reference' && field !== 'reference number')
      );
    });

    if (prioritized.length > 0) {
      return [...prioritized, ...remainder].join(' | ');
    }
  }

  if (formattedParts.length > 0) {
    return formattedParts.join(' | ');
  }

  return normalized;
}

function getActorName(userName: string | null) {
  return userName || '';
}

function getActorRole(userRole: string | null | undefined) {
  return userRole || null;
}

interface ActivityTabProps {
  loading: boolean;
  error: string | null;
  activity: ActivityEntry[];
  readIds: Set<number>;
  onEntryClick: (entry: ActivityEntry) => void;
}

export default function ActivityTab({
  loading,
  error,
  activity,
  readIds,
  onEntryClick,
}: ActivityTabProps) {
  if (loading) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
        <p className="text-sm">Loading recent activity...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-error-600 dark:text-error-400 px-4 text-center">
        <p className="text-sm">{error}</p>
      </div>
    );
  }

  if (activity.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
        <Bell className="size-7 opacity-30" />
        <p className="text-sm">No recent activity</p>
      </div>
    );
  }

  return (
    <>
      {activity.map((entry) => {
        const isUnread = !readIds.has(entry.id);
        const formattedDetails = formatActivityDetails(entry.entity_type, entry.details);
        return (
          <button
            type="button"
            key={entry.id}
            onClick={() => onEntryClick(entry)}
            className={cn(
              'w-full text-left px-4 py-3 border-b border-border/50 last:border-0 transition-colors',
              ENTITY_ROUTES[entry.entity_type] ? 'cursor-pointer' : 'cursor-default',
              isUnread ? 'bg-primary-500/5 hover:bg-primary-500/10' : 'hover:bg-surface-alt/50',
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={cn(
                      'px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide',
                      ACTION_COLORS[entry.action] ?? 'bg-surface-alt text-muted-foreground',
                    )}
                  >
                    {entry.action}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatEntityType(entry.entity_type)}
                    {formatEntityId(entry.entity_id)}
                  </span>
                </div>
                {formattedDetails && (
                  <p className="text-xs text-text-primary mt-1 whitespace-normal break-words">
                    {formattedDetails}
                  </p>
                )}
                {getActorName(entry.user_name) && (
                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-0.5 flex-wrap">
                    <span>by {getActorName(entry.user_name)}</span>
                    {getActorRole(entry.user_role) && (
                      <Badge
                        variant={roleBadgeVariant[getActorRole(entry.user_role) || ''] || 'default'}
                        className="text-[9px] px-1.5 py-0"
                      >
                        {getActorRole(entry.user_role)}
                      </Badge>
                    )}
                  </div>
                )}
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                  {timeAgo(entry.created_at)}
                </span>
                {isUnread && <span className="w-2 h-2 rounded-full bg-primary-500" />}
              </div>
            </div>
          </button>
        );
      })}
    </>
  );
}

export { ENTITY_ROUTES };
export type { ActivityEntry };
