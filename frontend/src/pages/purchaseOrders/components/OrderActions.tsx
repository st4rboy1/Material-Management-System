import { Check, X, Truck, Ban, SquarePen } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface OrderActionsProps {
  status: string;
  hasRole: (...roles: string[]) => boolean;
  onApprove: () => void;
  onReject: () => void;
  onCancel: () => void;
  onReceive: () => void;
  onEdit: () => void;
}

export default function OrderActions({
  status,
  hasRole,
  onApprove,
  onReject,
  onCancel,
  onReceive,
  onEdit,
}: OrderActionsProps) {
  return (
    <div className="print:hidden">
      {status === 'pending' && hasRole('admin', 'manager') && (
        <div className="flex flex-wrap gap-3">
          <Button className="bg-success-600 hover:bg-success-700 text-white" onClick={onApprove}>
            <Check className="size-4 mr-2" /> Approve Order
          </Button>
          <Button variant="destructive" onClick={onReject}>
            <X className="size-4 mr-2" /> Reject Order
          </Button>
          <Button variant="outline" onClick={onCancel}>
            <Ban className="size-4 mr-2" /> Cancel Order
          </Button>
          {hasRole('admin', 'manager') && (
            <Button variant="outline" onClick={onEdit}>
              <SquarePen className="size-3.5 mr-2" /> Edit
            </Button>
          )}
        </div>
      )}
      {(status === 'approved' || status === 'partial') && hasRole('admin', 'manager') && (
        <div className="flex flex-wrap gap-3">
          <Button className="bg-info-500 hover:bg-info-700 text-white" onClick={onReceive}>
            <Truck className="size-4 mr-2" />{' '}
            {status === 'partial' ? 'Record Remaining Delivery' : 'Mark as Received'}
          </Button>
          {status === 'partial' && (
            <Button variant="outline" onClick={onCancel}>
              <Ban className="size-4 mr-2" /> Cancel Order
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
