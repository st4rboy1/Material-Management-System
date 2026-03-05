import { useState, useCallback, useRef } from 'react';
import PasswordConfirmDialog from '@/components/common/PasswordConfirmDialog';

export function usePasswordConfirm() {
  const [open, setOpen] = useState(false);
  const resolveRef = useRef<((ok: boolean) => void) | null>(null);

  const confirm = useCallback((): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve;
      setOpen(true);
    });
  }, []);

  const handleSuccess = useCallback(() => {
    setOpen(false);
    resolveRef.current?.(true);
    resolveRef.current = null;
  }, []);

  const handleCancel = useCallback(() => {
    setOpen(false);
    resolveRef.current?.(false);
    resolveRef.current = null;
  }, []);

  const PasswordConfirmGate = useCallback(
    () => (
      <PasswordConfirmDialog
        open={open}
        onSuccess={handleSuccess}
        onCancel={handleCancel}
      />
    ),
    [open, handleSuccess, handleCancel]
  );

  return { confirm, PasswordConfirmGate };
}
