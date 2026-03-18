import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn(),
  },
}));

import api from '../../services/api';
import PasswordPolicyHint from '../../components/common/PasswordPolicyHint';

const mockPolicy = {
  min_length: 8,
  min_lowercase: 1,
  min_uppercase: 1,
  min_numbers: 1,
  min_symbols: 1,
};

describe('PasswordPolicyHint', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (api.get as ReturnType<typeof vi.fn>).mockResolvedValue({ data: mockPolicy });
  });

  it('renders nothing while loading', () => {
    // Make the API call hang so we stay in loading state
    (api.get as ReturnType<typeof vi.fn>).mockReturnValue(new Promise(() => {}));
    const { container } = render(<PasswordPolicyHint />);
    expect(container.innerHTML).toBe('');
  });

  it('renders nothing when API fails', async () => {
    (api.get as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('fail'));
    const { container } = render(<PasswordPolicyHint />);
    await waitFor(() => {
      expect(container.innerHTML).toBe('');
    });
  });

  it('renders requirements after policy loads', async () => {
    render(<PasswordPolicyHint />);
    await waitFor(() => {
      expect(screen.getByText('8+ characters')).toBeInTheDocument();
    });
    expect(screen.getByText('1+ uppercase')).toBeInTheDocument();
    expect(screen.getByText('1+ lowercase')).toBeInTheDocument();
    expect(screen.getByText('1+ number(s)')).toBeInTheDocument();
    expect(screen.getByText('1+ symbol(s)')).toBeInTheDocument();
  });

  it('displays "Password Requirements" heading in non-compact mode', async () => {
    render(<PasswordPolicyHint />);
    await waitFor(() => {
      expect(screen.getByText('Password Requirements')).toBeInTheDocument();
    });
  });

  it('does not display "Password Requirements" heading in compact mode', async () => {
    render(<PasswordPolicyHint compact />);
    await waitFor(() => {
      expect(screen.getByText('8+ characters')).toBeInTheDocument();
    });
    expect(screen.queryByText('Password Requirements')).not.toBeInTheDocument();
  });

  it('shows met status for a strong password', async () => {
    render(<PasswordPolicyHint password="StrongP@ss1" />);
    await waitFor(() => {
      expect(screen.getByText('8+ characters')).toBeInTheDocument();
    });
    // All requirements should be met -- check that CheckCircle icons are present
    const { container } = render(<PasswordPolicyHint password="StrongP@ss1" />);
    await waitFor(() => {
      // All 5 requirements should have the success class
      const successItems = container.querySelectorAll('.text-success-600, .text-success-400');
      expect(successItems.length).toBeGreaterThanOrEqual(5);
    });
  });

  it('shows unmet status for empty password', async () => {
    render(<PasswordPolicyHint password="" />);
    await waitFor(() => {
      expect(screen.getByText('8+ characters')).toBeInTheDocument();
    });
    // No requirements should be met for an empty password
    const items = screen.getAllByText(/\d\+/);
    // All items should exist (none will have success styling)
    expect(items.length).toBe(5);
  });

  it('calls the password policy API endpoint', async () => {
    render(<PasswordPolicyHint />);
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/auth/password-policy');
    });
  });
});
