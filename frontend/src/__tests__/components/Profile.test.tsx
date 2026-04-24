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
    get: vi.fn().mockResolvedValue({ data: {} }),
    post: vi.fn(),
    put: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

// Mock AuthContext
const mockLogout = vi.fn();
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: '1',
      first_name: 'John',
      last_name: 'Doe',
      email: 'john@test.com',
      role: 'admin',
      avatar_url: '',
      created_at: '2024-01-01T00:00:00Z',
    },
    logout: mockLogout,
    loading: false,
    hasRole: vi.fn().mockReturnValue(true),
    login: vi.fn(),
  }),
}));

// Mock ThemeContext
vi.mock('../../context/ThemeContext', () => ({
  useThemeContext: () => ({
    mode: 'light',
    setMode: vi.fn(),
  }),
}));

// Mock usePasswordPolicy
vi.mock('../../hooks/usePasswordPolicy', () => ({
  usePasswordPolicy: () => ({
    policy: {
      min_length: 8,
      min_lowercase: 1,
      min_uppercase: 1,
      min_numbers: 1,
      min_symbols: 1,
    },
    loading: false,
  }),
}));

// Mock PasswordPolicyHint so it doesn't call api
vi.mock('../../components/common/PasswordPolicyHint', () => ({
  default: () => <div data-testid="password-policy-hint">Password Policy</div>,
}));

import api from '../../services/api';
import Profile from '../../pages/Profile';

async function renderProfile() {
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      <MemoryRouter>
        <SnackbarProvider>
          <Profile />
        </SnackbarProvider>
      </MemoryRouter>,
    );
  });
  return result;
}

describe('Profile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders page header', async () => {
    await renderProfile();
    expect(screen.getByText('My Profile')).toBeInTheDocument();
  });

  it('displays user name and role', async () => {
    await renderProfile();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    // Role badge appears multiple times (avatar section + role field)
    const adminBadges = screen.getAllByText('admin');
    expect(adminBadges.length).toBeGreaterThan(0);
  });

  it('renders profile tab content by default', async () => {
    await renderProfile();
    // "Profile Information" appears in both tab trigger and card title
    expect(screen.getAllByText('Profile Information').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('First Name')).toBeInTheDocument();
    expect(screen.getByText('Last Name')).toBeInTheDocument();
    expect(screen.getByText('Email Address')).toBeInTheDocument();
  });

  it('shows Edit Profile button when not editing', async () => {
    await renderProfile();
    expect(screen.getByRole('button', { name: 'Edit Profile' })).toBeInTheDocument();
  });

  it('enables editing when Edit Profile is clicked', async () => {
    await renderProfile();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Profile' }));
    expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
  });

  it('renders Security Settings tab trigger', async () => {
    await renderProfile();
    const securityTab = screen.getByRole('tab', { name: /security settings/i });
    expect(securityTab).toBeInTheDocument();
  });

  it('does not render Preferences tab trigger', async () => {
    await renderProfile();
    const prefsTab = screen.queryByRole('tab', { name: /preferences/i });
    expect(prefsTab).not.toBeInTheDocument();
  });

  it('displays user initials in avatar fallback', async () => {
    await renderProfile();
    expect(screen.getByText('JD')).toBeInTheDocument();
  });

  it('calls api.put when saving profile', async () => {
    (api.put as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ data: {} });
    await renderProfile();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Profile' }));
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith(
        '/users/1',
        expect.objectContaining({
          first_name: 'John',
          last_name: 'Doe',
          email: 'john@test.com',
        }),
      );
    });
  });

  it('renders profile and security tab triggers', async () => {
    await renderProfile();
    expect(screen.getByRole('tab', { name: /profile information/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /security settings/i })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /preferences/i })).not.toBeInTheDocument();
  });
});
