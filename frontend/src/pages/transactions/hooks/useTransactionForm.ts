import React, { useState, useEffect } from 'react';
import { useSnackbar } from 'notistack';
import api from '../../../services/api';
import { usePasswordConfirm } from '../../../hooks/usePasswordConfirm';

export interface Material {
  id: number;
  name: string;
  sku: string;
  quantity: number | string;
  unit: string;
  is_low_stock: boolean;
  warehouse_id: number;
  warehouse_name: string;
}
export interface Warehouse {
  id: number;
  name: string;
  code: string;
}
export interface Department {
  id: number;
  name: string;
  code: string;
  company_id?: number | null;
}
export interface Company {
  id: number;
  name: string;
  code: string;
}
export interface Employee {
  id: number;
  first_name: string;
  last_name: string;
  employee_code: string;
  department_id: number;
}
export interface IssuedMaterial {
  id: number;
  name: string;
  sku: string;
  unit: string;
  issued_quantity: number;
  returned_quantity: number;
  available_to_return: number;
  from_warehouse_id: number | null;
  from_warehouse_name: string | null;
  from_warehouse_code: string | null;
}
export interface MaterialHeld {
  id: number;
  name: string;
  sku: string;
  unit: string;
  quantity_held: number;
}
export interface TransactionFormState {
  material_id: string;
  type: string;
  quantity: string;
  notes: string;
  from_warehouse_id: string;
  to_warehouse_id: string;
  company_id: string;
  department_id: string;
  employee_id: string;
  reference_number: string;
  unit_price: string;
}

export type TransactionFormInitialValues = Partial<TransactionFormState>;

export function useTransactionForm(
  id?: string | null,
  onSaved?: () => void,
  initialValues?: TransactionFormInitialValues,
) {
  const { enqueueSnackbar } = useSnackbar();
  const { confirm, PasswordConfirmGate } = usePasswordConfirm();
  const [loading, setLoading] = useState(false);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [availableMaterials, setAvailableMaterials] = useState<Material[]>([]);
  const [issuedMaterials, setIssuedMaterials] = useState<IssuedMaterial[]>([]);
  const [materialsHeld, setMaterialsHeld] = useState<MaterialHeld[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departmentsWithIssues, setDepartmentsWithIssues] = useState<number[]>([]);
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);
  const [fromWarehouseStock, setFromWarehouseStock] = useState<number | null>(null);
  const [toWarehouseStock, setToWarehouseStock] = useState<number | null>(null);
  const [issueWarehouseStock, setIssueWarehouseStock] = useState<number | null>(null);
  const [materialsHeldLoading, setMaterialsHeldLoading] = useState(false);
  const [materialsHeldError, setMaterialsHeldError] = useState<string | null>(null);
  const isEdit = !!id;
  const [form, setForm] = useState<TransactionFormState>({
    material_id: '',
    type: '',
    quantity: '',
    notes: '',
    from_warehouse_id: '',
    to_warehouse_id: '',
    company_id: '',
    department_id: '',
    employee_id: '',
    reference_number: '',
    unit_price: '',
  });
  const initialValuesAppliedRef = React.useRef(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [matRes, whRes, deptRes, companyRes] = await Promise.all([
          api.get('/materials', { params: { limit: 1000 } }),
          api.get('/warehouses'),
          api.get('/departments?limit=200'),
          api.get('/companies?limit=200'),
        ]);
        setMaterials(matRes.data.data || []);
        setWarehouses(whRes.data || []);
        setDepartments(deptRes.data.data || []);
        setCompanies(companyRes.data.data || companyRes.data || []);

        // Fetch departments that have received issued materials (for Return type)
        try {
          const txnRes = await api.get('/transactions', { params: { type: 'issue', limit: 1000 } });
          const issuedDeptIds = new Set(
            (txnRes.data.data || [])
              .filter((t: any) => t.department_id)
              .map((t: any) => t.department_id),
          );
          setDepartmentsWithIssues(Array.from(issuedDeptIds) as number[]);
        } catch {
          // If fetch fails, allow all departments
        }

        if (isEdit && id) {
          const txnRes = await api.get(`/transactions/${id}`);
          const txn = txnRes.data;
          const mat = matRes.data.data?.find((m: Material) => m.id === txn.material_id) || null;
          const currentDepartment = (deptRes.data.data || []).find(
            (d: Department) => d.id === txn.department_id,
          );
          setSelectedMaterial(mat);
          setForm({
            material_id: String(txn.material_id),
            type: txn.type,
            quantity: String(txn.quantity),
            notes: txn.notes || '',
            from_warehouse_id: txn.from_warehouse_id ? String(txn.from_warehouse_id) : '',
            to_warehouse_id: txn.to_warehouse_id ? String(txn.to_warehouse_id) : '',
            company_id: currentDepartment?.company_id ? String(currentDepartment.company_id) : '',
            department_id: txn.department_id ? String(txn.department_id) : '',
            employee_id: txn.employee_id ? String(txn.employee_id) : '',
            reference_number: txn.reference_number || '',
            unit_price: txn.unit_price ? String(txn.unit_price) : '',
          });
        }
      } catch {
        enqueueSnackbar('Failed to load data', { variant: 'error' });
      }
    };
    load();
  }, [isEdit, id, enqueueSnackbar]);

  React.useEffect(() => {
    if (isEdit || initialValuesAppliedRef.current || !initialValues) return;

    const entries = Object.entries(initialValues).filter(
      ([, value]) => value !== undefined && value !== null,
    ) as [keyof TransactionFormState, string | number][];

    if (entries.length === 0) return;

    setForm((prev) => {
      const next = { ...prev };
      for (const [key, value] of entries) {
        next[key] = String(value);
      }
      return next;
    });

    const materialIdRaw = initialValues.material_id;
    if (materialIdRaw !== undefined && materialIdRaw !== null) {
      const materialId = parseInt(String(materialIdRaw), 10);
      if (!Number.isNaN(materialId)) {
        const preselected =
          availableMaterials.find((material) => material.id === materialId) ||
          materials.find((material) => material.id === materialId) ||
          null;
        setSelectedMaterial(preselected);
      }
    }

    initialValuesAppliedRef.current = true;
  }, [isEdit, initialValues, availableMaterials, materials]);

  const handleChange =
    (field: keyof TransactionFormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const value = e.target.value;
      const newForm = { ...form, [field]: value };

      // Reset dependent fields when type changes
      if (field === 'type') {
        newForm.from_warehouse_id = '';
        newForm.to_warehouse_id = '';
        newForm.company_id = '';
        newForm.department_id = '';
        newForm.employee_id = '';
        newForm.material_id = '';
      }

      if (field === 'company_id') {
        newForm.department_id = '';
        newForm.employee_id = '';
      }

      if (field === 'department_id') {
        newForm.employee_id = '';
      }

      setForm(newForm);
      if (field === 'material_id') {
        setSelectedMaterial(availableMaterials.find((m) => m.id === parseInt(value)) || null);
      }
    };

  // Filter materials based on transaction type and warehouse
  React.useEffect(() => {
    const fromWhId = parseInt(form.from_warehouse_id || '0');

    // For transfer or issue: only show materials from the selected warehouse
    if ((form.type === 'transfer' || form.type === 'issue') && fromWhId > 0) {
      const filteredByWarehouse = materials.filter((m) => m.warehouse_id === fromWhId);
      setAvailableMaterials(filteredByWarehouse);
    } else {
      // For other types: consolidate by SKU across all warehouses
      const seenSkus = new Map<string, Material>();
      for (const mat of materials) {
        const qty = parseFloat(String(mat.quantity));
        if (seenSkus.has(mat.sku)) {
          const existing = seenSkus.get(mat.sku)!;
          const existingQty = parseFloat(String(existing.quantity));
          existing.quantity = existingQty + qty;
        } else {
          seenSkus.set(mat.sku, {
            ...mat,
            quantity: qty,
          });
        }
      }
      setAvailableMaterials(Array.from(seenSkus.values()));
    }
  }, [materials, form.type, form.from_warehouse_id]);

  // Fetch stock levels for the selected material in both warehouses
  React.useEffect(() => {
    if (form.type === 'transfer' && form.material_id && selectedMaterial) {
      const fromWhId = parseInt(form.from_warehouse_id || '0');
      const toWhId = parseInt(form.to_warehouse_id || '0');

      // Find stock in from warehouse by SKU + warehouse
      if (fromWhId > 0) {
        const fromStock = materials.find(
          (m) => m.sku === selectedMaterial.sku && m.warehouse_id === fromWhId,
        );
        setFromWarehouseStock(fromStock ? parseFloat(String(fromStock.quantity)) : 0);
      } else {
        setFromWarehouseStock(null);
      }

      // Find stock in to warehouse by SKU + warehouse
      if (toWhId > 0) {
        const toStock = materials.find(
          (m) => m.sku === selectedMaterial.sku && m.warehouse_id === toWhId,
        );
        setToWarehouseStock(toStock ? parseFloat(String(toStock.quantity)) : 0);
      } else {
        setToWarehouseStock(null);
      }
    } else if (form.type === 'issue' && form.material_id && selectedMaterial) {
      // For issue type: selectedMaterial already has warehouse-specific quantity from availableMaterials
      setIssueWarehouseStock(parseFloat(String(selectedMaterial.quantity)));
    } else {
      setFromWarehouseStock(null);
      setToWarehouseStock(null);
      setIssueWarehouseStock(null);
    }
  }, [
    form.material_id,
    form.from_warehouse_id,
    form.to_warehouse_id,
    form.type,
    materials,
    selectedMaterial,
  ]);

  // Fetch materials issued to selected department for return type
  const [issuedMaterialsError, setIssuedMaterialsError] = React.useState<string | null>(null);
  const [issuedMaterialsLoading, setIssuedMaterialsLoading] = React.useState(false);

  React.useEffect(() => {
    if (form.type === 'return' && form.department_id) {
      const deptId = parseInt(form.department_id);
      setIssuedMaterialsLoading(true);
      setIssuedMaterialsError(null);
      api
        .get(`/transactions/materials-issued-to-department/${deptId}`)
        .then((res) => {
          console.log('Issued materials loaded:', res.data);
          setIssuedMaterials(res.data);
          // Empty result is not an error - department simply has no issued materials yet
        })
        .catch((err) => {
          console.error('Failed to load issued materials:', err);
          setIssuedMaterials([]);
          setIssuedMaterialsError(err.response?.data?.error || 'Failed to load materials');
        })
        .finally(() => setIssuedMaterialsLoading(false));
    } else {
      setIssuedMaterials([]);
      setIssuedMaterialsError(null);
    }
  }, [form.type, form.department_id]);

  React.useEffect(() => {
    if (form.type === 'issue' && form.department_id) {
      api
        .get('/employees', {
          params: {
            department_id: parseInt(form.department_id, 10),
            is_active: true,
            limit: 200,
          },
        })
        .then((res) => {
          setEmployees(res.data.data || []);
        })
        .catch(() => setEmployees([]));
    } else {
      setEmployees([]);
    }
  }, [form.type, form.department_id]);

  // Fetch materials held by department for issue type
  React.useEffect(() => {
    if (form.type === 'issue' && form.department_id) {
      const deptId = parseInt(form.department_id);
      setMaterialsHeldLoading(true);
      setMaterialsHeldError(null);
      api
        .get(`/transactions/materials-held-by-department/${deptId}`)
        .then((res) => {
          console.log('Materials held loaded:', res.data);
          setMaterialsHeld(res.data || []);
        })
        .catch((err) => {
          console.error('Failed to load materials held:', err);
          setMaterialsHeld([]);
          setMaterialsHeldError(err.response?.data?.error || 'Failed to load materials held');
        })
        .finally(() => setMaterialsHeldLoading(false));
    } else {
      setMaterialsHeld([]);
      setMaterialsHeldError(null);
    }
  }, [form.type, form.department_id]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!(await confirm())) return;
    if (form.type === 'transfer' && (!form.from_warehouse_id || !form.to_warehouse_id)) {
      enqueueSnackbar('Both warehouses are required for transfers', { variant: 'warning' });
      return;
    }
    if (form.type === 'issue' && !form.department_id) {
      enqueueSnackbar('Department is required when issuing materials', { variant: 'warning' });
      return;
    }
    if (form.type === 'issue' && !form.company_id) {
      enqueueSnackbar('Company is required when issuing materials', { variant: 'warning' });
      return;
    }
    if (form.type === 'return' && !form.company_id) {
      enqueueSnackbar('Company is required when returning materials', { variant: 'warning' });
      return;
    }
    if (form.type === 'return' && !form.department_id) {
      enqueueSnackbar('Department is required when returning materials', { variant: 'warning' });
      return;
    }
    if (form.type === 'return' && !form.to_warehouse_id) {
      enqueueSnackbar('Please select which warehouse to return the materials to', {
        variant: 'warning',
      });
      return;
    }
    if (form.type === 'issue' && form.material_id && issueWarehouseStock !== null) {
      const issueQty = parseFloat(form.quantity);
      if (issueQty > issueWarehouseStock) {
        enqueueSnackbar(
          `Cannot issue ${issueQty} pcs. Only ${issueWarehouseStock} pcs available in stock.`,
          { variant: 'error' },
        );
        return;
      }
    }
    if (form.type === 'return' && form.material_id) {
      const selectedIssued = issuedMaterials.find((m) => m.id === parseInt(form.material_id));
      if (selectedIssued && selectedIssued.available_to_return < 0) {
        enqueueSnackbar(
          'Cannot return this material: more was already returned than issued. Contact your administrator.',
          { variant: 'error' },
        );
        return;
      }
      // Validate quantity doesn't exceed available
      if (selectedIssued && selectedIssued.available_to_return >= 0) {
        const returnQty = parseFloat(form.quantity);
        if (returnQty > selectedIssued.available_to_return) {
          enqueueSnackbar(
            `Cannot return ${returnQty} pcs. Only ${selectedIssued.available_to_return} pcs available to return.`,
            { variant: 'error' },
          );
          return;
        }
      }
    }
    setLoading(true);
    try {
      if (isEdit && id) {
        const payload = { notes: form.notes, type: form.type };
        await api.put(`/transactions/${id}`, payload);
        enqueueSnackbar('Transaction updated successfully', { variant: 'success' });
      } else {
        const payload: Record<string, any> = {
          material_id: parseInt(form.material_id),
          type: form.type,
          quantity: parseFloat(form.quantity),
          notes: form.notes || undefined,
        };
        if (form.from_warehouse_id) payload.from_warehouse_id = parseInt(form.from_warehouse_id);
        if (form.to_warehouse_id) payload.to_warehouse_id = parseInt(form.to_warehouse_id);
        if (form.company_id) payload.company_id = parseInt(form.company_id);
        if (form.department_id) payload.department_id = parseInt(form.department_id);
        if (form.employee_id) payload.employee_id = parseInt(form.employee_id);
        if (form.reference_number) payload.reference_number = form.reference_number;
        if (form.unit_price) payload.unit_price = parseFloat(form.unit_price);
        await api.post('/transactions', payload);
        enqueueSnackbar('Transaction created successfully', { variant: 'success' });
      }
      onSaved?.();
    } catch (err: unknown) {
      const e = err as any;
      const errorData = e.response?.data;

      // Handle double-entry conflict (409)
      if (e.response?.status === 409 && errorData?.po_number) {
        enqueueSnackbar(
          `Open PO ${errorData.po_number} is already pending for this material. Receive from that PO to avoid double-counting.`,
          { variant: 'warning', persist: true },
        );
        return;
      }

      enqueueSnackbar(errorData?.error || 'Transaction failed', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return {
    form,
    setForm,
    loading,
    isEdit,
    materials,
    availableMaterials,
    issuedMaterials,
    materialsHeld,
    warehouses,
    companies,
    departments,
    employees,
    departmentsWithIssues,
    selectedMaterial,
    setSelectedMaterial,
    fromWarehouseStock,
    toWarehouseStock,
    issueWarehouseStock,
    materialsHeldLoading,
    materialsHeldError,
    issuedMaterialsError,
    issuedMaterialsLoading,
    handleChange,
    handleSubmit,
    confirm,
    PasswordConfirmGate,
  };
}
