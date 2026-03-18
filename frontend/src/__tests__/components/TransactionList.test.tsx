import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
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
import TransactionList from '../../pages/transactions/TransactionList';

const mockTransactions = [
  {
    id: 'txn-1',
    reference_number: 'REF-001',
    material_name: 'Steel Beam',
    material_sku: 'STL-001',
    type: 'purchase',
    quantity: 50,
    previous_quantity: 100,
    new_quantity: 150,
    total_price: 1275.0,
    performed_by_name: 'Admin User',
    created_at: '2025-01-15T10:00:00Z',
    to_warehouse_name: 'Main Warehouse',
  },
  {
    id: 'txn-2',
    reference_number: 'REF-002',
    material_name: 'Copper Wire',
    material_sku: 'CPR-001',
    type: 'issue',
    quantity: 10,
    previous_quantity: 50,
    new_quantity: 40,
    total_price: 120.0,
    performed_by_name: 'Staff User',
    created_at: '2025-01-16T14:30:00Z',
    from_warehouse_name: 'Main Warehouse',
    department_name: 'Engineering',
    department_code: 'ENG',
  },
];

function setupApiMocks(transactions = mockTransactions) {
  (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
    if (url === '/transactions') {
      return Promise.resolve({
        data: {
          data: transactions,
          pagination: { total: transactions.length, page: 1, limit: 20 },
        },
      });
    }
    if (url.startsWith('/departments')) {
      return Promise.resolve({ data: { data: [{ id: 1, name: 'Engineering', code: 'ENG' }] } });
    }
    return Promise.resolve({ data: [] });
  });
}

async function renderTransactionList() {
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      <MemoryRouter>
        <SnackbarProvider>
          <TransactionList />
        </SnackbarProvider>
      </MemoryRouter>,
    );
  });
  // TransactionList uses a debounced fetch (400ms), wait for data to appear
  await waitFor(() => {
    expect(api.get).toHaveBeenCalledWith('/transactions', expect.any(Object));
  });
  return result;
}

describe('TransactionList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders without crashing', async () => {
    setupApiMocks();
    await renderTransactionList();
    expect(screen.getByText('Transactions')).toBeInTheDocument();
  });

  it('shows page subtitle', async () => {
    setupApiMocks();
    await renderTransactionList();
    expect(screen.getByText('Record and track stock movements')).toBeInTheDocument();
  });

  it('displays transactions after API response', async () => {
    setupApiMocks();
    await renderTransactionList();
    await waitFor(() => {
      expect(screen.getByText('Steel Beam')).toBeInTheDocument();
      expect(screen.getByText('Copper Wire')).toBeInTheDocument();
    });
  });

  it('displays reference numbers', async () => {
    setupApiMocks();
    await renderTransactionList();
    await waitFor(() => {
      expect(screen.getByText('REF-001')).toBeInTheDocument();
      expect(screen.getByText('REF-002')).toBeInTheDocument();
    });
  });

  it('displays transaction types as badges', async () => {
    setupApiMocks();
    await renderTransactionList();
    await waitFor(() => {
      expect(screen.getByText('purchase')).toBeInTheDocument();
      expect(screen.getByText('issue')).toBeInTheDocument();
    });
  });

  it('handles empty data state', async () => {
    setupApiMocks([]);
    await renderTransactionList();
    await waitFor(() => {
      expect(screen.getByText('No transactions found')).toBeInTheDocument();
    });
  });

  it('renders the New Transaction button', async () => {
    setupApiMocks();
    await renderTransactionList();
    expect(screen.getByRole('button', { name: /new transaction/i })).toBeInTheDocument();
  });

  it('renders search input', async () => {
    setupApiMocks();
    await renderTransactionList();
    expect(screen.getByPlaceholderText('Search reference or material...')).toBeInTheDocument();
  });

  it('renders type filter dropdown', async () => {
    setupApiMocks();
    await renderTransactionList();
    expect(screen.getByText('All Types')).toBeInTheDocument();
  });

  it('displays performed-by names', async () => {
    setupApiMocks();
    await renderTransactionList();
    await waitFor(() => {
      expect(screen.getByText('Admin User')).toBeInTheDocument();
      expect(screen.getByText('Staff User')).toBeInTheDocument();
    });
  });

  it('displays material SKUs', async () => {
    setupApiMocks();
    await renderTransactionList();
    await waitFor(() => {
      expect(screen.getByText('STL-001')).toBeInTheDocument();
      expect(screen.getByText('CPR-001')).toBeInTheDocument();
    });
  });
});
