import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { HiOutlineSave, HiOutlineArrowLeft } from 'react-icons/hi';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';

const UNITS = ['pcs','kg','g','liters','ml','meters','feet','rolls','boxes','sets','bottles','gallons','cans','tubes','kits'];

interface MaterialFormState {
  name: string; description: string; sku: string; barcode: string;
  category_id: string|number; supplier_id: string|number; warehouse_id: string|number;
  quantity: number; unit: string; unit_price: number; minimum_stock: number;
  maximum_stock: string|number; reorder_point: string|number; warehouse_location: string; image_url: string;
}
interface LookupItem { id: number; name: string }

export default function MaterialForm() {
  const { id } = useParams<{id:string}>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [form, setForm] = useState<MaterialFormState>({
    name:'', description:'', sku:'', barcode:'', category_id:'',
    supplier_id:'', warehouse_id:'', quantity:0, unit:'pcs',
    unit_price:0, minimum_stock:0, maximum_stock:'', reorder_point:'',
    warehouse_location:'', image_url:''
  });
  const [categories, setCategories] = useState<LookupItem[]>([]);
  const [suppliers, setSuppliers] = useState<LookupItem[]>([]);
  const [warehouses, setWarehouses] = useState<LookupItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/categories'), api.get('/suppliers'), api.get('/warehouses')])
      .then(([catRes, supRes, whRes]) => {
        setCategories(catRes.data);
        setSuppliers(supRes.data.data || supRes.data);
        setWarehouses(whRes.data);
      });
    if (isEdit) {
      api.get(`/materials/${id}`).then(res => {
        const m = res.data;
        setForm({
          name:m.name||'', description:m.description||'', sku:m.sku||'', barcode:m.barcode||'',
          category_id:m.category_id||'', supplier_id:m.supplier_id||'', warehouse_id:m.warehouse_id||'',
          quantity:m.quantity||0, unit:m.unit||'pcs', unit_price:m.unit_price||0,
          minimum_stock:m.minimum_stock||0, maximum_stock:m.maximum_stock||'',
          reorder_point:m.reorder_point||'', warehouse_location:m.warehouse_location||'', image_url:m.image_url||''
        });
      }).catch(() => enqueueSnackbar('Failed to load material', { variant: 'error' }));
    }
  }, [id, isEdit, enqueueSnackbar]);

  const handleChange = (field: keyof MaterialFormState) => (e: React.ChangeEvent<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>) =>
    setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data: Record<string,unknown> = { ...form };
      Object.keys(data).forEach(k => { if (data[k] === '') data[k] = null; });
      if (isEdit) { await api.put(`/materials/${id}`, data); enqueueSnackbar('Material updated', { variant: 'success' }); }
      else { await api.post('/materials', data); enqueueSnackbar('Material created', { variant: 'success' }); }
      navigate('/materials');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string; details?: { message: string }[] } } };
      enqueueSnackbar(axiosErr.response?.data?.error || axiosErr.response?.data?.details?.[0]?.message || 'Operation failed', { variant: 'error' });
    } finally { setLoading(false); }
  };

  const inputClass = "w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm";
  const labelClass = "block text-xs font-medium text-text-secondary mb-1";

  return (
    <div>
      <PageHeader title={isEdit ? 'Edit Material' : 'New Material'}
        action={<button onClick={() => navigate('/materials')} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-border hover:bg-surface-alt"><HiOutlineArrowLeft size={16} /> Back</button>} />

      <div className="bg-surface rounded-xl border border-border p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <div>
            <h3 className="text-base font-semibold mb-3">Basic Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-6"><label className={labelClass}>Material Name *</label><input required value={form.name} onChange={handleChange('name')} className={inputClass} /></div>
              <div className="md:col-span-3"><label className={labelClass}>SKU *</label><input required value={form.sku} onChange={handleChange('sku')} disabled={isEdit} className={inputClass + (isEdit ? ' opacity-60':'')} /></div>
              <div className="md:col-span-3"><label className={labelClass}>Barcode</label><input value={form.barcode} onChange={handleChange('barcode')} className={inputClass} /></div>
              <div className="md:col-span-12"><label className={labelClass}>Description</label><textarea rows={2} value={form.description} onChange={handleChange('description')} className={inputClass + ' resize-none'} /></div>
            </div>
          </div>

          <hr className="border-border" />

          {/* Classification */}
          <div>
            <h3 className="text-base font-semibold mb-3">Classification & Source</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div><label className={labelClass}>Category</label><select value={form.category_id as string} onChange={handleChange('category_id')} className={inputClass}><option value="">None</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
              <div><label className={labelClass}>Supplier</label><select value={form.supplier_id as string} onChange={handleChange('supplier_id')} className={inputClass}><option value="">None</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
              <div><label className={labelClass}>Warehouse</label><select value={form.warehouse_id as string} onChange={handleChange('warehouse_id')} className={inputClass}><option value="">None</option>{warehouses.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></div>
            </div>
          </div>

          <hr className="border-border" />

          {/* Stock & Pricing */}
          <div>
            <h3 className="text-base font-semibold mb-3">Stock & Pricing</h3>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
              <div><label className={labelClass}>Quantity</label><input type="number" min={0} step="0.001" value={form.quantity} onChange={handleChange('quantity')} className={inputClass} /></div>
              <div><label className={labelClass}>Unit</label><select value={form.unit} onChange={handleChange('unit')} className={inputClass}>{UNITS.map(u=><option key={u} value={u}>{u}</option>)}</select></div>
              <div><label className={labelClass}>Unit Price ($)</label><input type="number" min={0} step="0.01" value={form.unit_price} onChange={handleChange('unit_price')} className={inputClass} /></div>
              <div><label className={labelClass}>Min Stock</label><input type="number" min={0} value={form.minimum_stock} onChange={handleChange('minimum_stock')} className={inputClass} /></div>
              <div><label className={labelClass}>Max Stock</label><input type="number" min={0} value={form.maximum_stock} onChange={handleChange('maximum_stock')} className={inputClass} /></div>
              <div><label className={labelClass}>Reorder Point</label><input type="number" min={0} value={form.reorder_point} onChange={handleChange('reorder_point')} className={inputClass} /></div>
            </div>
          </div>

          <hr className="border-border" />

          {/* Location */}
          <div>
            <h3 className="text-base font-semibold mb-3">Location</h3>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-4"><label className={labelClass}>Warehouse Location (e.g., A-01-01)</label><input value={form.warehouse_location} onChange={handleChange('warehouse_location')} className={inputClass} /></div>
              <div className="md:col-span-8"><label className={labelClass}>Image URL</label><input value={form.image_url} onChange={handleChange('image_url')} className={inputClass} /></div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => navigate('/materials')} className="px-4 py-2 rounded-lg border border-border hover:bg-surface-alt text-sm">Cancel</button>
            <button type="submit" disabled={loading} className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 text-sm">
              <HiOutlineSave size={16} /> {loading ? 'Saving...' : (isEdit ? 'Update Material' : 'Create Material')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
