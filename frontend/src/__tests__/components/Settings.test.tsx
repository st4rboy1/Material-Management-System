import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
    user: { id: '1', role: 'admin', email: 'admin@test.com' },
    loading: false,
    login: vi.fn(),
    logout: vi.fn(),
    hasRole: vi.fn().mockReturnValue(true),
  }),
}));

// Mock ThemeContext
vi.mock('../../context/ThemeContext', () => ({
  useThemeContext: () => ({
    mode: 'light',
    toggle: vi.fn(),
  }),
}));

import api from '../../services/api';
import Settings from '../../pages/settings/Settings';

function setupApiMocks() {
  (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
    if (url === '/auth/password-policy') {
      return Promise.resolve({
        data: {
          min_length: 8,
          min_lowercase: 1,
          min_uppercase: 1,
          min_numbers: 1,
          min_symbols: 1,
        },
      });
    }
    return Promise.resolve({ data: {} });
  });
}

async function renderSettings() {
  const user = userEvent.setup();
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      <MemoryRouter>
        <SnackbarProvider>
          <Settings />
        </SnackbarProvider>
      </MemoryRouter>,
    );
  });
  return { user, ...result };
}

describe('Settings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupApiMocks();
  });

  it('renders without crashing', async () => {
    await renderSettings();
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  it('shows page subtitle', async () => {
    await renderSettings();
    expect(screen.getByText('System configuration and administration')).toBeInTheDocument();
  });

  it('renders General tab', async () => {
    await renderSettings();
    expect(screen.getByRole('tab', { name: /general/i })).toBeInTheDocument();
  });

  it('renders Security tab', async () => {
    await renderSettings();
    expect(screen.getByRole('tab', { name: /security/i })).toBeInTheDocument();
  });

  it('renders Preferences tab', async () => {
    await renderSettings();
    expect(screen.getByRole('tab', { name: /preferences/i })).toBeInTheDocument();
  });

  it('shows System Information card on General tab', async () => {
    await renderSettings();
    expect(screen.getByText('System Information')).toBeInTheDocument();
  });

  it('shows application name in system info', async () => {
    await renderSettings();
    expect(screen.getByText('Material Management System')).toBeInTheDocument();
  });

  it('shows version in system info', async () => {
    await renderSettings();
    expect(screen.getByText('v1.0.0')).toBeInTheDocument();
  });

  it('shows System Configuration card', async () => {
    await renderSettings();
    expect(screen.getByText('System Configuration')).toBeInTheDocument();
  });

  it('shows password policy after clicking Security tab', async () => {
    const { user } = await renderSettings();
    await user.click(screen.getByRole('tab', { name: /security/i }));

    expect(await screen.findByText('Password Policy')).toBeInTheDocument();
  });

  it('loads password policy from API', async () => {
    await renderSettings();
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/auth/password-policy');
    });
  });

  it('shows password policy values after loading', async () => {
    const { user } = await renderSettings();
    await user.click(screen.getByRole('tab', { name: /security/i }));

    expect(await screen.findByText('Minimum length')).toBeInTheDocument();
    expect(screen.getByText('Uppercase letter')).toBeInTheDocument();
    expect(screen.getByText('Lowercase letter')).toBeInTheDocument();
  });

  it('shows Session Policy section on Security tab', async () => {
    const { user } = await renderSettings();
    await user.click(screen.getByRole('tab', { name: /security/i }));

    expect(await screen.findByText('Session Policy')).toBeInTheDocument();
  });

  it('shows Role-Based Access Control table on Security tab', async () => {
    const { user } = await renderSettings();
    await user.click(screen.getByRole('tab', { name: /security/i }));

    expect(await screen.findByText('Role-Based Access Control')).toBeInTheDocument();
  });

  it('shows Edit Policy button for admin on Security tab', async () => {
    const { user } = await renderSettings();
    await user.click(screen.getByRole('tab', { name: /security/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /edit policy/i })).toBeInTheDocument();
    });
  });

  it('shows Display Mode on Preferences tab', async () => {
    const { user } = await renderSettings();
    await user.click(screen.getByRole('tab', { name: /preferences/i }));

    expect(await screen.findByText('Display Mode')).toBeInTheDocument();
  });

  it('shows current theme mode on Preferences tab', async () => {
    const { user } = await renderSettings();
    await user.click(screen.getByRole('tab', { name: /preferences/i }));

    expect(await screen.findByText('light Mode')).toBeInTheDocument();
  });
});
