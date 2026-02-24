# TypeScript Migration Guide

The Material Management System frontend has been fully converted to TypeScript. ✅

## Completed ✅

**Core Infrastructure:**
- [src/index.tsx](src/index.tsx)
- [src/App.tsx](src/App.tsx)
- [src/theme.tsx](src/theme.tsx)
- [src/routes.tsx](src/routes.tsx)

**Services & Context:**
- [src/services/api.ts](src/services/api.ts)
- [src/context/AuthContext.tsx](src/context/AuthContext.tsx)
- [src/context/ThemeContext.tsx](src/context/ThemeContext.tsx)

**Components:**
- [src/components/layout/MainLayout.tsx](src/components/layout/MainLayout.tsx)
- [src/components/common/StatCard.tsx](src/components/common/StatCard.tsx)
- [src/components/common/PageHeader.tsx](src/components/common/PageHeader.tsx)
- [src/components/common/ConfirmDialog.tsx](src/components/common/ConfirmDialog.tsx)

**Pages:**
- [src/pages/Login.tsx](src/pages/Login.tsx)
- [src/pages/Register.tsx](src/pages/Register.tsx)
- [src/pages/Dashboard.tsx](src/pages/Dashboard.tsx)
- [src/pages/AuditLog.tsx](src/pages/AuditLog.tsx)
- [src/pages/NotFound.tsx](src/pages/NotFound.tsx)

**Material Pages:**
- [src/pages/materials/MaterialList.tsx](src/pages/materials/MaterialList.tsx)
- [src/pages/materials/MaterialForm.tsx](src/pages/materials/MaterialForm.tsx)

**Category Pages:**
- [src/pages/categories/CategoryList.tsx](src/pages/categories/CategoryList.tsx)

**Supplier Pages:**
- [src/pages/suppliers/SupplierList.tsx](src/pages/suppliers/SupplierList.tsx)
- [src/pages/suppliers/SupplierForm.tsx](src/pages/suppliers/SupplierForm.tsx)

**Transaction Pages:**
- [src/pages/transactions/TransactionList.tsx](src/pages/transactions/TransactionList.tsx)
- [src/pages/transactions/TransactionForm.tsx](src/pages/transactions/TransactionForm.tsx)

**Purchase Order Pages:**
- [src/pages/purchaseOrders/PurchaseOrderList.tsx](src/pages/purchaseOrders/PurchaseOrderList.tsx)
- [src/pages/purchaseOrders/PurchaseOrderForm.tsx](src/pages/purchaseOrders/PurchaseOrderForm.tsx)
- [src/pages/purchaseOrders/PurchaseOrderDetail.tsx](src/pages/purchaseOrders/PurchaseOrderDetail.tsx)

**Warehouse Pages:**
- [src/pages/warehouses/WarehouseList.tsx](src/pages/warehouses/WarehouseList.tsx)

**User Pages:**
- [src/pages/users/UserList.tsx](src/pages/users/UserList.tsx)

## Migration Complete

All frontend files have been converted. The legacy `.js` files remain alongside their `.tsx` counterparts — they can be safely deleted once the build is verified.

To verify the migration:

```bash
cd frontend
npm run build
```

**Purchase Order Pages:**
- `src/pages/purchaseOrders/PurchaseOrderList.js` → `PurchaseOrderList.tsx`
- `src/pages/purchaseOrders/PurchaseOrderForm.js` → `PurchaseOrderForm.tsx`
- `src/pages/purchaseOrders/PurchaseOrderDetail.js` → `PurchaseOrderDetail.tsx`

**Warehouse Pages:**
- `src/pages/warehouses/WarehouseList.js` → `WarehouseList.tsx`

**User Pages:**
- `src/pages/users/UserList.js` → `UserList.tsx`

## How to Convert Files

### Manual Conversion Steps

For each `.js` file:

1. **Rename** `.js` to `.tsx`
2. **Add imports for types:**
   ```tsx
   import React, { useState, useEffect, ReactNode, FC } from 'react';
   import { AxiosError } from 'axios';  // if using API
   ```

3. **Add component function signature:**
   ```tsx
   // Before
   export default function MyComponent() {
   }
   
   // After
   export default function MyComponent(): React.ReactElement {
   }
   
   // Or use FC (FunctionComponent)
   const MyComponent: React.FC = () => {
   };
   ```

4. **Type state variables:**
   ```tsx
   // Before
   const [items, setItems] = useState([]);
   
   // After
   interface Item {
     id: string;
     name: string;
   }
   const [items, setItems] = useState<Item[]>([]);
   ```

5. **Type event handlers:**
   ```tsx
   // Before
   const handleChange = (e) => { };
   
   // After
   const handleChange = (e: React.ChangeEvent<HTMLInputElement>): void => { };
   ```

6. **Type API responses:**
   ```tsx
   // Before
   const res = await api.get('/api/endpoint');
   
   // After
   interface ApiResponse {
     data: Item[];
     total: number;
   }
   const res = await api.get<ApiResponse>('/api/endpoint');
   ```

### Automated Conversion (Bulk)

You can use TypeScript-eslint or similar tools to help identify and fix type issues:

```bash
cd frontend
npm run build  # This will show all TypeScript errors
```

Address errors one at a time, starting with the files in routes (most critical).

## Type Definitions

### Common MUI Types

```tsx
import { MouseEvent, FormEvent, ChangeEvent } from 'react';

// Button click
onClick={(e: React.MouseEvent<HTMLButtonElement>) => { }}

// Form submit
onSubmit={(e: FormEvent<HTMLFormElement>) => { props.onSubmit?.(e); }}

// Input change
onChange={(e: ChangeEvent<HTMLInputElement>) => setFormField(e.target.value)}

// Select change
onChange={(e: ChangeEvent<{ name?: string; value: unknown }>) => { }}
```

### API Response Types

```tsx
interface ApiResponse<T> {
  data: T;
  pagination?: {
    page: number;
    limit: number;
    total: number;
  };
}

interface PageProps {
  id?: string;
}

interface FormData {
  [key: string]: string | number | boolean;
}
```

### MUI Component Props

```tsx
interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ReactElement;
  color?: 'primary' | 'error' | 'success' | 'warning';
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmText?: string;
}
```

## Testing During Migration

The app works with **both .js and .tsx files**. You can:

1. **Start development** with mixed files:
   ```bash
   npm start
   ```
   Converted `.tsx` files will take precedence over `.js` files.

2. **Check for TypeScript errors:**
   ```bash
   npm run build
   ```
   This will catch all TypeScript issues without deploying.

3. **Convert incrementally** - no need to convert everything at once.

## VS Code Setup

Add to `.vscode/settings.json` for better TypeScript support:

```json
{
  "typescript.tsdk": "node_modules/typescript/lib",
  "typescript.enablePromptUseWorkspaceTypesDefinition": true,
  "[typescript]": {
    "editor.defaultFormatter": "esbenp.prettier-vscode",
    "editor.formatOnSave": true
  }
}
```

## Benefits After Migration

✅ **Type Safety** - Catch errors at compile time  
✅ **Better IDE Support** - Autocomplete and refactoring  
✅ **Self-Documenting** - Types serve as documentation  
✅ **Maintainability** - Easier to refactor safely  
✅ **Team Collaboration** - Clear contracts between components  

---

For questions, refer to [TypeScript Handbook](https://www.typescriptlang.org/docs/) or [MUI TypeScript Guide](https://mui.com/material-ui/guides/typescript/).
