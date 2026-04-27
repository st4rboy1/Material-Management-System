import { useState, useEffect, useCallback } from 'react';
import { Bell, CheckCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import LowStockTab from './notifications/LowStockTab';
import ActivityTab, { ENTITY_ROUTES } from './notifications/ActivityTab';
import type { ActivityEntry } from './notifications/ActivityTab';
import InboxTab from './notifications/InboxTab';

/* ─── Types ─────────────────────────────────────────────────── */
interface LowStockAlert {
  id: number;
  name: string;
  sku: string;
  quantity: number;
  minimum_stock: number;
  stock_percentage: number;
  warehouse_name?: string;
  warehouse_location?: string;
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

  const handleActivityEntryClick = (entry: ActivityEntry) => {
    markOneRead(entry.id);
    const route = ENTITY_ROUTES[entry.entity_type];
    if (route) {
      setOpen(false);
      navigate(route);
    }
  };

  const handleNotifClick = (n: DbNotification) => {
    markOneNotifRead(n.id);
    if (n.link) {
      setOpen(false);
      navigate(n.link);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/* Bell button */}
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="relative"
          title="Notifications"
          aria-label="Notifications"
        >
          <Bell className="size-5" />
          {totalBadge > 0 && (
            <span className="absolute top-1 right-1 min-w-[16px] h-4 px-0.5 rounded-full bg-error-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
              {totalBadge > 99 ? '99+' : totalBadge}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      {/* Panel */}
      <PopoverContent align="end" className="w-96 p-0 flex flex-col max-h-96">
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
        <div className="flex border-b border-border shrink-0" role="tablist">
          {(['alerts', 'activity', 'inbox'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              type="button"
              role="tab"
              {...(tab === t && { 'aria-selected': 'true' })}
              {...(tab !== t && { 'aria-selected': 'false' })}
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
        <div className="flex-1 overflow-y-auto">
          <ScrollArea className="h-full">
            {tab === 'alerts' && (
              <LowStockTab
                loading={loadingAlerts}
                error={alertsError}
                alerts={alerts}
                onAlertClick={() => {
                  setOpen(false);
                  navigate('/materials');
                }}
              />
            )}

            {tab === 'activity' && (
              <ActivityTab
                loading={loadingActivity}
                error={activityError}
                activity={activity}
                readIds={readIds}
                onEntryClick={handleActivityEntryClick}
              />
            )}

            {tab === 'inbox' && (
              <InboxTab
                loading={loadingInbox}
                error={inboxError}
                notifications={notifications}
                onNotifClick={handleNotifClick}
                onDelete={deleteNotif}
              />
            )}
          </ScrollArea>
        </div>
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
