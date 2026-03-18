import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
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

import api from '../../services/api';
import AuditLog from '../../pages/AuditLog';

const mockLogs = [
  {
    id: 1,
    created_at: '2025-01-15T10:30:00Z',
    user_name: 'John Doe',
    user_email: 'john@test.com',
    action: 'CREATE',
    entity_type: 'material',
    entity_id: '42',
    details: 'Created material Steel Pipe',
    ip_address: '192.168.1.1',
  },
  {
    id: 2,
    created_at: '2025-01-15T11:00:00Z',
    user_name: 'Jane Smith',
    user_email: 'jane@test.com',
    action: 'UPDATE',
    entity_type: 'category',
    entity_id: '5',
    details: 'Updated category name',
    ip_address: '192.168.1.2',
  },
];

function setupApiMock(data = mockLogs, total = 2) {
  (api.get as ReturnType<typeof vi.fn>).mockResolvedValue({
    data: { data, pagination: { total } },
  });
}

async function renderAuditLog() {
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      <MemoryRouter>
        <SnackbarProvider>
          <AuditLog />
        </SnackbarProvider>
      </MemoryRouter>,
    );
  });
  return result;
}

describe('AuditLog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders page header', async () => {
    setupApiMock();
    await renderAuditLog();
    expect(screen.getByText('Audit Log')).toBeInTheDocument();
  });

  it('shows table headers', async () => {
    setupApiMock();
    await renderAuditLog();
    await vi.advanceTimersByTimeAsync(500);
    await waitFor(() => {
      expect(screen.getByText('Timestamp')).toBeInTheDocument();
    });
    expect(screen.getByText('User')).toBeInTheDocument();
    // "Action" appears as both label and table header
    expect(screen.getAllByText('Action').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Entity')).toBeInTheDocument();
  });

  it('displays audit log entries after loading', async () => {
    setupApiMock();
    await renderAuditLog();
    await vi.advanceTimersByTimeAsync(500);
    await waitFor(() => {
      expect(screen.getByText('John Doe')).toBeInTheDocument();
    });
    expect(screen.getByText('Jane Smith')).toBeInTheDocument();
    // Action values appear in both badges and filter options, check they exist
    expect(screen.getAllByText('CREATE').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('UPDATE').length).toBeGreaterThanOrEqual(1);
  });

  it('shows "No audit logs found" when data is empty', async () => {
    setupApiMock([], 0);
    await renderAuditLog();
    await vi.advanceTimersByTimeAsync(500);
    await waitFor(() => {
      expect(screen.getByText('No audit logs found')).toBeInTheDocument();
    });
  });

  it('renders search input', async () => {
    setupApiMock();
    await renderAuditLog();
    expect(screen.getByPlaceholderText('Search by user or details...')).toBeInTheDocument();
  });

  it('renders filter dropdowns', async () => {
    setupApiMock();
    await renderAuditLog();
    expect(screen.getByText('All Actions')).toBeInTheDocument();
    expect(screen.getByText('All Entities')).toBeInTheDocument();
  });

  it('calls api.get with search params on filter change', async () => {
    setupApiMock();
    await renderAuditLog();
    await vi.advanceTimersByTimeAsync(500);

    const searchInput = screen.getByPlaceholderText('Search by user or details...');
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: 'John' } });
    });

    await vi.advanceTimersByTimeAsync(500);

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/audit',
        expect.objectContaining({
          params: expect.objectContaining({ search: 'John' }),
        }),
      );
    });
  });

  it('displays entity type and entity id', async () => {
    setupApiMock();
    await renderAuditLog();
    await vi.advanceTimersByTimeAsync(500);
    await waitFor(() => {
      expect(screen.getByText('material')).toBeInTheDocument();
    });
    expect(screen.getByText('#42')).toBeInTheDocument();
  });
});
