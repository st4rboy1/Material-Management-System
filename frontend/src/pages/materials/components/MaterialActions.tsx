import { Trash2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface MaterialActionsProps {
  selectedCount: number;
  hasRole: (...roles: string[]) => boolean;
  showArchived: boolean;
  onBulkArchive: () => void;
  onBulkRestore: () => void;
  onClearSelection: () => void;
}

export default function MaterialActions({
  selectedCount,
  hasRole,
  showArchived,
  onBulkArchive,
  onBulkRestore,
  onClearSelection,
}: MaterialActionsProps) {
  if (selectedCount === 0 || !hasRole('admin', 'manager')) return null;

  return (
    <div className="mb-3 flex items-center gap-3 px-4 py-2.5 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded-xl text-sm">
      <span className="font-medium text-error-700 dark:text-error-400">
        {selectedCount} selected
      </span>
      {showArchived ? (
        <Button variant="success" size="sm" onClick={onBulkRestore}>
          <RotateCcw className="h-3.5 w-3.5" /> Restore Selected
        </Button>
      ) : (
        <Button variant="destructive" size="sm" onClick={onBulkArchive}>
          <Trash2 className="h-3.5 w-3.5" /> Archive Selected
        </Button>
      )}
      <button
        onClick={onClearSelection}
        className="ml-auto text-xs text-error-600 dark:text-error-400 hover:underline"
      >
        Clear
      </button>
    </div>
  );
}
