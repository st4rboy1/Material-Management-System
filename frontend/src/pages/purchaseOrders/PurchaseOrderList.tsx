import { useState, useEffect, useCallback } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlinePlus, HiOutlineEye, HiOutlinePencil, HiOutlineTrash, HiOutlineX, HiOutlineCheck, HiOutlineTruck, HiOutlineBan } from 'react-icons/hi';
import SortableHeader from '../../components/common/SortableHeader';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import TableSkeleton from '../../components/common/TableSkeleton';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import PurchaseOrderForm from './PurchaseOrderForm';
import clsx from 'clsx';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';

const statusColors: Record<string, string> = {
  pending: 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400',
  approved: 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400',
  rejected: 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400',
  received: 'bg-info-100 text-info-700 dark:bg-info-500/20 dark:text-info-400',
  partial: 'bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300',
  cancelled: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
};

interface PurchaseOrder {
  id: string; order_number: string; supplier_name?: string; warehouse_name?: string;
  item_count: number; total_amount: string; status: string; created_by_name: string; created_at: string;
  notes?: string; expected_delivery?: string; items?: OrderItem[];
  approved_by_name?: string; approved_at?: string;
}
interface OrderItem { id: number; material_id: number; material_name: string; material_sku: string; quantity: number; unit_price: string; total_price: string; received_quantity?: number; purchase_unit?: string | null; conversion_factor?: number | null; material_unit?: string | null }
interface Pagination { total: number; page: number; limit: number }

export default function PurchaseOrderList() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 20 });
  const [statusFilter, setStatusFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [suppliers, setSuppliers] = useState<{ id: number; name: string }[]>([]);
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [viewId, setViewId] = useState<string|null>(null);
  const [viewOrder, setViewOrder] = useState<PurchaseOrder|null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formEditId, setFormEditId] = useState<string|null>(null);
  const [actionDialog, setActionDialog] = useState<'approve'|'reject'|'receive'|'cancel'|null>(null);
  const [receiveQtys, setReceiveQtys] = useState<Record<number, string>>({});
  const [materialStocks, setMaterialStocks] = useState<Record<number, number>>({});
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string,any> = { page: pagination.page, limit: pagination.limit, show_archived: showArchived ? 'true' : undefined, sort_by: sortBy, sort_order: sortDir };
      if (statusFilter) params.status = statusFilter;
      if (supplierFilter) params.supplier_id = supplierFilter;
      const res = await api.get('/purchase-orders', { params });
      setOrders(res.data.data); setPagination(p => ({...p, total: res.data.pagination.total }));
    } catch { enqueueSnackbar('Failed to load purchase orders', { variant:'error' }); }
    finally { setLoading(false); }
  }, [pagination.page, pagination.limit, statusFilter, supplierFilter, showArchived, sortBy, sortDir, enqueueSnackbar]);

  const handleSort = (field: string) => {
    if (sortBy === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortBy(field); setSortDir('asc'); }
    setPagination(p => ({...p, page: 1}));
  };

  // Pre-fill receive quantities and fetch material stocks when dialog opens
  useEffect(() => {
    if (actionDialog === 'receive' && viewOrder?.items) {
      const initial: Record<number, string> = {};
      const stocks: Record<number, number> = {};
      
      viewOrder.items.forEach(item => {
        // Pre-fill with REMAINING quantity (ordered - already received)
        const alreadyReceived = item.received_quantity || 0;
        const remaining = Math.max(0, item.quantity - alreadyReceived);
        initial[item.id] = String(remaining);
      });
      setReceiveQtys(initial);
      
      // Fetch materials to get current stock levels
      api.get('/materials', { params: { limit: 1000 } })
        .then(res => {
          const materials = res.data.data || [];
          // Build a map of material_id -> current stock
          viewOrder.items?.forEach(item => {
            const mat = materials.find((m: any) => m.id === item.material_id);
            if (mat) stocks[item.id] = parseFloat(mat.quantity);
          });
          setMaterialStocks(stocks);
        })
        .catch(() => {});
    }
  }, [actionDialog, viewOrder]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);
  useEffect(() => { api.get('/suppliers', { params: { limit: 200 } }).then(r => setSuppliers(r.data?.data || [])).catch(() => {}); }, []);

  useEffect(() => {
    if (!viewId) { setViewOrder(null); return; }
    api.get(`/purchase-orders/${viewId}`).then(r => setViewOrder(r.data)).catch(() => setViewId(null));
  }, [viewId]);

  const handleAction = async () => {
    if (!viewId || !actionDialog) return;
    if (!await confirm()) return;
    try {
      if (actionDialog === 'approve') { await api.put(`/purchase-orders/${viewId}/approve`); enqueueSnackbar('Order approved & stock updated!', { variant:'success' }); }
      else if (actionDialog === 'reject') { await api.put(`/purchase-orders/${viewId}/reject`, { reason: 'Rejected by manager' }); enqueueSnackbar('Order rejected', { variant:'info' }); }
      else if (actionDialog === 'receive') {
        const received_items = Object.entries(receiveQtys)
          .map(([item_id, qty]) => ({ item_id: parseInt(item_id), received_quantity: parseFloat(qty) || 0 }))
          .filter(i => i.received_quantity > 0);
        const res = await api.put(`/purchase-orders/${viewId}/receive`, { received_items });
        const newStatus = res.data?.status;
        enqueueSnackbar(
          newStatus === 'partial' ? 'Partial delivery recorded. Remaining items still pending.' : 'Order fully received and stock updated.',
          { variant: newStatus === 'partial' ? 'info' : 'success' }
        );
      }
      else if (actionDialog === 'cancel') { await api.put(`/purchase-orders/${viewId}/cancel`, { reason: 'Cancelled by manager' }); enqueueSnackbar('Order cancelled', { variant:'info' }); }
      setActionDialog(null);
      const res = await api.get(`/purchase-orders/${viewId}`);
      setViewOrder(res.data);
      fetchOrders();
    } catch (err: unknown) { const e = err as any; enqueueSnackbar(e.response?.data?.error || 'Action failed', { variant:'error' }); }
  };

  const handleArchive = async (id: string) => {
    if (!await confirm()) return;
    try {
      await api.patch(`/purchase-orders/${id}`);
      enqueueSnackbar('Purchase order archived', { variant: 'success' });
      setDeleteId(null);
      fetchOrders();
    } catch (err: any) {
      enqueueSnackbar(err.response?.data?.error || 'Archive failed', { variant: 'error' });
    }
  };

  const handleToggleStatus = async (order: PurchaseOrder, newStatus: boolean) => {
    if (!await confirm()) return;
    try {
      await api.put(`/purchase-orders/${order.id}`, { is_active: newStatus });
      enqueueSnackbar(newStatus ? 'Order activated' : 'Order deactivated', { variant: 'success' });
      fetchOrders();
    } catch (err: any) {
      enqueueSnackbar(err.response?.data?.error || 'Operation failed', { variant: 'error' });
    }
  };

  const handleToggleStatus = async (po: PurchaseOrder, newStatus: boolean) => {
    if (!await confirm()) return;
    try {
      await api.put(`/purchase-orders/${po.id}`, { is_active: newStatus });
      enqueueSnackbar(newStatus ? 'Purchase order activated' : 'Purchase order deactivated', { variant: 'success' });
      fetchOrders();
    } catch (err: any) {
      enqueueSnackbar(err.response?.data?.error || 'Operation failed', { variant: 'error' });
    }
  };

  const toggleAll = () => {
    const pendingIds = orders.filter(o => o.status === 'pending').map(o => o.id);
    if (selectedIds.size === pendingIds.length && pendingIds.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(pendingIds));
  };
  const toggleOne = (id: string, status: string) => {
    if (status !== 'pending') return;
    setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  };
  const handleBulkArchive = async () => {
    if (!await confirm()) return;
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map(id => api.patch(`/purchase-orders/${id}`)));
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) enqueueSnackbar(`${ids.length - failed} archived, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} orders archived`, { variant: 'success' });
    setSelectedIds(new Set()); setBulkDeleteConfirm(false); fetchOrders();
  };

  const totalPages = Math.ceil(pagination.total / pagination.limit);

  return (
    <div>
      <PageHeader title="Purchase Orders" subtitle="Create and track procurement orders"
        action={hasRole('admin','manager') ? (
          <button onClick={() => { setFormEditId(null); setFormOpen(true); }} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 text-sm">
            <HiOutlinePlus size={18} /> New Order
          </button>
        ) : undefined} />

      <div className="bg-surface rounded-xl border border-border p-4 mb-4 flex flex-wrap items-center gap-3">
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPagination(p=>({...p,page:1})); }}
          className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="received">Received</option>
          <option value="partial">Partial</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select value={supplierFilter} onChange={e => { setSupplierFilter(e.target.value); setPagination(p=>({...p,page:1})); }}
          className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
          <option value="">All Suppliers</option>
          {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <button onClick={() => { setShowArchived(!showArchived); setPagination(p => ({...p, page: 1})); }} className={clsx('px-3 py-1.5 rounded-full text-sm font-medium border transition', showArchived ? 'bg-surface-alt text-text-secondary border-border' : 'border-border text-text-secondary hover:bg-surface-alt')}>📦 Show Archived</button>
      </div>

      {selectedIds.size > 0 && hasRole('admin') && (
        <div className="mb-3 flex items-center gap-3 px-4 py-2.5 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded-xl text-sm">
          <span className="font-medium text-error-700 dark:text-error-400">{selectedIds.size} selected</span>
          <button onClick={() => setBulkDeleteConfirm(true)} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-error-500 text-white hover:bg-error-600 text-xs font-medium">
            <HiOutlineTrash size={14} /> Delete Selected
          </button>
          <button onClick={() => setSelectedIds(new Set())} className="ml-auto text-xs text-error-600 dark:text-error-400 hover:underline">Clear</button>
        </div>
      )}

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt"><tr className="border-b border-border">
              <th className="w-10 px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" title="Select all pending" checked={selectedIds.size > 0 && selectedIds.size === orders.filter(o => o.status === 'pending').length} onChange={toggleAll} /></th>
              <SortableHeader label="Order #" field="order_number" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <th className="text-left px-4 py-3 font-semibold">Supplier</th>
              <th className="text-left px-4 py-3 font-semibold">Warehouse</th>
              <th className="text-center px-4 py-3 font-semibold">Items</th>
              <SortableHeader label="Total" field="total_amount" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} textAlign="right" />
              <SortableHeader label="Status" field="status" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <th className="text-left px-4 py-3 font-semibold">Created By</th>
              <SortableHeader label="Date" field="created_at" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <th className="text-right px-4 py-3 font-semibold">Actions</th>
            </tr></thead>
            <tbody>
              {loading && <TableSkeleton columns={10} />}
              {!loading && orders.map(po => (
                <tr key={po.id} className={clsx('border-b border-border/50 hover:bg-surface-alt/50', selectedIds.has(po.id) && 'bg-primary-50/50 dark:bg-primary-500/5')}>
                  <td className="px-3 py-3">
                    {po.status === 'pending' && hasRole('admin') && (
                      <input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.has(po.id)} onChange={() => toggleOne(po.id, po.status)} />
                    )}
                  </td>
                  <td className="px-4 py-3 font-semibold">{po.order_number}</td>
                  <td className="px-4 py-3">{po.supplier_name || '\u2014'}</td>
                  <td className="px-4 py-3">{po.warehouse_name || '\u2014'}</td>
                  <td className="px-4 py-3 text-center"><span className="px-2 py-0.5 rounded-full bg-surface-alt text-xs font-medium">{po.item_count}</span></td>
                  <td className="px-4 py-3 text-right font-medium">₱{parseFloat(po.total_amount).toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium', statusColors[po.status] || 'bg-gray-100 text-gray-600')}>{po.status}</span>
                  </td>
                  <td className="px-4 py-3">{po.created_by_name}</td>
                  <td className="px-4 py-3">{new Date(po.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => setViewId(po.id)} className="p-1.5 rounded hover:bg-surface-alt" title="View"><HiOutlineEye size={16} /></button>
                    {po.status === 'pending' && hasRole('admin','manager') && <button onClick={() => { setFormEditId(String(po.id)); setFormOpen(true); }} className="p-1.5 rounded hover:bg-surface-alt" title="Edit"><HiOutlinePencil size={16} /></button>}
                    {po.status === 'pending' && selectedIds.size === 0 && hasRole('admin') && (po.is_active ? <button onClick={() => handleToggleStatus(po, false)} className="p-1.5 rounded hover:bg-error-100 text-error-500" title="Deactivate"><HiOutlineTrash size={16} /></button> : <button onClick={() => handleToggleStatus(po, true)} className="p-1.5 rounded hover:bg-success-100 text-success-500" title="Activate"><HiOutlineCheck size={16} /></button>)}
                  </td>
                </tr>
              ))}
              {!loading && orders.length === 0 && <tr><td colSpan={10} className="px-4 py-8 text-center text-text-secondary">No purchase orders found</td></tr>}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
            <span className="text-text-secondary">Page {pagination.page} of {totalPages} ({pagination.total} items)</span>
            <div className="flex gap-1">
              <button disabled={pagination.page <= 1} onClick={() => setPagination(p=>({...p,page:p.page-1}))} className="px-3 py-1 rounded border border-border hover:bg-surface-alt disabled:opacity-40">Prev</button>
              <button disabled={pagination.page >= totalPages} onClick={() => setPagination(p=>({...p,page:p.page+1}))} className="px-3 py-1 rounded border border-border hover:bg-surface-alt disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>

      {/* View Modal */}
      {viewId && viewOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setViewId(null)} />
          <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <div className="flex items-center gap-3">
                <div>
                  <h2 className="text-base font-semibold">{viewOrder.order_number}</h2>
                  <p className="text-xs text-text-secondary">{new Date(viewOrder.created_at).toLocaleDateString()}</p>
                </div>
                <span className={clsx('px-3 py-1 rounded-full text-xs font-semibold uppercase', statusColors[viewOrder.status])}>{viewOrder.status}</span>
              </div>
              <div className="flex items-center gap-2">
                {viewOrder.status === 'pending' && hasRole('admin','manager') && (
                  <button onClick={() => { setViewId(null); setFormEditId(String(viewOrder.id)); setFormOpen(true); }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-sm hover:bg-surface-alt">
                    <HiOutlinePencil size={14} /> Edit
                  </button>
                )}
                <button onClick={() => setViewId(null)} className="p-1 rounded hover:bg-surface-alt"><HiOutlineX size={20} /></button>
              </div>
            </div>
            <div className="p-5 space-y-5">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div><p className="text-xs text-text-secondary">Supplier</p><p className="font-medium">{viewOrder.supplier_name}</p></div>
                <div><p className="text-xs text-text-secondary">Warehouse</p><p className="font-medium">{viewOrder.warehouse_name}</p></div>
                <div><p className="text-xs text-text-secondary">Expected Delivery</p><p>{viewOrder.expected_delivery ? new Date(viewOrder.expected_delivery).toLocaleDateString() : '—'}</p></div>
                <div><p className="text-xs text-text-secondary">Created By</p><p>{viewOrder.created_by_name}</p></div>
              </div>
              {viewOrder.notes && <p className="text-sm">{viewOrder.notes}</p>}

              {/* Action Buttons */}
              {viewOrder.status === 'pending' && hasRole('admin','manager') && (
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => setActionDialog('approve')} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-success-500 text-white font-medium hover:bg-success-600 text-sm"><HiOutlineCheck size={16} /> Approve</button>
                  <button onClick={() => setActionDialog('reject')} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-error-500 text-error-500 font-medium hover:bg-error-50 dark:hover:bg-error-500/10 text-sm"><HiOutlineX size={16} /> Reject</button>
                  <button onClick={() => setActionDialog('cancel')} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-400 text-gray-600 dark:text-gray-400 font-medium hover:bg-gray-50 dark:hover:bg-gray-700/30 text-sm"><HiOutlineBan size={16} /> Cancel</button>
                </div>
              )}
              {(viewOrder.status === 'approved' || viewOrder.status === 'partial') && hasRole('admin','manager') && (
                <button onClick={() => setActionDialog('receive')} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-info-500 text-white font-medium hover:bg-info-600 text-sm">
                  <HiOutlineTruck size={16} /> {viewOrder.status === 'partial' ? 'Record Remaining Delivery' : 'Mark as Received'}
                </button>
              )}
              {viewOrder.approved_by_name && (
                <p className="text-xs text-text-secondary">{viewOrder.status === 'approved' ? 'Approved' : 'Reviewed'} by {viewOrder.approved_by_name}{viewOrder.approved_at && ` on ${new Date(viewOrder.approved_at).toLocaleDateString()}`}</p>
              )}

              {/* Items Table */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold">Order Items</h3>
                  <span className="text-lg font-bold text-primary-500">₱{parseFloat(viewOrder.total_amount).toFixed(2)}</span>
                </div>
                <div className="border border-border rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-surface-alt"><tr className="border-b border-border">
                      <th className="text-left px-4 py-2 font-semibold">Material</th>
                      <th className="text-left px-4 py-2 font-semibold">SKU</th>
                    <th className="text-right px-4 py-2 font-semibold">Qty</th>
                      <th className="text-right px-4 py-2 font-semibold">Unit Price</th>
                      <th className="text-right px-4 py-2 font-semibold">Total</th>
                      <th className="text-right px-4 py-2 font-semibold">Received</th>
                    </tr></thead>
                    <tbody>
                      {viewOrder.items?.map(item => (
                        <tr key={item.id} className="border-b border-border/50">
                          <td className="px-4 py-2 font-medium">{item.material_name}</td>
                          <td className="px-4 py-2 text-text-secondary">{item.material_sku}</td>
                          <td className="px-4 py-2 text-right">{item.quantity}</td>
                          <td className="px-4 py-2 text-right">₱{parseFloat(item.unit_price).toFixed(2)}</td>
                          <td className="px-4 py-2 text-right font-medium">₱{parseFloat(item.total_price).toFixed(2)}</td>
                          <td className="px-4 py-2 text-right">
                            <span className={item.received_quantity && item.received_quantity >= item.quantity ? 'text-success-600 dark:text-success-400 font-medium' : item.received_quantity && item.received_quantity > 0 ? 'text-purple-600 dark:text-purple-400 font-medium' : ''}>
                              {item.received_quantity || 0}
                            </span>
                            {item.received_quantity !== undefined && item.received_quantity > 0 && item.received_quantity < item.quantity && (
                              <div className="text-xs text-purple-500 dark:text-purple-400">{item.quantity - item.received_quantity} remaining</div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Form Modal */}
      {formOpen && (
        <PurchaseOrderForm
          id={formEditId}
          onClose={() => { setFormOpen(false); setFormEditId(null); }}
          onSaved={() => { setFormOpen(false); setFormEditId(null); fetchOrders(); }}
        />
      )}

      <ConfirmDialog open={deleteId !== null}
        title="Delete Purchase Order" message="Are you sure you want to delete this pending purchase order?"
        onConfirm={() => deleteId && handleArchive(deleteId)}
        onCancel={() => setDeleteId(null)} />
      <ConfirmDialog open={bulkDeleteConfirm} title={`Archive ${selectedIds.size} Purchase Orders`}
        message={`Archive ${selectedIds.size} selected pending orders? This action can be undone by restoring from archive.`}
        onConfirm={handleBulkArchive} onCancel={() => setBulkDeleteConfirm(false)} />

      <ConfirmDialog open={!!actionDialog && actionDialog !== 'receive'}
        title={actionDialog === 'approve' ? 'Approve Order' : actionDialog === 'reject' ? 'Reject Order' : 'Cancel Order'}
        message={actionDialog === 'approve' ? 'Order will be marked as approved and ready to receive. Stock will be updated when items are actually received. Continue?' : actionDialog === 'reject' ? 'Are you sure you want to reject this order?' : 'Are you sure you want to cancel this order?'}
        confirmText={actionDialog === 'approve' ? 'Approve' : actionDialog === 'reject' ? 'Reject' : 'Cancel Order'}
        confirmColor={actionDialog === 'approve' ? 'success' : actionDialog === 'reject' ? 'error' : 'warning'}
        onConfirm={handleAction} onCancel={() => setActionDialog(null)} />

      {/* Per-item receive dialog */}
      {actionDialog === 'receive' && viewOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setActionDialog(null)} />
          <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-lg">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h2 className="font-semibold">{viewOrder.status === 'partial' ? 'Record Remaining Delivery' : 'Confirm Received Items'}</h2>
              <button onClick={() => setActionDialog(null)} className="p-1 rounded hover:bg-surface-alt"><HiOutlineX size={18} /></button>
            </div>
            <div className="flex items-start gap-2 p-3 rounded-lg bg-info-50 dark:bg-info-500/10 border border-info-200 dark:border-info-500/30 text-xs text-info-700 dark:text-info-300 mb-3">
              <span className="shrink-0 font-semibold">ℹ️</span>
              <span>Clicking "Mark as Received" will update material stock. For materials with a purchase unit, quantities are automatically converted to the stock unit (e.g. 2 boxes × 50 = 100 pcs). Items with 0 are skipped.</span>
            </div>
            {viewOrder.status === 'partial' && (
              <div className="flex items-start gap-2 mx-4 mb-1 p-3 rounded-lg bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/30 text-xs text-purple-700 dark:text-purple-300">
                <span className="shrink-0 font-semibold">📦</span>
                <span>This order has an outstanding partial delivery. Quantities below show <strong>remaining items to receive</strong>. Already-received items are shown for reference.</span>
              </div>
            )}
            <p className="text-sm text-text-secondary px-4">Adjust quantities for this delivery. Items with 0 will be skipped.</p>
            <div className="p-4 space-y-3 max-h-[60vh] overflow-y-auto">
              <table className="w-full text-sm">
                    <thead className="bg-surface-alt">
                  <tr className="border-b border-border">
                    <th className="text-left px-3 py-2 font-semibold">Material</th>
                    <th className="text-right px-3 py-2 font-semibold">Current Stock</th>
                    <th className="text-right px-3 py-2 font-semibold">Receive qty</th>
                    <th className="text-right px-3 py-2 font-semibold text-success-600 dark:text-success-400">Stock Impact</th>
                    <th className="text-right px-3 py-2 font-semibold text-success-600 dark:text-success-400">New Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(viewOrder.items ?? []).map(item => {
                    const currentStock = materialStocks[item.id] ?? 0;
                    const alreadyReceived = item.received_quantity || 0;
                    const remaining = Math.max(0, item.quantity - alreadyReceived);
                    const receivedQty = parseFloat(receiveQtys[item.id] ?? String(remaining)) || 0;
                    const convFactor = item.conversion_factor ?? 1;
                    const stockImpact = receivedQty * convFactor;
                    const newTotal = currentStock + stockImpact;
                    const isOverReceiving = receivedQty > remaining + 0.0001;
                    const isAlreadyDone = remaining <= 0;
                    return (
                      <tr key={item.id} className={`border-b border-border/50 ${isAlreadyDone ? 'opacity-50' : ''}`}>
                        <td className="px-3 py-2">
                          <div className="font-medium">{item.material_name}</div>
                          <div className="text-xs text-text-secondary">{item.material_sku}</div>
                          {item.purchase_unit && convFactor > 1 && (
                            <div className="text-xs text-info-600 dark:text-info-400">📦 {item.purchase_unit} × {convFactor} = {item.material_unit ?? 'units'}</div>
                          )}
                          {alreadyReceived > 0 && (
                            <div className="text-xs text-purple-600 dark:text-purple-400 mt-0.5">Already received: {alreadyReceived} / {item.quantity}</div>
                          )}
                          {isAlreadyDone && <div className="text-xs text-success-600 dark:text-success-400 font-semibold">✓ Fully received</div>}
                        </td>
                        <td className="px-3 py-2 text-right text-text-secondary">{currentStock}</td>
                        <td className="px-3 py-2">
                          <input
                            type="number" min="0" max={remaining} step="any"
                            disabled={isAlreadyDone}
                            value={receiveQtys[item.id] ?? remaining}
                            onChange={e => setReceiveQtys(prev => ({ ...prev, [item.id]: e.target.value }))}
                            className={`w-20 ml-auto block rounded-lg border px-2 py-1 text-right text-sm focus:ring-1 focus:ring-primary-500 focus:border-primary-500 ${
                              isOverReceiving ? 'border-error-500 bg-error-100/50 dark:bg-error-500/10' : 'border-border bg-surface-alt'
                            } disabled:opacity-40 disabled:cursor-not-allowed`}
                          />
                          {item.purchase_unit && <div className="text-xs text-text-secondary text-right mt-0.5">{item.purchase_unit}</div>}
                          {isOverReceiving && <div className="text-xs text-error-500 text-right mt-0.5">Exceeds remaining ({remaining})</div>}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <span className="font-medium text-info-600 dark:text-info-400">
                            +{stockImpact % 1 === 0 ? stockImpact : stockImpact.toFixed(3)}
                            {item.material_unit ? ` ${item.material_unit}` : ''}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-success-600 dark:text-success-400">{newTotal % 1 === 0 ? newTotal : newTotal.toFixed(3)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2 p-4 border-t border-border">
              <button onClick={() => setActionDialog(null)} className="px-4 py-2 rounded-lg border border-border text-sm hover:bg-surface-alt">Cancel</button>
              <button onClick={handleAction} className="px-4 py-2 rounded-lg bg-success-500 text-white text-sm font-medium hover:bg-success-600 inline-flex items-center gap-1.5">
                <HiOutlineTruck size={16} /> Mark as Received
              </button>
            </div>
          </div>
        </div>
      )}
      <PasswordConfirmGate />
    </div>
  );
}
