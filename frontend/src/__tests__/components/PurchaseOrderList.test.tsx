import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SnackbarProvider } from 'notistack';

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

// Mock AuthContext
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', role: 'admin' },
    loading: false,
    login: vi.fn(),
    logout: vi.fn(),
    hasRole: vi.fn().mockReturnValue(true),
  }),
}));

// Mock usePasswordConfirm
vi.mock('../../hooks/usePasswordConfirm', () => ({
  usePasswordConfirm: () => ({
    confirm: vi.fn().mockResolvedValue(true),
    PasswordConfirmGate: () => null,
  }),
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

import api from '../../services/api';
import PurchaseOrderList from '../../pages/purchaseOrders/PurchaseOrderList';

const mockOrders = [
  {
    id: 'po-1',
    order_number: 'PO-2025-001',
    supplier_name: 'Steel Supplier Co',
    warehouse_name: 'Main Warehouse',
    item_count: 3,
    total_amount: '15000.00',
    status: 'pending',
    created_by_name: 'Admin User',
    created_at: '2025-01-10T09:00:00Z',
  },
  {
    id: 'po-2',
    order_number: 'PO-2025-002',
    supplier_name: 'Wire Supplier Inc',
    warehouse_name: 'Secondary Warehouse',
    item_count: 1,
    total_amount: '5000.00',
    status: 'approved',
    created_by_name: 'Manager User',
    created_at: '2025-01-12T11:00:00Z',
  },
];

function setupApiMocks(orders = mockOrders) {
  (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
    if (url === '/purchase-orders') {
      return Promise.resolve({
        data: {
          data: orders,
          pagination: { total: orders.length, page: 1, limit: 20 },
        },
      });
    }
    if (url === '/suppliers') {
      return Promise.resolve({
        data: { data: [{ id: 1, name: 'Steel Supplier Co' }] },
      });
    }
    return Promise.resolve({ data: [] });
  });
}

async function renderPurchaseOrderList() {
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      <MemoryRouter>
        <SnackbarProvider>
          <PurchaseOrderList />
        </SnackbarProvider>
      </MemoryRouter>,
    );
  });
  return result;
}

describe('PurchaseOrderList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', async () => {
    setupApiMocks();
    await renderPurchaseOrderList();
    expect(screen.getByText('Purchase Orders')).toBeInTheDocument();
  });

  it('shows page subtitle', async () => {
    setupApiMocks();
    await renderPurchaseOrderList();
    expect(screen.getByText('Create and track procurement orders')).toBeInTheDocument();
  });

  it('displays orders after API response', async () => {
    setupApiMocks();
    await renderPurchaseOrderList();
    await waitFor(() => {
      expect(screen.getByText('PO-2025-001')).toBeInTheDocument();
      expect(screen.getByText('PO-2025-002')).toBeInTheDocument();
    });
  });

  it('displays supplier names', async () => {
    setupApiMocks();
    await renderPurchaseOrderList();
    await waitFor(() => {
      // "Steel Supplier Co" appears in both filter dropdown and table row
      expect(screen.getAllByText('Steel Supplier Co').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Wire Supplier Inc')).toBeInTheDocument();
    });
  });

  it('displays status badges', async () => {
    setupApiMocks();
    await renderPurchaseOrderList();
    await waitFor(() => {
      expect(screen.getAllByText('Pending').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('Approved').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('displays total amounts', async () => {
    setupApiMocks();
    await renderPurchaseOrderList();
    await waitFor(() => {
      expect(screen.getAllByText(/15,000\.00/).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/5,000\.00/).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('handles empty data state', async () => {
    setupApiMocks([]);
    await renderPurchaseOrderList();
    await waitFor(() => {
      expect(screen.getByText('No purchase orders found')).toBeInTheDocument();
    });
  });

  it('renders the New Order button for admin', async () => {
    setupApiMocks();
    await renderPurchaseOrderList();
    expect(screen.getByRole('button', { name: /new order/i })).toBeInTheDocument();
  });

  it('renders status filter dropdown', async () => {
    setupApiMocks();
    await renderPurchaseOrderList();
    expect(screen.getByText('All Statuses')).toBeInTheDocument();
  });

  it('renders supplier filter dropdown', async () => {
    setupApiMocks();
    await renderPurchaseOrderList();
    expect(screen.getByText('All Suppliers')).toBeInTheDocument();
  });

  it('renders Show Archived button', async () => {
    setupApiMocks();
    await renderPurchaseOrderList();
    expect(screen.getByRole('button', { name: /show archived/i })).toBeInTheDocument();
  });

  it('displays created-by names', async () => {
    setupApiMocks();
    await renderPurchaseOrderList();
    await waitFor(() => {
      expect(screen.getByText('Admin User')).toBeInTheDocument();
      expect(screen.getByText('Manager User')).toBeInTheDocument();
    });
  });

  it('calls api.get with /purchase-orders on mount', async () => {
    setupApiMocks();
    await renderPurchaseOrderList();
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/purchase-orders', expect.any(Object));
    });
  });
});
