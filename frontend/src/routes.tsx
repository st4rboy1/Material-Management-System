import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import MainLayout from './components/layout/MainLayout';

const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const MaterialList = lazy(() => import('./pages/materials/MaterialList'));
const MaterialForm = lazy(() => import('./pages/materials/MaterialForm'));
const CategoryList = lazy(() => import('./pages/categories/CategoryList'));
const SupplierList = lazy(() => import('./pages/suppliers/SupplierList'));
const SupplierForm = lazy(() => import('./pages/suppliers/SupplierForm'));
const TransactionList = lazy(() => import('./pages/transactions/TransactionList'));
const TransactionForm = lazy(() => import('./pages/transactions/TransactionForm'));
const PurchaseOrderList = lazy(() => import('./pages/purchaseOrders/PurchaseOrderList'));
const PurchaseOrderForm = lazy(() => import('./pages/purchaseOrders/PurchaseOrderForm'));
const PurchaseOrderDetail = lazy(() => import('./pages/purchaseOrders/PurchaseOrderDetail'));
const MaterialDetail = lazy(() => import('./pages/materials/MaterialDetail'));
const TransactionDetail = lazy(() => import('./pages/transactions/TransactionDetail'));
const SupplierDetail = lazy(() => import('./pages/suppliers/SupplierDetail'));
const WarehouseList = lazy(() => import('./pages/warehouses/WarehouseList'));
const WarehouseDetail = lazy(() => import('./pages/warehouses/WarehouseDetail'));
const CategoryDetail = lazy(() => import('./pages/categories/CategoryDetail'));
const UserList = lazy(() => import('./pages/users/UserList'));
const AuditLog = lazy(() => import('./pages/AuditLog'));
const ChangePassword = lazy(() => import('./pages/ChangePassword'));
const NotFound = lazy(() => import('./pages/NotFound'));

function Spinner() {
  return (
    <div className="flex items-center justify-center h-screen">
      <div className="w-10 h-10 border-4 border-primary-200 border-t-primary-500 rounded-full animate-spin" />
    </div>
  );
}

function PrivateRoute({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" />;
  return <>{children}</>;
}

export default function AppRoutes() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;

  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />
        <Route path="/register" element={user ? <Navigate to="/" /> : <Register />} />
        <Route path="/" element={<PrivateRoute><MainLayout /></PrivateRoute>}>
          <Route index element={<Dashboard />} />
          <Route path="materials" element={<MaterialList />} />
          <Route path="materials/new" element={<PrivateRoute roles={['admin','manager']}><MaterialForm /></PrivateRoute>} />
          <Route path="materials/:id" element={<MaterialDetail />} />
          <Route path="materials/:id/edit" element={<PrivateRoute roles={['admin','manager']}><MaterialForm /></PrivateRoute>} />
          <Route path="categories" element={<CategoryList />} />
          <Route path="categories/:id" element={<CategoryDetail />} />
          <Route path="suppliers" element={<SupplierList />} />
          <Route path="suppliers/new" element={<PrivateRoute roles={['admin','manager']}><SupplierForm /></PrivateRoute>} />
          <Route path="suppliers/:id" element={<SupplierDetail />} />
          <Route path="suppliers/:id/edit" element={<PrivateRoute roles={['admin','manager']}><SupplierForm /></PrivateRoute>} />
          <Route path="transactions" element={<TransactionList />} />
          <Route path="transactions/new" element={<TransactionForm />} />
          <Route path="transactions/:id" element={<TransactionDetail />} />
          <Route path="transactions/:id/edit" element={<TransactionForm />} />
          <Route path="purchase-orders" element={<PurchaseOrderList />} />
          <Route path="purchase-orders/new" element={<PrivateRoute roles={['admin','manager']}><PurchaseOrderForm /></PrivateRoute>} />
          <Route path="purchase-orders/:id/edit" element={<PrivateRoute roles={['admin','manager']}><PurchaseOrderForm /></PrivateRoute>} />
          <Route path="purchase-orders/:id" element={<PurchaseOrderDetail />} />
          <Route path="warehouses" element={<PrivateRoute roles={['admin','manager']}><WarehouseList /></PrivateRoute>} />
          <Route path="warehouses/:id" element={<PrivateRoute roles={['admin','manager']}><WarehouseDetail /></PrivateRoute>} />
          <Route path="users" element={<PrivateRoute roles={['admin','manager']}><UserList /></PrivateRoute>} />
          <Route path="audit" element={<PrivateRoute roles={['admin']}><AuditLog /></PrivateRoute>} />
          <Route path="change-password" element={<ChangePassword />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
