import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SnackbarProvider } from 'notistack';

// Mock recharts to avoid rendering issues in jsdom
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => (
    <div data-testid="responsive-container">{children}</div>
  ),
  BarChart: ({ children }: any) => <div data-testid="bar-chart">{children}</div>,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  PieChart: ({ children }: any) => <div data-testid="pie-chart">{children}</div>,
  Pie: () => null,
  Cell: () => null,
  LineChart: ({ children }: any) => <div data-testid="line-chart">{children}</div>,
  Line: () => null,
  Legend: () => null,
}));

// Mock api module
vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import api from '../../services/api';
import Dashboard from '../../pages/Dashboard';

const mockStats = {
  total_materials: 150,
  low_stock_count: 5,
  reorder_alert_count: 3,
  overstock_count: 2,
  total_suppliers: 12,
  recent_transactions: 45,
  pending_purchase_orders: 11,
  total_warehouses: 4,
  total_inventory_value: 1234567.89,
};

const mockStatusSummary = {
  purchase_orders: { pending: 3, approved: 5, partial_received: 2, received: 10 },
  materials: { low_stock: 5, out_of_stock: 1, overstock: 2 },
  transactions: { issued: 20, returned: 8 },
};

const mockTransactions = [
  {
    id: 1,
    material_name: 'Steel Pipe',
    sku: 'SP-001',
    type: 'purchase',
    quantity: 100,
    performed_by_name: 'Admin',
  },
  {
    id: 2,
    material_name: 'Copper Wire',
    sku: 'CW-002',
    type: 'issue',
    quantity: 50,
    performed_by_name: 'Manager',
  },
];

const mockLowStockAlerts = [
  {
    id: 1,
    name: 'Widget A',
    sku: 'WA-001',
    quantity: '3',
    unit: 'pcs',
    minimum_stock: 10,
    stock_percentage: 30,
  },
];

function setupApiMocks() {
  (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
    if (url.includes('/dashboard/stats')) return Promise.resolve({ data: mockStats });
    if (url.includes('/dashboard/status-summary'))
      return Promise.resolve({ data: mockStatusSummary });
    if (url.includes('/dashboard/monthly-usage')) return Promise.resolve({ data: [] });
    if (url.includes('/dashboard/stock-by-category')) return Promise.resolve({ data: [] });
    if (url.includes('/dashboard/recent-transactions'))
      return Promise.resolve({ data: mockTransactions });
    if (url.includes('/dashboard/low-stock-alerts'))
      return Promise.resolve({ data: mockLowStockAlerts });
    if (url.includes('/dashboard/stock-trends')) return Promise.resolve({ data: [] });
    if (url.includes('/dashboard/reorder-alerts')) return Promise.resolve({ data: [] });
    if (url.includes('/dashboard/overstock-alerts')) return Promise.resolve({ data: [] });
    return Promise.resolve({ data: [] });
  });
}

async function renderDashboard() {
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      <MemoryRouter>
        <SnackbarProvider>
          <Dashboard />
        </SnackbarProvider>
      </MemoryRouter>,
    );
  });
  return result;
}

describe('Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state initially', () => {
    (api.get as ReturnType<typeof vi.fn>).mockReturnValue(new Promise(() => {}));
    render(
      <MemoryRouter>
        <SnackbarProvider>
          <Dashboard />
        </SnackbarProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });

  it('renders stat cards after data loads', async () => {
    setupApiMocks();
    await renderDashboard();
    await waitFor(() => {
      expect(screen.getByText('Total Materials')).toBeInTheDocument();
    });
    expect(screen.getByText('Suppliers')).toBeInTheDocument();
    expect(screen.getByText('Pending POs')).toBeInTheDocument();
    expect(screen.getByText('11')).toBeInTheDocument();
    // "Low Stock" appears in both stat card and status summary, so check it exists
    expect(screen.getAllByText('Low Stock').length).toBeGreaterThan(0);
  });

  it('displays total inventory value', async () => {
    setupApiMocks();
    await renderDashboard();
    await waitFor(() => {
      expect(screen.getByText('Total Inventory Value')).toBeInTheDocument();
    });
  });

  it('displays recent transactions', async () => {
    setupApiMocks();
    await renderDashboard();
    await waitFor(() => {
      expect(screen.getByText('Steel Pipe')).toBeInTheDocument();
    });
    expect(screen.getByText('Copper Wire')).toBeInTheDocument();
  });

  it('displays low stock alerts', async () => {
    setupApiMocks();
    await renderDashboard();
    await waitFor(() => {
      expect(screen.getByText('Widget A')).toBeInTheDocument();
    });
  });

  it('shows "All materials stocked" when no low stock alerts', async () => {
    (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
      if (url.includes('/dashboard/stats')) return Promise.resolve({ data: mockStats });
      if (url.includes('/dashboard/status-summary'))
        return Promise.resolve({ data: mockStatusSummary });
      if (url.includes('/dashboard/low-stock-alerts')) return Promise.resolve({ data: [] });
      if (url.includes('/dashboard/stock-trends')) return Promise.resolve({ data: [] });
      if (url.includes('/dashboard/reorder-alerts')) return Promise.resolve({ data: [] });
      if (url.includes('/dashboard/overstock-alerts')) return Promise.resolve({ data: [] });
      return Promise.resolve({ data: [] });
    });
    await renderDashboard();
    await waitFor(() => {
      expect(screen.getByText('All materials stocked')).toBeInTheDocument();
    });
  });

  it('displays status summary sections', async () => {
    setupApiMocks();
    await renderDashboard();
    await waitFor(() => {
      expect(screen.getByText('Purchase Orders')).toBeInTheDocument();
    });
    expect(screen.getByText('Materials')).toBeInTheDocument();
    expect(screen.getByText('Transactions')).toBeInTheDocument();
  });

  it('makes all expected API calls', async () => {
    setupApiMocks();
    await renderDashboard();
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/dashboard/stats');
      expect(api.get).toHaveBeenCalledWith('/dashboard/status-summary');
      expect(api.get).toHaveBeenCalledWith('/dashboard/monthly-usage');
      expect(api.get).toHaveBeenCalledWith('/dashboard/stock-by-category');
      expect(api.get).toHaveBeenCalledWith('/dashboard/recent-transactions');
      expect(api.get).toHaveBeenCalledWith('/dashboard/low-stock-alerts');
      expect(api.get).toHaveBeenCalledWith('/dashboard/stock-trends');
      expect(api.get).toHaveBeenCalledWith('/dashboard/reorder-alerts');
      expect(api.get).toHaveBeenCalledWith('/dashboard/overstock-alerts');
    });
  });
});
