import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from '../components/ProtectedRoute';
import AdminLayout from '../layouts/AdminLayout';
import Login from '../pages/Login';
import Dashboard from '../pages/Dashboard';
import Orders from '../pages/Orders';
import OrderDetails from '../pages/OrderDetails';
import DeletedOrders from '../pages/DeletedOrders';
import Products from '../pages/Products';
import AddProduct from '../pages/AddProduct';
import EditProduct from '../pages/EditProduct';
import Settings from '../pages/Settings';
import Inventory from '../pages/Inventory';
import Leads from '../pages/Leads';
import PrebookLeads from '../pages/PrebookLeads';
import OfflineSold from '../pages/OfflineSold';
import PromoCodes from '../pages/PromoCodes';
import Revenue from '../pages/Revenue';
import NotFound from '../pages/NotFound';
import FarmerIntelMap from '../pages/FarmerIntelMap/FarmerIntelMap';
import ActivityLog from '../pages/ActivityLog';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="orders" element={<Orders />} />
        <Route path="offline-sold" element={<OfflineSold />} />
        <Route path="orders/:id" element={<OrderDetails />} />
        <Route path="deleted-orders" element={<DeletedOrders />} />
        <Route path="leads" element={<Leads />} />
        <Route path="prebook-leads" element={<PrebookLeads />} />
        <Route path="inventory" element={<Inventory />} />
        <Route path="promo-codes" element={<PromoCodes />} />
        <Route path="revenue" element={<Revenue />} />
        <Route path="farmer-intel-map" element={<FarmerIntelMap />} />
        <Route path="activity-log" element={<ActivityLog />} />
        <Route path="products" element={<Products />} />
        <Route path="products/add" element={<AddProduct />} />
        <Route path="products/edit/:id" element={<EditProduct />} />
        <Route path="settings" element={<Settings />} />
      </Route>

      <Route path="/404" element={<NotFound />} />
      <Route path="*" element={<Navigate to="/404" replace />} />
    </Routes>
  );
}
