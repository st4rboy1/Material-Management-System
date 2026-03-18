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
import TransactionForm from '../../pages/transactions/TransactionForm';

const mockMaterials = [
  {
    id: 1,
    name: 'Steel Beam',
    sku: 'STL-001',
    quantity: 100,
    unit: 'pcs',
    is_low_stock: false,
    warehouse_id: 1,
    warehouse_name: 'Main Warehouse',
  },
];
const mockWarehouses = [
  { id: 1, name: 'Main Warehouse', code: 'WH-001' },
  { id: 2, name: 'Secondary Warehouse', code: 'WH-002' },
];
const mockDepartments = [{ id: 1, name: 'Engineering', code: 'ENG' }];

function setupApiMocks() {
  (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
    if (url === '/materials') {
      return Promise.resolve({ data: { data: mockMaterials } });
    }
    if (url === '/warehouses') {
      return Promise.resolve({ data: mockWarehouses });
    }
    if (url.startsWith('/departments')) {
      return Promise.resolve({ data: { data: mockDepartments } });
    }
    if (url === '/transactions') {
      return Promise.resolve({ data: { data: [] } });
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
        <TransactionForm {...defaults} />
      </SnackbarProvider>,
    );
  });
  return {
    onClose: defaults.onClose,
    onSaved: defaults.onSaved,
    ...result,
  };
}

describe('TransactionForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupApiMocks();
  });

  it('renders "New Transaction" title in create mode', async () => {
    await renderForm();
    expect(screen.getByText('New Transaction')).toBeInTheDocument();
  });

  it('shows transaction type dropdown', async () => {
    await renderForm();
    expect(screen.getByText('Type *')).toBeInTheDocument();
  });

  it('shows type options in dropdown', async () => {
    await renderForm();
    expect(screen.getByText('Select type...')).toBeInTheDocument();
  });

  it('renders Cancel button', async () => {
    await renderForm();
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
  });

  it('calls onClose when Cancel button is clicked', async () => {
    const { onClose } = await renderForm();
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows Create Transaction submit button', async () => {
    await renderForm();
    expect(screen.getByRole('button', { name: /create transaction/i })).toBeInTheDocument();
  });

  it('loads lookup data on mount', async () => {
    await renderForm();
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/materials', expect.any(Object));
      expect(api.get).toHaveBeenCalledWith('/warehouses');
    });
  });

  it('shows Notes label', async () => {
    await renderForm();
    expect(screen.getByText('Notes')).toBeInTheDocument();
  });

  it('shows Quantity label after selecting a type', async () => {
    await renderForm();
    // Quantity field only appears when a transaction type is selected
    const typeSelect = document.querySelector('select') as HTMLSelectElement;
    await act(async () => {
      fireEvent.change(typeSelect, { target: { value: 'issue' } });
    });
    await waitFor(() => {
      expect(screen.getByText('Quantity *')).toBeInTheDocument();
    });
  });
});
