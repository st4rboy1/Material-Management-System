import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { SnackbarProvider } from 'notistack';

// Mock api module
vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    put: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

// Mock usePasswordConfirm so confirm() resolves true immediately in tests
vi.mock('../../hooks/usePasswordConfirm', () => ({
  usePasswordConfirm: () => ({
    confirm: vi.fn().mockResolvedValue(true),
    PasswordConfirmGate: () => null,
  }),
}));

import api from '../../services/api';
import MaterialForm from '../../pages/materials/MaterialForm';

async function renderForm(props = {}) {
  const defaults = {
    id: null as number | null,
    onClose: vi.fn(),
    onSaved: vi.fn(),
    ...props,
  };
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      <SnackbarProvider>
        <MaterialForm {...defaults} />
      </SnackbarProvider>,
    );
  });
  return {
    onClose: defaults.onClose,
    onSaved: defaults.onSaved,
    ...result,
  };
}

describe('MaterialForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (api.get as ReturnType<typeof vi.fn>).mockResolvedValue({ data: [] });
  });

  it('renders "New Material" title in create mode', async () => {
    await renderForm();
    expect(screen.getByText('New Material')).toBeInTheDocument();
  });

  it('renders "Edit Material" title when id is provided', async () => {
    (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
      if (url.includes('/materials/1')) {
        return Promise.resolve({
          data: {
            name: 'Existing Material',
            sku: 'EX-001',
            unit: 'pcs',
            quantity: 10,
            unit_price: 5.5,
            minimum_stock: 2,
          },
        });
      }
      return Promise.resolve({ data: [] });
    });

    await renderForm({ id: 1 });
    expect(screen.getByText('Edit Material')).toBeInTheDocument();
  });

  it('shows Material Name label', async () => {
    await renderForm();
    expect(screen.getByText('Material Name *')).toBeInTheDocument();
  });

  it('shows SKU label', async () => {
    await renderForm();
    expect(screen.getByText('SKU *')).toBeInTheDocument();
  });

  it('shows "Create Material" submit button in create mode', async () => {
    await renderForm();
    expect(screen.getByRole('button', { name: /create material/i })).toBeInTheDocument();
  });

  it('shows "Update Material" button in edit mode', async () => {
    (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
      if (url.includes('/materials/')) {
        return Promise.resolve({
          data: {
            name: 'Test',
            sku: 'T-001',
            unit: 'pcs',
            quantity: 5,
            unit_price: 1,
            minimum_stock: 1,
          },
        });
      }
      return Promise.resolve({ data: [] });
    });
    await renderForm({ id: 2 });
    expect(screen.getByRole('button', { name: /update material/i })).toBeInTheDocument();
  });

  it('calls api.post on form submit in create mode', async () => {
    (api.post as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ data: { id: 1 } });
    await renderForm();

    // Get the name and SKU inputs (they have no placeholder, use container query by order)
    const allInputs = document.querySelectorAll('input[type="text"], input:not([type])');
    // MaterialName is first text-like input
    if (allInputs[0]) {
      fireEvent.change(allInputs[0], { target: { value: 'Test Material' } });
    }

    await act(async () => {
      fireEvent.submit(document.querySelector('form')!);
    });

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/materials', expect.any(Object));
    });
  });

  it('calls onClose when Cancel button is clicked', async () => {
    const { onClose } = await renderForm();
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onClose).toHaveBeenCalled();
  });
});
