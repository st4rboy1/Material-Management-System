import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend } from 'recharts';
import { HiOutlineCube, HiOutlineExclamation, HiOutlineTruck,
  HiOutlineSwitchHorizontal, HiOutlineShoppingCart, HiOutlineOfficeBuilding } from 'react-icons/hi';
import api from '../services/api';
import StatCard from '../components/common/StatCard';
import PageHeader from '../components/common/PageHeader';
import clsx from 'clsx';

const COLORS = ['#1976d2', '#dc004e', '#ff9800', '#4caf50', '#9c27b0', '#00bcd4', '#795548', '#607d8b'];

const typeColors: Record<string, string> = {
  purchase: 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400',
  issue: 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400',
  return: 'bg-info-100 text-info-700 dark:bg-info-500/20 dark:text-info-400',
  adjustment: 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400',
  transfer: 'bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-400',
};

interface DashboardStats {
  total_materials: number; low_stock_count: number; total_suppliers: number;
  recent_transactions: number; pending_purchase_orders: number; total_warehouses: number;
  total_inventory_value: number;
}
interface MonthlyUsageItem { month: string; type: string; total_quantity: string }
interface MonthlyUsageChart { month: string; [type: string]: string | number }
interface StockByCategory { category: string; total_value: string }
interface Transaction { id: number; material_name: string; sku: string; type: string; quantity: number; performed_by_name: string }
interface LowStockAlert { id: number; name: string; sku: string; quantity: string; unit: string; minimum_stock: number; stock_percentage?: number }
interface StockTrend { date: string; stock_in: number; stock_out: number }

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [monthlyUsage, setMonthlyUsage] = useState<MonthlyUsageChart[]>([]);
  const [stockByCategory, setStockByCategory] = useState<StockByCategory[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([]);
  const [lowStockAlerts, setLowStockAlerts] = useState<LowStockAlert[]>([]);
  const [stockTrends, setStockTrends] = useState<StockTrend[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const [statsRes, usageRes, categoryRes, txnRes, alertRes, trendsRes] = await Promise.all([
          api.get('/dashboard/stats'), api.get('/dashboard/monthly-usage'),
          api.get('/dashboard/stock-by-category'), api.get('/dashboard/recent-transactions'),
          api.get('/dashboard/low-stock-alerts'), api.get('/dashboard/stock-trends'),
        ]);
        setStats(statsRes.data);
        const monthMap: Record<string, MonthlyUsageChart> = {};
        (usageRes.data as MonthlyUsageItem[]).forEach(item => {
          if (!monthMap[item.month]) monthMap[item.month] = { month: item.month };
          monthMap[item.month][item.type] = parseFloat(item.total_quantity);
        });
        setMonthlyUsage(Object.values(monthMap));
        setStockByCategory((categoryRes.data as StockByCategory[]).filter(c => parseFloat(c.total_value) > 0));
        setRecentTransactions(txnRes.data);
        setLowStockAlerts(alertRes.data);
        setStockTrends(trendsRes.data.map((d: { date: string; stock_in: string; stock_out: string }) => ({
          ...d, stock_in: parseFloat(d.stock_in), stock_out: parseFloat(d.stock_out),
        })));
      } catch (err) { console.error('Dashboard error:', err); }
      finally { setLoading(false); }
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div>
        <PageHeader title="Dashboard" />
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-4">
          {[1,2,3,4,5,6].map(i => <div key={i} className="h-[100px] rounded-xl bg-surface border border-border animate-pulse" />)}
        </div>
        <div className="h-[350px] rounded-xl bg-surface border border-border animate-pulse" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Overview of your material management system" />

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-4">
        <StatCard title="Total Materials" value={stats?.total_materials || 0} icon={<HiOutlineCube size={20} />} color="#1976d2" />
        <StatCard title="Low Stock" value={stats?.low_stock_count || 0} icon={<HiOutlineExclamation size={20} />} color="#f44336" subtitle="Below minimum" />
        <StatCard title="Suppliers" value={stats?.total_suppliers || 0} icon={<HiOutlineTruck size={20} />} color="#ff9800" />
        <StatCard title="Recent Txns" value={stats?.recent_transactions || 0} icon={<HiOutlineSwitchHorizontal size={20} />} color="#4caf50" subtitle="Last 30 days" />
        <StatCard title="Pending POs" value={stats?.pending_purchase_orders || 0} icon={<HiOutlineShoppingCart size={20} />} color="#9c27b0" />
        <StatCard title="Warehouses" value={stats?.total_warehouses || 0} icon={<HiOutlineOfficeBuilding size={20} />} color="#00bcd4" />
      </div>

      {/* Inventory Value Banner */}
      <div className="rounded-xl bg-primary-500 text-white p-5 mb-4">
        <p className="text-sm opacity-80">Total Inventory Value</p>
        <p className="text-3xl font-bold">${stats?.total_inventory_value?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '0.00'}</p>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <div className="lg:col-span-2 bg-surface rounded-xl border border-border p-5">
          <h3 className="text-base font-semibold mb-3">Stock Trends (30 Days)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={stockTrends}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} />
              <YAxis /><Tooltip /><Legend />
              <Line type="monotone" dataKey="stock_in" stroke="#4caf50" name="Stock In" strokeWidth={2} />
              <Line type="monotone" dataKey="stock_out" stroke="#f44336" name="Stock Out" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-surface rounded-xl border border-border p-5">
          <h3 className="text-base font-semibold mb-3">Stock by Category</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={stockByCategory} dataKey="total_value" nameKey="category"
                cx="50%" cy="50%" outerRadius={100}
                label={({ category, percent }: { category: string; percent: number }) => `${category} ${(percent * 100).toFixed(0)}%`}>
                {stockByCategory.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v: number) => `$${parseFloat(String(v)).toLocaleString()}`} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Monthly Usage */}
      <div className="bg-surface rounded-xl border border-border p-5 mb-4">
        <h3 className="text-base font-semibold mb-3">Monthly Usage</h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={monthlyUsage}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="month" /><YAxis /><Tooltip /><Legend />
            <Bar dataKey="purchase" fill="#4caf50" name="Purchases" />
            <Bar dataKey="issue" fill="#f44336" name="Issues" />
            <Bar dataKey="return" fill="#2196f3" name="Returns" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Bottom: Low Stock + Recent Txns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Low Stock Alerts */}
        <div className="bg-surface rounded-xl border border-border overflow-hidden">
          <div className="p-4 border-b border-border">
            <h3 className="text-base font-semibold text-error-500">\u26A0\uFE0F Low Stock Alerts ({lowStockAlerts.length})</h3>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-surface-alt"><tr className="border-b border-border">
              <th className="text-left px-4 py-2 font-semibold">Material</th>
              <th className="text-left px-4 py-2 font-semibold">Current</th>
              <th className="text-left px-4 py-2 font-semibold">Min</th>
              <th className="text-left px-4 py-2 font-semibold">Status</th>
            </tr></thead>
            <tbody>
              {lowStockAlerts.slice(0, 8).map(item => (
                <tr key={item.id} className="border-b border-border/50">
                  <td className="px-4 py-2">
                    <div className="font-medium">{item.name}</div>
                    <div className="text-xs text-text-secondary">{item.sku}</div>
                  </td>
                  <td className="px-4 py-2">{item.quantity} {item.unit}</td>
                  <td className="px-4 py-2">{item.minimum_stock}</td>
                  <td className="px-4 py-2">
                    <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium',
                      parseFloat(item.quantity) === 0 ? 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400' : 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400'
                    )}>{parseFloat(item.quantity) === 0 ? 'Out of Stock' : `${item.stock_percentage || 0}%`}</span>
                  </td>
                </tr>
              ))}
              {lowStockAlerts.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-success-500">All materials are well stocked! \u2705</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Recent Transactions */}
        <div className="bg-surface rounded-xl border border-border overflow-hidden">
          <div className="p-4 border-b border-border">
            <h3 className="text-base font-semibold">Recent Transactions</h3>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-surface-alt"><tr className="border-b border-border">
              <th className="text-left px-4 py-2 font-semibold">Material</th>
              <th className="text-left px-4 py-2 font-semibold">Type</th>
              <th className="text-left px-4 py-2 font-semibold">Qty</th>
              <th className="text-left px-4 py-2 font-semibold">By</th>
            </tr></thead>
            <tbody>
              {recentTransactions.slice(0, 8).map(txn => (
                <tr key={txn.id} className="border-b border-border/50">
                  <td className="px-4 py-2">
                    <div className="font-medium">{txn.material_name}</div>
                    <div className="text-xs text-text-secondary">{txn.sku}</div>
                  </td>
                  <td className="px-4 py-2">
                    <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium', typeColors[txn.type] || 'bg-gray-100 text-gray-600')}>{txn.type}</span>
                  </td>
                  <td className="px-4 py-2">{txn.quantity}</td>
                  <td className="px-4 py-2 text-xs text-text-secondary">{txn.performed_by_name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
