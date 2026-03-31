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
import WarehouseList from '../../pages/warehouses/WarehouseList';

const mockWarehouses = [
  {
    id: 1,
    name: 'Main Warehouse',
    code: 'WH-001',
    address: '123 Main St',
    city: 'Manila',
    state: 'NCR',
    country: 'Philippines',
    manager_name: 'John Doe',
    is_active: true,
    capacity: 500,
  },
  {
    id: 2,
    name: 'Secondary Warehouse',
    code: 'WH-002',
    address: '456 Side Ave',
    city: 'Cebu',
    state: 'Visayas',
    country: 'Philippines',
    manager_name: 'Jane Smith',
    is_active: false,
    capacity: 300,
  },
];

function setupApiMocks(warehouses = mockWarehouses) {
  (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
    if (url === '/warehouses') {
      return Promise.resolve({ data: { data: warehouses } });
    }
    if (url === '/users') {
      return Promise.resolve({
        data: { data: [{ id: '1', first_name: 'John', last_name: 'Doe' }] },
      });
    }
    return Promise.resolve({ data: [] });
  });
}

async function renderWarehouseList() {
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      <MemoryRouter>
        <SnackbarProvider>
          <WarehouseList />
        </SnackbarProvider>
      </MemoryRouter>,
    );
  });
  return result;
}

describe('WarehouseList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', async () => {
    setupApiMocks();
    await renderWarehouseList();
    expect(screen.getByText('Warehouses')).toBeInTheDocument();
  });

  it('shows page subtitle', async () => {
    setupApiMocks();
    await renderWarehouseList();
    expect(screen.getByText('Configure storage locations and capacity')).toBeInTheDocument();
  });

  it('displays warehouses after API response', async () => {
    setupApiMocks();
    await renderWarehouseList();
    await waitFor(() => {
      expect(screen.getByText('Main Warehouse')).toBeInTheDocument();
      expect(screen.getByText('Secondary Warehouse')).toBeInTheDocument();
    });
  });

  it('displays warehouse codes', async () => {
    setupApiMocks();
    await renderWarehouseList();
    await waitFor(() => {
      expect(screen.getByText('WH-001')).toBeInTheDocument();
      expect(screen.getByText('WH-002')).toBeInTheDocument();
    });
  });

  it('shows Active and Inactive badges', async () => {
    setupApiMocks();
    await renderWarehouseList();
    await waitFor(() => {
      expect(screen.getByText('Active')).toBeInTheDocument();
      expect(screen.getByText('Inactive')).toBeInTheDocument();
    });
  });

  it('handles empty data state', async () => {
    setupApiMocks([]);
    await renderWarehouseList();
    await waitFor(() => {
      expect(screen.getByText('No warehouses found')).toBeInTheDocument();
    });
  });

  it('renders the Add Warehouse button for admin', async () => {
    setupApiMocks();
    await renderWarehouseList();
    expect(screen.getByRole('button', { name: /add warehouse/i })).toBeInTheDocument();
  });

  it('renders search input', async () => {
    setupApiMocks();
    await renderWarehouseList();
    expect(screen.getByPlaceholderText('Search warehouses...')).toBeInTheDocument();
  });

  it('renders Show Archived button', async () => {
    setupApiMocks();
    await renderWarehouseList();
    expect(screen.getByRole('button', { name: /show archived/i })).toBeInTheDocument();
  });

  it('shows location info', async () => {
    setupApiMocks();
    await renderWarehouseList();
    await waitFor(() => {
      expect(screen.getByText('Manila, NCR, Philippines')).toBeInTheDocument();
    });
  });

  it('shows manager names', async () => {
    setupApiMocks();
    await renderWarehouseList();
    await waitFor(() => {
      expect(
        screen.getByText((_, element) => element?.textContent === 'John Doe'),
      ).toBeInTheDocument();
      expect(
        screen.getByText((_, element) => element?.textContent === 'Jane Smith'),
      ).toBeInTheDocument();
    });
  });

  it('calls api.get with /warehouses on mount', async () => {
    setupApiMocks();
    await renderWarehouseList();
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/warehouses', expect.any(Object));
    });
  });
});
