import { useState, useEffect } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend
} from 'recharts';
import {
  HiOutlineCube, HiOutlineExclamation, HiOutlineTruck,
  HiOutlineSwitchHorizontal, HiOutlineShoppingCart, HiOutlineOfficeBuilding
} from 'react-icons/hi';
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
  total_materials: number; low_stock_count: number; reorder_alert_count: number; overstock_count: number;
  total_suppliers: number; recent_transactions: number; pending_purchase_orders: number; total_warehouses: number;
  total_inventory_value: number;
}
interface MonthlyUsageItem { month: string; type: string; total_quantity: string }
interface MonthlyUsageChart { month: string;[type: string]: string | number }
interface StockByCategory { category: string; total_value: string }
interface Transaction { id: number; material_name: string; sku: string; type: string; quantity: number; performed_by_name: string }
interface LowStockAlert { id: number; name: string; sku: string; quantity: string; unit: string; minimum_stock: number; stock_percentage?: number }
interface ReorderAlert { id: number; name: string; sku: string; quantity: number; reorder_point: number; minimum_stock: number; unit: string; supplier_name?: string; warehouse_name?: string; stock_percentage: number; pending_pos: number }
interface OverstockAlert { id: number; name: string; sku: string; quantity: number; maximum_stock: number; unit: string; warehouse_name?: string; excess: number }
interface StockTrend { date: string; stock_in: number; stock_out: number }
interface StatusSummary {
  purchase_orders: { pending: number; approved: number; partial_received: number; received: number };
  materials: { low_stock: number; out_of_stock: number; overstock: number };
  transactions: { issued: number; returned: number };
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statusSummary, setStatusSummary] = useState<StatusSummary | null>(null);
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
        const [statsRes, summaryRes, usageRes, categoryRes, txnRes, alertRes, trendsRes, reorderRes, overstockRes] = await Promise.all([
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
        (usageRes.data as MonthlyUsageItem[]).forEach(item => {
          if (!monthMap[item.month]) monthMap[item.month] = { month: item.month };
          monthMap[item.month][item.type] = parseFloat(item.total_quantity);
        });
        setMonthlyUsage(Object.values(monthMap));
        setStockByCategory((categoryRes.data as StockByCategory[]).filter(c => parseFloat(c.total_value) > 0));
        setRecentTransactions(txnRes.data);
        setLowStockAlerts(alertRes.data);
        setReorderAlerts(reorderRes.data);
        setOverstockAlerts(overstockRes.data);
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
          {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="h-[100px] rounded-xl bg-surface border border-border animate-pulse" />)}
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
        <StatCard title="Reorder" value={stats?.reorder_alert_count || 0} icon={<HiOutlineShoppingCart size={20} />} color="#ff9800" subtitle="At reorder point" />
        <StatCard title="Overstocked" value={stats?.overstock_count || 0} icon={<HiOutlineOfficeBuilding size={20} />} color="#9c27b0" subtitle="Above maximum" />
        <StatCard title="Suppliers" value={stats?.total_suppliers || 0} icon={<HiOutlineTruck size={20} />} color="#607d8b" />
        <StatCard title="Pending POs" value={stats?.pending_purchase_orders || 0} icon={<HiOutlineSwitchHorizontal size={20} />} color="#00bcd4" />
      </div>

      {/* Inventory Value Banner */}
      <div className="rounded-xl bg-primary-500 text-white p-5 mb-4">
        <p className="text-sm opacity-80">Total Inventory Value</p>
        <p className="text-3xl font-bold">₱{stats?.total_inventory_value?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '0.00'}</p>
      </div>

      {/* System Status Overview */}
      {statusSummary && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          {/* Purchase Orders Status */}
          <div className="bg-surface rounded-xl border border-border p-5">
            <h3 className="text-sm font-semibold mb-4 text-blue-600 dark:text-blue-400">📋 Purchase Orders</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-text-secondary">Pending</span>
                <span className="inline-flex px-3 py-1 rounded-full bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400 font-semibold text-sm">{statusSummary.purchase_orders.pending}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-text-secondary">Approved</span>
                <span className="inline-flex px-3 py-1 rounded-full bg-info-100 text-info-700 dark:bg-info-500/20 dark:text-info-400 font-semibold text-sm">{statusSummary.purchase_orders.approved}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-text-secondary">Partial Received</span>
                <span className="inline-flex px-3 py-1 rounded-full bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-400 font-semibold text-sm">{statusSummary.purchase_orders.partial_received}</span>
              </div>
              <div className="flex justify-between items-center border-t border-border pt-2 mt-2">
                <span className="text-sm font-medium">Received</span>
                <span className="inline-flex px-3 py-1 rounded-full bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400 font-semibold text-sm">{statusSummary.purchase_orders.received}</span>
              </div>
            </div>
          </div>

          {/* Materials Status */}
          <div className="bg-surface rounded-xl border border-border p-5">
            <h3 className="text-sm font-semibold mb-4 text-green-600 dark:text-green-400">📦 Materials</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-text-secondary">Low Stock</span>
                <span className="inline-flex px-3 py-1 rounded-full bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400 font-semibold text-sm">{statusSummary.materials.low_stock}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-text-secondary">Out of Stock</span>
                <span className="inline-flex px-3 py-1 rounded-full bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400 font-semibold text-sm">{statusSummary.materials.out_of_stock}</span>
              </div>
              <div className="flex justify-between items-center border-t border-border pt-2 mt-2">
                <span className="text-sm font-medium">Overstock</span>
                <span className="inline-flex px-3 py-1 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-400 font-semibold text-sm">{statusSummary.materials.overstock}</span>
              </div>
            </div>
          </div>

          {/* Transactions Status */}
          <div className="bg-surface rounded-xl border border-border p-5">
            <h3 className="text-sm font-semibold mb-4 text-purple-600 dark:text-purple-400">🔄 Transactions</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-text-secondary">Issued (Deployed)</span>
                <span className="inline-flex px-3 py-1 rounded-full bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400 font-semibold text-sm">{statusSummary.transactions.issued}</span>
              </div>
              <div className="flex justify-between items-center border-t border-border pt-2 mt-2">
                <span className="text-sm font-medium">Returned</span>
                <span className="inline-flex px-3 py-1 rounded-full bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400 font-semibold text-sm">{statusSummary.transactions.returned}</span>
              </div>
            </div>
          </div>
        </div>
      )}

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
                label={(props: any) => {
                  const { name, percent } = props;
                  return `${name} ${(percent * 100).toFixed(0)}%`;
                }}>
                {stockByCategory.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v: any) => `₱${parseFloat(String(v)).toLocaleString()}`} />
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

      {/* Bottom: Low Stock + Reorder + Recent Txns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Low Stock Alerts */}
        <div className="bg-surface rounded-xl border border-border overflow-hidden">
          <div className="p-4 border-b border-border">
            <h3 className="text-base font-semibold text-error-500">⚠️ Low Stock ({lowStockAlerts.length})</h3>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-surface-alt"><tr className="border-b border-border">
              <th className="text-left px-4 py-2 font-semibold">Material</th>
              <th className="text-left px-4 py-2 font-semibold">Stock</th>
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
                  <td className="px-4 py-2">
                    <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium',
                      parseFloat(item.quantity) === 0 ? 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400' : 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400'
                    )}>{parseFloat(item.quantity) === 0 ? 'Out of Stock' : `${item.stock_percentage || 0}%`}</span>
                  </td>
                </tr>
              ))}
              {lowStockAlerts.length === 0 && (
                <tr><td colSpan={3} className="px-4 py-6 text-center text-success-500">All materials stocked ✅</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Reorder Alerts */}
        <div className="bg-surface rounded-xl border border-border overflow-hidden">
          <div className="p-4 border-b border-border">
            <h3 className="text-base font-semibold text-warning-500">🔔 Reorder Alerts ({reorderAlerts.length})</h3>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-surface-alt"><tr className="border-b border-border">
              <th className="text-left px-4 py-2 font-semibold">Material</th>
              <th className="text-left px-4 py-2 font-semibold">Stock</th>
              <th className="text-left px-4 py-2 font-semibold">PO?</th>
            </tr></thead>
            <tbody>
              {reorderAlerts.slice(0, 8).map(item => (
                <tr key={item.id} className="border-b border-border/50">
                  <td className="px-4 py-2">
                    <div className="font-medium">{item.name}</div>
                    <div className="text-xs text-text-secondary">{item.supplier_name || item.sku}</div>
                  </td>
                  <td className="px-4 py-2">{item.quantity} {item.unit}<div className="text-xs text-text-secondary">Reorder: {item.reorder_point}</div></td>
                  <td className="px-4 py-2">
                    {item.pending_pos > 0
                      ? <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-info-100 text-info-700 dark:bg-info-500/20 dark:text-info-400">{item.pending_pos} PO</span>
                      : <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400">None</span>}
                  </td>
                </tr>
              ))}
              {reorderAlerts.length === 0 && (
                <tr><td colSpan={3} className="px-4 py-6 text-center text-success-500">No reorder needed ✅</td></tr>
              )}
            </tbody>
          </table>
          {overstockAlerts.length > 0 && (
            <>
              <div className="p-4 border-t border-b border-border">
                <h3 className="text-base font-semibold text-purple-500">📦 Overstocked ({overstockAlerts.length})</h3>
              </div>
              <table className="w-full text-sm">
                <tbody>
                  {overstockAlerts.slice(0, 4).map(item => (
                    <tr key={item.id} className="border-b border-border/50">
                      <td className="px-4 py-2 font-medium">{item.name}</td>
                      <td className="px-4 py-2 text-xs text-text-secondary">{item.quantity} / max {item.maximum_stock} {item.unit}</td>
                      <td className="px-4 py-2"><span className="px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-400">+{item.excess}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
