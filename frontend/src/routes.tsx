import React, { ReactNode } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { CircularProgress, Box } from '@mui/material';

// Layouts
import MainLayout from './components/layout/MainLayout';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import MaterialList from './pages/materials/MaterialList';
import MaterialForm from './pages/materials/MaterialForm';
import CategoryList from './pages/categories/CategoryList';
import SupplierList from './pages/suppliers/SupplierList';
import SupplierForm from './pages/suppliers/SupplierForm';
import TransactionList from './pages/transactions/TransactionList';
import TransactionForm from './pages/transactions/TransactionForm';
import PurchaseOrderList from './pages/purchaseOrders/PurchaseOrderList';
import PurchaseOrderForm from './pages/purchaseOrders/PurchaseOrderForm';
import PurchaseOrderDetail from './pages/purchaseOrders/PurchaseOrderDetail';
import WarehouseList from './pages/warehouses/WarehouseList';
import UserList from './pages/users/UserList';
import AuditLog from './pages/AuditLog';
import NotFound from './pages/NotFound';

// For TypeScript compilation: imports work with both .js and .tsx
// When both exist, TypeScript will use .tsx files

interface ProtectedRouteProps {
  children: ReactNode;
  roles?: string[];
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, roles }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;

  return <>{children}</>;
};

export default function AppRoutes(): React.ReactElement {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <Register />} />

      <Route path="/" element={
        <ProtectedRoute>
          <MainLayout />
        </ProtectedRoute>
      }>
        <Route index element={<Dashboard />} />
        <Route path="materials" element={<MaterialList />} />
        <Route path="materials/new" element={<ProtectedRoute roles={['admin','manager']}><MaterialForm /></ProtectedRoute>} />
        <Route path="materials/:id/edit" element={<ProtectedRoute roles={['admin','manager']}><MaterialForm /></ProtectedRoute>} />
        <Route path="categories" element={<CategoryList />} />
        <Route path="suppliers" element={<SupplierList />} />
        <Route path="suppliers/new" element={<ProtectedRoute roles={['admin','manager']}><SupplierForm /></ProtectedRoute>} />
        <Route path="suppliers/:id/edit" element={<ProtectedRoute roles={['admin','manager']}><SupplierForm /></ProtectedRoute>} />
        <Route path="transactions" element={<TransactionList />} />
        <Route path="transactions/new" element={<TransactionForm />} />
        <Route path="purchase-orders" element={<PurchaseOrderList />} />
        <Route path="purchase-orders/new" element={<ProtectedRoute roles={['admin','manager']}><PurchaseOrderForm /></ProtectedRoute>} />
        <Route path="purchase-orders/:id" element={<PurchaseOrderDetail />} />
        <Route path="warehouses" element={<WarehouseList />} />
        <Route path="users" element={<ProtectedRoute roles={['admin','manager']}><UserList /></ProtectedRoute>} />
        <Route path="audit-log" element={<ProtectedRoute roles={['admin']}><AuditLog /></ProtectedRoute>} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
