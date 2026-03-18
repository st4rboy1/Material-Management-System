import { Archive, AlertTriangle, Truck, ArrowRightLeft, FileText, Warehouse } from 'lucide-react';
import StatCard from '../../../components/common/StatCard';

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

interface StatsRowProps {
  stats: DashboardStats | null;
}

export default function StatsRow({ stats }: StatsRowProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-4">
      <StatCard
        title="Total Materials"
        value={stats?.total_materials || 0}
        icon={<Archive size={20} />}
        color="#1976d2"
      />
      <StatCard
        title="Low Stock"
        value={stats?.low_stock_count || 0}
        icon={<AlertTriangle size={20} />}
        color="#f44336"
        subtitle="Below minimum"
      />
      <StatCard
        title="Reorder"
        value={stats?.reorder_alert_count || 0}
        icon={<FileText size={20} />}
        color="#ff9800"
        subtitle="At reorder point"
      />
      <StatCard
        title="Overstocked"
        value={stats?.overstock_count || 0}
        icon={<Warehouse size={20} />}
        color="#9c27b0"
        subtitle="Above maximum"
      />
      <StatCard
        title="Suppliers"
        value={stats?.total_suppliers || 0}
        icon={<Truck size={20} />}
        color="#607d8b"
      />
      <StatCard
        title="Pending POs"
        value={stats?.pending_purchase_orders || 0}
        icon={<ArrowRightLeft size={20} />}
        color="#00bcd4"
      />
    </div>
  );
}
