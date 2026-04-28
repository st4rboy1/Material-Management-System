import { CheckCircle, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface DbNotification {
  id: number;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  link?: string | null;
  created_at: string;
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

interface InboxTabProps {
  loading: boolean;
  error: string | null;
  notifications: DbNotification[];
  onNotifClick: (notification: DbNotification) => void;
  onDelete: (id: number) => void;
}

export default function InboxTab({
  loading,
  error,
  notifications,
  onNotifClick,
  onDelete,
}: InboxTabProps) {
  if (loading) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
        <p className="text-sm">Loading inbox notifications...</p>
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

  if (notifications.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
        <CheckCircle className="size-7 text-success-500" />
        <p className="text-sm">Your inbox is empty</p>
      </div>
    );
  }

  return (
    <>
      {notifications.map((n) => (
        <div
          key={n.id}
          onClick={() => onNotifClick(n)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onNotifClick(n);
            }
          }}
          role="button"
          tabIndex={0}
          className={cn(
            'w-full text-left px-4 py-3 border-b border-border/50 last:border-0 flex items-start gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-inset',
            !n.is_read ? 'bg-primary-500/5 hover:bg-primary-500/10' : 'hover:bg-surface-alt/50',
          )}
        >
          <div
            className={cn(
              'mt-1.5 shrink-0 w-2.5 h-2.5 rounded-full',
              n.type === 'success'
                ? 'bg-success-500'
                : n.type === 'warning'
                  ? 'bg-warning-500'
                  : n.type === 'error'
                    ? 'bg-error-500'
                    : 'bg-info-500',
            )}
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <p className={cn('text-sm leading-tight', !n.is_read && 'font-semibold')}>
                {n.title}
              </p>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(n.id);
                }}
                className="shrink-0 size-5 rounded text-muted-foreground"
                title="Dismiss"
              >
                <X className="size-3" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 whitespace-normal break-words">
              {n.message}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">{timeAgo(n.created_at)}</p>
          </div>
          {!n.is_read && <span className="mt-1.5 shrink-0 w-2 h-2 rounded-full bg-primary-500" />}
        </div>
      ))}
    </>
  );
}
