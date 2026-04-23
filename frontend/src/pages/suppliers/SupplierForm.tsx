import React, { useState, useEffect } from 'react';
import { useSnackbar } from 'notistack';
import { Save, Star, Loader2 } from 'lucide-react';
import api from '../../services/api';
import { usePasswordConfirm } from '../../hooks/usePasswordConfirm';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';

interface Props {
  id?: number | null;
  onClose: () => void;
  onSaved: () => void;
}

interface SupplierFormState {
  name: string;
  code: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  country: string;
  website: string;
  tax_id: string;
  payment_terms: string;
  rating: number;
  notes: string;
}

function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          onClick={() => onChange(i)}
          className="focus:outline-none"
          aria-label={`Rate ${i} stars`}
        >
          <Star
            size={24}
            className={cn(
              i <= value
                ? 'text-yellow-400 fill-yellow-400'
                : 'text-muted-foreground/40 dark:text-muted-foreground/70',
            )}
          />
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
    name: '',
    code: '',
    contact_person: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    country: 'Philippines',
    website: '',
    tax_id: '',
    payment_terms: 'NET30',
    rating: 0,
    notes: '',
  });

  useEffect(() => {
    if (isEdit) {
      api.get(`/suppliers/${id}`).then((res) => {
        const s = res.data;
        setForm({
          name: s.name || '',
          code: s.code || '',
          contact_person: s.contact_person || '',
          email: s.email || '',
          phone: s.phone || '',
          address: s.address || '',
          city: s.city || '',
          state: s.state || '',
          country: s.country || 'Philippines',
          website: s.website || '',
          tax_id: s.tax_id || '',
          payment_terms: s.payment_terms || '',
          rating: parseFloat(s.rating) || 0,
          notes: s.notes || '',
        });
      });
    }
  }, [id, isEdit]);

  const handleChange =
    (field: keyof SupplierFormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!(await confirm())) return;
    setLoading(true);
    try {
      if (isEdit) {
        await api.put(`/suppliers/${id}`, form);
        enqueueSnackbar('Supplier updated', { variant: 'success' });
      } else {
        await api.post('/suppliers', form);
        enqueueSnackbar('Supplier created', { variant: 'success' });
      }
      onSaved();
    } catch (err: unknown) {
      const e = err as any;
      enqueueSnackbar(e.response?.data?.error || 'Operation failed', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const selectClass =
    'w-full h-9 px-3 py-1 rounded-md border border-input bg-transparent text-sm shadow-xs focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] outline-none';

  return (
    <Dialog
      open={true}
      onOpenChange={(open: boolean) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl w-[min(92vw,56rem)] max-h-[90vh] overflow-hidden bg-surface border-border text-text-primary">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Supplier' : 'New Supplier'}</DialogTitle>{' '}
          <DialogDescription>
            {isEdit
              ? 'Update supplier contact and company information'
              : 'Add a new supplier to your system'}
          </DialogDescription>{' '}
        </DialogHeader>
        <div className="max-h-[calc(90vh-5rem)] overflow-y-auto pr-1">
          <form onSubmit={handleSubmit} className="space-y-5 pb-2">
            <div>
              <h3 className="text-base font-semibold mb-3">Basic Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-6">
                  <Label className="text-xs text-muted-foreground mb-1">Name *</Label>
                  <Input required value={form.name} onChange={handleChange('name')} />
                </div>
                <div className="md:col-span-3">
                  <Label className="text-xs text-muted-foreground mb-1">Code *</Label>
                  <Input
                    required
                    value={form.code}
                    onChange={handleChange('code')}
                    disabled={isEdit}
                    className={cn(isEdit && 'opacity-60')}
                  />
                </div>
                <div className="md:col-span-3">
                  <Label
                    htmlFor="supplier-payment-terms"
                    className="text-xs text-muted-foreground mb-1"
                  >
                    Payment Terms
                  </Label>
                  <select
                    id="supplier-payment-terms"
                    value={form.payment_terms}
                    onChange={(e) => setForm({ ...form, payment_terms: e.target.value })}
                    title="Payment terms"
                    className={selectClass}
                  >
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
                <div>
                  <Label className="text-xs text-muted-foreground mb-1">Contact Person</Label>
                  <Input value={form.contact_person} onChange={handleChange('contact_person')} />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1">Email</Label>
                  <Input type="email" value={form.email} onChange={handleChange('email')} />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1">Phone</Label>
                  <Input value={form.phone} onChange={handleChange('phone')} />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1">Website</Label>
                  <Input value={form.website} onChange={handleChange('website')} />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1">Tax ID</Label>
                  <Input value={form.tax_id} onChange={handleChange('tax_id')} />
                </div>
              </div>
            </div>
            <hr className="border-border" />
            <div>
              <h3 className="text-base font-semibold mb-3">Address</h3>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-12">
                  <Label className="text-xs text-muted-foreground mb-1">Address</Label>
                  <Input value={form.address} onChange={handleChange('address')} />
                </div>
                <div className="md:col-span-4">
                  <Label className="text-xs text-muted-foreground mb-1">City</Label>
                  <Input value={form.city} onChange={handleChange('city')} />
                </div>
                <div className="md:col-span-4">
                  <Label className="text-xs text-muted-foreground mb-1">State</Label>
                  <Input value={form.state} onChange={handleChange('state')} />
                </div>
                <div className="md:col-span-4">
                  <Label className="text-xs text-muted-foreground mb-1">Country</Label>
                  <Input value={form.country} onChange={handleChange('country')} />
                </div>
              </div>
            </div>
            <hr className="border-border" />
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-4">
                <Label className="text-xs text-muted-foreground mb-1">Rating</Label>
                <StarInput value={form.rating} onChange={(v) => setForm({ ...form, rating: v })} />
              </div>
              <div className="md:col-span-8">
                <Label htmlFor="supplier-notes" className="text-xs text-muted-foreground mb-1">
                  Notes
                </Label>
                <textarea
                  id="supplier-notes"
                  rows={3}
                  value={form.notes}
                  onChange={handleChange('notes')}
                  title="Supplier notes"
                  className={cn(selectClass, 'h-auto py-2 resize-none')}
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                {loading ? 'Saving...' : isEdit ? 'Update' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
      <PasswordConfirmGate />
    </Dialog>
  );
}
