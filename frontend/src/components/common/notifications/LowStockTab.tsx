import { AlertTriangle, CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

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

interface LowStockTabProps {
  loading: boolean;
  error: string | null;
  alerts: LowStockAlert[];
  onAlertClick: () => void;
}

export default function LowStockTab({ loading, error, alerts, onAlertClick }: LowStockTabProps) {
  if (loading) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
        <p className="text-sm">Loading low stock alerts...</p>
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

  if (alerts.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
        <CheckCircle className="size-7 text-success-500" />
        <p className="text-sm">All stock levels are healthy</p>
      </div>
    );
  }

  return (
    <>
      {alerts.map((alert) => {
        const pct = Math.min(100, Math.round(alert.stock_percentage));
        const critical = pct <= 25;
        const locationLabel = [alert.warehouse_name, alert.warehouse_location]
          .filter((part) => part && String(part).trim())
          .join(' - ');
        return (
          <button
            type="button"
            key={alert.id}
            onClick={onAlertClick}
            className="w-full text-left px-4 py-3 border-b border-border/50 hover:bg-surface-alt/50 last:border-0 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <div>
                <p className="text-sm font-medium leading-tight">{alert.name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{alert.sku}</p>
                {locationLabel && (
                  <p className="text-xs text-muted-foreground mt-0.5">{locationLabel}</p>
                )}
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
          </button>
        );
      })}
    </>
  );
}
