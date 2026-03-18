import { useState, useEffect, useCallback } from 'react';
import { Bell, AlertTriangle, CheckCircle, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';

/* ─── Types ─────────────────────────────────────────────────── */
interface LowStockAlert {
  id: number;
  name: string;
  sku: string;
  quantity: number;
  minimum_stock: number;
  stock_percentage: number;
}

interface ActivityEntry {
  id: number;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: string | null;
  created_at: string;
  user_name: string | null;
}

interface DbNotification {
  id: number;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  link?: string | null;
  created_at: string;
}

/* ─── Helpers ────────────────────────────────────────────────── */
const POLL_MS = 5 * 60 * 1000;
const LS_KEY = 'mms_read_activity';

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

// If entity_id looks like a UUID, shorten it to first 8 chars
function formatEntityId(id: string | null) {
  if (!id) return '';
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(id);
  return ` #${isUuid ? id.slice(0, 8) + '…' : id}`;
}

function loadReadIds(): Set<number> {
  try {
    return new Set(JSON.parse(localStorage.getItem(LS_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function normalizeList<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (
    payload &&
    typeof payload === 'object' &&
    Array.isArray((payload as { data?: unknown }).data)
  ) {
    return (payload as { data: T[] }).data;
  }
  return [];
}

/* ─── Component ──────────────────────────────────────────────── */
export default function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'alerts' | 'activity' | 'inbox'>('alerts');
  const [alerts, setAlerts] = useState<LowStockAlert[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [notifications, setNotifications] = useState<DbNotification[]>([]);
  const [readIds, setReadIds] = useState<Set<number>>(loadReadIds);
  const [loadingAlerts, setLoadingAlerts] = useState(true);
  const [loadingActivity, setLoadingActivity] = useState(true);
  const [loadingInbox, setLoadingInbox] = useState(true);
  const [alertsError, setAlertsError] = useState<string | null>(null);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [inboxError, setInboxError] = useState<string | null>(null);

  const fetchAlerts = useCallback(async () => {
    setLoadingAlerts(true);
    setAlertsError(null);
    try {
      const res = await api.get('/dashboard/low-stock-alerts');
      setAlerts(normalizeList<LowStockAlert>(res.data));
    } catch {
      setAlerts([]);
      setAlertsError('Unable to load low stock alerts.');
    } finally {
      setLoadingAlerts(false);
    }
  }, []);

  const fetchActivity = useCallback(async () => {
    setLoadingActivity(true);
    setActivityError(null);
    try {
      const res = await api.get('/audit/recent', { params: { limit: 15 } });
      setActivity(normalizeList<ActivityEntry>(res.data));
    } catch {
      setActivity([]);
      setActivityError('Unable to load recent activity.');
    } finally {
      setLoadingActivity(false);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    setLoadingInbox(true);
    setInboxError(null);
    try {
      const res = await api.get('/notifications', { params: { limit: 20 } });
      setNotifications(normalizeList<DbNotification>(res.data));
    } catch {
      setNotifications([]);
      setInboxError('Unable to load inbox notifications.');
    } finally {
      setLoadingInbox(false);
    }
  }, []);

  useEffect(() => {
    fetchAlerts();
    fetchActivity();
    fetchNotifications();
    const t = setInterval(() => {
      fetchAlerts();
      fetchActivity();
      fetchNotifications();
    }, POLL_MS);
    return () => clearInterval(t);
  }, [fetchAlerts, fetchActivity, fetchNotifications]);

  // Derived counts
  const unreadActivity = activity.filter((e) => !readIds.has(e.id)).length;
  const unreadNotif = notifications.filter((n) => !n.is_read).length;
  const totalBadge = alerts.length + unreadActivity + unreadNotif;

  const markOneNotifRead = async (id: number) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    try {
      await api.patch(`/notifications/${id}/read`);
    } catch {
      fetchNotifications();
    }
  };

  const deleteNotif = async (id: number) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    try {
      await api.delete(`/notifications/${id}`);
    } catch {
      fetchNotifications();
    }
  };

  const markAllNotifsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    try {
      await api.patch('/notifications/mark-all-read');
    } catch {
      fetchNotifications();
    }
  };

  const markAllRead = () => {
    const next = new Set([...readIds, ...activity.map((e) => e.id)]);
    setReadIds(next);
    localStorage.setItem(LS_KEY, JSON.stringify([...next]));
  };

  const markOneRead = (id: number) => {
    const next = new Set([...readIds, id]);
    setReadIds(next);
    localStorage.setItem(LS_KEY, JSON.stringify([...next]));
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/* Bell button */}
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="relative" title="Notifications">
          <Bell className="size-5" />
          {totalBadge > 0 && (
            <span className="absolute top-1 right-1 min-w-[16px] h-4 px-0.5 rounded-full bg-error-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
              {totalBadge > 99 ? '99+' : totalBadge}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      {/* Panel */}
      <PopoverContent align="end" className="w-96 p-0 flex flex-col overflow-hidden">
        {/* Panel header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
          <span className="text-sm font-semibold">Notifications</span>
          {tab === 'activity' && unreadActivity > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={markAllRead}
              className="flex items-center gap-1 text-xs text-primary-500 hover:text-primary-600 font-medium h-auto py-1 px-2"
            >
              <CheckCircle className="size-3.5" />
              Mark all as read
            </Button>
          )}
          {tab === 'inbox' && unreadNotif > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={markAllNotifsRead}
              className="flex items-center gap-1 text-xs text-primary-500 hover:text-primary-600 font-medium h-auto py-1 px-2"
            >
              <CheckCircle className="size-3.5" />
              Mark all as read
            </Button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border shrink-0">
          {(['alerts', 'activity', 'inbox'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                'flex-1 py-2.5 text-xs font-medium transition-colors',
                tab === t
                  ? 'text-primary-500 border-b-2 border-primary-500'
                  : 'text-muted-foreground hover:text-text-primary',
              )}
            >
              {t === 'alerts' ? 'Low Stock' : t === 'activity' ? 'Activity' : 'Inbox'}
              {t === 'alerts' && alerts.length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400 text-[10px] font-bold">
                  {alerts.length}
                </span>
              )}
              {t === 'activity' && unreadActivity > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-400 text-[10px] font-bold">
                  {unreadActivity}
                </span>
              )}
              {t === 'inbox' && unreadNotif > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-400 text-[10px] font-bold">
                  {unreadNotif}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab body */}
        <ScrollArea className="max-h-80">
          {/* ── Low Stock tab ── */}
          {tab === 'alerts' &&
            (loadingAlerts ? (
              <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
                <p className="text-sm">Loading low stock alerts...</p>
              </div>
            ) : alertsError ? (
              <div className="flex flex-col items-center gap-2 py-10 text-error-600 dark:text-error-400 px-4 text-center">
                <p className="text-sm">{alertsError}</p>
              </div>
            ) : alerts.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
                <CheckCircle className="size-7 text-success-500" />
                <p className="text-sm">All stock levels are healthy</p>
              </div>
            ) : (
              alerts.map((alert) => {
                const pct = Math.min(100, Math.round(alert.stock_percentage));
                const critical = pct <= 25;
                return (
                  <div
                    key={alert.id}
                    onClick={() => {
                      setOpen(false);
                      navigate('/materials');
                    }}
                    className="px-4 py-3 border-b border-border/50 hover:bg-surface-alt/50 last:border-0 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div>
                        <p className="text-sm font-medium leading-tight">{alert.name}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{alert.sku}</p>
                      </div>
                      <span
                        className={cn(
                          'flex items-center gap-1 shrink-0 px-2 py-0.5 rounded-full text-xs font-medium',
                          critical
                            ? 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400'
                            : 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400',
                        )}
                      >
                        <AlertTriangle className="size-3" />
                        {critical ? 'Critical' : 'Low'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-surface-alt overflow-hidden">
                        <div
                          className={cn(
                            'h-full rounded-full',
                            critical ? 'bg-error-500' : 'bg-warning-500',
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground shrink-0">
                        {alert.quantity} / {alert.minimum_stock} min
                      </span>
                    </div>
                  </div>
                );
              })
            ))}

          {/* ── Recent Activity tab ── */}
          {tab === 'activity' &&
            (loadingActivity ? (
              <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
                <p className="text-sm">Loading recent activity...</p>
              </div>
            ) : activityError ? (
              <div className="flex flex-col items-center gap-2 py-10 text-error-600 dark:text-error-400 px-4 text-center">
                <p className="text-sm">{activityError}</p>
              </div>
            ) : activity.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
                <Bell className="size-7 opacity-30" />
                <p className="text-sm">No recent activity</p>
              </div>
            ) : (
              activity.map((entry) => {
                const isUnread = !readIds.has(entry.id);
                return (
                  <div
                    key={entry.id}
                    onClick={() => {
                      markOneRead(entry.id);
                      const route = ENTITY_ROUTES[entry.entity_type];
                      if (route) {
                        setOpen(false);
                        navigate(route);
                      }
                    }}
                    className={cn(
                      'px-4 py-3 border-b border-border/50 last:border-0 transition-colors',
                      ENTITY_ROUTES[entry.entity_type] ? 'cursor-pointer' : 'cursor-default',
                      isUnread
                        ? 'bg-primary-500/5 hover:bg-primary-500/10'
                        : 'hover:bg-surface-alt/50',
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
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            by {entry.user_name}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                          {timeAgo(entry.created_at)}
                        </span>
                        {isUnread && <span className="w-2 h-2 rounded-full bg-primary-500" />}
                      </div>
                    </div>
                  </div>
                );
              })
            ))}
          {/* ── Inbox tab ── */}
          {tab === 'inbox' &&
            (loadingInbox ? (
              <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
                <p className="text-sm">Loading inbox notifications...</p>
              </div>
            ) : inboxError ? (
              <div className="flex flex-col items-center gap-2 py-10 text-error-600 dark:text-error-400 px-4 text-center">
                <p className="text-sm">{inboxError}</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
                <CheckCircle className="size-7 text-success-500" />
                <p className="text-sm">Your inbox is empty</p>
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => {
                    markOneNotifRead(n.id);
                    if (n.link) {
                      setOpen(false);
                      navigate(n.link);
                    }
                  }}
                  className={cn(
                    'px-4 py-3 border-b border-border/50 last:border-0 flex items-start gap-3 transition-colors',
                    n.link ? 'cursor-pointer' : 'cursor-default',
                    !n.is_read
                      ? 'bg-primary-500/5 hover:bg-primary-500/10'
                      : 'hover:bg-surface-alt/50',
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
                          deleteNotif(n.id);
                        }}
                        className="shrink-0 size-5 rounded text-muted-foreground"
                        title="Dismiss"
                      >
                        <X className="size-3" />
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.message}</p>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {timeAgo(n.created_at)}
                    </p>
                  </div>
                  {!n.is_read && (
                    <span className="mt-1.5 shrink-0 w-2 h-2 rounded-full bg-primary-500" />
                  )}
                </div>
              ))
            ))}
        </ScrollArea>
        {user?.role === 'admin' && (
          <>
            <Separator />
            <div className="px-4 py-2.5 text-center shrink-0">
              <Button
                variant="link"
                size="sm"
                onClick={() => {
                  setOpen(false);
                  navigate('/audit');
                }}
                className="text-xs text-primary-500 hover:text-primary-600 font-medium"
              >
                View full audit log →
              </Button>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
