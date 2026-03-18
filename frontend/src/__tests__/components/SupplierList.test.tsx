import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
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
    hasRole: vi.fn().mockReturnValue(true),
    login: vi.fn(),
    logout: vi.fn(),
    loading: false,
  }),
}));

// Mock react-router-dom navigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// Mock usePasswordConfirm
vi.mock('../../hooks/usePasswordConfirm', () => ({
  usePasswordConfirm: () => ({
    confirm: vi.fn().mockResolvedValue(true),
    PasswordConfirmGate: () => null,
  }),
}));

// Mock SupplierForm component to avoid nested api calls
vi.mock('../../pages/suppliers/SupplierForm', () => ({
  default: ({ onClose, onSaved }: any) => (
    <div data-testid="supplier-form">
      <button onClick={onClose}>Close Form</button>
      <button onClick={onSaved}>Save Form</button>
    </div>
  ),
}));

import api from '../../services/api';
import SupplierList from '../../pages/suppliers/SupplierList';

const mockSuppliers = [
  {
    id: 1,
    name: 'Acme Corp',
    code: 'ACM',
    contact_person: 'Alice',
    email: 'alice@acme.com',
    phone: '123-456',
    city: 'Manila',
    state: 'NCR',
    rating: '4.5',
    material_count: 10,
    is_active: true,
  },
  {
    id: 2,
    name: 'Global Supply',
    code: 'GS',
    contact_person: 'Bob',
    email: 'bob@global.com',
    phone: '789-012',
    city: 'Cebu',
    state: 'Visayas',
    rating: '3.0',
    material_count: 5,
    is_active: true,
  },
  {
    id: 3,
    name: 'Old Vendor',
    code: 'OV',
    contact_person: '',
    email: '',
    phone: '',
    city: '',
    state: '',
    rating: '2.0',
    material_count: 0,
    is_active: false,
  },
];

function setupApiMock(data = mockSuppliers) {
  (api.get as ReturnType<typeof vi.fn>).mockResolvedValue({
    data: { data, pagination: { total: data.length } },
  });
}

async function renderSupplierList() {
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      <MemoryRouter>
        <SnackbarProvider>
          <SupplierList />
        </SnackbarProvider>
      </MemoryRouter>,
    );
  });
  return result;
}

describe('SupplierList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupApiMock();
  });

  it('renders page header', async () => {
    await renderSupplierList();
    expect(screen.getByText('Suppliers')).toBeInTheDocument();
  });

  it('renders Add Supplier button', async () => {
    await renderSupplierList();
    expect(screen.getByRole('button', { name: /add supplier/i })).toBeInTheDocument();
  });

  it('displays suppliers after loading', async () => {
    await renderSupplierList();
    await waitFor(() => {
      expect(screen.getByText('Acme Corp')).toBeInTheDocument();
    });
    expect(screen.getByText('Global Supply')).toBeInTheDocument();
    expect(screen.getByText('Old Vendor')).toBeInTheDocument();
  });

  it('shows supplier codes', async () => {
    await renderSupplierList();
    await waitFor(() => {
      expect(screen.getByText('ACM')).toBeInTheDocument();
    });
    expect(screen.getByText('GS')).toBeInTheDocument();
  });

  it('shows "No suppliers found" when data is empty', async () => {
    setupApiMock([]);
    await renderSupplierList();
    await waitFor(() => {
      expect(screen.getByText('No suppliers found')).toBeInTheDocument();
    });
  });

  it('calls api.get with suppliers endpoint', async () => {
    await renderSupplierList();
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/suppliers', expect.any(Object));
    });
  });

  it('renders search input', async () => {
    await renderSupplierList();
    expect(screen.getByPlaceholderText('Search suppliers...')).toBeInTheDocument();
  });

  it('shows Show Archived button', async () => {
    await renderSupplierList();
    expect(screen.getByRole('button', { name: /show archived/i })).toBeInTheDocument();
  });

  it('displays active/inactive badges', async () => {
    await renderSupplierList();
    await waitFor(() => {
      const activeBadges = screen.getAllByText('Active');
      expect(activeBadges.length).toBe(2);
    });
    expect(screen.getByText('Inactive')).toBeInTheDocument();
  });

  it('displays contact person and email', async () => {
    await renderSupplierList();
    await waitFor(() => {
      expect(screen.getByText('Alice')).toBeInTheDocument();
    });
    expect(screen.getByText('alice@acme.com')).toBeInTheDocument();
    expect(screen.getByText('Bob')).toBeInTheDocument();
  });

  it('displays location info', async () => {
    await renderSupplierList();
    await waitFor(() => {
      expect(screen.getByText('Manila, NCR')).toBeInTheDocument();
    });
    expect(screen.getByText('Cebu, Visayas')).toBeInTheDocument();
  });

  it('opens supplier form when Add Supplier is clicked', async () => {
    await renderSupplierList();
    fireEvent.click(screen.getByRole('button', { name: /add supplier/i }));
    await waitFor(() => {
      expect(screen.getByTestId('supplier-form')).toBeInTheDocument();
    });
  });
});
