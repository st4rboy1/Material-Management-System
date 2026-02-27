import { HiChevronUp, HiChevronDown } from 'react-icons/hi';

interface Props {
  label: string;
  field: string;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  onSort: (field: string) => void;
  textAlign?: 'left' | 'center' | 'right';
}

export default function SortableHeader({ label, field, sortBy, sortDir, onSort, textAlign = 'left' }: Props) {
  const active = sortBy === field;
  return (
    <th
      className={`px-4 py-3 font-semibold cursor-pointer select-none hover:bg-black/5 dark:hover:bg-white/5 text-${textAlign}`}
      onClick={() => onSort(field)}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        <span className="flex flex-col -space-y-0.5">
          <HiChevronUp size={12} className={active && sortDir === 'asc' ? 'text-primary-500' : 'text-text-secondary/30'} />
          <HiChevronDown size={12} className={active && sortDir === 'desc' ? 'text-primary-500' : 'text-text-secondary/30'} />
        </span>
      </span>
    </th>
  );
}
