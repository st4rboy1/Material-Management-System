import React from 'react';
import { cn, formatQuantity } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type {
  TransactionFormState,
  Material,
  Warehouse,
  Company,
  Department,
  Employee,
  IssuedMaterial,
  MaterialHeld,
} from '../hooks/useTransactionForm';

interface TransactionMaterialSelectProps {
  form: TransactionFormState;
  setForm: React.Dispatch<React.SetStateAction<TransactionFormState>>;
  handleChange: (
    field: keyof TransactionFormState,
  ) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  availableMaterials: Material[];
  issuedMaterials: IssuedMaterial[];
  materialsHeld: MaterialHeld[];
  warehouses: Warehouse[];
  companies: Company[];
  departments: Department[];
  employees: Employee[];
  departmentsWithIssues: number[];
  selectedMaterial: Material | null;
  setSelectedMaterial: (m: Material | null) => void;
  fromWarehouseStock: number | null;
  toWarehouseStock: number | null;
  materialsHeldLoading: boolean;
  materialsHeldError: string | null;
  issuedMaterialsError: string | null;
  issuedMaterialsLoading: boolean;
  inputClass: string;
  labelClass: string;
  lockContext?: boolean;
}

export default function TransactionMaterialSelect({
  form,
  setForm,
  handleChange,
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
  materialsHeldLoading,
  materialsHeldError,
  issuedMaterialsError,
  issuedMaterialsLoading,
  inputClass,
  labelClass,
  lockContext = false,
}: TransactionMaterialSelectProps) {
  const selectedCompany = companies.find((c) => String(c.id) === form.company_id) || null;
  const selectedDepartment = departments.find((d) => String(d.id) === form.department_id) || null;
  const selectedEmployee = employees.find((e) => String(e.id) === form.employee_id) || null;

  return (
    <>
      {/* For transfers: warehouse-first flow */}
      {form.type === 'transfer' && (
        <>
          <div className="md:col-span-4">
            <Label className={labelClass}>From Warehouse *</Label>
            <select
              aria-label="From warehouse"
              required
              value={form.from_warehouse_id}
              onChange={handleChange('from_warehouse_id')}
              className={inputClass}
            >
              <option value="">Select source warehouse...</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <Label className={labelClass}>Quantity *</Label>
            <Input
              type="number"
              required
              min={0.001}
              step={0.001}
              value={form.quantity}
              disabled={!form.from_warehouse_id}
              onChange={handleChange('quantity')}
              className={cn(inputClass, !form.from_warehouse_id && 'opacity-50 cursor-not-allowed')}
            />
            <p className="text-xs text-muted-foreground mt-1">Amount to transfer</p>
          </div>

          <div className="md:col-span-6">
            <Label className={labelClass}>Material *</Label>
            <select
              aria-label="Transfer material"
              required
              disabled={!form.from_warehouse_id}
              value={form.material_id}
              onChange={handleChange('material_id')}
              className={cn(inputClass, !form.from_warehouse_id && 'opacity-50 cursor-not-allowed')}
            >
              <option value="">
                {!form.from_warehouse_id
                  ? 'Select source warehouse first...'
                  : 'Select material...'}
              </option>
              {availableMaterials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.sku}) — Stock: {formatQuantity(m.quantity)} {m.unit}
                  {m.is_low_stock ? ' (low stock)' : ''}
                </option>
              ))}
            </select>
            {form.from_warehouse_id && form.material_id && fromWarehouseStock !== null && (
              <p className="text-xs mt-2 p-2 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded text-blue-700 dark:text-blue-300">
                Available:{' '}
                <span className="font-semibold">
                  {formatQuantity(fromWarehouseStock)} {selectedMaterial?.unit || 'units'}
                </span>
              </p>
            )}
          </div>

          <div className="md:col-span-6">
            <Label className={labelClass}>To Warehouse *</Label>
            <select
              aria-label="To warehouse"
              required
              disabled={!form.material_id}
              value={form.to_warehouse_id}
              onChange={handleChange('to_warehouse_id')}
              className={cn(inputClass, !form.material_id && 'opacity-50 cursor-not-allowed')}
            >
              <option value="">
                {!form.material_id ? 'Select material first...' : 'Select destination warehouse...'}
              </option>
              {warehouses
                .filter((w) => String(w.id) !== form.from_warehouse_id)
                .map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.code})
                  </option>
                ))}
            </select>
            {form.to_warehouse_id && form.material_id && toWarehouseStock !== null && (
              <p className="text-xs mt-2 p-2 bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/30 rounded text-green-700 dark:text-green-300">
                Current stock:{' '}
                <span className="font-semibold">
                  {formatQuantity(toWarehouseStock)} {selectedMaterial?.unit || 'units'}
                </span>
              </p>
            )}
          </div>
        </>
      )}
      {/* For issue: select warehouse first */}
      {form.type === 'issue' && (
        <div className="md:col-span-6">
          <Label className={labelClass}>Warehouse (to issue from) *</Label>
          <select
            aria-label="Issue warehouse"
            required
            value={form.from_warehouse_id}
            onChange={handleChange('from_warehouse_id')}
            className={inputClass}
          >
            <option value="">Select warehouse...</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.code})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* For non-transfer types: standard flow */}
      {form.type !== 'transfer' && form.type && (
        <>
          <div className="md:col-span-6">
            <Label className={labelClass}>Material *</Label>
            <select
              aria-label="Material"
              required
              disabled={form.type === 'issue' && !form.from_warehouse_id}
              value={form.material_id}
              onChange={handleChange('material_id')}
              className={cn(
                inputClass,
                form.type === 'issue' && !form.from_warehouse_id && 'opacity-50 cursor-not-allowed',
              )}
            >
              <option value="">
                {form.type === 'return' && form.department_id
                  ? 'Select material from issued list...'
                  : form.type === 'issue' && !form.from_warehouse_id
                    ? 'Select warehouse first...'
                    : `Select material...`}
              </option>
              {form.type === 'return' && form.department_id && issuedMaterials.length > 0
                ? issuedMaterials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.sku}) — Issued: {formatQuantity(m.issued_quantity)} {m.unit} |
                      Available: {formatQuantity(m.available_to_return)} {m.unit}
                    </option>
                  ))
                : form.type === 'return' && form.department_id && issuedMaterials.length === 0
                  ? [
                      <option key="none" disabled>
                        No materials issued to this department
                      </option>,
                    ]
                  : availableMaterials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.sku}) — Stock: {formatQuantity(m.quantity)} {m.unit}
                        {m.is_low_stock ? ' (low stock)' : ''}
                      </option>
                    ))}
            </select>
            {form.type === 'return' &&
              form.department_id &&
              issuedMaterials.length > 0 &&
              form.material_id &&
              (() => {
                const selectedIssued = issuedMaterials.find(
                  (m) => m.id === parseInt(form.material_id),
                );
                const availableQty = selectedIssued?.available_to_return || 0;

                if (availableQty < 0) {
                  return (
                    <div className="text-xs mt-2 p-2 bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/30 rounded text-error-700 dark:text-error-300">
                      <span className="font-semibold">Data issue:</span> More was returned (
                      {formatQuantity(selectedIssued?.returned_quantity)}) than issued (
                      {formatQuantity(selectedIssued?.issued_quantity)}). Cannot return this
                      material. Please contact your administrator.
                    </div>
                  );
                }

                return (
                  <p
                    className={`text-xs mt-2 p-2 rounded border ${
                      availableQty > 0
                        ? 'bg-green-50 dark:bg-green-500/10 border-green-200 dark:border-green-500/30 text-green-700 dark:text-green-300'
                        : 'bg-warning-50 dark:bg-warning-500/10 border-warning-200 dark:border-warning-500/30 text-warning-700 dark:text-warning-300'
                    }`}
                  >
                    {availableQty > 0 ? 'Available to return:' : 'Limited return availability:'}{' '}
                    <span className="font-semibold">
                      {formatQuantity(availableQty)} {selectedMaterial?.unit}
                    </span>
                  </p>
                );
              })()}
          </div>
        </>
      )}

      {form.type === 'issue' && (
        <div className="md:col-span-12">
          {lockContext ? (
            <div className="rounded-lg border border-border bg-card/50 px-3 py-3 space-y-3">
              <p className="text-xs text-muted-foreground">
                Recipient context is fixed from the selected floor-plan seat.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Company</p>
                  <p className="font-medium">
                    {selectedCompany
                      ? `${selectedCompany.name} (${selectedCompany.code})`
                      : form.company_id
                        ? `Company #${form.company_id}`
                        : 'Not set'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Department</p>
                  <p className="font-medium">
                    {selectedDepartment
                      ? `${selectedDepartment.name} (${selectedDepartment.code})`
                      : form.department_id
                        ? `Department #${form.department_id}`
                        : 'Not set'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Employee</p>
                  <p className="font-medium">
                    {selectedEmployee
                      ? `${selectedEmployee.first_name} ${selectedEmployee.last_name} (${selectedEmployee.employee_code})`
                      : form.employee_id
                        ? `Employee #${form.employee_id}`
                        : 'Department only (no specific employee)'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              <Label className={labelClass}>Company *</Label>
              <select
                aria-label="Company"
                required
                value={form.company_id}
                onChange={handleChange('company_id')}
                className={inputClass}
              >
                <option value="">Select company...</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>

              <div className="h-3" />
              <Label className={labelClass}>
                Department *{' '}
                <span className="text-muted-foreground font-normal">
                  (required for issue or return)
                </span>
              </Label>
              <select
                aria-label="Issue department"
                required
                disabled={!form.company_id}
                value={form.department_id}
                onChange={handleChange('department_id')}
                className={cn(inputClass, !form.company_id && 'opacity-50 cursor-not-allowed')}
              >
                <option value="">
                  {form.company_id
                    ? 'Select department receiving materials...'
                    : 'Select company first...'}
                </option>
                {departments
                  .filter((d) => !form.company_id || String(d.company_id) === form.company_id)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
              </select>

              {form.department_id && (
                <>
                  <div className="h-3" />
                  <Label className={labelClass}>Employee (optional)</Label>
                  <select
                    aria-label="Employee"
                    value={form.employee_id || ''}
                    onChange={handleChange('employee_id')}
                    className={inputClass}
                  >
                    <option value="">Department only (no specific employee)</option>
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.first_name} {e.last_name} ({e.employee_code})
                      </option>
                    ))}
                  </select>
                </>
              )}
            </>
          )}

          {/* Materials currently held by department */}
          {form.department_id && (
            <div className="mt-4">
              {materialsHeldLoading && (
                <p className="text-xs text-muted-foreground">
                  Loading materials held by department...
                </p>
              )}
              {materialsHeldError && <p className="text-xs text-error-600">{materialsHeldError}</p>}
              {!materialsHeldLoading && materialsHeld.length > 0 && (
                <div className="bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded p-3">
                  <p className="text-sm font-medium text-blue-900 dark:text-blue-300 mb-2">
                    Materials currently held by this department:
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left text-muted-foreground">
                      <thead>
                        <tr className="border-b border-blue-200 dark:border-blue-500/30">
                          <th className="px-2 py-1 font-semibold text-blue-900 dark:text-blue-300">
                            Material
                          </th>
                          <th className="px-2 py-1 font-semibold text-blue-900 dark:text-blue-300">
                            SKU
                          </th>
                          <th className="px-2 py-1 font-semibold text-blue-900 dark:text-blue-300 text-right">
                            Quantity
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {materialsHeld.map((m) => (
                          <tr
                            key={m.id}
                            className="border-b border-blue-200 dark:border-blue-500/20 hover:bg-blue-100/50 dark:hover:bg-blue-500/5"
                          >
                            <td className="px-2 py-1">{m.name}</td>
                            <td className="px-2 py-1">{m.sku}</td>
                            <td className="px-2 py-1 text-right font-semibold text-blue-700 dark:text-blue-300">
                              {formatQuantity(m.quantity_held)} {m.unit}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              {!materialsHeldLoading && materialsHeld.length === 0 && !materialsHeldError && (
                <p className="text-xs text-muted-foreground mt-2">
                  This department has no materials in stock. This will be their first issue.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {form.type === 'return' && (
        <div className="md:col-span-12 grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <Label className={labelClass}>
              Company *{' '}
              <span className="text-muted-foreground font-normal">(which company)</span>
            </Label>
            <select
              aria-label="Return company"
              required
              value={form.company_id}
              onChange={handleChange('company_id')}
              className={inputClass}
            >
              <option value="">Select company...</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label className={labelClass}>
              Department *{' '}
              <span className="text-muted-foreground font-normal">(who is returning)</span>
            </Label>
            {lockContext ? (
              <div className={cn(inputClass, 'flex items-center')}>
                {selectedDepartment
                  ? `${selectedDepartment.name} (${selectedDepartment.code})`
                  : form.department_id
                    ? `Department #${form.department_id}`
                    : 'Not set'}
              </div>
            ) : (
              <select
                aria-label="Return department"
                required
                value={form.department_id}
                onChange={handleChange('department_id')}
                className={inputClass}
              >
                <option value="">Select department returning materials...</option>
                {departments
                  .filter((d) => departmentsWithIssues.includes(d.id))
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
              </select>
            )}
            {!lockContext && departmentsWithIssues.length === 0 && (
              <p className="text-xs text-muted-foreground mt-1">
                No departments have received issued materials yet.
              </p>
            )}
          </div>

          <div>
            <Label className={labelClass}>
              Employee{' '}
              <span className="text-muted-foreground font-normal">(who is returning)</span>
            </Label>
            <select
              aria-label="Return employee"
              value={form.employee_id}
              onChange={handleChange('employee_id')}
              className={inputClass}
            >
              <option value="">Select employee (optional)...</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.first_name} {e.last_name} ({e.employee_code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label className={labelClass}>
              Return to Warehouse *{' '}
              <span className="text-muted-foreground font-normal">
                (where to put materials back)
              </span>
            </Label>
            <select
              aria-label="Return warehouse"
              required
              value={form.to_warehouse_id}
              onChange={handleChange('to_warehouse_id')}
              className={inputClass}
            >
              <option value="">Select warehouse...</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </select>
          </div>

          {/* Show table of issued materials for selected department */}
          {form.department_id && issuedMaterials.length > 0 && (
            <div className="col-span-2 p-3 rounded-lg border border-border bg-surface-alt">
              <p className="text-xs font-semibold text-muted-foreground mb-3">
                Materials held by{' '}
                {departments.find((d) => d.id === parseInt(form.department_id))?.name}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 px-2 font-semibold">Material</th>
                      <th className="text-left py-2 px-2 font-semibold">Issued From</th>
                      <th className="text-center py-2 px-2 font-semibold">Issued</th>
                      <th className="text-center py-2 px-2 font-semibold">Returned</th>
                      <th className="text-center py-2 px-2 font-semibold">Available</th>
                    </tr>
                  </thead>
                  <tbody>
                    {issuedMaterials.map((m) => (
                      <tr key={m.id} className="border-b border-border hover:bg-surface">
                        <td className="py-2 px-2">
                          <button
                            type="button"
                            onClick={() => {
                              setForm((prev) => ({ ...prev, material_id: String(m.id) }));
                              setSelectedMaterial(m as any);
                            }}
                            className="text-primary-500 hover:underline text-left font-medium"
                          >
                            {m.name}
                          </button>
                          <div className="text-muted-foreground">{m.sku}</div>
                        </td>
                        <td className="py-2 px-2 text-muted-foreground">
                          {m.from_warehouse_name ? (
                            <span className="font-mono bg-surface px-1.5 py-0.5 rounded border border-border">
                              {m.from_warehouse_code}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                          {m.from_warehouse_name && (
                            <span className="ml-1">{m.from_warehouse_name}</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-center font-medium">
                          {formatQuantity(m.issued_quantity)} {m.unit}
                        </td>
                        <td className="py-2 px-2 text-center text-warning-600 dark:text-warning-400">
                          {formatQuantity(m.returned_quantity)} {m.unit}
                        </td>
                        <td className="py-2 px-2 text-center font-semibold text-success-600 dark:text-success-400">
                          {formatQuantity(m.available_to_return)} {m.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Click a material name to select it for return.
              </p>
            </div>
          )}

          {/* Loading state */}
          {form.department_id && issuedMaterialsLoading && (
            <div className="col-span-2 p-3 rounded-lg border border-info-200 dark:border-info-500/30 bg-info-50 dark:bg-info-500/10">
              <p className="text-xs text-info-700 dark:text-info-300">Loading materials...</p>
            </div>
          )}

          {/* Error state */}
          {form.department_id && issuedMaterialsError && !issuedMaterialsLoading && (
            <div className="col-span-2 p-3 rounded-lg border border-error-200 dark:border-error-500/30 bg-error-50 dark:bg-error-500/10">
              <p className="text-xs font-semibold text-error-700 dark:text-error-300 mb-1">
                Issue loading materials
              </p>
              <p className="text-xs text-error-600 dark:text-error-300">{issuedMaterialsError}</p>
            </div>
          )}

          {form.department_id &&
            issuedMaterials.length === 0 &&
            !issuedMaterialsLoading &&
            !issuedMaterialsError && (
              <div className="col-span-2 p-3 rounded-lg border border-warning-200 dark:border-warning-500/30 bg-warning-50 dark:bg-warning-500/10">
                <p className="text-xs text-warning-700 dark:text-warning-300">
                  No materials found for this department to return.
                </p>
              </div>
            )}
        </div>
      )}
    </>
  );
}
