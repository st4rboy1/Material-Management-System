import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NotificationBell from '../../components/common/NotificationBell';
import api from '../../services/api';

const { mockNavigate } = vi.hoisted(() => ({ mockNavigate: vi.fn() }));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { role: 'admin' } }),
}));

vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('NotificationBell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
      if (url === '/dashboard/low-stock-alerts') {
        return Promise.resolve({ data: [] });
      }
      if (url === '/audit/recent') {
        return Promise.resolve({
          data: [
            {
              id: 7,
              action: 'CREATE',
              entity_type: 'transaction',
              entity_id: 'txn-123',
              details: 'Transaction type: transfer | Reference: TXN-123 | Created transaction',
              created_at: '2026-04-24T10:00:00Z',
              user_name: 'Jordan Reyes',
              user_role: 'manager',
            },
          ],
        });
      }
      if (url === '/notifications') {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [] });
    });
  });

  it('keeps activity tap navigation to the linked route', async () => {
    render(
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/audit/recent', expect.any(Object));
    });

    fireEvent.click(screen.getByLabelText('Notifications'));
    fireEvent.click(screen.getByRole('tab', { name: /activity/i }));

    await waitFor(() => {
      expect(screen.getByText('by Jordan Reyes')).toBeInTheDocument();
      expect(screen.getByText('manager')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /create/i }));
    expect(mockNavigate).toHaveBeenCalledWith('/transactions');
  });
});
