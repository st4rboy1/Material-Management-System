import { useState, useEffect, useCallback } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash } from 'react-icons/hi';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import clsx from 'clsx';

interface Warehouse {
  id:number; name:string; code:string; address?:string; city?:string; state?:string; country?:string;
  manager_name?:string; manager_email?:string; manager_phone?:string; is_active:boolean;
}
interface WarehouseForm {
  name:string; code:string; address:string; city:string; state:string; country:string;
  manager_name:string; manager_email:string; manager_phone:string;
}
const emptyForm: WarehouseForm = { name:'', code:'', address:'', city:'', state:'', country:'', manager_name:'', manager_email:'', manager_phone:'' };

export default function WarehouseList() {
  const { hasRole } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Warehouse|null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Warehouse|null>(null);
  const [form, setForm] = useState<WarehouseForm>(emptyForm);

  const loadWarehouses = useCallback(async () => {
    try { const res = await api.get('/warehouses'); setWarehouses(res.data.data || res.data); }
    catch { enqueueSnackbar('Failed to load warehouses', { variant:'error' }); }
    finally { setLoading(false); }
  }, [enqueueSnackbar]);

  useEffect(() => { loadWarehouses(); }, [loadWarehouses]);

  const handleOpen = (wh: Warehouse|null = null) => {
    if (wh) { setEditing(wh); setForm({ name:wh.name, code:wh.code||'', address:wh.address||'', city:wh.city||'', state:wh.state||'', country:wh.country||'', manager_name:wh.manager_name||'', manager_email:wh.manager_email||'', manager_phone:wh.manager_phone||'' }); }
    else { setEditing(null); setForm(emptyForm); }
    setDialogOpen(true);
  };

  const handleSave = async () => {
    try {
      if (editing) { await api.put(`/warehouses/${editing.id}`, form); enqueueSnackbar('Warehouse updated', { variant:'success' }); }
      else { await api.post('/warehouses', form); enqueueSnackbar('Warehouse created', { variant:'success' }); }
      setDialogOpen(false); loadWarehouses();
    } catch (err: unknown) { const e = err as any; enqueueSnackbar(e.response?.data?.error || 'Operation failed', { variant:'error' }); }
  };

  const handleDelete = async () => {
    try { await api.delete(`/warehouses/${deleteTarget!.id}`); enqueueSnackbar('Warehouse deleted', { variant:'success' }); setDeleteTarget(null); loadWarehouses(); }
    catch (err: unknown) { const e = err as any; enqueueSnackbar(e.response?.data?.error || 'Delete failed', { variant:'error' }); }
  };

  const canEdit = hasRole('admin','manager');
  const inputClass = "w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm";
  const labelClass = "block text-xs font-medium text-text-secondary mb-1";

  return (
    <div>
      <PageHeader title="Warehouses" subtitle="Manage storage locations"
        action={canEdit ? <button onClick={() => handleOpen()} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 text-sm"><HiOutlinePlus size={18} /> Add Warehouse</button> : undefined} />

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt"><tr className="border-b border-border">
            <th className="text-left px-4 py-3 font-semibold">Name</th>
            <th className="text-left px-4 py-3 font-semibold">Code</th>
            <th className="text-left px-4 py-3 font-semibold">Location</th>
            <th className="text-left px-4 py-3 font-semibold">Manager</th>
            <th className="text-left px-4 py-3 font-semibold">Status</th>
            {canEdit && <th className="text-right px-4 py-3 font-semibold">Actions</th>}
          </tr></thead>
          <tbody>
            {!loading && warehouses.map(wh => (
              <tr key={wh.id} className="border-b border-border/50 hover:bg-surface-alt/50">
                <td className="px-4 py-3 font-medium">{wh.name}</td>
                <td className="px-4 py-3"><span className="px-2 py-0.5 rounded border border-border text-xs">{wh.code}</span></td>
                <td className="px-4 py-3">{[wh.city, wh.state, wh.country].filter(Boolean).join(', ') || '\u2014'}</td>
                <td className="px-4 py-3">{wh.manager_name || '\u2014'}</td>
                <td className="px-4 py-3">
                  <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium', wh.is_active ? 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400')}>{wh.is_active ? 'Active' : 'Inactive'}</span>
                </td>
                {canEdit && (
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => handleOpen(wh)} className="p-1.5 rounded hover:bg-surface-alt" title="Edit"><HiOutlinePencil size={16} /></button>
                    <button onClick={() => setDeleteTarget(wh)} className="p-1.5 rounded hover:bg-surface-alt text-error-500" title="Delete"><HiOutlineTrash size={16} /></button>
                  </td>
                )}
              </tr>
            ))}
            {!loading && warehouses.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-text-secondary">No warehouses found</td></tr>}
          </tbody>
        </table>
      </div>

      {/* Dialog */}
      {dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDialogOpen(false)} />
          <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-lg mx-4 p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">{editing ? 'Edit Warehouse' : 'Add Warehouse'}</h2>
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-8"><label className={labelClass}>Name *</label><input value={form.name} onChange={e => setForm({...form, name:e.target.value})} className={inputClass} /></div>
              <div className="col-span-4"><label className={labelClass}>Code *</label><input value={form.code} onChange={e => setForm({...form, code:e.target.value})} className={inputClass} /></div>
              <div className="col-span-12"><label className={labelClass}>Address</label><input value={form.address} onChange={e => setForm({...form, address:e.target.value})} className={inputClass} /></div>
              <div className="col-span-4"><label className={labelClass}>City</label><input value={form.city} onChange={e => setForm({...form, city:e.target.value})} className={inputClass} /></div>
              <div className="col-span-4"><label className={labelClass}>State</label><input value={form.state} onChange={e => setForm({...form, state:e.target.value})} className={inputClass} /></div>
              <div className="col-span-4"><label className={labelClass}>Country</label><input value={form.country} onChange={e => setForm({...form, country:e.target.value})} className={inputClass} /></div>
              <div className="col-span-12"><p className="text-xs font-medium text-text-secondary mt-2">Manager Info</p></div>
              <div className="col-span-4"><label className={labelClass}>Name</label><input value={form.manager_name} onChange={e => setForm({...form, manager_name:e.target.value})} className={inputClass} /></div>
              <div className="col-span-4"><label className={labelClass}>Email</label><input value={form.manager_email} onChange={e => setForm({...form, manager_email:e.target.value})} className={inputClass} /></div>
              <div className="col-span-4"><label className={labelClass}>Phone</label><input value={form.manager_phone} onChange={e => setForm({...form, manager_phone:e.target.value})} className={inputClass} /></div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setDialogOpen(false)} className="px-4 py-2 rounded-lg border border-border hover:bg-surface-alt text-sm">Cancel</button>
              <button onClick={handleSave} className="px-4 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 text-sm">{editing ? 'Update' : 'Create'}</button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog open={!!deleteTarget} title="Delete Warehouse"
        message={`Delete "${deleteTarget?.name}"? Materials in this warehouse will be affected.`}
        onConfirm={handleDelete} onCancel={() => setDeleteTarget(null)} />
    </div>
  );
}
