import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ActivityTab, { type ActivityEntry } from '../../components/common/notifications/ActivityTab';

const activity: ActivityEntry[] = [
  {
    id: 1,
    action: 'CREATE',
    entity_type: 'transaction',
    entity_id: 'txn-123',
    details: 'Transaction type: transfer | Reference: TXN-123 | Created transaction',
    created_at: '2026-04-24T10:00:00Z',
    user_name: 'Jordan Reyes',
    user_role: 'manager',
  },
];

describe('ActivityTab', () => {
  it('renders actor role and transaction context in the activity row', () => {
    const onEntryClick = vi.fn();

    render(
      <ActivityTab
        loading={false}
        error={null}
        activity={activity}
        readIds={new Set()}
        onEntryClick={onEntryClick}
      />,
    );

    expect(screen.getByText('by Jordan Reyes')).toBeInTheDocument();
    expect(screen.getByText('manager')).toBeInTheDocument();
    expect(
      screen.getByText(
        /Transaction Type:\s*transfer\s*\|\s*Reference:\s*TXN-123\s*\|\s*Created transaction/i,
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /create/i }));
    expect(onEntryClick).toHaveBeenCalledWith(activity[0]);
  });
});
