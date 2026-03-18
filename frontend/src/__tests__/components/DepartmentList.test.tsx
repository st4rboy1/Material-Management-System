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

import api from '../../services/api';
import DepartmentList from '../../pages/departments/DepartmentList';

const mockDepartments = [
  {
    id: 1,
    name: 'Information Technology',
    code: 'IT',
    description: 'IT department',
    is_active: true,
    transaction_count: 25,
  },
  {
    id: 2,
    name: 'Human Resources',
    code: 'HR',
    description: 'HR department',
    is_active: true,
    transaction_count: 10,
  },
  {
    id: 3,
    name: 'Marketing',
    code: 'MKT',
    description: '',
    is_active: false,
    transaction_count: 0,
  },
];

async function renderDepartmentList() {
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      <MemoryRouter>
        <SnackbarProvider>
          <DepartmentList />
        </SnackbarProvider>
      </MemoryRouter>,
    );
  });
  return result;
}

describe('DepartmentList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (api.get as ReturnType<typeof vi.fn>).mockResolvedValue({ data: mockDepartments });
  });

  it('renders page header', async () => {
    await renderDepartmentList();
    expect(screen.getByText('Departments')).toBeInTheDocument();
  });

  it('renders Add Department button', async () => {
    await renderDepartmentList();
    expect(screen.getByRole('button', { name: /add department/i })).toBeInTheDocument();
  });

  it('displays departments after loading', async () => {
    await renderDepartmentList();
    await waitFor(() => {
      expect(screen.getByText('Information Technology')).toBeInTheDocument();
    });
    expect(screen.getByText('Human Resources')).toBeInTheDocument();
    expect(screen.getByText('Marketing')).toBeInTheDocument();
  });

  it('shows department codes', async () => {
    await renderDepartmentList();
    await waitFor(() => {
      expect(screen.getByText('IT')).toBeInTheDocument();
    });
    expect(screen.getByText('HR')).toBeInTheDocument();
    expect(screen.getByText('MKT')).toBeInTheDocument();
  });

  it('shows "No departments found" when data is empty', async () => {
    (api.get as ReturnType<typeof vi.fn>).mockResolvedValue({ data: [] });
    await renderDepartmentList();
    await waitFor(() => {
      expect(screen.getByText('No departments found')).toBeInTheDocument();
    });
  });

  it('calls api.get with departments endpoint', async () => {
    await renderDepartmentList();
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/departments', expect.any(Object));
    });
  });

  it('renders search input', async () => {
    await renderDepartmentList();
    expect(screen.getByPlaceholderText('Search departments...')).toBeInTheDocument();
  });

  it('filters departments by search text', async () => {
    await renderDepartmentList();
    await waitFor(() => {
      expect(screen.getByText('Information Technology')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText('Search departments...');
    fireEvent.change(searchInput, { target: { value: 'Human' } });

    expect(screen.queryByText('Information Technology')).not.toBeInTheDocument();
    expect(screen.getByText('Human Resources')).toBeInTheDocument();
  });

  it('shows Show Archived button', async () => {
    await renderDepartmentList();
    expect(screen.getByRole('button', { name: /show archived/i })).toBeInTheDocument();
  });

  it('displays active/inactive badges', async () => {
    await renderDepartmentList();
    await waitFor(() => {
      const activeBadges = screen.getAllByText('Active');
      expect(activeBadges.length).toBe(2);
    });
    expect(screen.getByText('Inactive')).toBeInTheDocument();
  });

  it('opens create dialog when Add Department is clicked', async () => {
    await renderDepartmentList();
    fireEvent.click(screen.getByRole('button', { name: /add department/i }));
    await waitFor(() => {
      expect(screen.getByText('New Department')).toBeInTheDocument();
    });
  });

  it('displays department descriptions', async () => {
    await renderDepartmentList();
    await waitFor(() => {
      expect(screen.getByText('IT department')).toBeInTheDocument();
    });
    expect(screen.getByText('HR department')).toBeInTheDocument();
  });
});
