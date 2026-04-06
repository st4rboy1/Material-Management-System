import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn(),
  },
}));

const enqueueSnackbar = vi.fn();
vi.mock('notistack', () => ({
  useSnackbar: () => ({ enqueueSnackbar }),
}));

let currentRole = 'admin';
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', role: currentRole },
    loading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    hasRole: (...roles: string[]) => roles.includes(currentRole),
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

vi.mock('../../lib/exportUtils', () => ({
  triggerPrint: vi.fn(),
  downloadPurchaseOrderPDF: vi.fn(),
}));

import api from '../../services/api';
import { downloadPurchaseOrderPDF, triggerPrint } from '../../lib/exportUtils';
import PurchaseOrderPreview from '../../pages/purchaseOrders/PurchaseOrderPreview';

const mockOrder = {
  id: 'po-uuid-1',
  order_number: 'PO-2026-0001-TEST',
  supplier_name: 'Acme Industrial Supply',
  warehouse_name: 'Main Warehouse',
  item_count: 1,
  total_amount: '1500',
  status: 'approved',
  created_by_name: 'Alice Manager',
  created_at: '2026-04-01T08:00:00.000Z',
  notes: 'Deliver to receiving bay',
  expected_delivery: '2026-04-10T00:00:00.000Z',
  items: [
    {
      id: 1,
      material_id: 1,
      material_name: 'Steel Plate',
      material_sku: 'MAT-001',
      quantity: 5,
      unit_price: '200',
      total_price: '1000',
      received_quantity: 2,
      material_unit: 'pcs',
    },
  ],
};

async function renderPreview() {
  await act(async () => {
    render(
      <MemoryRouter initialEntries={['/purchase-orders/po-uuid-1/preview']}>
        <Routes>
          <Route path="/purchase-orders/:id/preview" element={<PurchaseOrderPreview />} />
        </Routes>
      </MemoryRouter>,
    );
  });
}

describe('PurchaseOrderPreview', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentRole = 'admin';
    (api.get as ReturnType<typeof vi.fn>).mockResolvedValue({ data: mockOrder });
  });

  it('renders preview content and supports print/pdf actions', async () => {
    await renderPreview();

    await waitFor(() => {
      expect(screen.getByText('PO-2026-0001-TEST')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /print/i }));
    expect(triggerPrint).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /pdf/i }));
    await waitFor(() => {
      expect(downloadPurchaseOrderPDF).toHaveBeenCalledWith('po-uuid-1');
    });

    expect(enqueueSnackbar).not.toHaveBeenCalledWith('Purchase order not found', {
      variant: 'error',
    });
  });

  it('hides PDF action for non-admin/manager role', async () => {
    currentRole = 'staff';
    await renderPreview();

    await waitFor(() => {
      expect(screen.getByText('PO-2026-0001-TEST')).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: /^pdf$/i })).not.toBeInTheDocument();
  });
});
