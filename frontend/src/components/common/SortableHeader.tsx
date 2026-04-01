import { ArrowUp, ArrowDown } from 'lucide-react';
import { TableHead } from '@/components/ui/table';
import { cn } from '@/lib/utils';

interface Props {
  label: string;
  field: string;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  onSort: (field: string) => void;
  textAlign?: 'left' | 'center' | 'right';
}

export default function SortableHeader({
  label,
  field,
  sortBy,
  sortDir,
  onSort,
  textAlign = 'left',
}: Props) {
  const active = sortBy === field;
  return (
    <TableHead
      className={cn(
        'cursor-pointer select-none hover:bg-surface-alt/50 transition-colors',
        textAlign === 'center' && 'text-center',
        textAlign === 'right' && 'text-right',
      )}
      onClick={() => onSort(field)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSort(field);
        }
      }}
      tabIndex={0}
      role="columnheader"
      aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        <span className="flex flex-col -space-y-0.5">
          <ArrowUp
            size={12}
            className={cn(
              active && sortDir === 'asc' ? 'text-primary-500' : 'text-muted-foreground/30',
            )}
          />
          <ArrowDown
            size={12}
            className={cn(
              active && sortDir === 'desc' ? 'text-primary-500' : 'text-muted-foreground/30',
            )}
          />
        </span>
      </span>
    </TableHead>
  );
}
