import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './contexts/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import ErrorFallback from './components/ErrorFallback';
import queryClient from './api/queryClient';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import VerifyOtp from './pages/VerifyOtp';
import ResetPassword from './pages/ResetPassword';
import PrivateRoute from './components/PrivateRoute';
import DashboardLayout from './layouts/DashboardLayout';

import Dashboard from './pages/Dashboard';
import Laborers from './pages/Laborers';
import Customers from './pages/Customers';
import CustomerDetail from './pages/CustomerDetail';
import Contracts from './pages/Contracts';
import Profile from './pages/Profile';
import Users from './pages/Users';
import Invoices from './pages/Invoices';
import Reports from './pages/Reports';
import CategoriesView from './pages/CategoriesView';
import CalendarView from './pages/CalendarView';
import LaborerDetail from './pages/LaborerDetail';
import ContractTemplates from './pages/ContractTemplates';
import OfficeEvents from './pages/OfficeEvents';

function App() {
  return (
    <ErrorBoundary fallback={(error, reset) => <ErrorFallback error={error} resetError={reset} />}>
      <QueryClientProvider client={queryClient}>
        <Router>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/verify-otp" element={<VerifyOtp />} />
              <Route path="/reset-password" element={<ResetPassword />} />

              {/* Public CV View */}
              <Route path="/laborers/:id" element={<LaborerDetail />} />
              <Route path="/customers/:id" element={<CustomerDetail />} />

              <Route element={<PrivateRoute />}>
                <Route element={<DashboardLayout />}>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/users" element={<Users />} />
                  <Route path="/laborers" element={<Laborers />} />
                  <Route path="/customers" element={<Customers />} />
                  <Route path="/contracts" element={<Contracts />} />
                  <Route path="/invoices" element={<Invoices />} />
                  <Route path="/reports" element={<Reports />} />
                  <Route path="/categories" element={<CategoriesView />} />
                  <Route path="/calendar" element={<CalendarView />} />
                  <Route path="/templates" element={<ContractTemplates />} />
                  <Route path="/office-events" element={<OfficeEvents />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AuthProvider>
        </Router>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;

