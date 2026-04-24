import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatQuantity } from '@/lib/utils';

const typeColorVariant: Record<string, 'success' | 'destructive' | 'info' | 'purple'> = {
  purchase: 'success',
  issue: 'destructive',
  return: 'info',
  transfer: 'purple',
};

interface Transaction {
  id: number;
  material_name: string;
  sku: string;
  type: string;
  quantity: number;
  performed_by_name: string;
}

interface RecentTransactionsProps {
  recentTransactions: Transaction[];
}

export default function RecentTransactions({ recentTransactions }: RecentTransactionsProps) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Recent Transactions</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr className="border-b border-border">
              <th className="text-left px-4 py-2 font-semibold">Material</th>
              <th className="text-left px-4 py-2 font-semibold">Type</th>
              <th className="text-left px-4 py-2 font-semibold">Qty</th>
            </tr>
          </thead>
          <tbody>
            {recentTransactions.slice(0, 8).map((txn) => (
              <tr key={txn.id} className="border-b border-border/50">
                <td className="px-4 py-2">
                  <div className="font-medium">{txn.material_name}</div>
                  <div className="text-xs text-muted-foreground">{txn.sku}</div>
                </td>
                <td className="px-4 py-2">
                  <Badge variant={typeColorVariant[txn.type] || 'secondary'}>{txn.type}</Badge>
                </td>
                <td className="px-4 py-2">{formatQuantity(txn.quantity)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
