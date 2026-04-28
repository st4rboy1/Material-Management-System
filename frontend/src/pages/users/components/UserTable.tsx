import { SquarePen, Ban, CheckCircle, User } from 'lucide-react';
import SortableHeader from '../../../components/common/SortableHeader';
import TableSkeleton from '../../../components/common/TableSkeleton';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '../../../lib/date';

const roleBadgeVariant: Record<string, 'destructive' | 'warning' | 'default'> = {
  admin: 'destructive',
  manager: 'warning',
  staff: 'default',
};

interface UserData {
  id: string;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  avatar_url?: string;
  role_id?: string;
  role?: string;
  is_active: boolean;
  created_at: string;
}

interface UserTableProps {
  loading: boolean;
  users: UserData[];
  selectedIds: Set<string>;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  page: number;
  totalPages: number;
  total: number;
  canManageUser: (user: UserData) => boolean;
  getInitials: (user: UserData) => string;
  getAvatarUrl: (user: UserData) => string;
  onToggleAll: () => void;
  onToggleOne: (id: string) => void;
  onSort: (field: string) => void;
  onViewUser: (user: UserData) => void;
  onEditUser: (user: UserData) => void;
  onToggleStatus: (user: UserData) => void;
  onPageChange: (page: number) => void;
}

export default function UserTable({
  loading,
  users,
  selectedIds,
  sortBy,
  sortDir,
  page,
  totalPages,
  total,
  canManageUser,
  getInitials,
  getAvatarUrl,
  onToggleAll,
  onToggleOne,
  onSort,
  onViewUser,
  onEditUser,
  onToggleStatus,
  onPageChange,
}: UserTableProps) {
  return (
    <Card className="overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-surface-alt">
          <tr className="border-b border-border">
            <th className="w-10 px-3 py-3">
              <input
                type="checkbox"
                title="Select all users"
                className="rounded border-border cursor-pointer"
                checked={
                  selectedIds.size === users.filter((u) => canManageUser(u)).length &&
                  users.filter((u) => canManageUser(u)).length > 0
                }
                onChange={onToggleAll}
              />
            </th>
            <SortableHeader
              label="User"
              field="first_name"
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={onSort}
            />
            <SortableHeader
              label="Email"
              field="email"
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={onSort}
            />
            <th className="text-left px-4 py-3 font-semibold">Role</th>
            <th className="text-left px-4 py-3 font-semibold">Status</th>
            <SortableHeader
              label="Joined"
              field="created_at"
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={onSort}
            />
            <th className="text-right px-4 py-3 font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody>
          {loading && <TableSkeleton columns={7} />}
          {!loading &&
            users.map((user) => (
              <tr
                key={user.id}
                className={cn(
                  'border-b border-border/50 hover:bg-surface-alt/50',
                  selectedIds.has(String(user.id)) && 'bg-primary-50/50 dark:bg-primary-500/5',
                )}
              >
                <td className="px-3 py-3">
                  <input
                    type="checkbox"
                    title="Select user"
                    className="rounded border-border cursor-pointer disabled:opacity-30"
                    checked={selectedIds.has(String(user.id))}
                    disabled={!canManageUser(user)}
                    onChange={() => canManageUser(user) && onToggleOne(String(user.id))}
                  />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    {getAvatarUrl(user) ? (
                      <img
                        src={getAvatarUrl(user)}
                        alt={`${user.first_name} ${user.last_name}`}
                        width={32}
                        height={32}
                        className="w-8 h-8 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-primary-500 text-white flex items-center justify-center text-xs font-medium">
                        {getInitials(user)}
                      </div>
                    )}
                    <span className="font-medium">
                      {user.first_name} {user.last_name}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3">{user.email}</td>
                <td className="px-4 py-3">
                  <Badge variant={roleBadgeVariant[user.role || ''] || 'default'}>
                    {user.role || 'staff'}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  {user.is_active ? (
                    <Badge variant="success">Active</Badge>
                  ) : (
                    <Badge variant="secondary">Inactive</Badge>
                  )}
                </td>
                <td className="px-4 py-3">
                  {formatDate(user.created_at, undefined, undefined, '—')}
                </td>
                <td className="px-4 py-3 text-right">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => onViewUser(user)}
                    title="View Profile"
                    aria-label="View details"
                  >
                    <User className="size-4" />
                  </Button>
                  {canManageUser(user) && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onEditUser(user)}
                      title="Edit"
                      aria-label="Edit"
                    >
                      <SquarePen className="size-4" />
                    </Button>
                  )}
                  {selectedIds.size === 0 && canManageUser(user) && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onToggleStatus(user)}
                      className={cn(user.is_active ? 'text-error-500' : 'text-success-500')}
                      title={user.is_active ? 'Deactivate' : 'Activate'}
                      aria-label="Toggle status"
                    >
                      {user.is_active ? (
                        <Ban className="size-4" />
                      ) : (
                        <CheckCircle className="size-4" />
                      )}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          {!loading && users.length === 0 && (
            <tr>
              <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                No users
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
          <span className="text-muted-foreground">
            Page {page} of {totalPages} ({total} users)
          </span>
          <div className="flex gap-1">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
