import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SnackbarProvider } from 'notistack';

vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
  },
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

vi.mock('../../hooks/usePasswordConfirm', () => ({
  usePasswordConfirm: () => ({
    confirm: vi.fn().mockResolvedValue(true),
    PasswordConfirmGate: () => null,
  }),
}));

import api from '../../services/api';
import DepartmentDetail from '../../pages/departments/DepartmentDetail';

const deptPayload = {
  id: 1,
  name: 'Engineering',
  code: 'ENG',
  company_id: 7,
  company_name: 'Lavie Holdings',
  description: 'Engineering department',
  is_active: true,
  transaction_count: 12,
  employee_count: 2,
  created_at: '2025-01-01T00:00:00.000Z',
  updated_at: '2025-01-02T00:00:00.000Z',
  employees: [
    {
      id: 'u1',
      employee_code: 'EMP-001',
      first_name: 'John',
      last_name: 'Doe',
      email: 'john@example.com',
    },
    {
      id: 'u2',
      employee_code: 'EMP-002',
      first_name: 'Jane',
      last_name: 'Smith',
      email: 'jane@example.com',
    },
  ],
  issued_materials: [],
  recent_transactions: [],
};

const companiesPayload = {
  data: [{ id: 7, name: 'Lavie Holdings', code: 'LAVIE' }],
};

async function renderPage() {
  let view!: ReturnType<typeof render>;
  await act(async () => {
    view = render(
      <MemoryRouter>
        <SnackbarProvider>
          <DepartmentDetail />
        </SnackbarProvider>
      </MemoryRouter>,
    );
  });
  return view;
}

describe('DepartmentDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
      if (url === '/companies') return Promise.resolve({ data: companiesPayload });
      if (url === '/departments/1/details') return Promise.resolve({ data: deptPayload });
      return Promise.resolve({ data: {} });
    });
  });

  it('renders employee list from department details', async () => {
    await renderPage();

    await waitFor(() => {
      expect(screen.getByText('Employees (2)')).toBeInTheDocument();
    });

    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Jane Smith')).toBeInTheDocument();
    expect(screen.getByText('EMP-001')).toBeInTheDocument();
    expect(screen.getByText('EMP-002')).toBeInTheDocument();
    expect(screen.getByText('john@example.com')).toBeInTheDocument();
    expect(screen.getByText('jane@example.com')).toBeInTheDocument();
  });

  it('renders empty employee state when no employees are assigned', async () => {
    (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
      if (url === '/companies') return Promise.resolve({ data: companiesPayload });
      if (url === '/departments/1/details') {
        return Promise.resolve({ data: { ...deptPayload, employee_count: 0, employees: [] } });
      }
      return Promise.resolve({ data: {} });
    });

    await renderPage();

    await waitFor(() => {
      expect(screen.getByText('Employees (0)')).toBeInTheDocument();
    });

    expect(screen.getByText('No active employees assigned')).toBeInTheDocument();
  });
});
