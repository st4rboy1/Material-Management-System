import { Bell } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ActivityEntry {
  id: number;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: string | null;
  created_at: string;
  user_name: string | null;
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
  return ` #${isUuid ? id.slice(0, 8) + '…' : id}`;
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
                    {entry.entity_type}
                    {formatEntityId(entry.entity_id)}
                  </span>
                </div>
                {entry.details && (
                  <p className="text-xs text-text-primary mt-1 truncate">{entry.details}</p>
                )}
                {entry.user_name && (
                  <p className="text-[11px] text-muted-foreground mt-0.5">by {entry.user_name}</p>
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
