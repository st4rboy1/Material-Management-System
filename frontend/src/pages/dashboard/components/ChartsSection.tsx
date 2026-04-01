import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const COLORS = [
  '#1976d2',
  '#dc004e',
  '#ff9800',
  '#4caf50',
  '#9c27b0',
  '#00bcd4',
  '#795548',
  '#607d8b',
];

interface StockByCategory {
  category: string;
  total_value: string;
}

interface StockTrend {
  date: string;
  stock_in: number;
  stock_out: number;
}

interface MonthlyUsageChart {
  month: string;
  [type: string]: string | number;
}

interface ChartsSectionProps {
  stockTrends: StockTrend[];
  stockByCategory: StockByCategory[];
  monthlyUsage: MonthlyUsageChart[];
}

export default function ChartsSection({
  stockTrends,
  stockByCategory,
  monthlyUsage,
}: ChartsSectionProps) {
  return (
    <>
      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Stock Trends (30 Days)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={stockTrends}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="stock_in"
                  stroke="#4caf50"
                  name="Stock In"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="stock_out"
                  stroke="#f44336"
                  name="Stock Out"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Stock by Category</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={stockByCategory}
                  dataKey="total_value"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  label={(props: any) => {
                    const { name, percent } = props;
                    return `${name} ${(percent * 100).toFixed(0)}%`;
                  }}
                >
                  {stockByCategory.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: any) =>
                    new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(
                      parseFloat(String(v)),
                    )
                  }
                />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Usage */}
      <Card className="mb-4">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Monthly Usage</CardTitle>
        </CardHeader>
        <CardContent>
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
    </>
  );
}
