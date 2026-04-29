import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

interface CancelDialogProps {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  reason: string;
  onReasonChange: (value: string) => void;
  isPartial?: boolean;
}

export default function CancelDialog({
  open,
  onConfirm,
  onCancel,
  reason,
  onReasonChange,
  isPartial = false,
}: CancelDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onCancel();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel Order</DialogTitle>
          <DialogDescription>
            {isPartial
              ? 'This order has been partially received. Cancelling will close the order, but already-received items will remain in inventory.'
              : 'Are you sure you want to cancel this order?'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="cancel-reason">Reason (optional)</Label>
          <Textarea
            id="cancel-reason"
            placeholder="Enter reason for cancellation..."
            value={reason}
            onChange={(e) => onReasonChange(e.target.value)}
            rows={3}
          />
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onCancel}>
            Back
          </Button>
          <Button variant="warning" onClick={onConfirm}>
            Cancel Order
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
