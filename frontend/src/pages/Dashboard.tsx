import { useState, useEffect } from 'react';
import api from '../services/api';
import PageHeader from '../components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import StatsRow from './dashboard/components/StatsRow';
import ChartsSection from './dashboard/components/ChartsSection';
import AlertsSection from './dashboard/components/AlertsSection';
import RecentTransactions from './dashboard/components/RecentTransactions';
import StatusSummary from './dashboard/components/StatusSummary';

interface DashboardStats {
  total_materials: number;
  low_stock_count: number;
  reorder_alert_count: number;
  overstock_count: number;
  total_suppliers: number;
  recent_transactions: number;
  pending_purchase_orders: number;
  total_warehouses: number;
  total_inventory_value: number;
}
interface MonthlyUsageItem {
  month: string;
  type: string;
  total_quantity: string;
}
interface MonthlyUsageChart {
  month: string;
  [type: string]: string | number;
}
interface StockByCategory {
  category: string;
  total_value: string;
}
interface Transaction {
  id: number;
  material_name: string;
  sku: string;
  type: string;
  quantity: number;
  performed_by_name: string;
}
interface LowStockAlert {
  id: number;
  name: string;
  sku: string;
  quantity: string;
  unit: string;
  minimum_stock: number;
  stock_percentage?: number;
}
interface ReorderAlert {
  id: number;
  name: string;
  sku: string;
  quantity: number;
  reorder_point: number;
  minimum_stock: number;
  unit: string;
  supplier_name?: string;
  warehouse_name?: string;
  stock_percentage: number;
  pending_pos: number;
}
interface OverstockAlert {
  id: number;
  name: string;
  sku: string;
  quantity: number;
  maximum_stock: number;
  unit: string;
  warehouse_name?: string;
  excess: number;
}
interface StockTrend {
  date: string;
  stock_in: number;
  stock_out: number;
}
interface StatusSummaryData {
  purchase_orders: {
    pending: number;
    approved: number;
    partial_received: number;
    received: number;
  };
  materials: { low_stock: number; out_of_stock: number; overstock: number };
  transactions: { issued: number; returned: number };
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statusSummary, setStatusSummary] = useState<StatusSummaryData | null>(null);
  const [monthlyUsage, setMonthlyUsage] = useState<MonthlyUsageChart[]>([]);
  const [stockByCategory, setStockByCategory] = useState<StockByCategory[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([]);
  const [lowStockAlerts, setLowStockAlerts] = useState<LowStockAlert[]>([]);
  const [reorderAlerts, setReorderAlerts] = useState<ReorderAlert[]>([]);
  const [overstockAlerts, setOverstockAlerts] = useState<OverstockAlert[]>([]);
  const [stockTrends, setStockTrends] = useState<StockTrend[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const [
          statsRes,
          summaryRes,
          usageRes,
          categoryRes,
          txnRes,
          alertRes,
          trendsRes,
          reorderRes,
          overstockRes,
        ] = await Promise.all([
          api.get('/dashboard/stats'),
          api.get('/dashboard/status-summary'),
          api.get('/dashboard/monthly-usage'),
          api.get('/dashboard/stock-by-category'),
          api.get('/dashboard/recent-transactions'),
          api.get('/dashboard/low-stock-alerts'),
          api.get('/dashboard/stock-trends'),
          api.get('/dashboard/reorder-alerts'),
          api.get('/dashboard/overstock-alerts'),
        ]);
        setStats(statsRes.data);
        setStatusSummary(summaryRes.data);
        const monthMap: Record<string, MonthlyUsageChart> = {};
        (usageRes.data as MonthlyUsageItem[]).forEach((item) => {
          if (!monthMap[item.month]) monthMap[item.month] = { month: item.month };
          monthMap[item.month][item.type] = parseFloat(item.total_quantity);
        });
        setMonthlyUsage(Object.values(monthMap));
        setStockByCategory(
          (categoryRes.data as StockByCategory[]).filter((c) => parseFloat(c.total_value) > 0),
        );
        setRecentTransactions(txnRes.data);
        setLowStockAlerts(alertRes.data);
        setReorderAlerts(reorderRes.data);
        setOverstockAlerts(overstockRes.data);
        setStockTrends(
          trendsRes.data.map((d: { date: string; stock_in: string; stock_out: string }) => ({
            ...d,
            stock_in: parseFloat(d.stock_in),
            stock_out: parseFloat(d.stock_out),
          })),
        );
      } catch (err) {
        console.error('Dashboard error:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div>
        <PageHeader title="Dashboard" />
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-[100px] rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-[350px] rounded-xl" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Overview of your material management system" />

      {/* Stat Cards */}
      <StatsRow stats={stats} />

      {/* Inventory Value Banner */}
      <Card className="bg-primary-500 text-white border-0 mb-4">
        <CardContent className="p-5">
          <p className="text-sm opacity-80">Total Inventory Value</p>
          <p className="text-3xl font-bold tracking-tight">
            ₱
            {stats?.total_inventory_value?.toLocaleString('en-US', { minimumFractionDigits: 2 }) ||
              '0.00'}
          </p>
        </CardContent>
      </Card>

      {/* System Status Overview */}
      {statusSummary && <StatusSummary statusSummary={statusSummary} />}

      {/* Charts */}
      <ChartsSection
        stockTrends={stockTrends}
        stockByCategory={stockByCategory}
        monthlyUsage={monthlyUsage}
      />

      {/* Bottom: Low Stock + Reorder + Recent Txns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <AlertsSection
          lowStockAlerts={lowStockAlerts}
          reorderAlerts={reorderAlerts}
          overstockAlerts={overstockAlerts}
        />
        <RecentTransactions recentTransactions={recentTransactions} />
      </div>
    </div>
  );
}
