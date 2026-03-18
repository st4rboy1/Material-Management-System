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
import MaterialList from '../../pages/materials/MaterialList';

const mockMaterials = [
  {
    id: 1,
    name: 'Steel Beam',
    sku: 'STL-001',
    category_name: 'Metals',
    supplier_name: 'Supplier A',
    warehouse_name: 'Main Warehouse',
    warehouse_location: 'Zone A',
    quantity: 100,
    unit: 'pcs',
    unit_price: '25.50',
    is_low_stock: false,
    is_active: true,
  },
  {
    id: 2,
    name: 'Copper Wire',
    sku: 'CPR-001',
    category_name: 'Metals',
    supplier_name: 'Supplier B',
    warehouse_name: 'Secondary Warehouse',
    warehouse_location: 'Zone B',
    quantity: 5,
    unit: 'meters',
    unit_price: '12.00',
    is_low_stock: true,
    is_active: true,
  },
];

function setupApiMocks(materials = mockMaterials) {
  (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
    if (url === '/materials') {
      return Promise.resolve({
        data: {
          data: materials,
          pagination: { total: materials.length, page: 1, limit: 20 },
        },
      });
    }
    if (url === '/categories') {
      return Promise.resolve({ data: [{ id: 1, name: 'Metals' }] });
    }
    return Promise.resolve({ data: [] });
  });
}

async function renderMaterialList() {
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      <MemoryRouter>
        <SnackbarProvider>
          <MaterialList />
        </SnackbarProvider>
      </MemoryRouter>,
    );
  });
  return result;
}

describe('MaterialList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', async () => {
    setupApiMocks();
    await renderMaterialList();
    expect(screen.getByText('Materials')).toBeInTheDocument();
  });

  it('shows page subtitle', async () => {
    setupApiMocks();
    await renderMaterialList();
    expect(screen.getByText('Track and manage your inventory items')).toBeInTheDocument();
  });

  it('displays materials after API response', async () => {
    setupApiMocks();
    await renderMaterialList();
    await waitFor(() => {
      expect(screen.getByText('Steel Beam')).toBeInTheDocument();
    });
    expect(screen.getByText('Copper Wire')).toBeInTheDocument();
  });

  it('handles empty data state', async () => {
    setupApiMocks([]);
    await renderMaterialList();
    await waitFor(() => {
      expect(screen.getByText('No materials found')).toBeInTheDocument();
    });
  });

  it('renders the Add Material button for admin', async () => {
    setupApiMocks();
    await renderMaterialList();
    expect(screen.getByRole('button', { name: /add material/i })).toBeInTheDocument();
  });

  it('renders search input', async () => {
    setupApiMocks();
    await renderMaterialList();
    expect(screen.getByPlaceholderText('Search materials...')).toBeInTheDocument();
  });

  it('renders Low Stock filter button', async () => {
    setupApiMocks();
    await renderMaterialList();
    expect(screen.getByRole('button', { name: /low stock/i })).toBeInTheDocument();
  });

  it('renders Show Archived button', async () => {
    setupApiMocks();
    await renderMaterialList();
    expect(screen.getByRole('button', { name: /show archived/i })).toBeInTheDocument();
  });

  it('renders view mode toggle button', async () => {
    setupApiMocks();
    await renderMaterialList();
    expect(screen.getByRole('button', { name: /detailed view/i })).toBeInTheDocument();
  });

  it('calls api.get with /materials on mount', async () => {
    setupApiMocks();
    await renderMaterialList();
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/materials', expect.any(Object));
    });
  });

  it('calls api.get with /categories on mount', async () => {
    setupApiMocks();
    await renderMaterialList();
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/categories');
    });
  });

  it('displays SKU in grouped view', async () => {
    setupApiMocks();
    await renderMaterialList();
    await waitFor(() => {
      expect(screen.getByText('STL-001')).toBeInTheDocument();
      expect(screen.getByText('CPR-001')).toBeInTheDocument();
    });
  });
});
