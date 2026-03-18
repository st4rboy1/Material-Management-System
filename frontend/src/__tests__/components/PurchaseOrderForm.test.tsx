import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { SnackbarProvider } from 'notistack';

// Mock api module
vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn().mockResolvedValue({ data: {} }),
    put: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

// Mock usePasswordConfirm
vi.mock('../../hooks/usePasswordConfirm', () => ({
  usePasswordConfirm: () => ({
    confirm: vi.fn().mockResolvedValue(true),
    PasswordConfirmGate: () => null,
  }),
}));

import api from '../../services/api';
import PurchaseOrderForm from '../../pages/purchaseOrders/PurchaseOrderForm';

const mockSuppliers = [{ id: 1, name: 'Supplier A' }];
const mockWarehouses = [{ id: 1, name: 'Main Warehouse', code: 'WH-001' }];
const mockMaterials = [
  {
    id: 1,
    name: 'Steel Beam',
    sku: 'STL-001',
    unit: 'pcs',
    unit_price: '25.50',
    category_id: 1,
    warehouse_id: 1,
  },
];
const mockCategories = [{ id: 1, name: 'Metals' }];

function setupApiMocks() {
  (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
    if (url === '/suppliers') {
      return Promise.resolve({ data: { data: mockSuppliers } });
    }
    if (url === '/warehouses') {
      return Promise.resolve({ data: mockWarehouses });
    }
    if (url === '/materials') {
      return Promise.resolve({ data: { data: mockMaterials } });
    }
    if (url === '/categories') {
      return Promise.resolve({ data: mockCategories });
    }
    return Promise.resolve({ data: [] });
  });
}

async function renderForm(props = {}) {
  const defaults = {
    id: null as string | null,
    onClose: vi.fn(),
    onSaved: vi.fn(),
    ...props,
  };
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      <SnackbarProvider>
        <PurchaseOrderForm {...defaults} />
      </SnackbarProvider>,
    );
  });
  return {
    onClose: defaults.onClose,
    onSaved: defaults.onSaved,
    ...result,
  };
}

describe('PurchaseOrderForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupApiMocks();
  });

  it('renders "New Purchase Order" title in create mode', async () => {
    await renderForm();
    expect(screen.getByText('New Purchase Order')).toBeInTheDocument();
  });

  it('shows Order Details section header', async () => {
    await renderForm();
    expect(screen.getByText('Order Details')).toBeInTheDocument();
  });

  it('shows Order Items section header', async () => {
    await renderForm();
    expect(screen.getByText('Order Items')).toBeInTheDocument();
  });

  it('shows Supplier label', async () => {
    await renderForm();
    expect(screen.getByText('Supplier *')).toBeInTheDocument();
  });

  it('shows Warehouse label', async () => {
    await renderForm();
    expect(screen.getByText('Warehouse *')).toBeInTheDocument();
  });

  it('shows Expected Delivery label', async () => {
    await renderForm();
    expect(screen.getByText('Expected Delivery')).toBeInTheDocument();
  });

  it('shows "Create Order" submit button in create mode', async () => {
    await renderForm();
    expect(screen.getByRole('button', { name: /create order/i })).toBeInTheDocument();
  });

  it('calls onClose when Cancel button is clicked', async () => {
    const { onClose } = await renderForm();
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows Add Item button', async () => {
    await renderForm();
    expect(screen.getByRole('button', { name: /add item/i })).toBeInTheDocument();
  });

  it('shows total as zero initially', async () => {
    await renderForm();
    expect(screen.getByText(/Total:.*0\.00/)).toBeInTheDocument();
  });

  it('loads lookup data on mount', async () => {
    await renderForm();
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/suppliers');
      expect(api.get).toHaveBeenCalledWith('/warehouses');
      expect(api.get).toHaveBeenCalledWith('/materials', expect.any(Object));
      expect(api.get).toHaveBeenCalledWith('/categories');
    });
  });

  it('shows Notes label', async () => {
    await renderForm();
    expect(screen.getByText('Notes')).toBeInTheDocument();
  });

  it('renders "Edit Purchase Order" title when id is provided', async () => {
    (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
      if (url === '/suppliers') return Promise.resolve({ data: { data: mockSuppliers } });
      if (url === '/warehouses') return Promise.resolve({ data: mockWarehouses });
      if (url === '/materials') return Promise.resolve({ data: { data: mockMaterials } });
      if (url === '/categories') return Promise.resolve({ data: mockCategories });
      if (url.includes('/purchase-orders/')) {
        return Promise.resolve({
          data: {
            id: 'po-1',
            supplier_id: 1,
            warehouse_id: 1,
            status: 'pending',
            expected_delivery: '2025-02-01T00:00:00Z',
            notes: 'Test',
            items: [{ material_id: 1, quantity: 10, unit_price: '25.50' }],
          },
        });
      }
      return Promise.resolve({ data: [] });
    });

    await renderForm({ id: 'po-1' });
    await waitFor(() => {
      expect(screen.getByText('Edit Purchase Order')).toBeInTheDocument();
    });
  });

  it('shows info banner about when to use Purchase Orders', async () => {
    await renderForm();
    expect(screen.getByText('When to use Purchase Orders')).toBeInTheDocument();
  });
});
