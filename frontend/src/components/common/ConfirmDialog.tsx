interface ConfirmDialogProps {
  open: boolean;
  title?: string;
  message?: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmText?: string;
  confirmColor?: 'error' | 'success' | 'primary' | 'warning';
}

const colorMap: Record<string, string> = {
  error: 'bg-error-500 hover:bg-error-600',
  success: 'bg-success-500 hover:bg-success-600',
  primary: 'bg-primary-500 hover:bg-primary-600',
  warning: 'bg-warning-500 hover:bg-warning-600',
};

export default function ConfirmDialog({ open, title, message, onConfirm, onCancel, confirmText = 'Delete', confirmColor = 'error' }: ConfirmDialogProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onCancel} />
      <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-sm mx-4 p-6">
        <h3 className="text-lg font-semibold mb-2">{title || 'Confirm Action'}</h3>
        <p className="text-sm text-text-secondary mb-6">{message || 'Are you sure?'}</p>
        <div className="flex justify-end gap-3">
          <button onClick={onCancel} className="px-4 py-2 rounded-lg border border-border hover:bg-surface-alt text-sm">Cancel</button>
          <button onClick={onConfirm} className={`px-4 py-2 rounded-lg text-white font-medium text-sm ${colorMap[confirmColor] || colorMap.error}`}>{confirmText}</button>
        </div>
      </div>
    </div>
  );
}
