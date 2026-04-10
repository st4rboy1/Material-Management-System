import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import MainLayout from './components/layout/MainLayout';

const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const MaterialList = lazy(() => import('./pages/materials/MaterialList'));
const MaterialDetail = lazy(() => import('./pages/materials/MaterialDetail'));
const CategoryList = lazy(() => import('./pages/categories/CategoryList'));
const CategoryDetail = lazy(() => import('./pages/categories/CategoryDetail'));
const SupplierList = lazy(() => import('./pages/suppliers/SupplierList'));
const SupplierDetail = lazy(() => import('./pages/suppliers/SupplierDetail'));
const TransactionList = lazy(() => import('./pages/transactions/TransactionList'));
const TransactionDetail = lazy(() => import('./pages/transactions/TransactionDetail'));
const PurchaseOrderList = lazy(() => import('./pages/purchaseOrders/PurchaseOrderList'));
const PurchaseOrderDetail = lazy(() => import('./pages/purchaseOrders/PurchaseOrderDetail'));
const PurchaseOrderPreview = lazy(() => import('./pages/purchaseOrders/PurchaseOrderPreview'));
const WarehouseList = lazy(() => import('./pages/warehouses/WarehouseList'));
const WarehouseDetail = lazy(() => import('./pages/warehouses/WarehouseDetail'));
const UserList = lazy(() => import('./pages/users/UserList'));
const AuditLog = lazy(() => import('./pages/AuditLog'));
const Profile = lazy(() => import('./pages/Profile'));
const Settings = lazy(() => import('./pages/settings/Settings'));
const DepartmentList = lazy(() => import('./pages/departments/DepartmentList'));
const DepartmentDetail = lazy(() => import('./pages/departments/DepartmentDetail'));
const CompanyList = lazy(() => import('./pages/companies/CompanyList'));
const CompanyDetail = lazy(() => import('./pages/companies/CompanyDetail'));
const EmployeeList = lazy(() => import('./pages/employees/EmployeeList'));
const EmployeeDetail = lazy(() => import('./pages/employees/EmployeeDetail'));
const FloorPlanPage = lazy(() => import('./pages/floorPlan/FloorPlanPage'));
const NotFound = lazy(() => import('./pages/NotFound'));

function Spinner() {
  return (
    <div className="flex items-center justify-center h-screen">
      <div className="w-10 h-10 border-4 border-muted border-t-primary-500 rounded-full animate-spin" />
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
        <Route path="/register" element={<Navigate to="/login" replace />} />
        <Route
          path="/purchase-orders/:id/preview"
          element={
            <PrivateRoute>
              <PurchaseOrderPreview />
            </PrivateRoute>
          }
        />
        <Route
          path="/"
          element={
            <PrivateRoute>
              <MainLayout />
            </PrivateRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="materials" element={<MaterialList />} />
          <Route path="materials/:id" element={<MaterialDetail />} />
          <Route path="categories" element={<CategoryList />} />
          <Route path="categories/:id" element={<CategoryDetail />} />
          <Route path="suppliers" element={<SupplierList />} />
          <Route path="suppliers/:id" element={<SupplierDetail />} />
          <Route path="transactions" element={<TransactionList />} />
          <Route path="transactions/:id" element={<TransactionDetail />} />
          <Route path="purchase-orders" element={<PurchaseOrderList />} />
          <Route path="purchase-orders/:id" element={<PurchaseOrderDetail />} />
          <Route
            path="warehouses"
            element={
              <PrivateRoute roles={['admin', 'manager']}>
                <WarehouseList />
              </PrivateRoute>
            }
          />
          <Route
            path="warehouses/:id"
            element={
              <PrivateRoute roles={['admin', 'manager']}>
                <WarehouseDetail />
              </PrivateRoute>
            }
          />
          <Route
            path="companies"
            element={
              <PrivateRoute roles={['admin', 'manager']}>
                <CompanyList />
              </PrivateRoute>
            }
          />
          <Route
            path="companies/:id"
            element={
              <PrivateRoute roles={['admin', 'manager']}>
                <CompanyDetail />
              </PrivateRoute>
            }
          />
          <Route
            path="departments"
            element={
              <PrivateRoute roles={['admin', 'manager']}>
                <DepartmentList />
              </PrivateRoute>
            }
          />
          <Route
            path="departments/:id"
            element={
              <PrivateRoute roles={['admin', 'manager']}>
                <DepartmentDetail />
              </PrivateRoute>
            }
          />
          <Route
            path="employees"
            element={
              <PrivateRoute roles={['admin', 'manager']}>
                <EmployeeList />
              </PrivateRoute>
            }
          />
          <Route
            path="employees/:id"
            element={
              <PrivateRoute roles={['admin', 'manager']}>
                <EmployeeDetail />
              </PrivateRoute>
            }
          />
          <Route path="floor-plan" element={<FloorPlanPage />} />
          <Route
            path="users"
            element={
              <PrivateRoute roles={['admin', 'manager']}>
                <UserList />
              </PrivateRoute>
            }
          />
          <Route
            path="audit"
            element={
              <PrivateRoute roles={['admin']}>
                <AuditLog />
              </PrivateRoute>
            }
          />
          <Route
            path="settings"
            element={
              <PrivateRoute roles={['admin']}>
                <Settings />
              </PrivateRoute>
            }
          />
          <Route path="profile" element={<Profile />} />
          <Route path="change-password" element={<Navigate to="/profile" replace />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
