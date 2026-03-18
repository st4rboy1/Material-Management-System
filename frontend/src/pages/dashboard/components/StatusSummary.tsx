import { Archive, ArrowRightLeft, FileText } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface StatusSummaryData {
  purchase_orders: {
    pending: number;
    approved: number;
    partial_received: number;
    received: number;
  };
  materials: { low_stock: number; out_of_stock: number; overstock: number };
  transactions: { issued: number; returned: number };
}

interface StatusSummaryProps {
  statusSummary: StatusSummaryData;
}

export default function StatusSummary({ statusSummary }: StatusSummaryProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
      {/* Purchase Orders Status */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-2">
            <FileText className="size-4" />
            Purchase Orders
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Pending</span>
            <Badge variant="warning">{statusSummary.purchase_orders.pending}</Badge>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Approved</span>
            <Badge variant="info">{statusSummary.purchase_orders.approved}</Badge>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Partial Received</span>
            <Badge variant="default">{statusSummary.purchase_orders.partial_received}</Badge>
          </div>
          <div className="flex justify-between items-center border-t border-border pt-2 mt-2">
            <span className="text-sm font-medium">Received</span>
            <Badge variant="success">{statusSummary.purchase_orders.received}</Badge>
          </div>
        </CardContent>
      </Card>

      {/* Materials Status */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-green-600 dark:text-green-400 flex items-center gap-2">
            <Archive className="size-4" />
            Materials
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Low Stock</span>
            <Badge variant="warning">{statusSummary.materials.low_stock}</Badge>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Out of Stock</span>
            <Badge variant="destructive">{statusSummary.materials.out_of_stock}</Badge>
          </div>
          <div className="flex justify-between items-center border-t border-border pt-2 mt-2">
            <span className="text-sm font-medium">Overstock</span>
            <Badge variant="purple">{statusSummary.materials.overstock}</Badge>
          </div>
        </CardContent>
      </Card>

      {/* Transactions Status */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-purple-600 dark:text-purple-400 flex items-center gap-2">
            <ArrowRightLeft className="size-4" />
            Transactions
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Issued (Deployed)</span>
            <Badge variant="destructive">{statusSummary.transactions.issued}</Badge>
          </div>
          <div className="flex justify-between items-center border-t border-border pt-2 mt-2">
            <span className="text-sm font-medium">Returned</span>
            <Badge variant="success">{statusSummary.transactions.returned}</Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
