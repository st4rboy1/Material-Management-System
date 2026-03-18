import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import TableSkeleton from '../../components/common/TableSkeleton';
import { Table, TableBody } from '@/components/ui/table';

function renderSkeleton(props = {}) {
  const defaults = { columns: 3, ...props };
  return render(
    <Table>
      <TableBody>
        <TableSkeleton {...defaults} />
      </TableBody>
    </Table>,
  );
}

describe('TableSkeleton', () => {
  it('renders without crashing', () => {
    const { container } = renderSkeleton();
    expect(container.querySelector('table')).toBeInTheDocument();
  });

  it('renders default 5 rows when rows prop is not provided', () => {
    const { container } = renderSkeleton({ columns: 2 });
    const rows = container.querySelectorAll('tbody tr');
    expect(rows.length).toBe(5);
  });

  it('renders the specified number of rows', () => {
    const { container } = renderSkeleton({ columns: 2, rows: 3 });
    const rows = container.querySelectorAll('tbody tr');
    expect(rows.length).toBe(3);
  });

  it('renders the correct number of columns per row', () => {
    const { container } = renderSkeleton({ columns: 4, rows: 1 });
    const cells = container.querySelectorAll('tbody tr td');
    expect(cells.length).toBe(4);
  });

  it('renders skeleton elements inside each cell', () => {
    const { container } = renderSkeleton({ columns: 2, rows: 2 });
    // Each cell should contain a Skeleton (div with class containing skeleton-related styles)
    const cells = container.querySelectorAll('tbody tr td');
    cells.forEach((cell) => {
      expect(cell.firstChild).toBeTruthy();
    });
  });

  it('renders total cells = rows * columns', () => {
    const { container } = renderSkeleton({ columns: 3, rows: 4 });
    const cells = container.querySelectorAll('tbody tr td');
    expect(cells.length).toBe(12);
  });
});
