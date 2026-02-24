import { useState, useEffect } from 'react';
import { Box, Grid, Card, CardContent, Typography, Chip, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Skeleton } from '@mui/material';
import { Inventory, Warning, LocalShipping, SwapHoriz, ShoppingCart, Warehouse } from '@mui/icons-material';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend } from 'recharts';
import api from '../services/api';
import StatCard from '../components/common/StatCard';
import PageHeader from '../components/common/PageHeader';

const COLORS = ['#1976d2', '#dc004e', '#ff9800', '#4caf50', '#9c27b0', '#00bcd4', '#795548', '#607d8b'];

interface DashboardStats {
  total_materials: number;
  low_stock_count: number;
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

interface StockTrend {
  date: string;
  stock_in: number;
  stock_out: number;
}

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
          api.get('/dashboard/stats'),
          api.get('/dashboard/monthly-usage'),
          api.get('/dashboard/stock-by-category'),
          api.get('/dashboard/recent-transactions'),
          api.get('/dashboard/low-stock-alerts'),
          api.get('/dashboard/stock-trends'),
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
          ...d,
          stock_in: parseFloat(d.stock_in),
          stock_out: parseFloat(d.stock_out),
        })));
      } catch (err) {
        console.error('Dashboard error:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  const typeColor: Record<string, 'success' | 'error' | 'info' | 'warning' | 'secondary' | 'default'> = {
    purchase: 'success', issue: 'error', return: 'info', adjustment: 'warning', transfer: 'secondary'
  };

  if (loading) {
    return (
      <Box>
        <PageHeader title="Dashboard" />
        <Grid container spacing={3}>
          {[1,2,3,4,5,6].map(i => (
            <Grid item xs={12} sm={6} md={4} lg={2} key={i}>
              <Skeleton variant="rounded" height={120} />
            </Grid>
          ))}
          <Grid item xs={12} md={8}><Skeleton variant="rounded" height={350} /></Grid>
          <Grid item xs={12} md={4}><Skeleton variant="rounded" height={350} /></Grid>
        </Grid>
      </Box>
    );
  }

  return (
    <Box>
      <PageHeader title="Dashboard" subtitle="Overview of your material management system" />

      {/* Stats Cards */}
      <Grid container spacing={3} mb={3}>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <StatCard title="Total Materials" value={stats?.total_materials || 0}
            icon={<Inventory />} color="#1976d2" />
        </Grid>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <StatCard title="Low Stock" value={stats?.low_stock_count || 0}
            icon={<Warning />} color="#f44336"
            subtitle="Below minimum level" />
        </Grid>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <StatCard title="Suppliers" value={stats?.total_suppliers || 0}
            icon={<LocalShipping />} color="#ff9800" />
        </Grid>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <StatCard title="Recent Txns" value={stats?.recent_transactions || 0}
            icon={<SwapHoriz />} color="#4caf50"
            subtitle="Last 30 days" />
        </Grid>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <StatCard title="Pending POs" value={stats?.pending_purchase_orders || 0}
            icon={<ShoppingCart />} color="#9c27b0" />
        </Grid>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <StatCard title="Warehouses" value={stats?.total_warehouses || 0}
            icon={<Warehouse />} color="#00bcd4" />
        </Grid>
      </Grid>

      {/* Inventory Value Banner */}
      <Card sx={{ mb: 3, bgcolor: 'primary.main', color: 'white' }}>
        <CardContent>
          <Typography variant="body2" sx={{ opacity: 0.8 }}>Total Inventory Value</Typography>
          <Typography variant="h4" fontWeight={700}>
            ${stats?.total_inventory_value?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '0.00'}
          </Typography>
        </CardContent>
      </Card>

      {/* Charts Row */}
      <Grid container spacing={3} mb={3}>
        <Grid item xs={12} md={8}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" mb={2}>Stock Trends (30 Days)</Typography>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={stockTrends}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="stock_in" stroke="#4caf50" name="Stock In" strokeWidth={2} />
                  <Line type="monotone" dataKey="stock_out" stroke="#f44336" name="Stock Out" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" mb={2}>Stock by Category</Typography>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={stockByCategory} dataKey="total_value" nameKey="category"
                    cx="50%" cy="50%" outerRadius={100} label={({ category, percent }: { category: string; percent: number }) =>
                      `${category} ${(percent * 100).toFixed(0)}%`
                    }
                  >
                    {stockByCategory.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => `$${parseFloat(String(v)).toLocaleString()}`} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Monthly Usage Chart */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" mb={2}>Monthly Usage</Typography>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={monthlyUsage}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="purchase" fill="#4caf50" name="Purchases" />
              <Bar dataKey="issue" fill="#f44336" name="Issues" />
              <Bar dataKey="return" fill="#2196f3" name="Returns" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Bottom Section */}
      <Grid container spacing={3}>
        {/* Low Stock Alerts */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" mb={2} color="error.main">
                ⚠️ Low Stock Alerts ({lowStockAlerts.length})
              </Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Material</TableCell>
                      <TableCell>Current</TableCell>
                      <TableCell>Minimum</TableCell>
                      <TableCell>Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {lowStockAlerts.slice(0, 8).map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <Typography variant="body2" fontWeight={500}>{item.name}</Typography>
                          <Typography variant="caption" color="text.secondary">{item.sku}</Typography>
                        </TableCell>
                        <TableCell>{item.quantity} {item.unit}</TableCell>
                        <TableCell>{item.minimum_stock}</TableCell>
                        <TableCell>
                          <Chip size="small" color={parseFloat(item.quantity) === 0 ? 'error' : 'warning'}
                            label={parseFloat(item.quantity) === 0 ? 'Out of Stock' :
                              `${item.stock_percentage || 0}%`}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                    {lowStockAlerts.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4} align="center">
                          <Typography color="success.main">All materials are well stocked! ✅</Typography>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Recent Transactions */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" mb={2}>Recent Transactions</Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Material</TableCell>
                      <TableCell>Type</TableCell>
                      <TableCell>Qty</TableCell>
                      <TableCell>By</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {recentTransactions.slice(0, 8).map((txn) => (
                      <TableRow key={txn.id}>
                        <TableCell>
                          <Typography variant="body2" fontWeight={500}>{txn.material_name}</Typography>
                          <Typography variant="caption" color="text.secondary">{txn.sku}</Typography>
                        </TableCell>
                        <TableCell>
                          <Chip size="small" label={txn.type} color={typeColor[txn.type] || 'default'} />
                        </TableCell>
                        <TableCell>{txn.quantity}</TableCell>
                        <TableCell>
                          <Typography variant="caption">{txn.performed_by_name}</Typography>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
