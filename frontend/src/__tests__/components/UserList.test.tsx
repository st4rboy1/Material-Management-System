import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SnackbarProvider } from 'notistack';

// Stub localStorage for jsdom
const localStorageMock = {
  getItem: vi.fn().mockReturnValue(null),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
  length: 0,
  key: vi.fn(),
};
Object.defineProperty(globalThis, 'localStorage', { value: localStorageMock, writable: true });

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
    user: { id: '1', role: 'admin', first_name: 'Current', last_name: 'User' },
    hasRole: vi.fn().mockReturnValue(true),
    login: vi.fn(),
    logout: vi.fn(),
    loading: false,
  }),
}));

// Mock usePasswordConfirm
vi.mock('../../hooks/usePasswordConfirm', () => ({
  usePasswordConfirm: () => ({
    confirm: vi.fn().mockResolvedValue(true),
    PasswordConfirmGate: () => null,
  }),
}));

// Mock PasswordPolicyHint
vi.mock('../../components/common/PasswordPolicyHint', () => ({
  default: () => <div data-testid="password-policy-hint">Password Policy</div>,
}));

import api from '../../services/api';
import UserList from '../../pages/users/UserList';

const mockUsers = [
  {
    id: '10',
    username: 'admin1',
    first_name: 'Admin',
    last_name: 'User',
    email: 'admin@test.com',
    role: 'admin',
    role_id: '1',
    is_active: true,
    created_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '11',
    username: 'manager1',
    first_name: 'Manager',
    last_name: 'User',
    email: 'manager@test.com',
    role: 'manager',
    role_id: '2',
    is_active: true,
    created_at: '2024-06-01T00:00:00Z',
  },
  {
    id: '12',
    username: 'staff1',
    first_name: 'Staff',
    last_name: 'User',
    email: 'staff@test.com',
    role: 'staff',
    role_id: '3',
    is_active: false,
    created_at: '2024-09-01T00:00:00Z',
  },
];

const mockRoles = [
  { id: 1, name: 'admin' },
  { id: 2, name: 'manager' },
  { id: 3, name: 'staff' },
];

function setupApiMock(users = mockUsers) {
  (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
    if (url === '/users/roles') return Promise.resolve({ data: mockRoles });
    if (url === '/users') {
      return Promise.resolve({
        data: { data: users, pagination: { total: users.length } },
      });
    }
    return Promise.resolve({ data: [] });
  });
}

async function renderUserList() {
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      <MemoryRouter>
        <SnackbarProvider>
          <UserList />
        </SnackbarProvider>
      </MemoryRouter>,
    );
  });
  return result;
}

describe('UserList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupApiMock();
  });

  it('renders page header', async () => {
    await renderUserList();
    expect(screen.getByText('User Management')).toBeInTheDocument();
  });

  it('renders Add User button', async () => {
    await renderUserList();
    expect(screen.getByRole('button', { name: /add user/i })).toBeInTheDocument();
  });

  it('displays users after loading', async () => {
    await renderUserList();
    await waitFor(() => {
      expect(screen.getByText('admin@test.com')).toBeInTheDocument();
    });
    expect(screen.getByText('manager@test.com')).toBeInTheDocument();
    expect(screen.getByText('staff@test.com')).toBeInTheDocument();
  });

  it('displays user names', async () => {
    await renderUserList();
    await waitFor(() => {
      expect(screen.getByText('Admin User')).toBeInTheDocument();
    });
    expect(screen.getByText('Manager User')).toBeInTheDocument();
    expect(screen.getByText('Staff User')).toBeInTheDocument();
  });

  it('shows "No users" when data is empty', async () => {
    setupApiMock([]);
    await renderUserList();
    await waitFor(() => {
      expect(screen.getByText('No users')).toBeInTheDocument();
    });
  });

  it('calls api.get with users endpoint', async () => {
    await renderUserList();
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/users', expect.any(Object));
    });
  });

  it('fetches roles on mount', async () => {
    await renderUserList();
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/users/roles');
    });
  });

  it('renders search input', async () => {
    await renderUserList();
    expect(screen.getByPlaceholderText('Search name or email...')).toBeInTheDocument();
  });

  it('renders role filter dropdown', async () => {
    await renderUserList();
    expect(screen.getByText('All Roles')).toBeInTheDocument();
  });

  it('renders status filter dropdown', async () => {
    await renderUserList();
    expect(screen.getByText('All Statuses')).toBeInTheDocument();
  });

  it('displays role badges', async () => {
    await renderUserList();
    await waitFor(() => {
      expect(screen.getByText('admin')).toBeInTheDocument();
    });
    expect(screen.getByText('manager')).toBeInTheDocument();
    expect(screen.getByText('staff')).toBeInTheDocument();
  });

  it('displays active/inactive badges', async () => {
    await renderUserList();
    await waitFor(() => {
      // "Active" appears in status filter option + 2 user badges = 3
      const activeBadges = screen.getAllByText('Active');
      expect(activeBadges.length).toBeGreaterThanOrEqual(2);
    });
    // "Inactive" appears in filter option + 1 user badge
    const inactiveBadges = screen.getAllByText('Inactive');
    expect(inactiveBadges.length).toBeGreaterThanOrEqual(1);
  });

  it('opens create dialog when Add User is clicked', async () => {
    await renderUserList();
    fireEvent.click(screen.getByRole('button', { name: /add user/i }));
    await waitFor(() => {
      expect(screen.getByText('Create User')).toBeInTheDocument();
    });
  });

  it('shows table column headers', async () => {
    await renderUserList();
    expect(screen.getByText('Email')).toBeInTheDocument();
    expect(screen.getByText('Role')).toBeInTheDocument();
    expect(screen.getByText('Status')).toBeInTheDocument();
  });
});
