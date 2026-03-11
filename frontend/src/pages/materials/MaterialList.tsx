import React, { useState, useEffect, useCallback } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineEye, HiOutlineExclamation, HiOutlineDownload, HiOutlineSearch, HiOutlineX, HiOutlineCheckCircle } from 'react-icons/hi';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import TableSkeleton from '../../components/common/TableSkeleton';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import MaterialForm from './MaterialForm';
import clsx from 'clsx';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';

interface Material { id: number; name: string; sku: string; category_name?: string; supplier_name?: string; warehouse_name?: string; warehouse_location?: string; quantity: number | string; unit: string; unit_price: string | number; is_low_stock: boolean; is_active?: boolean }
interface MaterialDetail extends Material { description?: string; barcode?: string; minimum_stock?: number; maximum_stock?: number; reorder_point?: number; category_id?: number; supplier_id?: number; warehouse_id?: number; created_at?: string; updated_at?: string }
interface Pagination { total: number; page: number; limit: number }
interface MaterialGroup { 
  sku: string; 
  name: string; 
  category_name?: string; 
  supplier_name?: string; 
  unit: string; 
  unit_price: string | number; 
  total_quantity: number; 
  total_value: number; 
  locations: Material[]; 
  is_low_stock: boolean; 
  expanded?: boolean; 
}

export default function MaterialList() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [groupedMaterials, setGroupedMaterials] = useState<MaterialGroup[]>([]);
  const [viewMode, setViewMode] = useState<'grouped' | 'detailed'>('grouped');
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 20 });
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [lowStockFilter, setLowStockFilter] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('desc');
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number | string>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [viewId, setViewId] = useState<number | null>(null);
  const [viewMaterial, setViewMaterial] = useState<MaterialDetail | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formEditId, setFormEditId] = useState<number | null>(null);
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();

  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page: pagination.page, limit: pagination.limit, sort_by: sortBy, sort_order: sortOrder };
      if (search) params.search = search;
      if (categoryFilter) params.category_id = categoryFilter;
      if (lowStockFilter) params.low_stock = 'true';
      if (showArchived) params.show_archived = 'true';
      const res = await api.get('/materials', { params });
      const materialData = res.data.data;
      setMaterials(materialData);
      
      // Group materials by SKU for the grouped view
      const grouped: MaterialGroup[] = Object.values(
        materialData.reduce((acc: Record<string, MaterialGroup>, material: Material) => {
          const key = material.sku;
          if (!acc[key]) {
            acc[key] = {
              sku: material.sku,
              name: material.name,
              category_name: material.category_name,
              supplier_name: material.supplier_name,
              unit: material.unit,
              unit_price: material.unit_price,
              total_quantity: 0,
              total_value: 0,
              locations: [],
              is_low_stock: false,
            };
          }
          acc[key].locations.push(material);
          acc[key].total_quantity += parseFloat(String(material.quantity));
          acc[key].total_value += parseFloat(String(material.quantity)) * parseFloat(String(material.unit_price));
          if (material.is_low_stock) acc[key].is_low_stock = true;
          return acc;
        }, {})
      );
      setGroupedMaterials(grouped);
      setPagination(p => ({ ...p, total: res.data.pagination.total }));
    } catch { enqueueSnackbar('Failed to load materials', { variant: 'error' }); }
    finally { setLoading(false); }
  }, [pagination.page, pagination.limit, search, categoryFilter, lowStockFilter, showArchived, sortBy, sortOrder, enqueueSnackbar]);

  useEffect(() => { fetchMaterials(); }, [fetchMaterials]);
  useEffect(() => { api.get('/categories').then(r => setCategories(r.data)).catch(() => { }); }, []);
  useEffect(() => {
    if (!viewId) { setViewMaterial(null); return; }
    api.get(`/materials/${viewId}`).then(r => setViewMaterial(r.data)).catch(() => setViewId(null));
  }, [viewId]);

  const handleArchive = async () => {
    if (!deleteId) return;
    if (!await confirm()) return;
    try {
      await api.patch(`/materials/${deleteId}`);
      enqueueSnackbar('Material archived', { variant: 'success' });
      fetchMaterials();
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || err?.message || 'Archive failed';
      enqueueSnackbar(errorMsg, { variant: 'error' });
    } finally {
      setDeleteId(null);
    }
  };

  const handleRestore = async (id: number) => {
    if (!await confirm()) return;
    try {
      await api.put(`/materials/${id}/restore`);
      enqueueSnackbar('Material restored', { variant: 'success' });
      fetchMaterials();
    } catch (err: unknown) {
      const e = err as any;
      enqueueSnackbar(e.response?.data?.error || 'Restore failed', { variant: 'error' });
    }
  };

  const toggleGroupExpanded = (sku: string) => {
    setExpandedGroups(prev => {
      const newSet = new Set(prev);
      newSet.has(sku) ? newSet.delete(sku) : newSet.add(sku);
      return newSet;
    });
  };

  const toggleAll = () => {
    const currentItems = viewMode === 'grouped' ? groupedMaterials : materials;
    if (selectedIds.size === currentItems.length && currentItems.length > 0) setSelectedIds(new Set());
    else {
      const ids = new Set<number>();
      currentItems.forEach((item: any) => {
        if (viewMode === 'grouped') {
          item.locations.forEach((loc: Material) => ids.add(loc.id));
        } else {
          ids.add(item.id);
        }
      });
      setSelectedIds(ids);
    }
  };
  const toggleOne = (id: number | string) => setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const handleBulkArchive = async () => {
    if (!await confirm()) return;
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map(id => api.patch(`/materials/${id}`)));
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) enqueueSnackbar(`${ids.length - failed} archived, ${failed} failed`, { variant: 'warning' });
    else enqueueSnackbar(`${ids.length} materials archived`, { variant: 'success' });
    setSelectedIds(new Set()); setBulkDeleteConfirm(false); fetchMaterials();
  };

  const handleExport = async (fmt: string) => {
    try {
      const res = await api.get(`/export/materials/${fmt}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a'); a.href = url;
      a.download = `materials.${fmt === 'excel' ? 'xlsx' : 'csv'}`;
      a.click(); window.URL.revokeObjectURL(url);
    } catch { enqueueSnackbar('Export failed', { variant: 'error' }); }
  };

  const totalPages = Math.ceil(pagination.total / pagination.limit);

  return (
    <div>
      <PageHeader title="Materials" subtitle="Track and manage your inventory items"
        action={hasRole('admin', 'manager') ? (
          <button onClick={() => { setFormEditId(null); setFormOpen(true); }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600">
            <HiOutlinePlus size={18} /> Add Material
          </button>
        ) : undefined} />

      {/* Filters */}
      <div className="bg-surface rounded-xl border border-border p-4 mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" size={18} />
          <input value={search} onChange={e => { setSearch(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
            placeholder="Search materials..." className="w-full pl-10 pr-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm" />
        </div>
        <select value={categoryFilter} onChange={e => { setCategoryFilter(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
          className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
          <option value="">All Categories</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button onClick={() => { setLowStockFilter(!lowStockFilter); setPagination(p => ({ ...p, page: 1 })); }}
          className={clsx('px-3 py-1.5 rounded-full text-sm font-medium border transition',
            lowStockFilter ? 'bg-warning-500 text-white border-warning-500' : 'border-border text-text-secondary hover:bg-surface-alt')}>
          ⚠️ Low Stock
        </button>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode(viewMode === 'grouped' ? 'detailed' : 'grouped')}
            className="px-3 py-1.5 rounded-lg border border-border text-sm font-medium hover:bg-surface-alt transition"
          >
            {viewMode === 'grouped' ? '📋 Detailed View' : '📦 Grouped View'}
          </button>
        </div>
        <select value={sortBy} onChange={e => { setSortBy(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
          className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
          <option value="created_at">Date Added</option>
          <option value="name">Name</option>
          <option value="sku">SKU</option>
          <option value="quantity">Quantity</option>
          <option value="unit_price">Price</option>
        </select>
        <select value={sortOrder} onChange={e => { setSortOrder(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
          className="px-3 py-2 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
          <option value="desc">↓ Desc</option>
          <option value="asc">↑ Asc</option>
        </select>
        <button onClick={() => { setShowArchived(!showArchived); setPagination(p => ({ ...p, page: 1 })); }}
          className={clsx('px-3 py-1.5 rounded-full text-sm font-medium border transition',
            showArchived ? 'bg-surface-alt text-text-secondary border-border' : 'border-border text-text-secondary hover:bg-surface-alt')}>
          📦 Show Archived
        </button>
        <button onClick={() => handleExport('excel')} className="p-2 rounded-lg border border-border hover:bg-surface-alt" title="Export Excel">
          <HiOutlineDownload size={18} />
        </button>
      </div>

      {selectedIds.size > 0 && hasRole('admin', 'manager') && (
        <div className="mb-3 flex items-center gap-3 px-4 py-2.5 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded-xl text-sm">
          <span className="font-medium text-error-700 dark:text-error-400">{selectedIds.size} selected</span>
          <button onClick={() => setBulkDeleteConfirm(true)} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-error-500 text-white hover:bg-error-600 text-xs font-medium">
            <HiOutlineTrash size={14} /> Archive Selected
          </button>
          <button onClick={() => setSelectedIds(new Set())} className="ml-auto text-xs text-error-600 dark:text-error-400 hover:underline">Clear</button>
        </div>
      )}

      {/* Table */}
      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt">
              <tr className="border-b border-border">
                <th className="w-10 px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.size === (viewMode === 'grouped' ? groupedMaterials.length : materials.length) && (viewMode === 'grouped' ? groupedMaterials.length : materials.length) > 0} onChange={toggleAll} /></th>
                <th className="text-left px-4 py-3 font-semibold">Name</th>
                <th className="text-left px-4 py-3 font-semibold">SKU</th>
                <th className="text-left px-4 py-3 font-semibold">Category</th>
                <th className="text-left px-4 py-3 font-semibold">{viewMode === 'grouped' ? 'Warehouses' : 'Warehouse'}</th>
                <th className="text-right px-4 py-3 font-semibold">Qty</th>
                <th className="text-right px-4 py-3 font-semibold">{viewMode === 'grouped' ? 'Total Value' : 'Price'}</th>
                <th className="text-right px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <TableSkeleton columns={8} />}
              
              {/* Grouped View */}
              {!loading && viewMode === 'grouped' && groupedMaterials.map(group => (
                <React.Fragment key={group.sku}>
                  <tr className={clsx('border-b border-border/50 hover:bg-surface-alt/50', group.locations.every(loc => selectedIds.has(loc.id)) && 'bg-primary-50/50 dark:bg-primary-500/5')}>
                    <td className="px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={group.locations.every(loc => selectedIds.has(loc.id))} onChange={() => {
                      const allSelected = group.locations.every(loc => selectedIds.has(loc.id));
                      const newSet = new Set(selectedIds);
                      group.locations.forEach(loc => {
                        if (allSelected) newSet.delete(loc.id);
                        else newSet.add(loc.id);
                      });
                      setSelectedIds(newSet);
                    }} /></td>
                    <td className="px-4 py-3">
                      <div className={clsx('flex items-center gap-2', !group.locations[0]?.is_active && 'opacity-60')}>
                        <button
                          onClick={() => toggleGroupExpanded(group.sku)}
                          className="text-text-secondary hover:text-text-primary"
                        >
                          {expandedGroups.has(group.sku) ? '📂' : '📁'}
                        </button>
                        <span className={clsx('font-medium', !group.locations[0]?.is_active && 'line-through')}>{group.name}</span>
                        {!group.locations[0]?.is_active && <span className="text-xs bg-surface-alt text-text-secondary px-2 py-1 rounded">(Archived)</span>}
                        {group.is_low_stock && <HiOutlineExclamation className="inline ml-1 text-warning-500" size={16} />}
                      </div>
                      <div className="text-xs text-text-secondary mt-1">
                        {group.locations.length} location{group.locations.length !== 1 ? 's' : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-text-secondary">{group.sku}</td>
                    <td className="px-4 py-3">{group.category_name || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="text-sm">
                        {group.locations.slice(0, 2).map(loc => loc.warehouse_name).join(', ')}
                        {group.locations.length > 2 && (
                          <span className="text-text-secondary"> +{group.locations.length - 2} more</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="font-medium">{group.total_quantity} {group.unit}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="font-medium">₱{group.total_value.toFixed(2)}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => toggleGroupExpanded(group.sku)} className="p-1.5 rounded hover:bg-surface-alt text-text-secondary" title="Expand">
                          {expandedGroups.has(group.sku) ? '🔽' : '▶️'}
                        </button>
                        <button onClick={() => { setFormEditId(group.locations[0].id); setFormOpen(true); }} className="p-1.5 rounded hover:bg-surface-alt" title="Quick Edit">
                          <HiOutlinePencil size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                  
                  {/* Expanded warehouse details */}
                  {expandedGroups.has(group.sku) && group.locations.map(location => (
                    <tr key={`${group.sku}-${location.id}`} className="bg-surface-alt/30 border-b border-border/30">
                      <td className="px-3 py-2"></td>
                      <td className="px-4 py-2 pl-12">
                        <div className="text-sm text-text-secondary">📍 {location.warehouse_name}</div>
                      </td>
                      <td className="px-4 py-2 text-sm text-text-secondary">{location.sku}</td>
                      <td className="px-4 py-2 text-sm text-text-secondary">{location.category_name}</td>
                      <td className="px-4 py-2 text-sm">{location.warehouse_name}</td>
                      <td className="px-4 py-2 text-right text-sm">{location.quantity} {location.unit}</td>
                      <td className="px-4 py-2 text-right text-sm">₱{(parseFloat(String(location.quantity)) * parseFloat(String(location.unit_price))).toFixed(2)}</td>
                      <td className="px-4 py-2 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => setViewId(location.id)} className="p-1 rounded hover:bg-surface-alt" title="View">
                            <HiOutlineEye size={14} />
                          </button>
                          {showArchived && !location.is_active && <button onClick={() => handleRestore(location.id)} className="p-1 rounded hover:bg-surface-alt text-success-500" title="Restore"><HiOutlineCheckCircle size={14} /></button>}
                          {hasRole('admin', 'manager') && (
                            <>
                              <button onClick={() => { setFormEditId(location.id); setFormOpen(true); }} className="p-1 rounded hover:bg-surface-alt" title="Edit">
                                <HiOutlinePencil size={14} />
                              </button>
                              <button onClick={() => setDeleteId(location.id)} className="p-1 rounded hover:bg-surface-alt text-error-500" title="Archive">
                                <HiOutlineTrash size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}

              {/* Detailed View */}
              {!loading && viewMode === 'detailed' && materials.map(m => (
                <tr key={m.id} className={clsx('border-b border-border/50 hover:bg-surface-alt/50', selectedIds.has(m.id) && 'bg-primary-50/50 dark:bg-primary-500/5', !m.is_active && 'opacity-60')}>
                  <td className="px-3 py-3"><input type="checkbox" className="rounded border-border cursor-pointer" checked={selectedIds.has(m.id)} onChange={() => toggleOne(m.id)} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className={clsx('font-medium', !m.is_active && 'line-through')}>{m.name}</span>
                      {!m.is_active && <span className="text-xs bg-surface-alt text-text-secondary px-2 py-1 rounded">(Archived)</span>}
                      {m.is_low_stock && <HiOutlineExclamation className="inline ml-1 text-warning-500" size={16} />}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-text-secondary">{m.sku}</td>
                  <td className="px-4 py-3">{m.category_name || '—'}</td>
                  <td className="px-4 py-3">{m.warehouse_name || '—'}</td>
                  <td className="px-4 py-3 text-right">{m.quantity} {m.unit}</td>
                  <td className="px-4 py-3 text-right">₱{parseFloat(String(m.unit_price)).toFixed(2)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => setViewId(m.id)} className="p-1.5 rounded hover:bg-surface-alt" title="View"><HiOutlineEye size={16} /></button>
                      {showArchived && !m.is_active && <button onClick={() => handleRestore(m.id)} className="p-1.5 rounded hover:bg-surface-alt text-success-500" title="Restore"><HiOutlineCheckCircle size={16} /></button>}
                      {selectedIds.size === 0 && hasRole('admin', 'manager') && (
                        <>
                          <button onClick={() => { setFormEditId(m.id); setFormOpen(true); }} className="p-1.5 rounded hover:bg-surface-alt" title="Edit"><HiOutlinePencil size={16} /></button>
                          <button onClick={() => setDeleteId(m.id)} className="p-1.5 rounded hover:bg-surface-alt text-error-500" title="Archive"><HiOutlineTrash size={16} /></button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              
              {!loading && ((viewMode === 'grouped' && groupedMaterials.length === 0) || (viewMode === 'detailed' && materials.length === 0)) && (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-text-secondary">No materials found</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
            <span className="text-text-secondary">Page {pagination.page} of {totalPages} ({pagination.total} items)</span>
            <div className="flex gap-1">
              <button disabled={pagination.page <= 1} onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))}
                className="px-3 py-1 rounded border border-border hover:bg-surface-alt disabled:opacity-40">Prev</button>
              <button disabled={pagination.page >= totalPages} onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))}
                className="px-3 py-1 rounded border border-border hover:bg-surface-alt disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>
      <ConfirmDialog open={!!deleteId} title="Archive Material" message="Archive this material? It can be restored later."
        onConfirm={handleArchive} onCancel={() => setDeleteId(null)} />
      <ConfirmDialog open={bulkDeleteConfirm} title={`Archive ${selectedIds.size} Materials`}
        message={`Archive ${selectedIds.size} selected materials? They can be restored later.`}
        onConfirm={handleBulkArchive} onCancel={() => setBulkDeleteConfirm(false)} />

      {/* View Modal */}
      {viewId && viewMaterial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setViewId(null)} />
          <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <div>
                <h2 className="text-base font-semibold">{viewMaterial.name}</h2>
                <p className="text-xs text-text-secondary">SKU: {viewMaterial.sku}</p>
              </div>
              <div className="flex items-center gap-2">
                {hasRole('admin', 'manager') && (
                  <button onClick={() => { setViewId(null); setFormEditId(viewMaterial.id); setFormOpen(true); }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-500 text-white text-sm font-medium hover:bg-primary-600">
                    <HiOutlinePencil size={14} /> Edit
                  </button>
                )}
                <button onClick={() => setViewId(null)} className="p-1 rounded hover:bg-surface-alt"><HiOutlineX size={20} /></button>
              </div>
            </div>
            <div className="p-5 space-y-4">
              {viewMaterial.is_low_stock && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-warning-50 dark:bg-warning-500/10 border border-warning-200 dark:border-warning-500/30 text-warning-700 dark:text-warning-400 text-sm">
                  <HiOutlineExclamation size={18} /> Low stock warning
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 text-sm">
                {[['Category', viewMaterial.category_name],['Supplier', viewMaterial.supplier_name],['Warehouse', viewMaterial.warehouse_name],['Location', viewMaterial.warehouse_location],['Barcode', viewMaterial.barcode],['Unit', viewMaterial.unit]].map(([label, val]) => (
                  <div key={label as string}><p className="text-xs text-text-secondary">{label}</p><p className="font-medium">{val || '—'}</p></div>
                ))}
              </div>
              <hr className="border-border" />
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div><p className="text-xs text-text-secondary">Quantity</p><p className="font-semibold text-lg">{viewMaterial.quantity} {viewMaterial.unit}</p></div>
                <div><p className="text-xs text-text-secondary">Unit Price</p><p className="font-semibold text-lg">₱{parseFloat(String(viewMaterial.unit_price)).toFixed(2)}</p></div>
                <div><p className="text-xs text-text-secondary">Total Value</p><p className="font-semibold text-lg">₱{(parseFloat(String(viewMaterial.quantity)) * parseFloat(String(viewMaterial.unit_price))).toFixed(2)}</p></div>
              </div>
              {(viewMaterial.minimum_stock != null || viewMaterial.maximum_stock != null) && (
                <div className="grid grid-cols-3 gap-3 text-sm">
                  <div><p className="text-xs text-text-secondary">Min Stock</p><p>{viewMaterial.minimum_stock ?? '—'}</p></div>
                  <div><p className="text-xs text-text-secondary">Max Stock</p><p>{viewMaterial.maximum_stock ?? '—'}</p></div>
                  <div><p className="text-xs text-text-secondary">Reorder Point</p><p>{viewMaterial.reorder_point ?? '—'}</p></div>
                </div>
              )}
              {viewMaterial.description && <div className="text-sm"><p className="text-xs text-text-secondary mb-1">Description</p><p>{viewMaterial.description}</p></div>}
              <div className="grid grid-cols-2 gap-3 text-xs text-text-secondary">
                {viewMaterial.created_at && <div>Created: {new Date(viewMaterial.created_at).toLocaleString()}</div>}
                {viewMaterial.updated_at && <div>Updated: {new Date(viewMaterial.updated_at).toLocaleString()}</div>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Form Modal */}
      {formOpen && (
        <MaterialForm
          id={formEditId}
          onClose={() => { setFormOpen(false); setFormEditId(null); }}
          onSaved={() => { setFormOpen(false); setFormEditId(null); fetchMaterials(); }}
        />
      )}
      <PasswordConfirmGate />
    </div>
  );
}
