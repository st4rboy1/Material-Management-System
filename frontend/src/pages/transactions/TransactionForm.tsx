import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { HiOutlineSave, HiOutlineArrowLeft, HiOutlineInformationCircle } from 'react-icons/hi';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';

interface Material { id: number; name: string; sku: string; quantity: number; unit: string; is_low_stock: boolean }
interface TransactionFormState { material_id: string; type: string; quantity: string; notes: string }

export default function TransactionForm() {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(false);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [selectedMaterial, setSelectedMaterial] = useState<Material|null>(null);
  const [form, setForm] = useState<TransactionFormState>({ material_id: '', type: 'purchase', quantity: '', notes: '' });

  useEffect(() => { api.get('/materials', { params: { limit: 1000 } }).then(res => setMaterials(res.data.data || [])); }, []);

  const handleChange = (field: keyof TransactionFormState) => (e: React.ChangeEvent<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>) => {
    const value = e.target.value;
    setForm(prev => ({ ...prev, [field]: value }));
    if (field === 'material_id') { setSelectedMaterial(materials.find(m => m.id === parseInt(value)) || null); }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setLoading(true);
    try {
      await api.post('/transactions', { ...form, material_id: parseInt(form.material_id), quantity: parseFloat(form.quantity) });
      enqueueSnackbar('Transaction created successfully', { variant: 'success' });
      navigate('/transactions');
    } catch (err: unknown) { const e = err as any; enqueueSnackbar(e.response?.data?.error || 'Transaction failed', { variant: 'error' }); }
    finally { setLoading(false); }
  };

  const inputClass = "w-full px-3 py-2 rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm";
  const labelClass = "block text-xs font-medium text-text-secondary mb-1";

  return (
    <div>
      <PageHeader title="New Transaction"
        action={<button onClick={() => navigate('/transactions')} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-border hover:bg-surface-alt"><HiOutlineArrowLeft size={16} /> Back</button>} />

      <div className="bg-surface rounded-xl border border-border p-6">
        {selectedMaterial && (
          <div className="flex items-start gap-3 p-4 rounded-lg bg-info-50 dark:bg-info-500/10 border border-info-200 dark:border-info-500/30 mb-6">
            <HiOutlineInformationCircle className="text-info-500 shrink-0 mt-0.5" size={20} />
            <div>
              <span className="font-medium">{selectedMaterial.name}</span> \u2014 Current Stock: {selectedMaterial.quantity} {selectedMaterial.unit}
              {selectedMaterial.is_low_stock && <span className="ml-2 text-warning-500 font-medium">\u26A0\uFE0F LOW STOCK</span>}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-6">
              <label className={labelClass}>Material *</label>
              <select required value={form.material_id} onChange={handleChange('material_id')} className={inputClass}>
                <option value="">Select material...</option>
                {materials.map(m => <option key={m.id} value={m.id}>{m.name} ({m.sku}) \u2014 Stock: {m.quantity} {m.unit}</option>)}
              </select>
            </div>
            <div className="md:col-span-3">
              <label className={labelClass}>Type *</label>
              <select required value={form.type} onChange={handleChange('type')} className={inputClass}>
                <option value="purchase">Purchase (Stock In)</option>
                <option value="issue">Issue (Stock Out)</option>
                <option value="return">Return (Stock In)</option>
                <option value="adjustment">Adjustment</option>
                <option value="transfer">Transfer</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <label className={labelClass}>Quantity *</label>
              <input type="number" required min={0.001} step="0.001" value={form.quantity} onChange={handleChange('quantity')} className={inputClass} />
              <p className="text-xs text-text-secondary mt-1">{form.type === 'adjustment' ? 'Sets absolute quantity' : 'Amount to add/remove'}</p>
            </div>
            <div className="md:col-span-12">
              <label className={labelClass}>Notes</label>
              <textarea rows={3} value={form.notes} onChange={handleChange('notes')} className={inputClass + ' resize-none'} />
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-6">
            <button type="button" onClick={() => navigate('/transactions')} className="px-4 py-2 rounded-lg border border-border hover:bg-surface-alt text-sm">Cancel</button>
            <button type="submit" disabled={loading} className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 text-sm">
              <HiOutlineSave size={16} /> {loading ? 'Processing...' : 'Create Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
