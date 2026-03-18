import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { SnackbarProvider } from 'notistack';

// Mock api module
vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: {} }),
    put: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

// Mock usePasswordPolicy hook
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

// Mock PasswordPolicyHint to simplify tests
vi.mock('../../components/common/PasswordPolicyHint', () => ({
  default: ({ password }: { password?: string }) => (
    <div data-testid="password-policy-hint">{password}</div>
  ),
}));

import api from '../../services/api';
import ChangePassword from '../../pages/ChangePassword';

function renderChangePassword() {
  return render(
    <SnackbarProvider>
      <ChangePassword />
    </SnackbarProvider>,
  );
}

describe('ChangePassword page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    renderChangePassword();
    expect(screen.getByRole('heading', { name: 'Change Password' })).toBeInTheDocument();
  });

  it('displays all form labels', () => {
    renderChangePassword();
    expect(screen.getByText('Current Password *')).toBeInTheDocument();
    expect(screen.getByText('New Password *')).toBeInTheDocument();
    expect(screen.getByText('Confirm New Password *')).toBeInTheDocument();
  });

  it('renders a submit button with "Change Password" text', () => {
    renderChangePassword();
    expect(screen.getByRole('button', { name: /change password/i })).toBeInTheDocument();
  });

  it('renders the description text', () => {
    renderChangePassword();
    expect(screen.getByText(/update your account password/i)).toBeInTheDocument();
  });

  it('renders the PasswordPolicyHint component', () => {
    renderChangePassword();
    expect(screen.getByTestId('password-policy-hint')).toBeInTheDocument();
  });

  it('calls api.put on successful form submission', async () => {
    (api.put as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ data: {} });
    renderChangePassword();

    const passwordInputs = document.querySelectorAll('input[type="password"]');
    // current_password, new_password, confirm_password
    fireEvent.change(passwordInputs[0], { target: { value: 'OldPass1!' } });
    fireEvent.change(passwordInputs[1], { target: { value: 'NewPass1!' } });
    fireEvent.change(passwordInputs[2], { target: { value: 'NewPass1!' } });

    await act(async () => {
      fireEvent.submit(document.querySelector('form')!);
    });

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/auth/change-password', {
        current_password: 'OldPass1!',
        new_password: 'NewPass1!',
      });
    });
  });

  it('does not call api.put when new passwords do not match', async () => {
    renderChangePassword();

    const passwordInputs = document.querySelectorAll('input[type="password"]');
    fireEvent.change(passwordInputs[0], { target: { value: 'OldPass1!' } });
    fireEvent.change(passwordInputs[1], { target: { value: 'NewPass1!' } });
    fireEvent.change(passwordInputs[2], { target: { value: 'Different1!' } });

    await act(async () => {
      fireEvent.submit(document.querySelector('form')!);
    });

    await waitFor(() => {
      expect(screen.getByText('New passwords do not match')).toBeInTheDocument();
    });
    expect(api.put).not.toHaveBeenCalled();
  });

  it('shows error message on API failure', async () => {
    (api.put as ReturnType<typeof vi.fn>).mockRejectedValueOnce({
      response: { data: { error: 'Current password is incorrect' } },
    });
    renderChangePassword();

    const passwordInputs = document.querySelectorAll('input[type="password"]');
    fireEvent.change(passwordInputs[0], { target: { value: 'WrongPass1!' } });
    fireEvent.change(passwordInputs[1], { target: { value: 'NewPass1!' } });
    fireEvent.change(passwordInputs[2], { target: { value: 'NewPass1!' } });

    await act(async () => {
      fireEvent.submit(document.querySelector('form')!);
    });

    await waitFor(() => {
      expect(screen.getByText('Current password is incorrect')).toBeInTheDocument();
    });
  });

  it('clears form fields after successful password change', async () => {
    (api.put as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ data: {} });
    renderChangePassword();

    const passwordInputs = document.querySelectorAll('input[type="password"]');
    fireEvent.change(passwordInputs[0], { target: { value: 'OldPass1!' } });
    fireEvent.change(passwordInputs[1], { target: { value: 'NewPass1!' } });
    fireEvent.change(passwordInputs[2], { target: { value: 'NewPass1!' } });

    await act(async () => {
      fireEvent.submit(document.querySelector('form')!);
    });

    await waitFor(() => {
      expect(api.put).toHaveBeenCalled();
    });

    // All inputs should be cleared
    const inputsAfter = document.querySelectorAll('input[type="password"]');
    inputsAfter.forEach((input) => {
      expect((input as HTMLInputElement).value).toBe('');
    });
  });

  it('shows success snackbar after successful password change', async () => {
    (api.put as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ data: {} });
    renderChangePassword();

    const passwordInputs = document.querySelectorAll('input[type="password"]');
    fireEvent.change(passwordInputs[0], { target: { value: 'OldPass1!' } });
    fireEvent.change(passwordInputs[1], { target: { value: 'NewPass1!' } });
    fireEvent.change(passwordInputs[2], { target: { value: 'NewPass1!' } });

    await act(async () => {
      fireEvent.submit(document.querySelector('form')!);
    });

    await waitFor(() => {
      expect(screen.getByText('Password changed successfully')).toBeInTheDocument();
    });
  });
});
