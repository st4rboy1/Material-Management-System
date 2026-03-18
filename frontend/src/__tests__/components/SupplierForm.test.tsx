import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { SnackbarProvider } from 'notistack';

// Mock api module
vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: {} }),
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
import SupplierForm from '../../pages/suppliers/SupplierForm';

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
        <SupplierForm {...defaults} />
      </SnackbarProvider>,
    );
  });
  return {
    onClose: defaults.onClose,
    onSaved: defaults.onSaved,
    ...result,
  };
}

describe('SupplierForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (api.get as ReturnType<typeof vi.fn>).mockResolvedValue({ data: {} });
  });

  it('renders "New Supplier" title in create mode', async () => {
    await renderForm();
    expect(screen.getByText('New Supplier')).toBeInTheDocument();
  });

  it('renders "Edit Supplier" title when id is provided', async () => {
    (api.get as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: {
        name: 'Test Supplier',
        code: 'SUP-001',
        contact_person: 'John',
        email: 'john@test.com',
        phone: '1234567890',
        address: '123 St',
        city: 'Manila',
        state: 'NCR',
        country: 'Philippines',
        website: '',
        tax_id: '',
        payment_terms: 'NET30',
        rating: 4,
        notes: '',
      },
    });
    await renderForm({ id: 1 });
    expect(screen.getByText('Edit Supplier')).toBeInTheDocument();
  });

  it('shows Name label', async () => {
    await renderForm();
    expect(screen.getByText('Name *')).toBeInTheDocument();
  });

  it('shows Code label', async () => {
    await renderForm();
    expect(screen.getByText('Code *')).toBeInTheDocument();
  });

  it('shows Basic Information section header', async () => {
    await renderForm();
    expect(screen.getByText('Basic Information')).toBeInTheDocument();
  });

  it('shows Contact Information section header', async () => {
    await renderForm();
    expect(screen.getByText('Contact Information')).toBeInTheDocument();
  });

  it('shows Address section header', async () => {
    await renderForm();
    // "Address" appears as both a section header and a field label
    expect(screen.getAllByText('Address').length).toBeGreaterThanOrEqual(1);
  });

  it('shows "Create" submit button in create mode', async () => {
    await renderForm();
    expect(screen.getByRole('button', { name: /create/i })).toBeInTheDocument();
  });

  it('shows "Update" button in edit mode', async () => {
    (api.get as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: {
        name: 'Test',
        code: 'T-001',
        contact_person: '',
        email: '',
        phone: '',
        address: '',
        city: '',
        state: '',
        country: 'Philippines',
        website: '',
        tax_id: '',
        payment_terms: 'NET30',
        rating: 0,
        notes: '',
      },
    });
    await renderForm({ id: 2 });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /update/i })).toBeInTheDocument();
    });
  });

  it('calls onClose when Cancel button is clicked', async () => {
    const { onClose } = await renderForm();
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows Payment Terms dropdown', async () => {
    await renderForm();
    expect(screen.getByText('Payment Terms')).toBeInTheDocument();
  });

  it('shows Rating label', async () => {
    await renderForm();
    expect(screen.getByText('Rating')).toBeInTheDocument();
  });

  it('renders five star buttons for rating', async () => {
    await renderForm();
    // There should be 5 star rating buttons
    const starButtons = screen.getAllByRole('button').filter((btn) => {
      return btn.querySelector('svg');
    });
    // At least 5 star buttons should exist (may include other icon buttons)
    expect(starButtons.length).toBeGreaterThanOrEqual(5);
  });

  it('calls api.post on form submit in create mode', async () => {
    (api.post as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ data: { id: 1 } });
    await renderForm();

    await act(async () => {
      fireEvent.submit(document.querySelector('form')!);
    });

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/suppliers', expect.any(Object));
    });
  });
});
