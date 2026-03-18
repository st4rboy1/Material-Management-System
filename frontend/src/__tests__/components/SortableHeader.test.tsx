import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SortableHeader from '../../components/common/SortableHeader';
import { Table, TableHeader, TableRow } from '@/components/ui/table';

function renderHeader(props = {}) {
  const defaults = {
    label: 'Name',
    field: 'name',
    sortBy: 'name',
    sortDir: 'asc' as const,
    onSort: vi.fn(),
    ...props,
  };
  const result = render(
    <Table>
      <TableHeader>
        <TableRow>
          <SortableHeader {...defaults} />
        </TableRow>
      </TableHeader>
    </Table>,
  );
  return { ...result, onSort: defaults.onSort };
}

describe('SortableHeader', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the label text', () => {
    renderHeader();
    expect(screen.getByText('Name')).toBeInTheDocument();
  });

  it('calls onSort with the field name when clicked', () => {
    const { onSort } = renderHeader();
    fireEvent.click(screen.getByText('Name'));
    expect(onSort).toHaveBeenCalledWith('name');
  });

  it('renders as a table header cell', () => {
    renderHeader();
    expect(screen.getByRole('columnheader')).toBeInTheDocument();
  });

  it('renders both arrow icons', () => {
    const { container } = renderHeader();
    // ArrowUp and ArrowDown are SVG elements from lucide-react
    const svgs = container.querySelectorAll('svg');
    expect(svgs.length).toBe(2);
  });

  it('highlights asc arrow when active and sortDir is asc', () => {
    const { container } = renderHeader({ sortBy: 'name', sortDir: 'asc' });
    const svgs = container.querySelectorAll('svg');
    // First SVG is ArrowUp
    expect(svgs[0].classList.toString()).toContain('text-primary-500');
    // Second SVG (ArrowDown) should not have primary color
    expect(svgs[1].classList.toString()).toContain('text-muted-foreground');
  });

  it('highlights desc arrow when active and sortDir is desc', () => {
    const { container } = renderHeader({ sortBy: 'name', sortDir: 'desc' });
    const svgs = container.querySelectorAll('svg');
    // ArrowDown should be highlighted
    expect(svgs[1].classList.toString()).toContain('text-primary-500');
    // ArrowUp should not
    expect(svgs[0].classList.toString()).toContain('text-muted-foreground');
  });

  it('does not highlight arrows when field is not active', () => {
    const { container } = renderHeader({ sortBy: 'other_field', sortDir: 'asc' });
    const svgs = container.querySelectorAll('svg');
    expect(svgs[0].classList.toString()).toContain('text-muted-foreground');
    expect(svgs[1].classList.toString()).toContain('text-muted-foreground');
  });
});
