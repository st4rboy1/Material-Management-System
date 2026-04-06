import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn(),
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', role: 'admin' },
    loading: false,
    hasRole: (...roles: string[]) => roles.includes('admin'),
  }),
}));

const enqueueSnackbar = vi.fn();
vi.mock('notistack', () => ({
  useSnackbar: () => ({ enqueueSnackbar }),
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => ({ id: '1' }),
  };
});

import api from '../../services/api';
import MaterialDetail from '../../pages/materials/MaterialDetail';

const mockMaterialDetail = {
  id: 1,
  name: 'Steel Sheet 4x8',
  sku: 'MAT-0001',
  unit: 'pcs',
  unit_price: '45',
  barcode: '1000000001',
  category_name: 'Raw Materials',
  supplier_name: 'Global Materials Inc.',
  created_at: '2026-04-01T08:00:00.000Z',
  updated_at: '2026-04-05T08:00:00.000Z',
  stocks: [
    {
      id: 11,
      warehouse_id: 1,
      warehouse_name: 'Main Storage',
      warehouse_location: 'Main Storage',
      quantity: 250,
      minimum_stock: 20,
      maximum_stock: 500,
      reorder_point: 60,
      is_low_stock: false,
    },
    {
      id: 12,
      warehouse_id: 2,
      warehouse_name: 'Cold Storage Room',
      warehouse_location: 'Cold Storage Room',
      quantity: 150,
      minimum_stock: 15,
      maximum_stock: 300,
      reorder_point: 40,
      is_low_stock: false,
    },
  ],
};

async function renderMaterialDetail() {
  await act(async () => {
    render(
      <MemoryRouter>
        <MaterialDetail />
      </MemoryRouter>,
    );
  });
}

describe('MaterialDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
      if (url === '/materials/1') {
        return Promise.resolve({ data: mockMaterialDetail });
      }
      if (url.includes('/transactions?search=')) {
        return Promise.resolve({ data: { data: [] } });
      }
      return Promise.resolve({ data: {} });
    });
  });

  it('aggregates stock quantity/value and shows warehouse/location details from stocks', async () => {
    await renderMaterialDetail();

    await waitFor(() => {
      expect(screen.getByText('Steel Sheet 4x8')).toBeInTheDocument();
    });

    expect(screen.getByText('400')).toBeInTheDocument();
    expect(screen.getByText('₱18000.00')).toBeInTheDocument();
    expect(screen.getByText('Main Storage, Cold Storage Room')).toBeInTheDocument();
    expect(screen.getByText('Main Storage: Main Storage')).toBeInTheDocument();
    expect(screen.getByText('Cold Storage Room: Cold Storage Room')).toBeInTheDocument();

    expect(enqueueSnackbar).not.toHaveBeenCalled();
  });
});
