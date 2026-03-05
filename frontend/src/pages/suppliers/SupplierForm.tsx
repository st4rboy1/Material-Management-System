import React, { useState, useEffect } from 'react';
import { useSnackbar } from 'notistack';
import { HiOutlineSave, HiOutlineX, HiStar } from 'react-icons/hi';
import api from '../../services/api';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';

interface Props { id?: number | null; onClose: () => void; onSaved: () => void }

interface SupplierFormState {
  name:string; code:string; contact_person:string; email:string; phone:string;
  address:string; city:string; state:string; country:string;
  website:string; tax_id:string; payment_terms:string; rating:number; notes:string;
}

function StarInput({ value, onChange }: { value: number; onChange: (v:number) => void }) {
  return (
    <div className="flex gap-1">
      {[1,2,3,4,5].map(i => (
        <button key={i} type="button" onClick={() => onChange(i)} className="focus:outline-none">
          <HiStar size={24} className={i <= value ? 'text-yellow-400' : 'text-gray-300 dark:text-gray-600'} />
        </button>
      ))}
    </div>
  );
}

export default function SupplierForm({ id, onClose, onSaved }: Props) {
  const isEdit = id != null;
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<SupplierFormState>({
    name:'', code:'', contact_person:'', email:'', phone:'',
    address:'', city:'', state:'', country:'Philippines',
    website:'', tax_id:'', payment_terms:'NET30', rating:0, notes:''
  });

  useEffect(() => {
    if (isEdit) {
      api.get(`/suppliers/${id}`).then(res => {
        const s = res.data;
        setForm({
          name:s.name||'', code:s.code||'', contact_person:s.contact_person||'',
          email:s.email||'', phone:s.phone||'', address:s.address||'',
          city:s.city||'', state:s.state||'', country:s.country||'Philippines',
          website:s.website||'', tax_id:s.tax_id||'', payment_terms:s.payment_terms||'',
          rating:parseFloat(s.rating)||0, notes:s.notes||''
        });
      });
    }
  }, [id, isEdit]);

  const handleChange = (field: keyof SupplierFormState) => (e: React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>) =>
    setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!await confirm()) return;
    setLoading(true);
    try {
      if (isEdit) { await api.put(`/suppliers/${id}`, form); enqueueSnackbar('Supplier updated', { variant:'success' }); }
      else { await api.post('/suppliers', form); enqueueSnackbar('Supplier created', { variant:'success' }); }
      onSaved();
    } catch (err: unknown) { const e = err as any; enqueueSnackbar(e.response?.data?.error || 'Operation failed', { variant:'error' }); }
    finally { setLoading(false); }
  };

  const inputClass = "w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm";
  const labelClass = "block text-xs font-medium text-text-secondary mb-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-surface rounded-xl border border-border shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <h2 className="text-base font-semibold">{isEdit ? 'Edit Supplier' : 'New Supplier'}</h2>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-surface-alt"><HiOutlineX size={20} /></button>
        </div>
        <div className="p-5">
      <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <h3 className="text-base font-semibold mb-3">Basic Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-6"><label className={labelClass}>Name *</label><input required value={form.name} onChange={handleChange('name')} className={inputClass} /></div>
              <div className="md:col-span-3"><label className={labelClass}>Code *</label><input required value={form.code} onChange={handleChange('code')} disabled={isEdit} className={inputClass + (isEdit?' opacity-60':'')} /></div>
              <div className="md:col-span-3"><label className={labelClass}>Payment Terms</label>
                <select value={form.payment_terms} onChange={e => setForm({...form, payment_terms: e.target.value})} className={inputClass}>
                  <option value="">— Select —</option>
                  <option value="NET7">NET7 — Due in 7 days</option>
                  <option value="NET14">NET14 — Due in 14 days</option>
                  <option value="NET30">NET30 — Due in 30 days</option>
                  <option value="NET60">NET60 — Due in 60 days</option>
                  <option value="NET90">NET90 — Due in 90 days</option>
                  <option value="COD">COD — Cash on Delivery</option>
                  <option value="Prepaid">Prepaid — Pay before delivery</option>
                  <option value="EOM">EOM — End of Month</option>
                </select>
              </div>
            </div>
          </div>
          <hr className="border-border" />
          <div>
            <h3 className="text-base font-semibold mb-3">Contact Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div><label className={labelClass}>Contact Person</label><input value={form.contact_person} onChange={handleChange('contact_person')} className={inputClass} /></div>
              <div><label className={labelClass}>Email</label><input type="email" value={form.email} onChange={handleChange('email')} className={inputClass} /></div>
              <div><label className={labelClass}>Phone</label><input value={form.phone} onChange={handleChange('phone')} className={inputClass} /></div>
              <div><label className={labelClass}>Website</label><input value={form.website} onChange={handleChange('website')} className={inputClass} /></div>
              <div><label className={labelClass}>Tax ID</label><input value={form.tax_id} onChange={handleChange('tax_id')} className={inputClass} /></div>
            </div>
          </div>
          <hr className="border-border" />
          <div>
            <h3 className="text-base font-semibold mb-3">Address</h3>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-12"><label className={labelClass}>Address</label><input value={form.address} onChange={handleChange('address')} className={inputClass} /></div>
              <div className="md:col-span-4"><label className={labelClass}>City</label><input value={form.city} onChange={handleChange('city')} className={inputClass} /></div>
              <div className="md:col-span-4"><label className={labelClass}>State</label><input value={form.state} onChange={handleChange('state')} className={inputClass} /></div>
              <div className="md:col-span-4"><label className={labelClass}>Country</label><input value={form.country} onChange={handleChange('country')} className={inputClass} /></div>
            </div>
          </div>
          <hr className="border-border" />
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4"><label className={labelClass}>Rating</label><StarInput value={form.rating} onChange={v => setForm({...form, rating:v})} /></div>
            <div className="md:col-span-8"><label className={labelClass}>Notes</label><textarea rows={3} value={form.notes} onChange={handleChange('notes')} className={inputClass + ' resize-none'} /></div>
          </div>

          <div className="flex justify-end gap-3 pt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-border hover:bg-surface-alt text-sm">Cancel</button>
            <button type="submit" disabled={loading} className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 text-sm">
              <HiOutlineSave size={16} /> {loading ? 'Saving...' : (isEdit ? 'Update' : 'Create')}
            </button>
          </div>
        </form>
        </div>
      </div>
      <PasswordConfirmGate />
    </div>
  );
}
